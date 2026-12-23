import { num } from "./format";

export enum AccountType {
  CHECKING = "checking",
  SAVINGS = "savings",
  TERM_DEPOSIT = "term_deposit",
  SALARY = "salary",
  MOBILE_WALLET = "mobile_wallet",
  CASH = "cash",
  DEBIT_CARD = "debit_card",
  CREDIT_CARD = "credit_card",
  OTHER = "other",
}

export enum TransactionType {
  INCOME = "income",
  EXPENSE = "expense",
  TRANSFER = "transfer",
  OPENING_BALANCE = "opening_balance",
}

export type InstitutionKind = "mobile" | "bank" | "cash" | "other";

export interface FinancialInstitution {
  id: string;
  name: string;
  provider: string;
  color: string;
  ink: string;
  mark: string;
  kind: InstitutionKind;
  allowedAccountTypes: readonly AccountType[];
  allowedCardTypes: readonly (AccountType.DEBIT_CARD | AccountType.CREDIT_CARD)[];
  identifierLabel: string;
  identifierPlaceholder: string;
  identifierRequired: boolean;
}

const BANK_ACCOUNT_TYPES: readonly AccountType[] = [
  AccountType.CHECKING,
  AccountType.SAVINGS,
  AccountType.TERM_DEPOSIT,
  AccountType.SALARY,
];

const BANK_CARD_TYPES: readonly (AccountType.DEBIT_CARD | AccountType.CREDIT_CARD)[] = [
  AccountType.DEBIT_CARD,
  AccountType.CREDIT_CARD,
];

const MOBILE_ACCOUNT_TYPES: readonly AccountType[] = [AccountType.MOBILE_WALLET];
const MOBILE_CARD_TYPES: readonly (AccountType.DEBIT_CARD | AccountType.CREDIT_CARD)[] = [];

