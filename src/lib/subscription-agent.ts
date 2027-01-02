export type BillingCycle = "mensal" | "anual";

export type SubscriptionLifecycleState =
  "free" | "active" | "expiring_soon" | "expired" | "suspended" | "pending";

export type SubscriptionAgentAction =
  "activated" | "renewed" | "expired_downgraded" | "deactivated" | "manual_update";

export type SubscriptionAgentSource =
  "agent_cron" | "escalepay_webhook" | "receipt_approval" | "admin_manual" | "free_activation";

export interface SubscriptionLike {
  plan: string;
  status: string;
  expires_at: string | null;
  started_at?: string | null | undefined;
  billing_cycle?: string | null | undefined;
}

export interface ComputedSubscriptionPeriod {
  startedAt: string;
  expiresAt: string;
  nextPaymentDate: string;
  action: "activated" | "renewed";
}

export const EXPIRING_SOON_DAYS = 5;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parseIsoDate(isoDate: string): { year: number; month: number; day: number } {
  const clean = isoDate.slice(0, 10);
  const match = ISO_DATE_RE.exec(clean);
  if (!match) {
    throw new Error(`Data inválida (esperado YYYY-MM-DD): ${isoDate}`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

function daysInMonthUtc(year: number, month1To12: number): number {
  return new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
}

/**
 * Adds exact calendar months in UTC, preserving the anniversary day and clamping
 * to the last valid day of shorter months (e.g. 2027-01-31 + 1 month -> 2027-02-28).
 */
export function addCalendarMonths(isoDate: string, monthsToAdd: number): string {
  const { year, month, day } = parseIsoDate(isoDate);
  const totalMonths = year * 12 + (month - 1) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (((totalMonths % 12) + 12) % 12) + 1;
  const maxDay = daysInMonthUtc(targetYear, targetMonth);
  const targetDay = Math.min(day, maxDay);
  return `${targetYear}-${pad2(targetMonth)}-${pad2(targetDay)}`;
}

/**
 * Calculates the next payment / expiration date based on the billing cycle:
 * - mensal: same calendar day next month (e.g. day 2 -> day 2 of next month)
 * - anual: same calendar day next year
 */
export function addBillingCycle(isoDate: string, cycle: BillingCycle): string {
  return addCalendarMonths(isoDate, cycle === "anual" ? 12 : 1);
}

/**
 * Computes the start and expiration (next payment) dates for activating or renewing
 * a subscription. Active future paid subscriptions extend from their current
 * expiration date so remaining paid days are never lost.
 */
export function computeSubscriptionPeriod(input: {
  today: string;
  cycle: BillingCycle;
  currentExpiresAt?: string | null | undefined;
  currentStartedAt?: string | null | undefined;
  currentStatus?: string | null | undefined;
  currentPlan?: string | null | undefined;
}): ComputedSubscriptionPeriod {
  const today = input.today.slice(0, 10);
  const currentExpires = input.currentExpiresAt?.slice(0, 10) ?? null;
  const isPaid = input.currentPlan === "avancado" || input.currentPlan === "casa";
  const isActiveFuturePaid =
    isPaid &&
    input.currentStatus === "active" &&
    currentExpires !== null &&
    currentExpires >= today;

  if (isActiveFuturePaid && currentExpires) {
    const nextExpiry = addBillingCycle(currentExpires, input.cycle);
    return {
      startedAt: input.currentStartedAt?.slice(0, 10) ?? today,
      expiresAt: nextExpiry,
      nextPaymentDate: nextExpiry,
      action: "renewed",
    };
  }

  const nextExpiry = addBillingCycle(today, input.cycle);
  return {
    startedAt: today,
    expiresAt: nextExpiry,
    nextPaymentDate: nextExpiry,
    action: "activated",
  };
}

/**
 * Signed number of calendar days between `today` and `expiresAt`
 * (0 = expires today, positive = future, negative = expired).
 */
export function daysUntilExpiry(
  expiresAt: string | null | undefined,
  today: string,
): number | null {
  if (!expiresAt) return null;
  const target = parseIsoDate(expiresAt);
  const base = parseIsoDate(today);
  const targetMs = Date.UTC(target.year, target.month - 1, target.day);
  const baseMs = Date.UTC(base.year, base.month - 1, base.day);
  return Math.round((targetMs - baseMs) / 86_400_000);
}

export function evaluateSubscriptionLifecycle(
  sub: SubscriptionLike | null | undefined,
  today: string,
): SubscriptionLifecycleState {
  if (!sub) return "pending";
  if (sub.status === "suspended") return "suspended";

  const remaining = daysUntilExpiry(sub.expires_at, today);
  if (remaining !== null && remaining < 0) return "expired";

  const isPaid = sub.plan === "avancado" || sub.plan === "casa";
  if (!isPaid && remaining === null) return "free";

  if (remaining !== null && remaining <= EXPIRING_SOON_DAYS) {
    return "expiring_soon";
  }

  return "active";
}

export interface SubscriptionSummary {
  total: number;
  activePaid: number;
  expiringSoon: number;
  expired: number;
  suspended: number;
  free: number;
  pending: number;
}

export function summarizeSubscriptions(
  subs: Array<SubscriptionLike | null | undefined>,
  today: string,
): SubscriptionSummary {
  const summary: SubscriptionSummary = {
    total: subs.length,
    activePaid: 0,
    expiringSoon: 0,
    expired: 0,
    suspended: 0,
    free: 0,
    pending: 0,
  };

  for (const sub of subs) {
    const state = evaluateSubscriptionLifecycle(sub, today);
    if (state === "active") summary.activePaid++;
    else if (state === "expiring_soon") {
      summary.activePaid++;
      summary.expiringSoon++;
    } else if (state === "expired") summary.expired++;
    else if (state === "suspended") summary.suspended++;
    else if (state === "free") summary.free++;
    else summary.pending++;
  }

  return summary;
}

export const AGENT_ACTION_LABEL: Record<string, string> = {
  activated: "Ativada",
  renewed: "Renovada",
  expired_downgraded: "Expirada → Free",
  deactivated: "Desativada",
  manual_update: "Atualização manual",
};

export const AGENT_SOURCE_LABEL: Record<string, string> = {
  agent_cron: "Agente automático",
  escalepay_webhook: "EscalePay",
  receipt_approval: "Comprovativo",
  admin_manual: "Administrador",
  free_activation: "Plano Free",
};

export function isBillingCycle(value: unknown): value is BillingCycle {
  return value === "mensal" || value === "anual";
}

export function todayMaputoISO(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Maputo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}
