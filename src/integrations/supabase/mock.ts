import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

type Row = Record<string, unknown>;
type Listener = (event: string, session: MockSession | null) => void;

interface MockUser {
  id: string;
  email: string;
  user_metadata: Record<string, unknown>;
  created_at: string;
}

interface MockSession {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
  expires_in: number;
  user: MockUser;
}

const SESSION_KEY = "melfy-mock-session";
const MOCK_USER_ID = "00000000-0000-4000-8000-000000000001";

function nowIso(): string {
  return new Date().toISOString();
}

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function nextYearIso(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString();
}

function createInitialTables(): Record<string, Row[]> {
  const ts = nowIso();
  const today = todayDate();
  const month = currentMonth();

  return {
    profiles: [
      {
        id: MOCK_USER_ID,
        email: "demo@melfy.co.mz",
        display_name: "Utilizador Demo",
        currency: "MZN",
        created_at: ts,
        updated_at: ts,
      },
    ],
    subscriptions: [
      {
        id: "sub-demo-1",
        user_id: MOCK_USER_ID,
        plan: "avancado",
        status: "active",
        expires_at: nextYearIso(),
        created_at: ts,
        updated_at: ts,
      },
    ],
    categories: [
      {
        id: "cat-1",
        user_id: MOCK_USER_ID,
        name: "Salário",
        kind: "income",
        is_demo: false,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "cat-2",
        user_id: MOCK_USER_ID,
        name: "Alimentação",
        kind: "expense",
        is_demo: false,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "cat-3",
        user_id: MOCK_USER_ID,
        name: "Transporte",
        kind: "expense",
        is_demo: false,
        created_at: ts,
        updated_at: ts,
      },
    ],
    accounts: [
      {
        id: "acc-1",
        user_id: MOCK_USER_ID,
        name: "M-Pesa Principal",
        type: "carteira_movel",
        account_kind: "mobile_wallet",
        institution: "mpesa",
        account_number: "841234567",
        account_color: "#e11d48",
        account_icon: "mpesa",
        initial_balance: 15000,
        linked_account_id: null,
        credit_limit: 0,
        current_statement: 0,
        closing_day: null,
        due_day: null,
        is_savings: false,
        is_demo: true,
        deleted_at: null,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "acc-2",
        user_id: MOCK_USER_ID,
        name: "Millennium BIM",
        type: "corrente",
        account_kind: "checking",
        institution: "bim",
        account_number: null,
        account_color: "#c026d3",
        account_icon: "bim",
        initial_balance: 32000,
        linked_account_id: null,
        credit_limit: 0,
        current_statement: 0,
        closing_day: null,
        due_day: null,
        is_savings: false,
        is_demo: true,
        deleted_at: null,
        created_at: ts,
        updated_at: ts,
      },
    ],
    transactions: [
      {
        id: "tx-1",
        user_id: MOCK_USER_ID,
        type: "income",
        description: "Salário Mensal",
        amount: 25000,
        tx_date: `${month}-01`,
        category_id: "cat-1",
        account_id: "acc-2",
        method: "Transferência",
        notes: null,
        image_path: null,
        advance_id: null,
        transfer_group: null,
        confirmed: true,
        is_demo: true,
        deleted_at: null,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "tx-2",
        user_id: MOCK_USER_ID,
        type: "expense",
        description: "Compras de Supermercado",
        amount: 3200,
        tx_date: today,
        category_id: "cat-2",
        account_id: "acc-1",
        method: "M-Pesa",
        notes: null,
        image_path: null,
        advance_id: null,
        transfer_group: null,
        confirmed: true,
        is_demo: true,
        deleted_at: null,
        created_at: ts,
        updated_at: ts,
      },
    ],
    budgets: [
      {
        id: "bud-1",
        user_id: MOCK_USER_ID,
        month,
        total_amount: 20000,
        created_at: ts,
        updated_at: ts,
      },
    ],
    budget_categories: [
      {
        id: "bc-1",
        user_id: MOCK_USER_ID,
        budget_id: "bud-1",
        category_id: "cat-2",
        limit_amount: 8000,
        created_at: ts,
        updated_at: ts,
      },
    ],
    household_bills: [
      {
        id: "bill-1",
        user_id: MOCK_USER_ID,
        name: "Energia (EDM)",
        emoji: "⚡",
        amount: 1800,
        due_day: 15,
        member: null,
        last_paid_month: null,
        active: true,
        created_at: ts,
        updated_at: ts,
      },
    ],
    loans: [],
    loan_payments: [],
    personal_advances: [],
    savings_goals: [],
    payment_receipts: [],
    notification_preferences: [
      {
        user_id: MOCK_USER_ID,
        daily_reminders_enabled: true,
        daily_times: ["12:30", "20:00"],
        fixed_bills_reminders: true,
        loans_reminders: false,
        updated_at: ts,
      },
    ],
    push_subscriptions: [],
    melfy_connect_devices: [],
    melfy_connect_syncs: [],
    melfy_connect_messages: [],
    user_roles: [{ id: "role-1", user_id: MOCK_USER_ID, role: "admin", created_at: ts }],
  };
}