export const FINANCIAL_INSTITUTIONS: readonly FinancialInstitution[] = [
  {
    id: "mpesa",
    name: "M-Pesa",
    provider: "Vodacom",
    color: "#e31b36",
    ink: "#ffffff",
    mark: "M",
    kind: "mobile",
    allowedAccountTypes: MOBILE_ACCOUNT_TYPES,
    allowedCardTypes: MOBILE_CARD_TYPES,
    identifierLabel: "Número M-Pesa (opcional)",
    identifierPlaceholder: "Ex.: 84 123 4567",
    identifierRequired: false,
  },
  {
    id: "emola",
    name: "e-Mola",
    provider: "Movitel",
    color: "#f5a623",
    ink: "#35220a",
    mark: "e",
    kind: "mobile",
    allowedAccountTypes: MOBILE_ACCOUNT_TYPES,
    allowedCardTypes: MOBILE_CARD_TYPES,
    identifierLabel: "Número e-Mola (opcional)",
    identifierPlaceholder: "Ex.: 86 123 4567",
    identifierRequired: false,
  },
  {
    id: "mkesh",
    name: "mKesh",
    provider: "Tmcel",
    color: "#f5c928",
    ink: "#183d79",
    mark: "m",
    kind: "mobile",
    allowedAccountTypes: MOBILE_ACCOUNT_TYPES,
    allowedCardTypes: MOBILE_CARD_TYPES,
    identifierLabel: "Número mKesh (opcional)",
    identifierPlaceholder: "Ex.: 82 123 4567",
    identifierRequired: false,
  },
  {
    id: "bim",
    name: "Millennium BIM",
    provider: "Millennium bim",
    color: "#bd1744",
    ink: "#ffffff",
    mark: "bim",
    kind: "bank",
    allowedAccountTypes: BANK_ACCOUNT_TYPES,
    allowedCardTypes: BANK_CARD_TYPES,
    identifierLabel: "NIB / IBAN (opcional)",
    identifierPlaceholder: "Ex.: 0001 0000 12345678901 23",
    identifierRequired: false,
  },
  {
    id: "bci",
    name: "BCI",
    provider: "Banco Comercial e de Investimentos",
    color: "#d97927",
    ink: "#ffffff",
    mark: "BCI",
    kind: "bank",
    allowedAccountTypes: BANK_ACCOUNT_TYPES,
    allowedCardTypes: BANK_CARD_TYPES,
    identifierLabel: "NIB / IBAN (opcional)",
    identifierPlaceholder: "Ex.: 0008 0000 12345678901 45",
    identifierRequired: false,
  },
  {
    id: "standard",
    name: "Standard Bank",
    provider: "Standard Bank Moçambique",
    color: "#0875bd",
    ink: "#ffffff",
    mark: "SB",
    kind: "bank",
    allowedAccountTypes: BANK_ACCOUNT_TYPES,
    allowedCardTypes: BANK_CARD_TYPES,
    identifierLabel: "NIB / IBAN (opcional)",
    identifierPlaceholder: "Ex.: 0003 0000 12345678901 67",
    identifierRequired: false,
  },
  {
    id: "nedbank",
    name: "Nedbank Moçambique",
    provider: "Nedbank",
    color: "#16844a",
    ink: "#ffffff",
    mark: "N",
    kind: "bank",
    allowedAccountTypes: BANK_ACCOUNT_TYPES,
    allowedCardTypes: BANK_CARD_TYPES,
    identifierLabel: "NIB / IBAN (opcional)",
    identifierPlaceholder: "Digite o NIB ou IBAN",
    identifierRequired: false,
  },
  {
    id: "absa",
    name: "Absa Bank",
    provider: "Absa",
    color: "#d7193f",
    ink: "#ffffff",
    mark: "ab",
    kind: "bank",
    allowedAccountTypes: BANK_ACCOUNT_TYPES,
    allowedCardTypes: BANK_CARD_TYPES,
    identifierLabel: "NIB / IBAN (opcional)",
    identifierPlaceholder: "Digite o NIB ou IBAN",
    identifierRequired: false,
  },
  {
    id: "moza",
    name: "Moza Banco",
    provider: "Moza Banco",
    color: "#1768a9",
    ink: "#ffffff",
    mark: "MOZA",
    kind: "bank",
    allowedAccountTypes: BANK_ACCOUNT_TYPES,
    allowedCardTypes: BANK_CARD_TYPES,
    identifierLabel: "NIB / IBAN (opcional)",
    identifierPlaceholder: "Digite o NIB ou IBAN",
    identifierRequired: false,
  },
  {
    id: "fnb",
    name: "FNB Moçambique",
    provider: "FNB",
    color: "#00a5a8",
    ink: "#ffffff",
    mark: "FNB",
    kind: "bank",
    allowedAccountTypes: BANK_ACCOUNT_TYPES,
    allowedCardTypes: BANK_CARD_TYPES,
    identifierLabel: "NIB / IBAN (opcional)",
    identifierPlaceholder: "Digite o NIB ou IBAN",
    identifierRequired: false,
  },
  {
    id: "access",
    name: "Access Bank",
    provider: "Access Bank",
    color: "#07569c",
    ink: "#ffffff",
    mark: "A",
    kind: "bank",
    allowedAccountTypes: BANK_ACCOUNT_TYPES,
    allowedCardTypes: BANK_CARD_TYPES,
    identifierLabel: "NIB / IBAN (opcional)",
    identifierPlaceholder: "Digite o NIB ou IBAN",
    identifierRequired: false,
  },
  {
    id: "cash",
    name: "Dinheiro em Carteira",
    provider: "Dinheiro físico",
    color: "#f3f5ee",
    ink: "#173b2a",
    mark: "melfy",
    kind: "cash",
    allowedAccountTypes: [AccountType.CASH],
    allowedCardTypes: [],
    identifierLabel: "Referência local (opcional)",
    identifierPlaceholder: "Ex.: Carteira pessoal, Cofre",
    identifierRequired: false,
  },
  {
    id: "other",
    name: "Outra instituição",
    provider: "Personalizada",
    color: "#68756a",
    ink: "#ffffff",
    mark: "+",
    kind: "other",
    allowedAccountTypes: [
      AccountType.CHECKING,
      AccountType.SAVINGS,
      AccountType.TERM_DEPOSIT,
      AccountType.SALARY,
      AccountType.MOBILE_WALLET,
      AccountType.CASH,
      AccountType.OTHER,
    ],
    allowedCardTypes: BANK_CARD_TYPES,
    identifierLabel: "Número / referência (opcional)",
    identifierPlaceholder: "Identificação opcional da conta",
    identifierRequired: false,
  },
];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  [AccountType.CHECKING]: "Conta corrente",
  [AccountType.SAVINGS]: "Conta poupança",
  [AccountType.TERM_DEPOSIT]: "Depósito a prazo",
  [AccountType.SALARY]: "Conta salário",
  [AccountType.MOBILE_WALLET]: "Carteira móvel",
  [AccountType.CASH]: "Dinheiro em mão",
  [AccountType.DEBIT_CARD]: "Cartão de débito",
  [AccountType.CREDIT_CARD]: "Cartão de crédito",
  [AccountType.OTHER]: "Outra",
};

