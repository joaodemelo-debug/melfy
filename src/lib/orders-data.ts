import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { CommercialRole, OrderStatus, VisitOutcome } from "./orders";

export type CommercialCompany = {
  id: string;
  name: string;
  nuit: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  location: string | null;
  assigned_seller_id: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type VisibleProduct = {
  id: string;
  sku: string;
  name: string;
  unit: string;
  unit_price: number;
  availability: "disponivel" | "baixo" | "indisponivel";
  visible_quantity: number | null;
  low_stock_threshold: number | null;
  active: boolean;
};

export type OrderItem = {
  product_id: string;
  name: string;
  qty: number;
  unit_price: number;
};

export type CommercialOrder = {
  id: string;
  order_number: string;
  company_id: string;
  seller_id: string;
  from_visit_id: string | null;
  status: OrderStatus;
  expected_delivery_date: string;
  primavera_ref: string | null;
  total_amount: number;
  items: OrderItem[];
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type CommercialOrderEvent = {
  id: string;
  order_id: string;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  changed_by: string | null;
  changed_by_name: string | null;
  note: string | null;
  is_delay: boolean;
  created_at: string;
};

export type CommercialVisit = {
  id: string;
  company_id: string;
  seller_id: string;
  visit_date: string;
  outcome: VisitOutcome;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type TeamMember = {
  id: string;
  email: string | null;
  display_name: string | null;
  role: CommercialRole;
};

type LooseResult<T> = Promise<{ data: T | null; error: { message?: string } | null }>;
type LooseQuery = {
  select: (cols?: string) => LooseQuery;
  insert: (values: Record<string, unknown> | Record<string, unknown>[]) => LooseQuery;
  update: (values: Record<string, unknown>) => LooseQuery;
  delete: () => LooseQuery;
  eq: (col: string, val: unknown) => LooseQuery;
  order: (col: string, opts?: { ascending?: boolean }) => LooseQuery;
  single: () => LooseResult<unknown>;
  then: PromiseLike<{ data: unknown; error: { message?: string } | null }>["then"];
};
type LooseClient = {
  from: (table: string) => LooseQuery;
  rpc: (fn: string, args?: Record<string, unknown>) => LooseResult<unknown>;
};

const db = supabase as unknown as LooseClient;

function throwIfError(error: { message?: string } | null | undefined, fallback: string): void {
  if (error) {
    throw new Error(error.message || fallback);
  }
}

async function currentUser() {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Sessão expirada. Inicie sessão novamente.");
  return data.user;
}

export function useCommercialRole() {
  return useQuery({
    queryKey: ["commercial-role"],
    queryFn: async (): Promise<CommercialRole> => {
      const user = await currentUser();
      const { data, error } = await db.rpc("get_commercial_role", { _user_id: user.id });
      if (!error && (data === "admin" || data === "vendedor" || data === "armazenista")) {
        return data;
      }
      const { data: isAdmin } = await supabase.rpc("has_role", {
        _user_id: user.id,
        _role: "admin",
      });
      return isAdmin ? "admin" : "vendedor";
    },
  });
}

export function useCommercialTeam() {
  return useQuery({
    queryKey: ["commercial-team"],
    queryFn: async (): Promise<TeamMember[]> => {
      const [{ data: profiles, error: pErr }, { data: roles, error: rErr }] = await Promise.all([
        db.from("profiles").select("id,email,display_name").order("display_name"),
        db.from("user_roles").select("user_id,role"),
      ]);
      throwIfError(pErr, "Não foi possível carregar a equipa.");
      throwIfError(rErr, "Não foi possível carregar os perfis.");
      const roleMap = new Map<string, CommercialRole>();
      for (const row of (roles as Array<{ user_id: string; role: string }> | null) ?? []) {
        const current = roleMap.get(row.user_id);
        if (row.role === "admin") roleMap.set(row.user_id, "admin");
        else if (row.role === "armazenista" && current !== "admin") {
          roleMap.set(row.user_id, "armazenista");
        } else if (row.role === "vendedor" && !current) {
          roleMap.set(row.user_id, "vendedor");
        }
      }
      return (
        (profiles as Array<{
          id: string;
          email: string | null;
          display_name: string | null;
        }> | null) ?? []
      ).map((p) => ({
        id: p.id,
        email: p.email,
        display_name: p.display_name,
        role: roleMap.get(p.id) ?? "vendedor",
      }));
    },
  });
}

export function useCommercialCompanies() {
  return useQuery({
    queryKey: ["commercial-companies"],
    queryFn: async (): Promise<CommercialCompany[]> => {
      const { data, error } = await db.from("commercial_companies").select("*").order("name");
      throwIfError(error, "Não foi possível carregar as empresas.");
      return (data as CommercialCompany[] | null) ?? [];
    },
  });
}

export function useVisibleProducts() {
  return useQuery({
    queryKey: ["commercial-products"],
    queryFn: async (): Promise<VisibleProduct[]> => {
      const { data, error } = await db.rpc("get_visible_products");
      throwIfError(error, "Não foi possível carregar o catálogo de stock.");
      return ((data as VisibleProduct[] | null) ?? []).map((p) => ({
        ...p,
        unit_price: Number(p.unit_price ?? 0),
        visible_quantity: p.visible_quantity === null ? null : Number(p.visible_quantity),
        low_stock_threshold: p.low_stock_threshold === null ? null : Number(p.low_stock_threshold),
      }));
    },
  });
}

export function useCommercialOrders() {
  return useQuery({
    queryKey: ["commercial-orders"],
    queryFn: async (): Promise<CommercialOrder[]> => {
      const { data, error } = await db
        .from("commercial_orders")
        .select("*")
        .order("expected_delivery_date", { ascending: true });
      throwIfError(error, "Não foi possível carregar as encomendas.");
      return ((data as CommercialOrder[] | null) ?? []).map((o) => ({
        ...o,
        total_amount: Number(o.total_amount ?? 0),
        items: Array.isArray(o.items) ? o.items : [],
      }));
    },
  });
}

export function useCommercialOrderEvents(orderId?: string | null) {
  return useQuery({
    queryKey: ["commercial-order-events", orderId ?? "all"],
    enabled: orderId === undefined ? true : Boolean(orderId),
    queryFn: async (): Promise<CommercialOrderEvent[]> => {
      let query = db.from("commercial_order_events").select("*");
      if (orderId) query = query.eq("order_id", orderId);
      const { data, error } = await query.order("created_at", { ascending: true });
      throwIfError(error, "Não foi possível carregar a timeline da encomenda.");
      return (data as CommercialOrderEvent[] | null) ?? [];
    },
  });
}

export function useCommercialVisits() {
  return useQuery({
    queryKey: ["commercial-visits"],
    queryFn: async (): Promise<CommercialVisit[]> => {
      const { data, error } = await db
        .from("commercial_visits")
        .select("*")
        .order("visit_date", { ascending: false });
      throwIfError(error, "Não foi possível carregar as visitas.");
      return (data as CommercialVisit[] | null) ?? [];
    },
  });
}

function useInvalidateCommercial() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["commercial-companies"] });
    void qc.invalidateQueries({ queryKey: ["commercial-orders"] });
    void qc.invalidateQueries({ queryKey: ["commercial-order-events"] });
    void qc.invalidateQueries({ queryKey: ["commercial-visits"] });
    void qc.invalidateQueries({ queryKey: ["commercial-products"] });
    void qc.invalidateQueries({ queryKey: ["commercial-team"] });
    void qc.invalidateQueries({ queryKey: ["commercial-role"] });
  };
}

