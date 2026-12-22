export type CommercialRole = "admin" | "vendedor" | "armazenista";

export type OrderStatus =
  | "iniciado"
  | "pendente_primavera"
  | "pendente_aprovacao"
  | "faturado"
  | "recebido"
  | "em_preparacao"
  | "pronto_entrega"
  | "saiu_entrega"
  | "concluido";

export type VisitOutcome = "agendada" | "bem_sucedida" | "sem_sucesso" | "adiada" | "reagendada";

export type CalendarViewMode = "day" | "week" | "month";

export type OrderStageMeta = {
  step: string;
  index: number;
  status: OrderStatus;
  label: string;
  shortLabel: string;
  description: string;
  ownerRole: CommercialRole;
  tone: "slate" | "amber" | "violet" | "sky" | "cyan" | "orange" | "emerald" | "indigo" | "green";
};

export const ORDER_STAGES: readonly OrderStageMeta[] = [
  {
    step: "01",
    index: 0,
    status: "iniciado",
    label: "Iniciado",
    shortLabel: "Iniciado",
    description: "Início da encomenda pelo vendedor",
    ownerRole: "vendedor",
    tone: "slate",
  },
  {
    step: "02",
    index: 1,
    status: "pendente_primavera",
    label: "Pendente de registo no Primavera",
    shortLabel: "Pend. Primavera",
    description: "Finalização da encomenda pelo vendedor",
    ownerRole: "vendedor",
    tone: "amber",
  },
  {
    step: "03",
    index: 2,
    status: "pendente_aprovacao",
    label: "Pendente de aprovação da direção",
    shortLabel: "Pend. direção",
    description: "Registo da encomenda no Primavera",
    ownerRole: "admin",
    tone: "violet",
  },
  {
    step: "04",
    index: 3,
    status: "faturado",
    label: "Faturado",
    shortLabel: "Faturado",
    description: "Aprovação e faturação",
    ownerRole: "admin",
    tone: "sky",
  },
  {
    step: "05",
    index: 4,
    status: "recebido",
    label: "Recebido",
    shortLabel: "Recebido",
    description: "Receção pelo armazém",
    ownerRole: "armazenista",
    tone: "cyan",
  },
  {
    step: "06",
    index: 5,
    status: "em_preparacao",
    label: "Em preparação",
    shortLabel: "Em preparação",
    description: "Preparação dos produtos",
    ownerRole: "armazenista",
    tone: "orange",
  },
  {
    step: "07",
    index: 6,
    status: "pronto_entrega",
    label: "Pronto para entrega",
    shortLabel: "Pronto",
    description: "Finalização da preparação",
    ownerRole: "armazenista",
    tone: "emerald",
  },
  {
    step: "08",
    index: 7,
    status: "saiu_entrega",
    label: "Saiu para entrega",
    shortLabel: "Em entrega",
    description: "Expedição da encomenda",
    ownerRole: "admin",
    tone: "indigo",
  },
  {
    step: "09",
    index: 8,
    status: "concluido",
    label: "Concluído",
    shortLabel: "Concluído",
    description: "Confirmação da entrega ao cliente",
    ownerRole: "admin",
    tone: "green",
  },
] as const;

export const WAREHOUSE_VISIBLE_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "faturado",
  "recebido",
  "em_preparacao",
  "pronto_entrega",
  "saiu_entrega",
  "concluido",
]);

export const ROLE_META: Record<
  CommercialRole,
  { label: string; summary: string; permissions: readonly string[] }
> = {
  admin: {
    label: "Administrador",
    summary: "Controlo total sobre utilizadores, encomendas, estados, stock e indicadores.",
    permissions: [
      "Gestão de utilizadores e permissões",
      "Confirmação e acompanhamento das encomendas",
      "Gestão de todos os estados do fluxo operacional",
      "Acesso aos relatórios, stock real e limites",
      "Visualização geral das operações",
    ],
  },
  vendedor: {
    label: "Vendedor",
    summary: "Gestão comercial das suas empresas, visitas e submissão de encomendas.",
    permissions: [
      "Criação e submissão de encomendas",
      "Registo de visitas comerciais",
      "Gestão das empresas sob sua responsabilidade",
      "Acompanhamento das suas encomendas e calendário",
      "Visibilidade simplificada da disponibilidade de stock",
    ],
  },
  armazenista: {
    label: "Armazenista",
    summary: "Execução logística das encomendas faturadas destinadas ao armazém.",
    permissions: [
      "Consulta das encomendas destinadas ao armazém",
      "Confirmação da receção das encomendas",
      "Gestão da preparação dos produtos",
      "Atualização dos estados de armazém",
      "Confirmação de pronto para entrega",
    ],
  },
};

export const VISIT_OUTCOME_META: Record<
  VisitOutcome,
  { label: string; badgeClass: string; isCompleted: boolean }