/** Maps domain AccountType to legacy `accounts.type` string so existing DB readers stay compatible. */
export function accountTypeToLegacyType(kind: AccountType): string {
  switch (kind) {
    case AccountType.MOBILE_WALLET:
      return "carteira_movel";
    case AccountType.CHECKING:
    case AccountType.TERM_DEPOSIT:
    case AccountType.SALARY:
      return "corrente";
    case AccountType.SAVINGS:
      return "poupanca";
    case AccountType.CASH:
      return "dinheiro";
    case AccountType.DEBIT_CARD:
    case AccountType.CREDIT_CARD:
      return "cartao";
    case AccountType.OTHER:
      return "outro";
  }
}

export function findInstitutionById(id: string | null | undefined): FinancialInstitution {
  const normalized = id === "millennium-bim" ? "bim" : id;
  return (
    FINANCIAL_INSTITUTIONS.find((inst) => inst.id === normalized) ??
    FINANCIAL_INSTITUTIONS[FINANCIAL_INSTITUTIONS.length - 1]!
  );
}

export function getAllowedAccountTypesForInstitution(
  institutionId: string | null | undefined,
  mode: "account" | "card" = "account",
): readonly AccountType[] {
  const inst = findInstitutionById(institutionId);
  return mode === "card" ? inst.allowedCardTypes : inst.allowedAccountTypes;
}

export function isValidInstitutionAccountType(
  institutionId: string | null | undefined,
  accountType: AccountType,
): boolean {
  const inst = findInstitutionById(institutionId);
  if (accountType === AccountType.DEBIT_CARD || accountType === AccountType.CREDIT_CARD) {
    return inst.allowedCardTypes.includes(accountType);
  }
  return inst.allowedAccountTypes.includes(accountType);
}

export interface DomainAccountLike {
  id: string;
  name?: string | undefined;
  type: string;
  account_icon: string;
  institution?: string | null | undefined;
  account_kind?: string | null | undefined;
  linked_account_id?: string | null | undefined;
  initial_balance?: number | string | null | undefined;
  credit_limit?: number | string | null | undefined;
  current_statement?: number | string | null | undefined;
  closing_day?: number | null | undefined;
  due_day?: number | null | undefined;
  is_savings?: boolean | undefined;
  deleted_at?: string | null | undefined;
}

export interface DomainTransactionLike {
  id?: string | undefined;
  type: string;
  amount: number | string;
  account_id: string | null;
  category_id?: string | null | undefined;
  confirmed?: boolean | null | undefined;
  transfer_group?: string | null | undefined;
  tx_date: string;
  deleted_at?: string | null | undefined;
}

export interface DomainLoanPaymentLike {
  account_id: string | null;
  amount: number | string;
}

export function isActiveRecord(row: { deleted_at?: string | null | undefined }): boolean {
  return !row.deleted_at;
}