export function useSaveCompany() {
  const invalidate = useInvalidateCommercial();
  return useMutation({
    mutationFn: async (input: {
      id?: string | undefined;
      name: string;
      nuit?: string | null;
      contact_name?: string | null;
      contact_phone?: string | null;
      location?: string | null;
      assigned_seller_id?: string | null;
      notes?: string | null;
    }) => {
      const user = await currentUser();
      const payload = {
        name: input.name.trim(),
        nuit: input.nuit?.trim() || null,
        contact_name: input.contact_name?.trim() || null,
        contact_phone: input.contact_phone?.trim() || null,
        location: input.location?.trim() || null,
        assigned_seller_id: input.assigned_seller_id || user.id,
        notes: input.notes?.trim() || null,
        updated_at: new Date().toISOString(),
      };
      if (input.id) {
        const { error } = await db.from("commercial_companies").update(payload).eq("id", input.id);
        throwIfError(error, "Não foi possível atualizar a empresa.");
      } else {
        const { error } = await db
          .from("commercial_companies")
          .insert({ ...payload, created_by: user.id });
        throwIfError(error, "Não foi possível criar a empresa.");
      }
    },
    onSuccess: invalidate,
  });
}

export function useSaveVisit() {
  const invalidate = useInvalidateCommercial();
  return useMutation({
    mutationFn: async (input: {
      id?: string | undefined;
      company_id: string;
      visit_date: string;
      outcome: VisitOutcome;
      notes?: string | null;
    }) => {
      const user = await currentUser();
      const payload = {
        company_id: input.company_id,
        seller_id: user.id,
        visit_date: input.visit_date,
        outcome: input.outcome,
        notes: input.notes?.trim() || null,
        updated_at: new Date().toISOString(),
      };
      if (input.id) {
        const { error } = await db.from("commercial_visits").update(payload).eq("id", input.id);
        throwIfError(error, "Não foi possível atualizar a visita.");
      } else {
        const { error } = await db.from("commercial_visits").insert(payload);
        throwIfError(error, "Não foi possível registar a visita.");
      }
    },
    onSuccess: invalidate,
  });
}

