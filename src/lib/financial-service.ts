import {
  AccountType,
  TransactionType,
  accountTypeToLegacyType,
  validateAccountInput,
  validateTransactionInput,
  type DomainAccountLike,
} from "./financial-domain";

type LooseResult<T = unknown> = Promise<{
  data: T | null;
  error: { message?: string; code?: string } | null;
}>;
type LooseQuery = {
  select: (cols?: string) => LooseQuery;
  insert: (values: Record<string, unknown> | Record<string, unknown>[]) => LooseQuery;
  update: (values: Record<string, unknown>) => LooseQuery;
  delete: () => LooseQuery;
  eq: (col: string, val: unknown) => LooseQuery;
  is: (col: string, val: unknown) => LooseQuery;
  single: () => LooseResult<unknown>;
  maybeSingle: () => LooseResult<unknown>;
  then: PromiseLike<{ data: unknown; error: { message?: string; code?: string } | null }>["then"];
};

export interface FinancialClient {
  from: (table: string) => LooseQuery;
  rpc: (fn: string, args?: Record<string, unknown>) => LooseResult<unknown>;
}

export function isMissingSchemaColumnError(
  error: { message?: string; code?: string } | null | undefined,
): boolean {
  if (!error) return false;
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the")
  );
}

export interface SaveAccountUseCaseInput {
  id?: string | undefined;
  name: string;
  institution: string;
  accountType: AccountType;
  initialBalance: number;
  isSavings: boolean;
  accountNumber?: string | null | undefined;
  accountColor?: string | undefined;
  accountIcon?: string | undefined;
  linkedAccountId?: string | null | undefined;
  creditLimit?: number | undefined;
  currentStatement?: number | undefined;
  closingDay?: number | null | undefined;
  dueDay?: number | null | undefined;
}

export async function saveAccountUseCase(
  client: FinancialClient,
  userId: string,
  input: SaveAccountUseCaseInput,
  existingAccounts: readonly DomainAccountLike[],
): Promise<void> {
  const check = validateAccountInput(
    {
      id: input.id,
      name: input.name,
      institution: input.institution,
      accountType: input.accountType,
      initialBalance: input.initialBalance,
      linkedAccountId: input.linkedAccountId,
      creditLimit: input.creditLimit,
      currentStatement: input.currentStatement,
      closingDay: input.closingDay,
      dueDay: input.dueDay,
    },
    existingAccounts,
  );
  if (!check.ok) throw new Error(check.error);

  const isDebit = input.accountType === AccountType.DEBIT_CARD;
  const isCredit = input.accountType === AccountType.CREDIT_CARD;
  const legacyType = accountTypeToLegacyType(input.accountType);
  const legacyIcon = isDebit || isCredit ? "card" : input.accountIcon || "wallet";

  const basePayload: Record<string, unknown> = {
    name: input.name.trim(),
    type: legacyType,
    // Single source of truth: debit cards & credit cards NEVER carry an independent cash initial_balance
    initial_balance: isDebit || isCredit ? 0 : input.initialBalance,
    is_savings:
      isDebit || isCredit ? false : input.accountType === AccountType.SAVINGS || input.isSavings,
    institution: input.institution,
    account_number: input.accountNumber?.trim() || null,
    account_color: input.accountColor,
    account_icon: legacyIcon,
  };

  const extendedPayload: Record<string, unknown> = {
    ...basePayload,
    account_kind: input.accountType,
    linked_account_id: isDebit ? (input.linkedAccountId ?? null) : null,
    credit_limit: isCredit ? Math.max(0, input.creditLimit ?? 0) : 0,
    current_statement: isCredit ? Math.max(0, input.currentStatement ?? 0) : 0,
    closing_day: isCredit ? (input.closingDay ?? null) : null,
    due_day: isCredit ? (input.dueDay ?? null) : null,
  };

  if (input.id) {
    let { error } = await client
      .from("accounts")
      .update(extendedPayload)
      .eq("id", input.id)
      .eq("user_id", userId);
    if (error && isMissingSchemaColumnError(error)) {
      const fallback = await client
        .from("accounts")
        .update(basePayload)
        .eq("id", input.id)
        .eq("user_id", userId);
      error = fallback.error;
    }
    if (error) throw new Error(error.message || "Não foi possível guardar a conta.");
  } else {
    let { error } = await client.from("accounts").insert({ ...extendedPayload, user_id: userId });
    if (error && isMissingSchemaColumnError(error)) {
      const fallback = await client.from("accounts").insert({ ...basePayload, user_id: userId });
      error = fallback.error;
    }
    if (error) throw new Error(error.message || "Não foi possível criar a conta.");
  }
}

export async function deleteAccountUseCase(
  client: FinancialClient,
  userId: string,
  accountId: string,
  existingAccounts: readonly DomainAccountLike[],
): Promise<void> {
  const hasLinkedDebit = existingAccounts.some(
    (a) => !a.deleted_at && a.linked_account_id === accountId,
  );
  if (hasLinkedDebit) {
    throw new Error(
      "Existem cartões de débito vinculados a esta conta. Desvincule ou elimine-os primeiro.",
    );
  }

  const { error: rpcErr } = await client.rpc("soft_delete_account", { _account_id: accountId });
  if (!rpcErr) return;

  if (
    isMissingSchemaColumnError(rpcErr) ||
    (rpcErr.message ?? "").toLowerCase().includes("function")
  ) {
    const { error: softErr } = await client
      .from("accounts")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", accountId)
      .eq("user_id", userId);
    if (!softErr) return;
    const { error: delErr } = await client
      .from("accounts")
      .delete()
      .eq("id", accountId)
      .eq("user_id", userId);
    if (delErr) throw new Error(delErr.message || "Não foi possível eliminar a conta.");
    return;
  }

  throw new Error(rpcErr.message || "Não foi possível eliminar a conta.");
}