export function inferAccountType(
  account: Pick<DomainAccountLike, "type" | "account_icon" | "account_kind">,
): AccountType {
  const validValues = new Set<string>(Object.values(AccountType));
  if (account.account_kind && validValues.has(account.account_kind)) {
    return account.account_kind as AccountType;
  }
  if (account.type === "cartao" || account.account_icon === "card") {
    return AccountType.DEBIT_CARD;
  }
  if (["mpesa", "emola", "mkesh", "carteira_movel"].includes(account.type)) {
    return AccountType.MOBILE_WALLET;
  }
  if (account.type === "poupanca") return AccountType.SAVINGS;
  if (account.type === "prazo") return AccountType.TERM_DEPOSIT;
  if (account.type === "salario") return AccountType.SALARY;
  if (account.type === "dinheiro") return AccountType.CASH;
  if (["corrente", "banco"].includes(account.type)) return AccountType.CHECKING;
  return AccountType.OTHER;
}

export function isDebitCard(
  account: Pick<DomainAccountLike, "type" | "account_icon" | "account_kind">,
): boolean {
  return inferAccountType(account) === AccountType.DEBIT_CARD;
}

export function isCreditCard(
  account: Pick<DomainAccountLike, "type" | "account_icon" | "account_kind">,
): boolean {
  return inferAccountType(account) === AccountType.CREDIT_CARD;
}

export function isCardDomainAccount(
  account: Pick<DomainAccountLike, "type" | "account_icon" | "account_kind">,
): boolean {
  const kind = inferAccountType(account);
  return kind === AccountType.DEBIT_CARD || kind === AccountType.CREDIT_CARD;
}

export function isRealBalanceAccount(
  account: Pick<DomainAccountLike, "type" | "account_icon" | "account_kind" | "deleted_at">,
): boolean {
  return isActiveRecord(account) && !isCardDomainAccount(account);
}

export function resolveEffectiveAccountId(
  accountId: string | null | undefined,
  accounts: readonly DomainAccountLike[],
): string | null {
  if (!accountId) return null;
  const account = accounts.find((a) => a.id === accountId && isActiveRecord(a));
  if (!account) return accountId;
  if (isDebitCard(account) && account.linked_account_id) {
    return account.linked_account_id;
  }
  return account.id;
}

export function normalizeTransactionType(rawType: string): TransactionType {
  if (rawType === TransactionType.INCOME) return TransactionType.INCOME;
  if (rawType === TransactionType.EXPENSE) return TransactionType.EXPENSE;
  if (rawType === TransactionType.OPENING_BALANCE) return TransactionType.OPENING_BALANCE;
  if (
    rawType === TransactionType.TRANSFER ||
    rawType === "transfer_in" ||
    rawType === "transfer_out"
  ) {
    return TransactionType.TRANSFER;
  }
  return TransactionType.EXPENSE;
}

export function isCategoryCompatibleWithType(
  categoryKind: string,
  txType: TransactionType,
): boolean {
  if (txType === TransactionType.INCOME) return categoryKind === "income";
  if (txType === TransactionType.EXPENSE) return categoryKind === "expense";
  // Transfers and opening balances should not carry income/expense categories
  return false;
}

export interface FinancialSnapshot {
  activeAccounts: DomainAccountLike[];
  regularAccountIds: Set<string>;
  /** Single source of truth for balances. Debit cards mirror their linked account balance. */
  accountBalances: Map<string, number>;
  /** Sum of ONLY real active accounts (never debit card + linked account, never credit limits). */
  totalAvailableBalance: number;
  /** Sum of active credit card current statements (liabilities). */
  totalCreditStatements: number;
  /** Sum of active credit card limits. */
  totalCreditLimit: number;
  /** Available liquidity minus credit card statements. */
  netWorth: number;
  /** Debit cards that have no linked_account_id yet (legacy migrated records). */
  unlinkedDebitCardIds: string[];
}

