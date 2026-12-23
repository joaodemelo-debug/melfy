import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { num, todayISO } from "./format";
import {
  formatAuthAccessError,
  isJwtIssuedInFutureError,
  runWithJwtClockRetry,
} from "./auth-errors";
import {
  AccountType,
  TransactionType,
  computeFinancialSnapshot,
  inferAccountType,
  isActiveRecord,
} from "./financial-domain";
import {
  createTransferUseCase,
  deleteAccountUseCase,
  deleteTransactionUseCase,
  isMissingSchemaColumnError,
  saveAccountUseCase,
  saveTransactionUseCase,
  type FinancialClient,
} from "./financial-service";
import {
  effectivePlan,
  hasFeature,
  hasSubscriptionAccess,
  ACCOUNT_LIMIT,
  type Feature,
  type PlanId,
} from "./plans";
import {
  NATIVE_ACCOUNT,
  findMissingNativeCategories,
  partitionAccountsForClear,
  partitionCategoriesForClear,
} from "./native-data";

export type Category = Database["public"]["Tables"]["categories"]["Row"];
export type Transaction = Database["public"]["Tables"]["transactions"]["Row"] & {
  deleted_at?: string | null;
};
export type Loan = Database["public"]["Tables"]["loans"]["Row"];
export type LoanPayment = Database["public"]["Tables"]["loan_payments"]["Row"];
export type Budget = Database["public"]["Tables"]["budgets"]["Row"];
export type BudgetCategory = Database["public"]["Tables"]["budget_categories"]["Row"];
export type Account = Database["public"]["Tables"]["accounts"]["Row"] & {
  account_kind?: string | null;
  linked_account_id?: string | null;
  credit_limit?: number | null;
  current_statement?: number | null;
  closing_day?: number | null;
  due_day?: number | null;
  deleted_at?: string | null;
};
export type HouseholdBill = Database["public"]["Tables"]["household_bills"]["Row"];
export type Subscription = Database["public"]["Tables"]["subscriptions"]["Row"];
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

function asFinancialClient(): FinancialClient {
  return supabase as unknown as FinancialClient;
}

export { computeFinancialSnapshot };

async function uid(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Sessão expirada. Inicie sessão novamente.");
  return data.user.id;
}