const tables = createInitialTables();
const fileUrls = new Map<string, string>();
const listeners = new Set<Listener>();
let memorySession: MockSession | null = null;

function readSession(): MockSession | null {
  if (memorySession) return memorySession;
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      if (raw) {
        memorySession = JSON.parse(raw) as MockSession;
        return memorySession;
      }
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }
  return null;
}

function writeSession(session: MockSession | null, event: string) {
  memorySession = session;
  if (typeof window !== "undefined") {
    try {
      if (session) {
        window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        window.localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // Ignore storage errors.
    }
  }
  for (const listener of listeners) {
    listener(event, session);
  }
}

function makeSession(email: string, metadata: Record<string, unknown> = {}): MockSession {
  return {
    access_token: "mock-access-token",
    refresh_token: "mock-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
    user: {
      id: MOCK_USER_ID,
      email,
      user_metadata: {
        display_name: metadata["display_name"] ?? email.split("@")[0] ?? "Utilizador",
        ...metadata,
      },
      created_at: nowIso(),
    },
  };
}

function getTable(name: string): Row[] {
  if (!tables[name]) {
    tables[name] = [];
  }
  return tables[name]!;
}

class MockQueryBuilder {
  private table: string;
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private payload: Row | Row[] | null = null;
  private filters: Array<(row: Row) => boolean> = [];
  private orderBy: Array<{ col: string; ascending: boolean }> = [];
  private limitCount: number | null = null;
  private singleMode: "none" | "single" | "maybeSingle" = "none";
  private headOnly = false;
  private countMode = false;
  private onConflict: string | undefined;

  constructor(table: string) {
    this.table = table;
  }

  select(_columns?: string, opts?: { count?: string; head?: boolean }) {
    if (opts?.head) this.headOnly = true;
    if (opts?.count) this.countMode = true;
    return this;
  }

  insert(values: Row | Row[]) {
    this.op = "insert";
    this.payload = values;
    return this;
  }

  update(values: Row) {
    this.op = "update";
    this.payload = values;
    return this;
  }

  upsert(values: Row | Row[], opts?: { onConflict?: string }) {
    this.op = "upsert";
    this.payload = values;
    this.onConflict = opts?.onConflict;
    return this;
  }

  delete() {
    this.op = "delete";
    return this;
  }

  eq(col: string, val: unknown) {
    this.filters.push((row) => row[col] === val);
    return this;
  }

  neq(col: string, val: unknown) {
    this.filters.push((row) => row[col] !== val);
    return this;
  }

  in(col: string, vals: unknown[]) {
    this.filters.push((row) => vals.includes(row[col]));
    return this;
  }

  is(col: string, val: unknown) {
    this.filters.push((row) =>
      val === null ? row[col] === null || row[col] === undefined : row[col] === val,
    );
    return this;
  }

  not(col: string, operator: string, val: unknown) {
    if (operator === "is" && val === null) {
      this.filters.push((row) => row[col] !== null && row[col] !== undefined);
    } else if (operator === "eq") {
      this.filters.push((row) => row[col] !== val);
    }
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orderBy.push({ col, ascending: opts?.ascending !== false });
    return this;
  }

  limit(n: number) {
    this.limitCount = n;
    return this;
  }

  single() {
    this.singleMode = "single";
    return this;
  }

  maybeSingle() {
    this.singleMode = "maybeSingle";
    return this;
  }

  private execute(): { data: unknown; error: null; count?: number } {
    const list = getTable(this.table);
    const matches = (row: Row) => this.filters.every((fn) => fn(row));

    if (this.op === "insert") {
      const items = (Array.isArray(this.payload) ? this.payload : [this.payload ?? {}]).map(
        (item) => ({
          id: crypto.randomUUID(),
          created_at: nowIso(),
          updated_at: nowIso(),
          confirmed: true,
          is_demo: false,
          ...item,
        }),
      );
      list.push(...items);
      const out = this.singleMode !== "none" ? (items[0] ?? null) : items;
      return { data: out, error: null };
    }

    if (this.op === "update") {
      const patch = (this.payload as Row | null) ?? {};
      const updated: Row[] = [];
      for (const row of list) {
        if (matches(row)) {
          Object.assign(row, patch, { updated_at: nowIso() });
          updated.push(row);
        }
      }
      const out = this.singleMode !== "none" ? (updated[0] ?? null) : updated;
      return { data: out, error: null };
    }

    if (this.op === "upsert") {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload ?? {}];
      const conflictCols = (this.onConflict ?? "id").split(",").map((s) => s.trim());
      const result: Row[] = [];
      for (const item of items) {
        const existing = list.find((row) =>
          conflictCols.every((col) => item[col] !== undefined && row[col] === item[col]),
        );
        if (existing) {
          Object.assign(existing, item, { updated_at: nowIso() });
          result.push(existing);
        } else {
          const created: Row = {
            id: crypto.randomUUID(),
            created_at: nowIso(),
            updated_at: nowIso(),
            ...item,
          };
          list.push(created);
          result.push(created);
        }
      }
      const out = this.singleMode !== "none" ? (result[0] ?? null) : result;
      return { data: out, error: null };
    }

    if (this.op === "delete") {
      const kept: Row[] = [];
      const removed: Row[] = [];
      for (const row of list) {
        if (matches(row)) removed.push(row);
        else kept.push(row);
      }
      tables[this.table] = kept;
      const out = this.singleMode !== "none" ? (removed[0] ?? null) : removed;
      return { data: out, error: null };
    }

    let rows = list.filter(matches).map((r) => ({ ...r }));
    for (const { col, ascending } of [...this.orderBy].reverse()) {
      rows.sort((a, b) => {
        const av = a[col];
        const bv = b[col];
        if (av === bv) return 0;
        if (av == null) return ascending ? -1 : 1;
        if (bv == null) return ascending ? 1 : -1;
        return av < bv ? (ascending ? -1 : 1) : ascending ? 1 : -1;
      });
    }
    const total = rows.length;
    if (this.limitCount !== null) {
      rows = rows.slice(0, this.limitCount);
    }

    if (this.headOnly) {
      return { data: null, error: null, ...(this.countMode ? { count: total } : {}) };
    }
    if (this.singleMode === "single") {
      return { data: rows[0] ?? null, error: null };
    }
    if (this.singleMode === "maybeSingle") {
      return { data: rows[0] ?? null, error: null };
    }
    return { data: rows, error: null, ...(this.countMode ? { count: total } : {}) };
  }

  then<TResult1 = unknown, TResult2 = never>(
    onfulfilled?:
      | ((value: {
          data: unknown;
          error: null;
          count?: number;
        }) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ) {
    return Promise.resolve(this.execute()).then(onfulfilled, onrejected);
  }
}

export function createMockSupabaseClient(): SupabaseClient<Database> {
  const client = {
    auth: {
      async getSession() {
        return { data: { session: readSession() }, error: null };
      },
      async getUser() {
        const session = readSession();
        return { data: { user: session?.user ?? null }, error: null };
      },
      async getClaims() {
        const session = readSession();
        return {
          data: session ? { claims: { sub: session.user.id } } : null,
          error: null,
        };
      },
      async signUp({
        email,
        options,
      }: {
        email: string;
        password: string;
        options?: { data?: Record<string, unknown> };
      }) {
        const session = makeSession(email, options?.data ?? {});
        writeSession(session, "SIGNED_IN");
        return { data: { user: session.user, session }, error: null };
      },
      async signInWithPassword({ email }: { email: string; password: string }) {
        const session = makeSession(email);
        writeSession(session, "SIGNED_IN");
        return { data: { user: session.user, session }, error: null };
      },
      async signOut() {
        writeSession(null, "SIGNED_OUT");
        return { error: null };
      },
      async updateUser({ data }: { data?: Record<string, unknown> }) {
        const current = readSession();
        if (!current) return { data: { user: null }, error: new Error("No session") };
        current.user.user_metadata = { ...current.user.user_metadata, ...(data ?? {}) };
        writeSession(current, "USER_UPDATED");
        return { data: { user: current.user }, error: null };
      },
      async resend() {
        return { data: {}, error: null };
      },
      async setSession() {
        const session = makeSession("demo@melfy.co.mz");
        writeSession(session, "SIGNED_IN");
        return { data: { user: session.user, session }, error: null };
      },
      onAuthStateChange(callback: Listener) {
        listeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                listeners.delete(callback);
              },
            },
          },
        };
      },
    },
    from(table: string) {
      return new MockQueryBuilder(table);
    },
    async rpc(fn: string, args?: Record<string, unknown>) {
      if (fn === "has_role") return { data: true, error: null };
      if (fn === "has_active_subscription") return { data: true, error: null };
      if (fn === "activate_free_plan") {
        const session = readSession();
        if (!session) return { data: null, error: new Error("Sessão expirada.") };
        const subs = getTable("subscriptions");
        const existing = subs.find((s) => s["user_id"] === session.user.id);
        if (
          existing &&
          existing["status"] === "suspended" &&
          typeof existing["expires_at"] === "string" &&
          existing["expires_at"].slice(0, 10) >= todayDate()
        ) {
          return { data: null, error: new Error("Subscrição suspensa pelo administrador.") };
        }
        if (existing) {
          existing["plan"] = "pessoal";
          existing["status"] = "active";
          existing["expires_at"] = null;
          existing["updated_at"] = nowIso();
          return { data: { ...existing }, error: null };
        }
        const created: Row = {
          id: crypto.randomUUID(),
          user_id: session.user.id,
          plan: "pessoal",
          status: "active",
          expires_at: null,
          created_at: nowIso(),
          updated_at: nowIso(),
        };
        subs.push(created);
        return { data: { ...created }, error: null };
      }
      if (fn === "create_transfer_atomic") {
        const session = readSession();
        if (!session) return { data: null, error: new Error("Sessão expirada.") };
        const userId = session.user.id;
        const accounts = getTable("accounts");
        const amount = Number(args?.["_amount"]);
        if (!Number.isFinite(amount) || amount <= 0) {
          return {
            data: null,
            error: new Error("O valor da transferência deve ser superior a zero."),
          };
        }
        const resolve = (id: unknown): string | null => {
          const acc = accounts.find(
            (a) => a["id"] === id && a["user_id"] === userId && !a["deleted_at"],
          );
          if (!acc) return null;
          if (acc["account_kind"] === "debit_card" && acc["linked_account_id"]) {
            return String(acc["linked_account_id"]);
          }
          return String(acc["id"]);
        };
        const fromId = resolve(args?.["_from_account_id"]);
        const toId = resolve(args?.["_to_account_id"]);
        if (!fromId || !toId) {
          return { data: null, error: new Error("Uma das contas não foi encontrada.") };
        }
        if (fromId === toId) {
          return {
            data: null,
            error: new Error("Escolha duas contas diferentes (origem e destino)."),
          };
        }
        const group = crypto.randomUUID();
        const ts = nowIso();
        const base = {
          user_id: userId,
          amount,
          tx_date: String(args?.["_tx_date"] ?? todayDate()),
          description: String(args?.["_description"] || "Transferência entre contas"),
          transfer_group: group,
          category_id: null,
          method: null,
          notes: null,
          image_path: null,
          advance_id: null,
          confirmed: true,
          is_demo: false,
          deleted_at: null,
          created_at: ts,
          updated_at: ts,
        };
        getTable("transactions").push(
          { ...base, id: crypto.randomUUID(), type: "transfer_out", account_id: fromId },
          { ...base, id: crypto.randomUUID(), type: "transfer_in", account_id: toId },
        );
        return { data: group, error: null };
      }
      if (fn === "soft_delete_transaction") {
        const session = readSession();
        if (!session) return { data: null, error: new Error("Sessão expirada.") };
        const userId = session.user.id;
        const txId = String(args?.["_transaction_id"] ?? "");
        const txs = getTable("transactions");
        const target = txs.find(
          (t) => t["id"] === txId && t["user_id"] === userId && !t["deleted_at"],
        );
        if (!target) return { data: null, error: new Error("Movimentação não encontrada.") };
        const deletedAt = nowIso();
        const deletedIds: string[] = [];
        const group = target["transfer_group"];
        for (const row of txs) {
          if (row["user_id"] !== userId || row["deleted_at"]) continue;
          if ((group && row["transfer_group"] === group) || (!group && row["id"] === txId)) {
            row["deleted_at"] = deletedAt;
            row["updated_at"] = deletedAt;
            deletedIds.push(String(row["id"]));
          }
        }
        return { data: deletedIds, error: null };
      }
      if (fn === "soft_delete_account") {
        const session = readSession();
        if (!session) return { data: null, error: new Error("Sessão expirada.") };
        const userId = session.user.id;
        const accId = String(args?.["_account_id"] ?? "");
        const accounts = getTable("accounts");
        const target = accounts.find(
          (a) => a["id"] === accId && a["user_id"] === userId && !a["deleted_at"],
        );
        if (!target) return { data: null, error: new Error("Conta não encontrada.") };
        const hasLinkedDebit = accounts.some(
          (a) => a["user_id"] === userId && !a["deleted_at"] && a["linked_account_id"] === accId,
        );
        if (hasLinkedDebit) {
          return {
            data: null,
            error: new Error(
              "Existem cartões de débito vinculados a esta conta. Desvincule ou elimine-os primeiro.",
            ),
          };
        }
        const deletedAt = nowIso();
        target["deleted_at"] = deletedAt;
        target["updated_at"] = deletedAt;
        return { data: accId, error: null };
      }
      if (fn === "approve_payment_receipt") {
        const id = args?.["_receipt_id"];
        const receipt = getTable("payment_receipts").find((r) => r["id"] === id);
        if (receipt) receipt["status"] = "approved";
        return { data: "approved", error: null };
      }
      if (fn === "reject_payment_receipt") {
        const id = args?.["_receipt_id"];
        const receipt = getTable("payment_receipts").find((r) => r["id"] === id);
        if (receipt) {
          receipt["status"] = "rejected";
          receipt["admin_notes"] = args?.["_reason"] ?? null;
        }
        return { data: null, error: null };
      }
      return { data: null, error: null };
    },
    storage: {
      from(_bucket: string) {
        return {
          async upload(path: string, file: File) {
            if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
              fileUrls.set(path, URL.createObjectURL(file));
            }
            return { data: { path }, error: null };
          },
          async createSignedUrl(path: string) {
            return { data: { signedUrl: fileUrls.get(path) ?? "" }, error: null };
          },
          async remove(paths: string[]) {
            for (const p of paths) fileUrls.delete(p);
            return { data: [], error: null };
          },
        };
      },
    },
    functions: {
      async invoke(name: string) {
        if (name === "melfy-notifications") {
          return {
            data: { sent: 0, failed: 0, removed: 0, totalDevices: 0, mock: true },
            error: null,
          };
        }
        return { data: { sent: 1, processed: 0, pending: 0 }, error: null };
      },
    },
  };

  return client as unknown as SupabaseClient<Database>;
}