> = {
  agendada: {
    label: "Agendada",
    badgeClass: "border-sky-500/30 bg-sky-500/15 text-sky-300",
    isCompleted: false,
  },
  bem_sucedida: {
    label: "Bem-sucedida",
    badgeClass: "border-emerald-500/30 bg-emerald-500/15 text-emerald-300",
    isCompleted: true,
  },
  sem_sucesso: {
    label: "Sem sucesso",
    badgeClass: "border-rose-500/30 bg-rose-500/15 text-rose-300",
    isCompleted: true,
  },
  adiada: {
    label: "Adiada",
    badgeClass: "border-amber-500/30 bg-amber-500/15 text-amber-300",
    isCompleted: false,
  },
  reagendada: {
    label: "Reagendada",
    badgeClass: "border-violet-500/30 bg-violet-500/15 text-violet-300",
    isCompleted: false,
  },
};

export function getStageMeta(status: OrderStatus): OrderStageMeta {
  return ORDER_STAGES.find((stage) => stage.status === status) ?? ORDER_STAGES[0]!;
}

export function stageBadgeClasses(status: OrderStatus): string {
  switch (status) {
    case "iniciado":
      return "border-slate-400/35 bg-slate-500/15 text-slate-200";
    case "pendente_primavera":
      return "border-amber-400/35 bg-amber-500/15 text-amber-300";
    case "pendente_aprovacao":
      return "border-violet-400/35 bg-violet-500/15 text-violet-300";
    case "faturado":
      return "border-sky-400/35 bg-sky-500/15 text-sky-300";
    case "recebido":
      return "border-cyan-400/35 bg-cyan-500/15 text-cyan-300";
    case "em_preparacao":
      return "border-orange-400/35 bg-orange-500/15 text-orange-300";
    case "pronto_entrega":
      return "border-emerald-400/35 bg-emerald-500/15 text-emerald-300";
    case "saiu_entrega":
      return "border-indigo-400/35 bg-indigo-500/15 text-indigo-300";
    case "concluido":
      return "border-green-400/40 bg-green-500/20 text-green-300";
  }
}

export type OrderRecordRef = {
  seller_id: string;
  status: OrderStatus;
  expected_delivery_date: string;
};

export function canViewOrder(
  role: CommercialRole,
  userId: string,
  order: Pick<OrderRecordRef, "seller_id" | "status">,
): boolean {
  if (role === "admin") return true;
  if (role === "vendedor") return order.seller_id === userId;
  return WAREHOUSE_VISIBLE_STATUSES.has(order.status);
}

export function allowedNextStatuses(
  role: CommercialRole,
  userId: string,
  order: Pick<OrderRecordRef, "seller_id" | "status">,
): OrderStatus[] {
  if (role === "admin") {
    return ORDER_STAGES.map((s) => s.status).filter((status) => status !== order.status);
  }
  if (role === "vendedor") {
    if (order.seller_id !== userId) return [];
    if (order.status === "iniciado") return ["pendente_primavera"];
    return [];
  }
  if (order.status === "faturado") return ["recebido"];
  if (order.status === "recebido") return ["em_preparacao"];
  if (order.status === "em_preparacao") return ["pronto_entrega"];
  return [];
}

export function canTransitionOrder(
  role: CommercialRole,
  userId: string,
  order: Pick<OrderRecordRef, "seller_id" | "status">,
  toStatus: OrderStatus,
): boolean {
  return allowedNextStatuses(role, userId, order).includes(toStatus);
}

export function isOrderDelayed(
  order: Pick<OrderRecordRef, "status" | "expected_delivery_date">,
  todayISO: string,
): boolean {
  if (order.status === "concluido") return false;
  return order.expected_delivery_date.slice(0, 10) < todayISO.slice(0, 10);
}

export type TimelineEventRef = {
  to_status: OrderStatus;
  created_at: string;
};

export function formatDurationMs(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 60000));
  if (safe < 1) return "< 1 min";
  const days = Math.floor(safe / (60 * 24));
  const hours = Math.floor((safe % (60 * 24)) / 60);
  const mins = safe % 60;
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  return `${mins} min`;
}

/**
 * Calcula o tempo de permanência em cada etapa registada na timeline.
 */
export function computeStageDurations(
  events: readonly TimelineEventRef[],
  nowMs: number = Date.now(),
): Map<OrderStatus, number> {
  const sorted = [...events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const durations = new Map<OrderStatus, number>();
  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i]!;
    const startMs = Date.parse(current.created_at);
    const nextMs = i + 1 < sorted.length ? Date.parse(sorted[i + 1]!.created_at) : nowMs;
    if (!Number.isFinite(startMs) || !Number.isFinite(nextMs)) continue;
    const prev = durations.get(current.to_status) ?? 0;
    durations.set(current.to_status, prev + Math.max(0, nextMs - startMs));
  }
  return durations;
}