export function useCurrentUser() {
  return useQuery({
    queryKey: ["current-user"],
    queryFn: async () => (await supabase.auth.getUser()).data.user,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: async (): Promise<Category[]> => {
      const { data, error } = await supabase.from("categories").select("*").order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useTransactions() {
  return useQuery({
    queryKey: ["transactions"],
    queryFn: async (): Promise<Transaction[]> => {
      const client = asFinancialClient();
      const baseQuery = () => client.from("transactions").select("*");
      let { data, error } = await baseQuery().is("deleted_at", null);
      if (error && isMissingSchemaColumnError(error)) {
        const fallback = await baseQuery();
        data = fallback.data;
        error = fallback.error;
      }
      if (error) throw new Error(error.message || "Não foi possível carregar as movimentações.");
      const rows = ((data as Transaction[] | null) ?? []).filter(isActiveRecord);
      rows.sort((a, b) => {
        if (a.tx_date !== b.tx_date) return a.tx_date < b.tx_date ? 1 : -1;
        return a.created_at < b.created_at ? 1 : -1;
      });
      return rows;
    },
  });
}

export function useLoanPayments() {
  return useQuery({
    queryKey: ["loan_payments"],
    queryFn: async (): Promise<LoanPayment[]> => {
      const { data, error } = await supabase
        .from("loan_payments")
        .select("*")
        .order("paid_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useLoans() {
  return useQuery({
    queryKey: ["loans"],
    queryFn: async (): Promise<Loan[]> => {
      const { data, error } = await supabase
        .from("loans")
        .select("*")
        .order("loan_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useBudgets() {
  return useQuery({
    queryKey: ["budgets"],
    queryFn: async (): Promise<Budget[]> => {
      const { data, error } = await supabase.from("budgets").select("*").order("month");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useBudgetCategories() {
  return useQuery({
    queryKey: ["budget_categories"],
    queryFn: async (): Promise<BudgetCategory[]> => {
      const { data, error } = await supabase.from("budget_categories").select("*");
      if (error) throw error;
      return data ?? [];
    },
  });
}

function useInvalidateAll() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries();
  };
}

type TxInput = {
  id?: string | undefined;
  type:
    | "income"
    | "expense"
    | "opening_balance"
    | TransactionType.INCOME
    | TransactionType.EXPENSE
    | TransactionType.OPENING_BALANCE;
  description: string;
  amount: number;
  tx_date: string;
  category_id: string | null;
  method: string | null;
  notes: string | null;
  account_id?: string | null;
  image_path?: string | null;
  confirmed?: boolean;
};

async function readAccountsForValidation(
  qc: ReturnType<typeof useQueryClient>,
): Promise<Account[]> {
  const cached = qc.getQueryData<Account[]>(["accounts"]);
  if (cached) return cached.filter(isActiveRecord);
  const { data } = await asFinancialClient().from("accounts").select("*");
  return ((data as Account[] | null) ?? []).filter(isActiveRecord);
}

async function readCategoriesForValidation(
  qc: ReturnType<typeof useQueryClient>,
): Promise<Category[]> {
  const cached = qc.getQueryData<Category[]>(["categories"]);
  if (cached) return cached;
  const { data } = await supabase.from("categories").select("*");
  return data ?? [];
}

export function useSaveTransaction() {
  const qc = useQueryClient();
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (input: TxInput) => {
      const user_id = await uid();
      const [categories, accounts] = await Promise.all([
        readCategoriesForValidation(qc),
        readAccountsForValidation(qc),
      ]);
      const normalizedType =
        input.type === "income"
          ? TransactionType.INCOME
          : input.type === "opening_balance"
            ? TransactionType.OPENING_BALANCE
            : TransactionType.EXPENSE;
      await saveTransactionUseCase(
        asFinancialClient(),
        user_id,
        {
          id: input.id,
          type: normalizedType,
          description: input.description,
          amount: input.amount,
          tx_date: input.tx_date,
          category_id: input.category_id,
          method: input.method,
          notes: input.notes,
          account_id: input.account_id,
          image_path: input.image_path,
          confirmed: input.confirmed,
        },
        categories,
        accounts,
      );
    },
    onSuccess: invalidate,
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const user_id = await uid();
      return deleteTransactionUseCase(asFinancialClient(), user_id, id);
    },
    onSuccess: (deletedIds) => {
      const removed = new Set(deletedIds);
      qc.setQueryData<Transaction[]>(["transactions"], (prev) =>
        prev ? prev.filter((t) => !removed.has(t.id) && isActiveRecord(t)) : prev,
      );
      void qc.invalidateQueries();
    },
  });
}

export function useDeleteRow(
  table: "transactions" | "categories" | "accounts" | "household_bills" | "loans",
) {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from(table).delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteLoanPayment() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("loan_payments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useSaveCategory() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (input: {
      id?: string | undefined;
      name: string;
      kind: "income" | "expense";
    }): Promise<string> => {
      const user_id = await uid();
      if (input.id) {
        const { error } = await supabase
          .from("categories")
          .update({ name: input.name, kind: input.kind })
          .eq("id", input.id);
        if (error) throw error;
        return input.id;
      }
      const { data, error } = await supabase
        .from("categories")
        .insert({ name: input.name, kind: input.kind, user_id })
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: invalidate,
  });
}

export function useRestoreNativeCategories() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (): Promise<number> => {
      const user_id = await uid();
      const { data: existing, error: readError } = await supabase
        .from("categories")
        .select("name,kind")
        .eq("user_id", user_id);
      if (readError) throw new Error(readError.message);

      const missing = findMissingNativeCategories(existing ?? []);
      if (missing.length === 0) return 0;

      const { error: insertError } = await supabase.from("categories").insert(
        missing.map((seed) => ({
          user_id,
          name: seed.name,
          kind: seed.kind,
          is_demo: false,
        })),
      );
      if (insertError) throw new Error(insertError.message);
      return missing.length;
    },
    onSuccess: invalidate,
  });
}

export function useSaveBudget() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (input: { month: string; total_amount: number }) => {
      const user_id = await uid();
      const { error } = await supabase
        .from("budgets")
        .upsert({ ...input, user_id }, { onConflict: "user_id,month" });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useSaveBudgetCategory() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (input: { budget_id: string; category_id: string; limit_amount: number }) => {
      const user_id = await uid();
      const { error } = await supabase
        .from("budget_categories")
        .upsert({ ...input, user_id }, { onConflict: "budget_id,category_id" });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteBudgetCategory() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("budget_categories").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useClearUserData() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const user_id = await uid();

      const [
        { data: txPhotos },
        { data: loanPhotos },
        { data: existingCategories, error: catReadError },
        { data: existingAccounts, error: accReadError },
      ] = await Promise.all([
        supabase.from("transactions").select("image_path").eq("user_id", user_id),
        supabase.from("loan_payments").select("image_path").eq("user_id", user_id),
        supabase.from("categories").select("id,name,kind").eq("user_id", user_id),
        supabase.from("accounts").select("id,name").eq("user_id", user_id),
      ]);

      if (catReadError) throw new Error(catReadError.message);
      if (accReadError) throw new Error(accReadError.message);

      const activityTables = [
        "loan_payments",
        "loans",
        "transactions",
        "personal_advances",
        "budget_categories",
        "budgets",
        "household_bills",
        "savings_goals",
      ] as const;

      for (const table of activityTables) {
        const { error } = await supabase.from(table).delete().eq("user_id", user_id);
        if (error) throw new Error(error.message);
      }

      const { deleteIds: customAccountIds, nativeAccount } = partitionAccountsForClear(
        existingAccounts ?? [],
      );
      if (customAccountIds.length > 0) {
        const { error } = await supabase
          .from("accounts")
          .delete()
          .eq("user_id", user_id)
          .in("id", customAccountIds);
        if (error) throw new Error(error.message);
      }

      if (nativeAccount) {
        const { error } = await supabase
          .from("accounts")
          .update({ initial_balance: 0, is_demo: false })
          .eq("id", nativeAccount.id)
          .eq("user_id", user_id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from("accounts").insert({
          user_id,
          name: NATIVE_ACCOUNT.name,
          type: NATIVE_ACCOUNT.type,
          initial_balance: NATIVE_ACCOUNT.initial_balance,
          is_savings: NATIVE_ACCOUNT.is_savings,
          is_demo: false,
        });
        if (error) throw new Error(error.message);
      }

      const { deleteIds: customCategoryIds, missingSeeds } = partitionCategoriesForClear(
        existingCategories ?? [],
      );
      if (customCategoryIds.length > 0) {
        const { error } = await supabase
          .from("categories")
          .delete()
          .eq("user_id", user_id)
          .in("id", customCategoryIds);
        if (error) throw new Error(error.message);
      }

      if (missingSeeds.length > 0) {
        const { error } = await supabase.from("categories").insert(
          missingSeeds.map((seed) => ({
            user_id,
            name: seed.name,
            kind: seed.kind,
            is_demo: false,
          })),
        );
        if (error) throw new Error(error.message);
      }

      const paths = [...(txPhotos ?? []), ...(loanPhotos ?? [])]
        .map((row) => row.image_path)
        .filter(
          (path): path is string =>
            typeof path === "string" && path.length > 0 && !path.includes("/subscriptions/"),
        );

      if (paths.length > 0) {
        try {
          await supabase.storage.from("receipts").remove(paths);
        } catch {
          // Non-fatal if storage objects are already missing
        }
      }
    },
    onSuccess: async () => {
      await qc.invalidateQueries();
    },
  });
}

/* ---------- derived helpers ---------- */

function stripId<T extends { id?: string | undefined }>(input: T): Omit<T, "id"> {
  const { id: _id, ...rest } = input;
  return rest;
}

/* ---------- accounts, household bills, plans ---------- */

function listQuery<T>(key: string, table: "accounts" | "household_bills") {
  return {
    queryKey: [key],
    queryFn: async (): Promise<T[]> => {
      const { data, error } = await supabase.from(table).select("*").order("created_at");
      if (error) throw error;
      return (data ?? []) as T[];
    },
  };
}

export function useAccounts() {
  return useQuery({
    queryKey: ["accounts"],
    queryFn: async (): Promise<Account[]> => {
      const client = asFinancialClient();
      let { data, error } = await client.from("accounts").select("*").is("deleted_at", null);
      if (error && isMissingSchemaColumnError(error)) {
        const fallback = await client.from("accounts").select("*");
        data = fallback.data;
        error = fallback.error;
      }
      if (error) throw new Error(error.message || "Não foi possível carregar as contas.");
      const rows = ((data as Account[] | null) ?? []).filter(isActiveRecord);
      rows.sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0));
      return rows;
    },
  });
}
export const useHouseholdBills = () =>
  useQuery(listQuery<HouseholdBill>("household_bills", "household_bills"));

export const ACCOUNT_TYPES: Record<string, { label: string; emoji: string }> = {
  mpesa: { label: "M-Pesa", emoji: "📲" },
  emola: { label: "e-Mola", emoji: "📱" },
  mkesh: { label: "mKesh", emoji: "📳" },
  banco: { label: "Banco", emoji: "🏦" },
  dinheiro: { label: "Dinheiro", emoji: "💵" },
  outra: { label: "Outra", emoji: "👛" },
};

export function useSaveAccount() {
  const qc = useQueryClient();
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (input: {
      id?: string | undefined;
      name: string;
      type: string;
      initial_balance: number;
      is_savings: boolean;
      institution?: string;
      account_number?: string | null;
      account_color?: string;
      account_icon?: string;
      account_kind?: AccountType;
      linked_account_id?: string | null;
      credit_limit?: number;
      current_statement?: number;
      closing_day?: number | null;
      due_day?: number | null;
    }) => {
      const user_id = await uid();
      const existingAccounts = await readAccountsForValidation(qc);
      const accountType =
        input.account_kind ??
        inferAccountType({
          type: input.type,
          account_icon: input.account_icon ?? "",
          account_kind: null,
        });
      await saveAccountUseCase(
        asFinancialClient(),
        user_id,
        {
          id: input.id,
          name: input.name,
          institution: input.institution ?? "other",
          accountType,
          initialBalance: input.initial_balance,
          isSavings: input.is_savings,
          accountNumber: input.account_number,
          accountColor: input.account_color,
          accountIcon: input.account_icon,
          linkedAccountId: input.linked_account_id,
          creditLimit: input.credit_limit,
          currentStatement: input.current_statement,
          closingDay: input.closing_day,
          dueDay: input.due_day,
        },
        existingAccounts,
      );
    },
    onSuccess: invalidate,
  });
}

export function useDeleteAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (accountId: string) => {
      const user_id = await uid();
      const existingAccounts = await readAccountsForValidation(qc);
      await deleteAccountUseCase(asFinancialClient(), user_id, accountId, existingAccounts);
      return accountId;
    },
    onSuccess: (deletedId) => {
      qc.setQueryData<Account[]>(["accounts"], (prev) =>
        prev ? prev.filter((a) => a.id !== deletedId && isActiveRecord(a)) : prev,
      );
      void qc.invalidateQueries();
    },
  });
}

