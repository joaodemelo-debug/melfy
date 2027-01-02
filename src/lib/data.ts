import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { num, todayISO } from "./format";
import { normalizeAccountWithPreset } from "./accounts";
import {
  effectivePlan,
  hasFeature,
  hasSubscriptionAccess,
  ACCOUNT_LIMIT,
  type Feature,
  type PlanId,
} from "./plans";
import { computeSubscriptionPeriod, todayMaputoISO, type BillingCycle } from "./subscription-agent";
import {
  NATIVE_ACCOUNT,
  findMissingNativeCategories,
  partitionAccountsForClear,
  partitionCategoriesForClear,
} from "./native-data";

export type Category = Database["public"]["Tables"]["categories"]["Row"];
export type Transaction = Database["public"]["Tables"]["transactions"]["Row"];
export type Loan = Database["public"]["Tables"]["loans"]["Row"];
export type LoanPayment = Database["public"]["Tables"]["loan_payments"]["Row"];
export type Budget = Database["public"]["Tables"]["budgets"]["Row"];
export type BudgetCategory = Database["public"]["Tables"]["budget_categories"]["Row"];
export type Account = Database["public"]["Tables"]["accounts"]["Row"];
export type HouseholdBill = Database["public"]["Tables"]["household_bills"]["Row"];
export type Subscription = Database["public"]["Tables"]["subscriptions"]["Row"];
export type SubscriptionAgentLog = Database["public"]["Tables"]["subscription_agent_logs"]["Row"];
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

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
      const { data, error } = await supabase
        .from("transactions")
        .select("*")
        .order("tx_date", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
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
  type: "income" | "expense";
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

export function useSaveTransaction() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (input: TxInput) => {
      const user_id = await uid();
      if (input.id) {
        const { id, ...rest } = input;
        const { error } = await supabase.from("transactions").update(rest).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("transactions")
          .insert({ ...stripId(input), user_id });
        if (error) throw error;
      }
    },
    onSuccess: invalidate,
  });
}

export function useDeleteTransaction() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data: tx, error: readError } = await supabase
        .from("transactions")
        .select("transfer_group")
        .eq("id", id)
        .single();
      if (readError) throw readError;
      let query = supabase.from("transactions").delete();
      if (tx.transfer_group) query = query.eq("transfer_group", tx.transfer_group);
      else query = query.eq("id", id);
      const { error } = await query;
      if (error) throw error;
    },
    onSuccess: invalidate,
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

export const useAccounts = () => useQuery(listQuery<Account>("accounts", "accounts"));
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
    }) => {
      const user_id = await uid();
      const normalized = normalizeAccountWithPreset({
        institution: input.institution,
        type: input.type,
        account_icon: input.account_icon,
      });
      const payload = {
        ...input,
        type: normalized.type,
        account_icon: normalized.account_icon,
      };
      if (payload.id) {
        const { id, ...rest } = payload;
        const { error } = await supabase.from("accounts").update(rest).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("accounts").insert({ ...stripId(payload), user_id });
        if (error) throw error;
      }
    },
    onSuccess: invalidate,
  });
}

export function useTransfer() {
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
      const group = crypto.randomUUID();
      const base = {
        user_id,
        amount: input.amount,
        tx_date: input.date,
        description: input.description,
        transfer_group: group,
      };
      const { error } = await supabase.from("transactions").insert([
        { ...base, type: "transfer_out", account_id: input.from },
        { ...base, type: "transfer_in", account_id: input.to },
      ]);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

/** Saldo por conta: saldo inicial + movimentos confirmados e recebimentos históricos registados. */
export function accountBalances(accounts: Account[], txs: Transaction[], payments: LoanPayment[]) {
  const map = new Map<string, number>(accounts.map((a) => [a.id, num(a.initial_balance)]));
  for (const t of txs) {
    if (!t.account_id || !map.has(t.account_id) || !t.confirmed) continue;
    const sign = t.type === "income" || t.type === "transfer_in" ? 1 : -1;
    map.set(t.account_id, (map.get(t.account_id) ?? 0) + sign * num(t.amount));
  }
  for (const p of payments) {
    if (p.account_id && map.has(p.account_id))
      map.set(p.account_id, (map.get(p.account_id) ?? 0) + num(p.amount));
  }
  return map;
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
      const { data } = await supabase.rpc("has_role", { _user_id: user_id, _role: "admin" });
      return data === true;
    },
  });
}