export interface SaveTransactionUseCaseInput {
  id?: string | undefined;
  type: TransactionType.INCOME | TransactionType.EXPENSE | TransactionType.OPENING_BALANCE;
  description: string;
  amount: number;
  tx_date: string;
  category_id: string | null;
  method: string | null;
  notes: string | null;
  account_id?: string | null | undefined;
  image_path?: string | null | undefined;
  confirmed?: boolean | undefined;
}

export async function saveTransactionUseCase(
  client: FinancialClient,
  userId: string,
  input: SaveTransactionUseCaseInput,
  categories: readonly { id: string; kind: string }[],
  accounts: readonly DomainAccountLike[],
): Promise<void> {
  const check = validateTransactionInput(
    {
      type: input.type,
      amount: input.amount,
      accountId: input.account_id ?? null,
      categoryId: input.category_id,
    },
    categories,
    accounts,
  );
  if (!check.ok) throw new Error(check.error);

  const payload: Record<string, unknown> = {
    type: input.type,
    description:
      input.description.trim() || (input.type === TransactionType.EXPENSE ? "Despesa" : "Entrada"),
    amount: input.amount,
    tx_date: input.tx_date,
    category_id: input.type === TransactionType.OPENING_BALANCE ? null : input.category_id,
    method: input.method,
    notes: input.notes,
    account_id: check.effectiveAccountId,
    image_path: input.image_path,
    confirmed: input.confirmed ?? true,
  };

  if (input.id) {
    const { error } = await client
      .from("transactions")
      .update(payload)
      .eq("id", input.id)
      .eq("user_id", userId);
    if (error) throw new Error(error.message || "Não foi possível atualizar a transação.");
  } else {
    const { error } = await client.from("transactions").insert({ ...payload, user_id: userId });
    if (error) throw new Error(error.message || "Não foi possível registar a transação.");
  }
}

export interface CreateTransferUseCaseInput {
  from: string;
  to: string;
  amount: number;
  date: string;
  description: string;
}

export async function createTransferUseCase(
  client: FinancialClient,
  userId: string,
  input: CreateTransferUseCaseInput,
  accounts: readonly DomainAccountLike[],
): Promise<void> {
  const check = validateTransactionInput(
    {
      type: TransactionType.TRANSFER,
      amount: input.amount,
      accountId: input.from,
      toAccountId: input.to,
      categoryId: null,
    },
    [],
    accounts,
  );
  if (!check.ok) throw new Error(check.error);

  const fromId = check.effectiveAccountId!;
  const toId = check.effectiveToAccountId!;

  const { error: rpcErr } = await client.rpc("create_transfer_atomic", {
    _from_account_id: fromId,
    _to_account_id: toId,
    _amount: input.amount,
    _tx_date: input.date,
    _description: input.description.trim() || null,
  });
  if (!rpcErr) return;

  if (
    isMissingSchemaColumnError(rpcErr) ||
    (rpcErr.message ?? "").toLowerCase().includes("function")
  ) {
    const group = crypto.randomUUID();
    const base = {
      user_id: userId,
      amount: input.amount,
      tx_date: input.date,
      description: input.description.trim() || "Transferência entre contas",
      transfer_group: group,
      confirmed: true,
    };
    const { error } = await client.from("transactions").insert([
      { ...base, type: "transfer_out", account_id: fromId },
      { ...base, type: "transfer_in", account_id: toId },
    ]);
    if (error) throw new Error(error.message || "Não foi possível registar a transferência.");
    return;
  }

  throw new Error(rpcErr.message || "Não foi possível registar a transferência.");
}

/**
 * Deletes a transaction atomically (including BOTH legs if part of a transfer).
 * Returns the exact list of deleted transaction IDs so the UI cache purges them immediately.
 */
export async function deleteTransactionUseCase(
  client: FinancialClient,
  userId: string,
  transactionId: string,
): Promise<string[]> {
  const { data: rpcData, error: rpcErr } = await client.rpc("soft_delete_transaction", {
    _transaction_id: transactionId,
  });
  if (!rpcErr && Array.isArray(rpcData)) {
    return rpcData.map(String);
  }

  // Fallback for live DBs where the soft-delete RPC migration has not yet been applied
  const { data: tx, error: readErr } = await client
    .from("transactions")
    .select("id,transfer_group")
    .eq("id", transactionId)
    .eq("user_id", userId)
    .single();
  if (readErr) throw new Error(readErr.message || "Movimentação não encontrada.");

  const transferGroup = (tx as { transfer_group?: string | null } | null)?.transfer_group ?? null;

  if (transferGroup) {
    const { data: legs } = await client
      .from("transactions")
      .select("id")
      .eq("transfer_group", transferGroup)
      .eq("user_id", userId);
    const ids = ((legs as Array<{ id: string }> | null) ?? []).map((l) => l.id);
    const { error } = await client
      .from("transactions")
      .delete()
      .eq("transfer_group", transferGroup)
      .eq("user_id", userId);
    if (error) throw new Error(error.message || "Não foi possível eliminar a transferência.");
    return ids.length > 0 ? ids : [transactionId];
  }

  const { error } = await client
    .from("transactions")
    .delete()
    .eq("id", transactionId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message || "Não foi possível eliminar a movimentação.");
  return [transactionId];
}