export function useTransfer() {
  const qc = useQueryClient();
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (input: {
      from: string;
      to: string;
      amount: number;
      date: string;
      description: string;
    }) => {
      const user_id = await uid();
      const existingAccounts = await readAccountsForValidation(qc);
      await createTransferUseCase(asFinancialClient(), user_id, input, existingAccounts);
    },
    onSuccess: invalidate,
  });
}

/**
 * Saldo por conta (single source of truth).
 * Cartões de débito espelham a conta vinculada e nunca são duplicados no total.
 */
export function accountBalances(accounts: Account[], txs: Transaction[], payments: LoanPayment[]) {
  return computeFinancialSnapshot(accounts, txs, payments).accountBalances;
}

export function useSaveBill() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (input: {
      id?: string | undefined;
      name: string;
      emoji: string;
      amount: number;
      due_day: number;
      member: string | null;
      last_paid_month?: string | null;
      active?: boolean;
    }) => {
      const user_id = await uid();
      if (input.id) {
        const { id, ...rest } = input;
        const { error } = await supabase.from("household_bills").update(rest).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("household_bills")
          .insert({ ...stripId(input), user_id });
        if (error) throw error;
      }
    },
    onSuccess: invalidate,
  });
}

/* ---------- receipts (photos) ---------- */