// One shared realtime channel for every component that reads the plan: opening a second
// channel with the same name throws after subscribe() and takes the whole page down.
const subscriptionSyncListeners = new Set<() => void>();
let subscriptionSyncChannel: ReturnType<typeof supabase.channel> | null = null;

export function useSubscriptionRealtimeSync(enabled = true) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!enabled || typeof supabase.channel !== "function") return;
    const listener = () => {
      void qc.invalidateQueries({ queryKey: ["my-subscription"] });
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      void qc.invalidateQueries({ queryKey: ["subscription-agent-logs"] });
    };
    subscriptionSyncListeners.add(listener);
    if (!subscriptionSyncChannel) {
      subscriptionSyncChannel = supabase
        .channel(`melfy-my-subscription-rt-${Math.random().toString(36).slice(2)}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "subscriptions" }, () => {
          for (const notify of subscriptionSyncListeners) notify();
        })
        .subscribe();
    }
    return () => {
      subscriptionSyncListeners.delete(listener);
      if (subscriptionSyncListeners.size > 0 || !subscriptionSyncChannel) return;
      const channel = subscriptionSyncChannel;
      subscriptionSyncChannel = null;
      if (typeof supabase.removeChannel === "function") void supabase.removeChannel(channel);
    };
  }, [enabled, qc]);
}

export function usePlan() {
  const admin = useIsAdmin();
  useSubscriptionRealtimeSync(true);
  const sub = useQuery({
    queryKey: ["my-subscription"],
    queryFn: async () => {
      const user_id = await uid();
      const { data } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("user_id", user_id)
        .maybeSingle();
      return data;
    },
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
  });
  const isAdmin = admin.data === true;
  const today = todayISO();
  const hasAccess = isAdmin || hasSubscriptionAccess(sub.data, today);
  const plan: PlanId = isAdmin ? "avancado" : effectivePlan(sub.data, today);
  return {
    plan,
    subscription: sub.data,
    isAdmin,
    hasAccess,
    can: (f: Feature) => hasFeature(plan, f),
    accountLimit: ACCOUNT_LIMIT[plan],
    isLoading: sub.isLoading || admin.isLoading,
  };
}

export function useAdminUsers() {
  return useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const [{ data: profiles, error: e1 }, { data: subs, error: e2 }] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("subscriptions").select("*"),
      ]);
      if (e1) throw e1;
      if (e2) throw e2;
      const byUser = new Map((subs ?? []).map((s) => [s.user_id, s] as const));
      return (profiles ?? []).map((p) => ({ profile: p, sub: byUser.get(p.id) ?? null }));
    },
    refetchInterval: 60000,
    refetchOnWindowFocus: true,
  });
}

function isMissingDatabaseObject(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = String((err as { code?: unknown }).code ?? "");
  const message = String((err as { message?: unknown }).message ?? "").toLowerCase();
  return (
    code === "42883" ||
    code === "42P01" ||
    code === "PGRST202" ||
    code === "PGRST205" ||
    message.includes("could not find the function") ||
    message.includes("does not exist")
  );
}

export function useSubscriptionAgentLogs(enabled = true) {
  return useQuery({
    queryKey: ["subscription-agent-logs"],
    enabled,
    queryFn: async (): Promise<SubscriptionAgentLog[]> => {
      const { data, error } = await supabase
        .from("subscription_agent_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) {
        if (isMissingDatabaseObject(error)) return [];
        throw error;
      }
      return data ?? [];
    },
    refetchInterval: 60000,
  });
}

export interface ActivateSubscriptionResult {
  user_id: string;
  plan: string;
  status: string;
  billing_cycle: string | null;
  started_at: string;
  expires_at: string | null;
  next_payment_date: string | null;
  action: string;
}

export function useActivateSubscriptionCycle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      user_id: string;
      plan: PlanId;
      cycle: BillingCycle;
      currentSub?: Subscription | null | undefined;
      reason?: string | undefined;
    }): Promise<ActivateSubscriptionResult> => {
      const { data, error } = await supabase.rpc("activate_subscription_cycle", {
        _user_id: input.user_id,
        _plan: input.plan,
        _cycle: input.cycle,
        _source: "admin_manual",
        ...(input.reason ? { _reason: input.reason } : {}),
      });

      if (!error && data && typeof data === "object") {
        return data as unknown as ActivateSubscriptionResult;
      }

      if (error && !isMissingDatabaseObject(error)) {
        throw error;
      }

      // Fallback when SQL migration has not yet been applied: compute exact calendar anniversary
      // date client-side while RLS enforces admin-only writes on public.subscriptions.
      const today = todayMaputoISO();
      const period =
        input.plan === "pessoal"
          ? {
              startedAt: today,
              expiresAt: null as string | null,
              nextPaymentDate: null as string | null,
              action: "manual_update",
            }
          : computeSubscriptionPeriod({
              today,
              cycle: input.cycle,
              currentPlan: input.currentSub?.plan ?? null,
              currentStatus: input.currentSub?.status ?? null,
              currentExpiresAt: input.currentSub?.expires_at ?? null,
              currentStartedAt: input.currentSub?.started_at ?? null,
            });

      const { error: upsertError } = await supabase.from("subscriptions").upsert(
        {
          user_id: input.user_id,
          plan: input.plan,
          status: "active",
          expires_at: period.expiresAt,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
      if (upsertError) throw upsertError;

      return {
        user_id: input.user_id,
        plan: input.plan,
        status: "active",
        billing_cycle: input.plan === "avancado" ? input.cycle : null,
        started_at: period.startedAt,
        expires_at: period.expiresAt,
        next_payment_date: period.nextPaymentDate,
        action: period.action,
      };
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      void qc.invalidateQueries({ queryKey: ["my-subscription"] });
      void qc.invalidateQueries({ queryKey: ["subscription-agent-logs"] });
    },
  });
}

export interface RunSubscriptionAgentResult {
  ok: boolean;
  today: string;
  downgraded: number;
  cleaned_free: number;
  expiring_soon: number;
  checked_at: string;
}

export function useRunSubscriptionAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<RunSubscriptionAgentResult> => {
      const { data, error } = await supabase.rpc("run_subscription_agent", {
        _source: "admin_manual",
      });
      if (error) {
        if (isMissingDatabaseObject(error)) {
          throw new Error(
            "Aplica primeiro a migração SQL do agente de subscrições no Supabase para ativar a verificação automática.",
          );
        }
        throw error;
      }
      return data as unknown as RunSubscriptionAgentResult;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      void qc.invalidateQueries({ queryKey: ["my-subscription"] });
      void qc.invalidateQueries({ queryKey: ["subscription-agent-logs"] });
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
      started_at?: string | null | undefined;
      billing_cycle?: BillingCycle | null | undefined;
    }) => {
      const payload: Database["public"]["Tables"]["subscriptions"]["Insert"] = {
        user_id: input.user_id,
        plan: input.plan,
        status: input.status,
        expires_at: input.expires_at,
        updated_at: new Date().toISOString(),
        ...(input.started_at !== undefined ? { started_at: input.started_at } : {}),
        ...(input.billing_cycle !== undefined ? { billing_cycle: input.billing_cycle } : {}),
      };
      const { error } = await supabase
        .from("subscriptions")
        .upsert(payload, { onConflict: "user_id" });
      if (
        error &&
        isMissingDatabaseObject(error) &&
        (input.started_at !== undefined || input.billing_cycle !== undefined)
      ) {
        const { error: retryError } = await supabase.from("subscriptions").upsert(
          {
            user_id: input.user_id,
            plan: input.plan,
            status: input.status,
            expires_at: input.expires_at,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" },
        );
        if (retryError) throw retryError;
        return;
      }
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      void qc.invalidateQueries({ queryKey: ["my-subscription"] });
      void qc.invalidateQueries({ queryKey: ["subscription-agent-logs"] });
    },
  });
}

export function useActivateFreePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const user_id = await uid();
      const { error: rpcError } = await supabase.rpc("activate_free_plan");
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
          throw new Error(body?.error || "Não foi possível ativar o plano gratuito.");
        }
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
        const message =
          (typeof rpcError?.message === "string" && rpcError.message) ||
          (typeof upsertError?.message === "string" && upsertError.message) ||
          "Não foi possível ativar o plano gratuito.";
        throw new Error(message);
      }
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["my-subscription"] });
      await qc.invalidateQueries();
    },
  });
}
