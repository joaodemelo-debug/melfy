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
const MOCK_SELLER_ID = "00000000-0000-4000-8000-000000000002";
const MOCK_WAREHOUSE_ID = "00000000-0000-4000-8000-000000000003";

function shiftIsoDate(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

function shiftIsoTs(hoursOffset: number): string {
  return new Date(Date.now() + hoursOffset * 3600000).toISOString();
}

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
        display_name: "Administrador Melfy",
        currency: "MZN",
        created_at: ts,
        updated_at: ts,
      },
      {
        id: MOCK_SELLER_ID,
        email: "ivo@melfy.co.mz",
        display_name: "Ivo Machava",
        currency: "MZN",
        created_at: ts,
        updated_at: ts,
      },
      {
        id: MOCK_WAREHOUSE_ID,
        email: "carlos@melfy.co.mz",
        display_name: "Carlos Mondlane",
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
        type: "mpesa",
        institution: "mpesa",
        account_number: "841234567",
        account_color: "#e11d48",
        account_icon: "mpesa",
        initial_balance: 15000,
        is_savings: false,
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "acc-2",
        user_id: MOCK_USER_ID,
        name: "Millennium BIM",
        type: "banco",
        institution: "millennium-bim",
        account_number: null,
        account_color: "#c026d3",
        account_icon: "millennium-bim",
        initial_balance: 32000,
        is_savings: false,
        is_demo: true,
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
    user_roles: [
      { id: "role-1", user_id: MOCK_USER_ID, role: "admin", created_at: ts },
      { id: "role-2", user_id: MOCK_SELLER_ID, role: "vendedor", created_at: ts },
      { id: "role-3", user_id: MOCK_WAREHOUSE_ID, role: "armazenista", created_at: ts },
    ],
    commercial_companies: [
      {
        id: "comp-1",
        name: "Shoprite Maputo",
        nuit: "400123456",
        contact_name: "Ana Cossa",
        contact_phone: "84 310 2211",
        location: "Av. 24 de Julho, Maputo",
        assigned_seller_id: MOCK_SELLER_ID,
        notes: "Cliente estratégico com entregas às terças e sextas.",
        created_by: MOCK_USER_ID,
        created_at: shiftIsoTs(-720),
        updated_at: ts,
      },
      {
        id: "comp-2",
        name: "Clínica Sommerschield",
        nuit: "400987654",
        contact_name: "Dr. Paulo Mabunda",
        contact_phone: "82 550 8899",
        location: "Bairro Sommerschield, Maputo",
        assigned_seller_id: MOCK_SELLER_ID,
        notes: "Faturação exige referência Primavera antes da entrega.",
        created_by: MOCK_USER_ID,
        created_at: shiftIsoTs(-480),
        updated_at: ts,
      },
      {
        id: "comp-3",
        name: "Hotel Polana Serena",
        nuit: "400445566",
        contact_name: "Helena Sitoe",
        contact_phone: "84 778 9012",
        location: "Av. Julius Nyerere, Maputo",
        assigned_seller_id: MOCK_USER_ID,
        notes: "Prefere contacto matinal e confirmação de guia de remessa.",
        created_by: MOCK_USER_ID,
        created_at: shiftIsoTs(-300),
        updated_at: ts,
      },
    ],
    commercial_products: [
      {
        id: "prod-1",
        sku: "BEB-001",
        name: "Água Mineral 1.5L (Pack 6)",
        unit: "packs",
        stock_quantity: 120,
        low_stock_threshold: 20,
        unit_price: 260,
        active: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "prod-2",
        sku: "HIG-014",
        name: "Álcool Gel 500ml",
        unit: "unidades",
        stock_quantity: 10,
        low_stock_threshold: 15,
        unit_price: 185,
        active: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "prod-3",
        sku: "ESC-022",
        name: "Papel A4 (Caixa 5 resmas)",
        unit: "caixas",
        stock_quantity: 0,
        low_stock_threshold: 8,
        unit_price: 1450,
        active: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: "prod-4",
        sku: "LIM-009",
        name: "Detergente Multiusos 5L",
        unit: "galões",
        stock_quantity: 38,
        low_stock_threshold: 10,
        unit_price: 620,
        active: true,
        created_at: ts,
        updated_at: ts,
      },
    ],
    commercial_visits: [
      {
        id: "vis-1",
        company_id: "comp-1",
        seller_id: MOCK_SELLER_ID,
        visit_date: shiftIsoDate(-6),
        outcome: "bem_sucedida",
        notes: "Fechou pedido mensal de bebidas e detergentes.",
        created_at: shiftIsoTs(-144),
        updated_at: shiftIsoTs(-144),
      },
      {
        id: "vis-2",
        company_id: "comp-2",
        seller_id: MOCK_SELLER_ID,
        visit_date: shiftIsoDate(-3),
        outcome: "bem_sucedida",
        notes: "Solicitou reposição urgente de álcool gel.",
        created_at: shiftIsoTs(-72),
        updated_at: shiftIsoTs(-72),
      },
      {
        id: "vis-3",
        company_id: "comp-1",
        seller_id: MOCK_SELLER_ID,
        visit_date: shiftIsoDate(-2),
        outcome: "sem_sucesso",
        notes: "Responsável de compras ausente.",
        created_at: shiftIsoTs(-48),
        updated_at: shiftIsoTs(-48),
      },
      {
        id: "vis-4",
        company_id: "comp-3",
        seller_id: MOCK_USER_ID,
        visit_date: shiftIsoDate(2),
        outcome: "agendada",
        notes: "Apresentação de nova linha de amenities.",
        created_at: shiftIsoTs(-12),
        updated_at: shiftIsoTs(-12),
      },
      {
        id: "vis-5",
        company_id: "comp-2",
        seller_id: MOCK_SELLER_ID,
        visit_date: shiftIsoDate(-8),
        outcome: "reagendada",
        notes: "Reunião remarcada para a semana seguinte.",
        created_at: shiftIsoTs(-192),
        updated_at: shiftIsoTs(-192),
      },
    ],
    commercial_orders: [
      {
        id: "ord-1",
        order_number: "ENC-2026-001",
        company_id: "comp-1",
        seller_id: MOCK_SELLER_ID,
        from_visit_id: "vis-1",
        status: "em_preparacao",
        expected_delivery_date: shiftIsoDate(1),
        primavera_ref: "PRV-8841",
        total_amount: 18600,
        items: [
          { product_id: "prod-1", name: "Água Mineral 1.5L (Pack 6)", qty: 40, unit_price: 260 },
          { product_id: "prod-4", name: "Detergente Multiusos 5L", qty: 13, unit_price: 620 },
        ],
        notes: "Entrega prioritária antes das 11h.",
        created_at: shiftIsoTs(-72),
        updated_at: shiftIsoTs(-4),
      },
      {
        id: "ord-2",
        order_number: "ENC-2026-002",
        company_id: "comp-2",
        seller_id: MOCK_SELLER_ID,
        from_visit_id: "vis-2",
        status: "pendente_primavera",
        expected_delivery_date: shiftIsoDate(-1),
        primavera_ref: null,
        total_amount: 3700,
        items: [{ product_id: "prod-2", name: "Álcool Gel 500ml", qty: 20, unit_price: 185 }],
        notes: "Aguarda lançamento no Primavera.",
        created_at: shiftIsoTs(-48),
        updated_at: shiftIsoTs(-24),
      },
      {
        id: "ord-3",
        order_number: "ENC-2026-003",
        company_id: "comp-3",
        seller_id: MOCK_USER_ID,
        from_visit_id: null,
        status: "faturado",
        expected_delivery_date: shiftIsoDate(3),
        primavera_ref: "PRV-8854",
        total_amount: 12400,
        items: [
          { product_id: "prod-4", name: "Detergente Multiusos 5L", qty: 20, unit_price: 620 },
        ],
        notes: "Pronto para receção no armazém.",
        created_at: shiftIsoTs(-36),
        updated_at: shiftIsoTs(-6),
      },
      {
        id: "ord-4",
        order_number: "ENC-2026-004",
        company_id: "comp-1",
        seller_id: MOCK_SELLER_ID,
        from_visit_id: "vis-1",
        status: "concluido",
        expected_delivery_date: shiftIsoDate(-2),
        primavera_ref: "PRV-8810",
        total_amount: 7800,
        items: [
          { product_id: "prod-1", name: "Água Mineral 1.5L (Pack 6)", qty: 30, unit_price: 260 },
        ],
        notes: "Entregue e assinado pela receção.",
        created_at: shiftIsoTs(-120),
        updated_at: shiftIsoTs(-48),
      },
    ],
    commercial_order_events: [
      {
        id: "evt-1",
        order_id: "ord-1",
        from_status: null,
        to_status: "iniciado",
        changed_by: MOCK_SELLER_ID,
        changed_by_name: "Ivo Machava",
        note: "Pedido criado após visita comercial.",
        is_delay: false,
        created_at: shiftIsoTs(-72),
      },
      {
        id: "evt-2",
        order_id: "ord-1",
        from_status: "iniciado",
        to_status: "pendente_primavera",
        changed_by: MOCK_SELLER_ID,
        changed_by_name: "Ivo Machava",
        note: "Submetido pelo vendedor.",
        is_delay: false,
        created_at: shiftIsoTs(-66),
      },
      {
        id: "evt-3",
        order_id: "ord-1",
        from_status: "pendente_primavera",
        to_status: "pendente_aprovacao",
        changed_by: MOCK_USER_ID,
        changed_by_name: "Administrador Melfy",
        note: "Registado no Primavera (PRV-8841).",
        is_delay: false,
        created_at: shiftIsoTs(-52),
      },
      {
        id: "evt-4",
        order_id: "ord-1",
        from_status: "pendente_aprovacao",
        to_status: "faturado",
        changed_by: MOCK_USER_ID,
        changed_by_name: "Administrador Melfy",
        note: "Aprovado e faturado.",
        is_delay: false,
        created_at: shiftIsoTs(-30),
      },
      {
        id: "evt-5",
        order_id: "ord-1",
        from_status: "faturado",
        to_status: "recebido",
        changed_by: MOCK_WAREHOUSE_ID,
        changed_by_name: "Carlos Mondlane",
        note: "Confirmada entrada no armazém.",
        is_delay: false,
        created_at: shiftIsoTs(-18),
      },
      {
        id: "evt-6",
        order_id: "ord-1",
        from_status: "recebido",
        to_status: "em_preparacao",
        changed_by: MOCK_WAREHOUSE_ID,
        changed_by_name: "Carlos Mondlane",
        note: "Separação dos volumes em curso.",
        is_delay: false,
        created_at: shiftIsoTs(-4),
      },
      {
        id: "evt-7",
        order_id: "ord-2",
        from_status: null,
        to_status: "iniciado",
        changed_by: MOCK_SELLER_ID,
        changed_by_name: "Ivo Machava",
        note: "Início da encomenda urgente.",
        is_delay: false,
        created_at: shiftIsoTs(-48),
      },
      {
        id: "evt-8",
        order_id: "ord-2",
        from_status: "iniciado",
        to_status: "pendente_primavera",
        changed_by: MOCK_SELLER_ID,
        changed_by_name: "Ivo Machava",
        note: "Aguarda registo no Primavera.",
        is_delay: true,
        created_at: shiftIsoTs(-24),
      },
      {
        id: "evt-9",
        order_id: "ord-3",
        from_status: null,
        to_status: "faturado",
        changed_by: MOCK_USER_ID,
        changed_by_name: "Administrador Melfy",
        note: "Faturado e encaminhado ao armazém.",
        is_delay: false,
        created_at: shiftIsoTs(-6),
      },
      {
        id: "evt-10",
        order_id: "ord-4",
        from_status: null,
        to_status: "iniciado",
        changed_by: MOCK_SELLER_ID,
        changed_by_name: "Ivo Machava",
        note: "Pedido criado.",
        is_delay: false,
        created_at: shiftIsoTs(-120),
      },
      {
        id: "evt-11",
        order_id: "ord-4",
        from_status: "saiu_entrega",
        to_status: "concluido",
        changed_by: MOCK_USER_ID,
        changed_by_name: "Administrador Melfy",
        note: "Entrega confirmada com assinatura.",
        is_delay: false,
        created_at: shiftIsoTs(-48),
      },
    ],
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
      if (fn === "has_role") {
        const reqRole = String(args?.["_role"] ?? "admin");
        const targetId = String(args?.["_user_id"] ?? readSession()?.user.id ?? "");
        const roles = getTable("user_roles").filter((r) => r["user_id"] === targetId);
        return { data: roles.some((r) => r["role"] === reqRole), error: null };
      }
      if (fn === "get_commercial_role") {
        const targetId = String(args?.["_user_id"] ?? readSession()?.user.id ?? "");
        const roles = getTable("user_roles")
          .filter((r) => r["user_id"] === targetId)
          .map((r) => String(r["role"]));
        if (roles.includes("admin")) return { data: "admin", error: null };
        if (roles.includes("armazenista")) return { data: "armazenista", error: null };
        return { data: "vendedor", error: null };
      }
      if (fn === "get_visible_products") {
        const session = readSession();
        if (!session) return { data: null, error: new Error("Sessão expirada.") };
        const userRoles = getTable("user_roles")
          .filter((r) => r["user_id"] === session.user.id)
          .map((r) => String(r["role"]));
        const role = userRoles.includes("admin")
          ? "admin"
          : userRoles.includes("armazenista")
            ? "armazenista"
            : "vendedor";
        const prods = getTable("commercial_products").map((p) => {
          const qty = Number(p["stock_quantity"] ?? 0);
          const threshold = Number(p["low_stock_threshold"] ?? 0);
          const availability =
            qty <= 0 ? "indisponivel" : qty <= threshold ? "baixo" : "disponivel";
          return {
            id: p["id"],
            sku: p["sku"],
            name: p["name"],
            unit: p["unit"],
            unit_price: p["unit_price"],
            availability,
            visible_quantity:
              role === "admin" || role === "armazenista" || qty <= threshold ? qty : null,
            low_stock_threshold: role === "admin" ? threshold : null,
            active: p["active"] !== false,
          };
        });
        return { data: prods, error: null };
      }
      if (fn === "create_commercial_order") {
        const session = readSession();
        if (!session) return { data: null, error: new Error("Sessão expirada.") };
        const userRoles = getTable("user_roles")
          .filter((r) => r["user_id"] === session.user.id)
          .map((r) => String(r["role"]));
        const role = userRoles.includes("admin")
          ? "admin"
          : userRoles.includes("armazenista")
            ? "armazenista"
            : "vendedor";
        if (role !== "admin" && role !== "vendedor") {
          return { data: null, error: new Error("Sem permissão para criar encomendas.") };
        }
        const companyId = String(args?.["_company_id"] ?? "");
        const expectedDate = String(args?.["_expected_delivery_date"] ?? todayDate());
        const items = Array.isArray(args?.["_items"])
          ? (args["_items"] as Array<{ qty?: number; unit_price?: number }>)
          : [];
        const notes = typeof args?.["_notes"] === "string" ? args["_notes"].trim() : "";
        const fromVisitId =
          typeof args?.["_from_visit_id"] === "string" && args["_from_visit_id"]
            ? args["_from_visit_id"]
            : null;
        const submit = Boolean(args?.["_submit_to_primavera"]);
        const total = items.reduce(
          (sum, item) => sum + Number(item.qty ?? 0) * Number(item.unit_price ?? 0),
          0,
        );
        const id = crypto.randomUUID();
        const year = new Date().getFullYear();
        const code = id.replace(/-/g, "").slice(0, 5).toUpperCase();
        const created: Row = {
          id,
          order_number: `ENC-${year}-${code}`,
          company_id: companyId,
          seller_id: session.user.id,
          from_visit_id: fromVisitId,
          status: submit ? "pendente_primavera" : "iniciado",
          expected_delivery_date: expectedDate,
          primavera_ref: null,
          total_amount: Math.max(0, total),
          items,
          notes: notes || null,
          created_at: nowIso(),
          updated_at: nowIso(),
        };
        getTable("commercial_orders").push(created);
        const profile = getTable("profiles").find((p) => p["id"] === session.user.id);
        const changedByName = String(
          profile?.["display_name"] ??
            session.user.user_metadata["display_name"] ??
            session.user.email,
        );
        getTable("commercial_order_events").push({
          id: crypto.randomUUID(),
          order_id: id,
          from_status: null,
          to_status: "iniciado",
          changed_by: session.user.id,
          changed_by_name: changedByName,
          note: fromVisitId
            ? "Encomenda iniciada a partir de visita comercial."
            : "Encomenda iniciada pelo vendedor.",
          is_delay: false,
          created_at: nowIso(),
        });
        if (submit) {
          getTable("commercial_order_events").push({
            id: crypto.randomUUID(),
            order_id: id,
            from_status: "iniciado",
            to_status: "pendente_primavera",
            changed_by: session.user.id,
            changed_by_name: changedByName,
            note: "Submetida pelo vendedor para registo no Primavera.",
            is_delay: false,
            created_at: nowIso(),
          });
        }
        return { data: { ...created }, error: null };
      }
      if (fn === "transition_order_status") {
        const session = readSession();
        if (!session) return { data: null, error: new Error("Sessão expirada.") };
        const orderId = String(args?.["_order_id"] ?? "");
        const toStatus = String(args?.["_to_status"] ?? "");
        const note = typeof args?.["_note"] === "string" ? args["_note"].trim() : "";
        const isDelay = Boolean(args?.["_is_delay"]);
        const primaveraRef =
          typeof args?.["_primavera_ref"] === "string" ? args["_primavera_ref"].trim() : "";
        const order = getTable("commercial_orders").find((o) => o["id"] === orderId);
        if (!order) return { data: null, error: new Error("Encomenda não encontrada.") };
        const userRoles = getTable("user_roles")
          .filter((r) => r["user_id"] === session.user.id)
          .map((r) => String(r["role"]));
        const role = userRoles.includes("admin")
          ? "admin"
          : userRoles.includes("armazenista")
            ? "armazenista"
            : "vendedor";
        const prevStatus = String(order["status"]);
        const allowed =
          role === "admin" ||
          (role === "vendedor" &&
            order["seller_id"] === session.user.id &&
            prevStatus === "iniciado" &&
            toStatus === "pendente_primavera") ||
          (role === "armazenista" &&
            ((prevStatus === "faturado" && toStatus === "recebido") ||
              (prevStatus === "recebido" && toStatus === "em_preparacao") ||
              (prevStatus === "em_preparacao" && toStatus === "pronto_entrega")));
        if (!allowed) {
          return {
            data: null,
            error: new Error("Sem permissão para alterar esta encomenda para este estado."),
          };
        }
        const profile = getTable("profiles").find((p) => p["id"] === session.user.id);
        const changedByName = String(
          profile?.["display_name"] ??
            session.user.user_metadata["display_name"] ??
            session.user.email,
        );
        getTable("commercial_order_events").push({
          id: crypto.randomUUID(),
          order_id: orderId,
          from_status: prevStatus,
          to_status: toStatus,
          changed_by: session.user.id,
          changed_by_name: changedByName,
          note: note || null,
          is_delay: isDelay,
          created_at: nowIso(),
        });
        order["status"] = toStatus;
        if (primaveraRef) order["primavera_ref"] = primaveraRef;
        order["updated_at"] = nowIso();
        return { data: { ...order }, error: null };
      }
      if (fn === "set_user_commercial_role") {
        const session = readSession();
        if (!session) return { data: null, error: new Error("Sessão expirada.") };
        const isAdmin = getTable("user_roles").some(
          (r) => r["user_id"] === session.user.id && r["role"] === "admin",
        );
        if (!isAdmin) {
          return { data: null, error: new Error("Apenas administradores podem gerir permissões.") };
        }
        const targetId = String(args?.["_target_user_id"] ?? "");
        const newRole = String(args?.["_role"] ?? "");
        if (!["admin", "vendedor", "armazenista"].includes(newRole)) {
          return { data: null, error: new Error("Perfil inválido.") };
        }
        const rolesTable = getTable("user_roles");
        for (let i = rolesTable.length - 1; i >= 0; i--) {
          const row = rolesTable[i];
          if (
            row &&
            row["user_id"] === targetId &&
            ["admin", "vendedor", "armazenista"].includes(String(row["role"]))
          ) {
            rolesTable.splice(i, 1);
          }
        }
        rolesTable.push({
          id: crypto.randomUUID(),
          user_id: targetId,
          role: newRole,
          created_at: nowIso(),
        });
        return { data: null, error: null };
      }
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