export function formatStockVisibility(args: {
  role: CommercialRole;
  availability: "disponivel" | "baixo" | "indisponivel";
  visibleQuantity: number | null;
  unit?: string;
}): { label: string; tone: "ok" | "low" | "out" } {
  const { role, availability, visibleQuantity, unit = "unidades" } = args;
  if (role === "admin" || role === "armazenista") {
    if (availability === "indisponivel") return { label: "Esgotado (0)", tone: "out" };
    if (availability === "baixo") {
      return {
        label: `${visibleQuantity ?? 0} ${unit} (stock baixo)`,
        tone: "low",
      };
    }
    return {
      label: `${visibleQuantity ?? 0} ${unit}`,
      tone: "ok",
    };
  }
  // Vendedor: oculta quantidades reais em condições normais
  if (availability === "indisponivel") return { label: "Indisponível", tone: "out" };
  if (availability === "baixo") {
    const count = visibleQuantity ?? 0;
    return {
      label: count === 1 ? "Resta apenas 1 unidade" : `Restam apenas ${count} ${unit}`,
      tone: "low",
    };
  }
  return { label: "Disponível", tone: "ok" };
}

export type CompanyVisitRef = {
  visit_date: string;
  outcome: VisitOutcome;
};

export type CompanyOrderRef = {
  created_at: string;
  from_visit_id?: string | null;
  status: OrderStatus;
};

export function computeCompanyMetrics(args: {
  visits: readonly CompanyVisitRef[];
  orders: readonly CompanyOrderRef[];
  from?: string;
  to?: string;
}) {
  const { visits, orders, from, to } = args;
  const inRange = (dateStr: string) => {
    const d = dateStr.slice(0, 10);
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  };
  const scopedVisits = visits.filter((v) => inRange(v.visit_date));
  const scopedOrders = orders.filter((o) => inRange(o.created_at));

  const bemSucedidas = scopedVisits.filter((v) => v.outcome === "bem_sucedida").length;
  const semSucesso = scopedVisits.filter((v) => v.outcome === "sem_sucesso").length;
  const adiadas = scopedVisits.filter((v) => v.outcome === "adiada").length;
  const reagendadas = scopedVisits.filter((v) => v.outcome === "reagendada").length;
  const agendadas = scopedVisits.filter((v) => v.outcome === "agendada").length;
  const totalRealizadas = bemSucedidas + semSucesso;
  const encomendasResultantes = scopedOrders.filter((o) => Boolean(o.from_visit_id)).length;
  const taxaConversao =
    totalRealizadas > 0 ? Math.round((encomendasResultantes / totalRealizadas) * 100) : 0;

  return {
    totalVisitas: scopedVisits.length,
    totalRealizadas,
    bemSucedidas,
    semSucesso,
    adiadas,
    reagendadas,
    agendadas,
    totalEncomendas: scopedOrders.length,
    encomendasConcluidas: scopedOrders.filter((o) => o.status === "concluido").length,
    encomendasPendentes: scopedOrders.filter((o) => o.status !== "concluido").length,
    encomendasResultantes,
    taxaConversao,
  };
}

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function getCalendarDays(
  anchorISO: string,
  view: CalendarViewMode,
): { date: string; inCurrentMonth: boolean }[] {
  const [y = 2026, m = 1, day = 1] = anchorISO.slice(0, 10).split("-").map(Number);
  const anchor = new Date(y, m - 1, day);

  if (view === "day") {
    return [{ date: toISODate(anchor), inCurrentMonth: true }];
  }

  if (view === "week") {
    const weekday = (anchor.getDay() + 6) % 7; // Monday = 0
    const start = new Date(anchor);
    start.setDate(anchor.getDate() - weekday);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return { date: toISODate(d), inCurrentMonth: d.getMonth() === anchor.getMonth() };
    });
  }

  // Month grid (Monday–Sunday full weeks)
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const startOffset = (first.getDay() + 6) % 7;
  const start = new Date(first);
  start.setDate(first.getDate() - startOffset);

  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  const endOffset = 6 - ((last.getDay() + 6) % 7);
  const totalDays = startOffset + last.getDate() + endOffset;

  return Array.from({ length: totalDays }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return { date: toISODate(d), inCurrentMonth: d.getMonth() === anchor.getMonth() };
  });
}

export function shiftCalendarAnchor(
  anchorISO: string,
  view: CalendarViewMode,
  delta: -1 | 1,
): string {
  const [y = 2026, m = 1, day = 1] = anchorISO.slice(0, 10).split("-").map(Number);
  const d = new Date(y, m - 1, day);
  if (view === "day") d.setDate(d.getDate() + delta);
  else if (view === "week") d.setDate(d.getDate() + delta * 7);
  else d.setMonth(d.getMonth() + delta);
  return toISODate(d);
}
