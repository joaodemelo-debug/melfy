export type PlanId = "pessoal" | "avancado";
export type Feature = "multi_accounts" | "photos" | "savings" | "transfers" | "household" | "export" | "budget_categories" | "connect";

export const PLANS: Record<PlanId, { name: string; price: number; yearly: number; tagline: string; features: Feature[]; perks: string[] }> = {
  pessoal: {
    name: "Free", price: 0, yearly: 0,
    tagline: "O essencial para organizar as suas finanças.", features: [],
    perks: [
      "Registo ilimitado de receitas e despesas",
      "Histórico completo de movimentações",
      "Até 2 contas financeiras",
      "Categorias personalizadas",
      "Orçamento mensal geral",
      "Relatórios financeiros básicos",
      "Até 3 despesas fixas",
      "Sincronização entre dispositivos",
    ],
  },
  avancado: {
    name: "Avançado", price: 350, yearly: 3500,
    tagline: "Mais controlo, flexibilidade e análise financeira.",
    features: ["multi_accounts", "photos", "transfers", "household", "budget_categories", "connect"],
    perks: [
      "Tudo o que está incluído no Free",
      "Contas financeiras ilimitadas",
      "Transferências entre contas",
      "Fotografias de comprovativos e compras",
      "Orçamentos por categoria",
      "Despesas fixas ilimitadas",
      "Relatórios avançados e comparação de períodos",
      "Melfy Connect, quando disponível",
    ],
  },
};

export const PLAN_IDS: PlanId[] = ["pessoal", "avancado"];
export const ACCOUNT_LIMIT: Record<PlanId, number> = { pessoal: 2, avancado: Infinity };
export const FIXED_BILL_LIMIT: Record<PlanId, number> = { pessoal: 3, avancado: Infinity };

export const ESCALEPAY_CHECKOUT = {
  avancado: {
    monthly: "https://checkout.escalepay.com/4940788",
    yearly: "https://checkout.escalepay.com/6142996",
  },
} as const;

export function hasFeature(plan: PlanId, f: Feature): boolean {
  return PLANS[plan].features.includes(f);
}

export function hasSubscriptionAccess(subscription: { status: string; expires_at: string | null } | null | undefined, today: string): boolean {
  return Boolean(subscription && subscription.status === "active" && (!subscription.expires_at || subscription.expires_at.slice(0, 10) >= today));
}

export function effectivePlan(sub: { plan: string; status: string; expires_at: string | null } | null | undefined, today: string): PlanId {
  if (!sub || !hasSubscriptionAccess(sub, today)) return "pessoal";
  return sub.plan === "avancado" || sub.plan === "casa" ? "avancado" : "pessoal";
}


// Legacy manual receipt review remains available for existing pending requests.
export const PAYMENT = {
  holder: "João de Melo Salomão Massingue",
  contact: "852082348",
  methods: [
    { label: "M-Pesa", fields: [{ name: "Número", value: "852082348" }] },
    { label: "e-Mola", fields: [{ name: "Número", value: "874677196" }] },
    {
      label: "Millennium BIM",
      fields: [
        { name: "NIB", value: "0001 00000125392414257" },
        { name: "Número de conta", value: "1253924142" },
      ],
    },
  ],
};