export function computeFinancialSnapshot(
  accounts: readonly DomainAccountLike[],
  transactions: readonly DomainTransactionLike[],
  payments: readonly DomainLoanPaymentLike[] = [],
): FinancialSnapshot {
  const activeAccounts = accounts.filter(isActiveRecord);
  const regularAccounts = activeAccounts.filter((a) => !isCardDomainAccount(a));
  const regularAccountIds = new Set(regularAccounts.map((a) => a.id));
  const balances = new Map<string, number>();

  for (const a of regularAccounts) {
    balances.set(a.id, num(a.initial_balance));
  }

  for (const t of transactions) {
    if (!isActiveRecord(t) || t.confirmed === false || !t.account_id) continue;
    const targetId = resolveEffectiveAccountId(t.account_id, activeAccounts);
    if (!targetId || !regularAccountIds.has(targetId)) continue;
    const amt = num(t.amount);
    const sign =
      t.type === TransactionType.INCOME ||
      t.type === TransactionType.OPENING_BALANCE ||
      t.type === "transfer_in"
        ? 1
        : -1;
    balances.set(targetId, (balances.get(targetId) ?? 0) + sign * amt);
  }

  for (const p of payments) {
    if (!p.account_id) continue;
    const targetId = resolveEffectiveAccountId(p.account_id, activeAccounts);
    if (!targetId || !regularAccountIds.has(targetId)) continue;
    balances.set(targetId, (balances.get(targetId) ?? 0) + num(p.amount));
  }

  let totalAvailableBalance = 0;
  for (const a of regularAccounts) {
    totalAvailableBalance += balances.get(a.id) ?? 0;
  }

  let totalCreditStatements = 0;
  let totalCreditLimit = 0;
  const unlinkedDebitCardIds: string[] = [];

  for (const card of activeAccounts) {
    if (isDebitCard(card)) {
      if (card.linked_account_id && balances.has(card.linked_account_id)) {
        // Mirror linked account balance (NOT added to totalAvailableBalance)
        balances.set(card.id, balances.get(card.linked_account_id) ?? 0);
      } else {
        unlinkedDebitCardIds.push(card.id);
        // Legacy fallback only for unlinked old card records: keep own balance visible without breaking old data
        const legacyBalance = num(card.initial_balance);
        balances.set(card.id, legacyBalance);
      }
    } else if (isCreditCard(card)) {
      const limit = Math.max(0, num(card.credit_limit));
      const statement = Math.max(0, num(card.current_statement));
      totalCreditLimit += limit;
      totalCreditStatements += statement;
      // Display remaining credit limit for card UI; never summed into totalAvailableBalance
      balances.set(card.id, Math.max(0, limit - statement));
    }
  }

  return {
    activeAccounts,
    regularAccountIds,
    accountBalances: balances,
    totalAvailableBalance,
    totalCreditStatements,
    totalCreditLimit,
    netWorth: totalAvailableBalance - totalCreditStatements,
    unlinkedDebitCardIds,
  };
}

export interface AccountValidationInput {
  id?: string | undefined;
  name: string;
  institution: string;
  accountType: AccountType;
  initialBalance: number;
  linkedAccountId?: string | null | undefined;
  creditLimit?: number | undefined;
  currentStatement?: number | undefined;
  closingDay?: number | null | undefined;
  dueDay?: number | null | undefined;
}