export function useCreateOrder() {
  const invalidate = useInvalidateCommercial();
  return useMutation({
    mutationFn: async (input: {
      company_id: string;
      expected_delivery_date: string;
      from_visit_id?: string | null;
      notes?: string | null;
      items: OrderItem[];
      submitToPrimavera?: boolean;
    }) => {
      const { data: created, error } = await db.rpc("create_commercial_order", {
        _company_id: input.company_id,
        _expected_delivery_date: input.expected_delivery_date,
        _items: input.items,
        _notes: input.notes?.trim() || null,
        _from_visit_id: input.from_visit_id || null,
        _submit_to_primavera: Boolean(input.submitToPrimavera),
      });
      throwIfError(error, "Não foi possível criar a encomenda.");
      return created as CommercialOrder | null;
    },
    onSuccess: invalidate,
  });
}

export function useTransitionOrder() {
  const invalidate = useInvalidateCommercial();
  return useMutation({
    mutationFn: async (input: {
      order_id: string;
      to_status: OrderStatus;
      note?: string;
      is_delay?: boolean;
      primavera_ref?: string;
    }) => {
      const { error } = await db.rpc("transition_order_status", {
        _order_id: input.order_id,
        _to_status: input.to_status,
        _note: input.note?.trim() || null,
        _is_delay: Boolean(input.is_delay),
        _primavera_ref: input.primavera_ref?.trim() || null,
      });
      throwIfError(error, "Não foi possível atualizar o estado da encomenda.");
    },
    onSuccess: invalidate,
  });
}

export function useUpdateProductStock() {
  const invalidate = useInvalidateCommercial();
  return useMutation({
    mutationFn: async (input: {
      id: string;
      stock_quantity: number;
      low_stock_threshold: number;
    }) => {
      const { error } = await db
        .from("commercial_products")
        .update({
          stock_quantity: Math.max(0, Math.floor(input.stock_quantity)),
          low_stock_threshold: Math.max(0, Math.floor(input.low_stock_threshold)),
          updated_at: new Date().toISOString(),
        })
        .eq("id", input.id);
      throwIfError(error, "Não foi possível atualizar o stock.");
    },
    onSuccess: invalidate,
  });
}

export function useSetCommercialRole() {
  const invalidate = useInvalidateCommercial();
  return useMutation({
    mutationFn: async (input: { user_id: string; role: CommercialRole }) => {
      const { error } = await db.rpc("set_user_commercial_role", {
        _target_user_id: input.user_id,
        _role: input.role,
      });
      throwIfError(error, "Não foi possível atualizar o perfil do utilizador.");
    },
    onSuccess: invalidate,
  });
}