export async function uploadReceipt(file: File): Promise<string> {
  const user_id = await uid();
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${user_id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from("receipts")
    .upload(path, file, { contentType: file.type });
  if (error) throw error;
  return path;
}

export function useReceiptUrl(path: string | null | undefined) {
  return useQuery({
    queryKey: ["receipt", path],
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("receipts").createSignedUrl(path!, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}

/* ---------- profile photo (avatar) ---------- */

const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
const AVATAR_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export function useProfilePhotoUrl(
  user: { user_metadata?: Record<string, unknown> } | null | undefined,
): string | null {
  const meta = user?.user_metadata ?? {};
  const avatarPath =
    typeof meta["avatar_path"] === "string" && meta["avatar_path"].length > 0
      ? meta["avatar_path"]
      : null;
  const fallbackRaw =
    typeof meta["avatar_url"] === "string"
      ? meta["avatar_url"]
      : typeof meta["picture"] === "string"
        ? meta["picture"]
        : null;
  const fallbackUrl =
    fallbackRaw && (fallbackRaw.startsWith("https://") || fallbackRaw.startsWith("http://"))
      ? fallbackRaw
      : null;

  const signed = useQuery({
    queryKey: ["avatar", avatarPath],
    enabled: !!avatarPath,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("receipts")
        .createSignedUrl(avatarPath!, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });

  if (avatarPath) return signed.data ?? null;
  return fallbackUrl;
}

export function useUploadProfilePhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      if (!AVATAR_MIME_TYPES.has(file.type)) {
        throw new Error("Escolha uma imagem JPG, PNG, WebP ou GIF.");
      }
      if (file.size > AVATAR_MAX_BYTES) {
        throw new Error("A foto de perfil deve ter no máximo 5 MB.");
      }
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user) throw new Error("Sessão expirada. Inicie sessão novamente.");

      const previousPath =
        typeof user.user_metadata?.["avatar_path"] === "string"
          ? user.user_metadata["avatar_path"]
          : null;

      const ext =
        (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `${user.id}/avatar/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("receipts")
        .upload(path, file, { contentType: file.type });
      if (uploadError) throw uploadError;

      const { error: updateError } = await supabase.auth.updateUser({
        data: { avatar_path: path },
      });
      if (updateError) {
        try {
          await supabase.storage.from("receipts").remove([path]);
        } catch {
          // ignore cleanup failure
        }
        throw updateError;
      }

      if (previousPath && previousPath !== path && previousPath.startsWith(`${user.id}/avatar/`)) {
        try {
          await supabase.storage.from("receipts").remove([previousPath]);
        } catch {
          // ignore old avatar cleanup failure
        }
      }

      return path;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["current-user"] });
      await qc.invalidateQueries({ queryKey: ["avatar"] });
    },
  });
}

export function useRemoveProfilePhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user) throw new Error("Sessão expirada. Inicie sessão novamente.");

      const previousPath =
        typeof user.user_metadata?.["avatar_path"] === "string"
          ? user.user_metadata["avatar_path"]
          : null;

      const { error } = await supabase.auth.updateUser({
        data: { avatar_path: null },
      });
      if (error) throw error;

      if (previousPath && previousPath.startsWith(`${user.id}/avatar/`)) {
        try {
          await supabase.storage.from("receipts").remove([previousPath]);
        } catch {
          // ignore storage cleanup failure
        }
      }
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["current-user"] });
      await qc.invalidateQueries({ queryKey: ["avatar"] });
    },
  });
}

/* ---------- plan & roles ---------- */

export function useIsAdmin() {
  return useQuery({
    queryKey: ["is-admin"],
    queryFn: async () => {
      const user_id = await uid();
      const { data, error } = await runWithJwtClockRetry(() =>
        supabase.rpc("has_role", { _user_id: user_id, _role: "admin" }),
      );
      if (error) throw new Error(formatAuthAccessError(error));
      return data === true;
    },
    retry: (failureCount, error) => failureCount < 2 && isJwtIssuedInFutureError(error),
    retryDelay: 2000,
  });
}

export function usePlan() {
  const admin = useIsAdmin();
  const sub = useQuery({
    queryKey: ["my-subscription"],
    queryFn: async () => {
      const user_id = await uid();
      const { data, error } = await runWithJwtClockRetry(() =>
        supabase.from("subscriptions").select("*").eq("user_id", user_id).maybeSingle(),
      );
      if (error) throw new Error(formatAuthAccessError(error));
      return data;
    },
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
    retry: (failureCount, error) => failureCount < 2 && isJwtIssuedInFutureError(error),
    retryDelay: 2000,
  });
  const isAdmin = admin.data === true;
  const today = todayISO();
  const hasAccess = isAdmin || hasSubscriptionAccess(sub.data, today);
  const plan: PlanId = isAdmin ? "avancado" : effectivePlan(sub.data, today);
  const accessError = sub.error ?? admin.error ?? null;
  const hasUnresolvedError =
    (sub.isError && sub.data === undefined) || (admin.isError && admin.data === undefined);
  return {
    plan,
    subscription: sub.data,
    isAdmin,
    hasAccess,
    can: (f: Feature) => hasFeature(plan, f),
    accountLimit: ACCOUNT_LIMIT[plan],
    isLoading: sub.isLoading || admin.isLoading,
    isError: hasUnresolvedError,
    error: accessError,
    isJwtClockSkew: isJwtIssuedInFutureError(accessError),
    retryAccess: async () => {
      await Promise.all([admin.refetch(), sub.refetch()]);
    },
  };
}

export function useAdminUsers() {
  return useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const [{ data: profiles, error: e1 }, { data: subs, error: e2 }] = await Promise.all([
        runWithJwtClockRetry(() =>
          supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        ),
        runWithJwtClockRetry(() => supabase.from("subscriptions").select("*")),
      ]);
      if (e1) throw new Error(formatAuthAccessError(e1));
      if (e2) throw new Error(formatAuthAccessError(e2));
      const byUser = new Map((subs ?? []).map((s) => [s.user_id, s] as const));
      return (profiles ?? []).map((p) => ({ profile: p, sub: byUser.get(p.id) ?? null }));
    },
  });
}

export function useUpdateSubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      user_id: string;
      plan: string;
      status: string;
      expires_at: string | null;
    }) => {
      const { error } = await runWithJwtClockRetry(() =>
        supabase
          .from("subscriptions")
          .upsert({ ...input, updated_at: new Date().toISOString() }, { onConflict: "user_id" }),
      );
      if (error) throw new Error(formatAuthAccessError(error));
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      void qc.invalidateQueries({ queryKey: ["my-subscription"] });
    },
  });
}

export function useActivateFreePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const user_id = await uid();
      const { error: rpcError } = await runWithJwtClockRetry(() =>
        supabase.rpc("activate_free_plan"),
      );
      if (!rpcError) return;

      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (token) {
        const res = await fetch("/api/subscriptions/activate-free", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) return;
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        if (res.status === 401 || res.status === 403) {
          throw new Error(
            body?.error
              ? formatAuthAccessError(body.error)
              : "Não foi possível ativar o plano gratuito.",
          );
        }
      }

      if (isJwtIssuedInFutureError(rpcError)) {
        throw new Error(formatAuthAccessError(rpcError));
      }

      const { error: upsertError } = await supabase.from("subscriptions").upsert(
        {
          user_id,
          plan: "pessoal",
          status: "active",
          expires_at: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
      if (upsertError) {
        throw new Error(formatAuthAccessError(rpcError ?? upsertError));
      }
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["my-subscription"] });
      await qc.invalidateQueries();
    },
  });
}