export function validateAccountInput(
  input: AccountValidationInput,
  existingAccounts: readonly DomainAccountLike[],
): { ok: true } | { ok: false; error: string } {
  if (!input.name.trim()) {
    return {
      ok: false,
      error: isCardDomainAccount({ type: "", account_icon: "", account_kind: input.accountType })
        ? "Indique o nome do cartão."
        : "Indique o nome da conta.",
    };
  }

  if (!isValidInstitutionAccountType(input.institution, input.accountType)) {
    const inst = findInstitutionById(input.institution);
    return {
      ok: false,
      error: `O tipo "${ACCOUNT_TYPE_LABELS[input.accountType]}" não é válido para ${inst.name}.`,
    };
  }

  if (input.accountType === AccountType.DEBIT_CARD) {
    if (!input.linkedAccountId) {
      return {
        ok: false,
        error: "Selecione a conta bancária vinculada a este cartão de débito.",
      };
    }
    if (input.id && input.linkedAccountId === input.id) {
      return { ok: false, error: "Um cartão não pode vincular-se a si próprio." };
    }
    const target = existingAccounts.find(
      (a) => a.id === input.linkedAccountId && isActiveRecord(a),
    );
    if (!target || isCardDomainAccount(target)) {
      return {
        ok: false,
        error: "A conta vinculada deve ser uma conta ativa (não um cartão).",
      };
    }
  }

  if (input.accountType === AccountType.CREDIT_CARD) {
    if (!Number.isFinite(input.creditLimit ?? 0) || (input.creditLimit ?? 0) < 0) {
      return { ok: false, error: "O limite de crédito não pode ser negativo." };
    }
    if (!Number.isFinite(input.currentStatement ?? 0) || (input.currentStatement ?? 0) < 0) {
      return { ok: false, error: "A fatura atual não pode ser negativa." };
    }
    if (
      input.closingDay != null &&
      (!Number.isInteger(input.closingDay) || input.closingDay < 1 || input.closingDay > 31)
    ) {
      return { ok: false, error: "O dia de fecho deve estar entre 1 e 31." };
    }
    if (
      input.dueDay != null &&
      (!Number.isInteger(input.dueDay) || input.dueDay < 1 || input.dueDay > 31)
    ) {
      return { ok: false, error: "O dia de vencimento deve estar entre 1 e 31." };
    }
  }

  if (!Number.isFinite(input.initialBalance)) {
    return { ok: false, error: "Indique um saldo inicial válido." };
  }

  return { ok: true };
}

export interface TransactionValidationInput {
  type: TransactionType;
  amount: number;
  accountId: string | null;
  categoryId: string | null;
  toAccountId?: string | null;
}

export function validateTransactionInput(
  input: TransactionValidationInput,
  categories: readonly { id: string; kind: string }[],
  accounts: readonly DomainAccountLike[],
):
  | { ok: true; effectiveAccountId: string | null; effectiveToAccountId: string | null }
  | { ok: false; error: string } {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return { ok: false, error: "O valor deve ser superior a zero." };
  }

  const effectiveAccountId = resolveEffectiveAccountId(input.accountId, accounts);
  const effectiveToAccountId = resolveEffectiveAccountId(input.toAccountId, accounts);

  if (input.type === TransactionType.TRANSFER) {
    if (!effectiveAccountId || !effectiveToAccountId) {
      return { ok: false, error: "Escolha a conta de origem e a conta de destino." };
    }
    if (effectiveAccountId === effectiveToAccountId) {
      return { ok: false, error: "Escolha duas contas diferentes (origem e destino)." };
    }
    const from = accounts.find((a) => a.id === effectiveAccountId && isActiveRecord(a));
    const to = accounts.find((a) => a.id === effectiveToAccountId && isActiveRecord(a));
    if (!from || !to) {
      return { ok: false, error: "Uma das contas selecionadas não existe ou foi eliminada." };
    }
    return { ok: true, effectiveAccountId, effectiveToAccountId };
  }

  if (input.accountId) {
    const account = accounts.find((a) => a.id === input.accountId && isActiveRecord(a));
    if (!account) {
      return { ok: false, error: "A conta selecionada não existe ou foi eliminada." };
    }
  }

  if (input.categoryId) {
    const category = categories.find((c) => c.id === input.categoryId);
    if (!category) {
      return { ok: false, error: "A categoria selecionada não existe." };
    }
    if (!isCategoryCompatibleWithType(category.kind, input.type)) {
      return {
        ok: false,
        error:
          input.type === TransactionType.EXPENSE
            ? "Não pode usar uma categoria de entrada numa despesa."
            : input.type === TransactionType.INCOME
              ? "Não pode usar uma categoria de despesa numa entrada."
              : "Este tipo de movimento não aceita categoria de receita ou despesa.",
      };
    }
  }

  return { ok: true, effectiveAccountId, effectiveToAccountId: null };
}
