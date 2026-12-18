// Pure interpretation of EscalePay webhook payloads. No Deno or network APIs here,
// so the same rules are tested from Deno and from the web app's test runner.
// The provider's schema is not published, so fields are located by name anywhere
// in the payload and activation only happens when every check is unambiguous.

export type BillingCycle = "mensal" | "anual";

/** Checkout/product identifiers from the EscalePay links used by the app. */
export const ESCALEPAY_PRODUCT_CYCLE: Record<string, BillingCycle> = {
  "4940788": "mensal",
  "6142996": "anual",
};

/** Must stay equal to the Avançado prices in src/lib/plans.ts (checked by a test). */
export const ESCALEPAY_EXPECTED_AMOUNT: Record<BillingCycle, number> = { mensal: 279, anual: 2799 };

export const ESCALEPAY_CURRENCIES = ["MZN", "MT", "MTN"];

export interface EscalePayFacts {
  eventType: string | null;
  status: string | null;
  decision: "approved" | "not_approved" | "unknown";
  email: string | null;
  amounts: number[];
  currency: string | null;
  productCycles: BillingCycle[];
  providerRef: string | null;
  /** True when the provider marks the delivery as a test/sandbox event. */
  isTest: boolean;
}

export type EscalePayOutcome =
  | { action: "activate"; email: string; cycle: BillingCycle; amount: number; note: string }
  | { action: "ignore"; note: string }
  | { action: "fail"; note: string };

type Leaf = { path: string[]; key: string; value: string | number | boolean };

const APPROVED = new Set([
  "paid", "approved", "completed", "complete", "success", "succeeded", "successful", "confirmed",
  "captured", "settled", "aprovado", "aprovada", "pago", "paga", "concluido", "concluida",
  "confirmado", "confirmada", "sucesso",
]);

const NEGATIVE = new Set([
  "pending", "waiting", "processing", "created", "generated", "initiated", "refunded", "refund",
  "chargeback", "chargedback", "canceled", "cancelled", "rejected", "refused", "declined", "failed",
  "failure", "error", "expired", "dispute", "disputed", "abandoned", "pendente", "aguardando",
  "reembolsado", "reembolso", "estornado", "estorno", "cancelado", "cancelada", "recusado",
  "recusada", "falhou", "falha", "expirado", "expirada",
]);

function normKey(key: string): string {
  return key.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

function normWord(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}

function collect(value: unknown, path: string[], out: Leaf[], depth: number): void {
  if (depth > 8 || out.length >= 2000) return;
  if (Array.isArray(value)) {
    for (const item of value) collect(item, path, out, depth + 1);
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      collect(child, [...path, normKey(key)], out, depth + 1);
    }
  } else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    out.push({ path, key: path[path.length - 1] ?? "", value });
  }
}

function pathHas(leaf: Leaf, words: string[]): boolean {
  return leaf.path.some((part) => words.some((word) => part.includes(word)));
}

function pickAll(leaves: Leaf[], keys: string[], prefer: string[], avoid: string[]): Leaf[] {
  return leaves
    .filter((leaf) => keys.includes(leaf.key) && !pathHas({ ...leaf, path: leaf.path.slice(0, -1) }, avoid) && !avoid.some((word) => leaf.key.includes(word)))
    .map((leaf, index) => ({ leaf, index, rank: pathHas(leaf, prefer) ? 0 : 1 }))
    .sort((a, b) => a.rank - b.rank || a.leaf.path.length - b.leaf.path.length || a.index - b.index)
    .map((entry) => entry.leaf);
}

export function parseAmount(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  let text = value.replace(/[^0-9.,-]/g, "");
  if (!/[0-9]/.test(text)) return null;
  const lastDot = text.lastIndexOf(".");
  const lastComma = text.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    const decimal = lastDot > lastComma ? "." : ",";
    const thousands = decimal === "." ? "," : ".";
    text = text.split(thousands).join("").replace(decimal, ".");
  } else if (lastComma >= 0) {
    const decimals = text.length - lastComma - 1;
    text = decimals === 3 && text.indexOf(",") === lastComma ? text.replace(",", "") : text.replace(/,(?=.*,)/g, "").replace(",", ".");
  } else if (lastDot >= 0 && text.indexOf(".") !== lastDot) {
    text = text.split(".").join("");
  }
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

function amountMatches(amount: number, cycle: BillingCycle): boolean {
  const expected = ESCALEPAY_EXPECTED_AMOUNT[cycle];
  // Some gateways report minor units (centavos).
  return Math.abs(amount - expected) < 0.005 || Math.abs(amount - expected * 100) < 0.005;
}

export function readEscalePayFacts(payload: unknown): EscalePayFacts {
  const leaves: Leaf[] = [];
  collect(payload, [], leaves, 0);

  const sellerSide = ["seller", "merchant", "producer", "vendor", "vendedor", "produtor", "affiliate", "afiliado", "store", "loja", "webhook"];

  const eventLeaf = pickAll(leaves, ["event", "event_type", "type", "evento", "event_name", "action"], [], ["payment_method", "method", "product", "customer"])
    .find((leaf) => typeof leaf.value === "string" && leaf.path.length <= 2);
  const eventType = eventLeaf ? String(eventLeaf.value).slice(0, 120) : null;

  const statusLeaf = pickAll(
    leaves,
    ["status", "payment_status", "transaction_status", "order_status", "sale_status", "state", "situacao", "estado"],
    ["payment", "transaction", "order", "sale", "purchase", "charge", "data", "pagamento", "transacao", "venda"],
    ["customer", "buyer", "subscription", "webhook", "product", "address", ...sellerSide],
  ).find((leaf) => typeof leaf.value === "string");
  const status = statusLeaf ? normWord(String(statusLeaf.value)) : null;

  const eventWords = eventType ? normWord(eventType).split(/[^a-z]+/).filter(Boolean) : [];
  let decision: EscalePayFacts["decision"] = "unknown";
  if ((status && NEGATIVE.has(status)) || eventWords.some((word) => NEGATIVE.has(word))) decision = "not_approved";
  else if (status ? APPROVED.has(status) : eventWords.some((word) => APPROVED.has(word))) decision = "approved";

  const emailLeaf = pickAll(
    leaves,
    ["email", "customer_email", "buyer_email", "payer_email", "client_email", "e_mail", "email_address"],
    ["customer", "buyer", "payer", "client", "comprador", "cliente"],
    sellerSide,
  ).find((leaf) => typeof leaf.value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leaf.value.trim()));
  const email = emailLeaf ? String(emailLeaf.value).trim().toLowerCase() : null;

  const amounts = pickAll(
    leaves,
    ["amount", "total", "value", "price", "valor", "total_amount", "amount_paid", "paid_amount", "total_price", "amount_total", "total_value", "valor_total", "gross_amount"],
    ["payment", "transaction", "order", "sale", "purchase", "charge"],
    ["fee", "tax", "commission", "discount", "taxa", "comissao", "desconto", "refund", "installment"],
  ).map((leaf) => parseAmount(leaf.value)).filter((value): value is number => value !== null && value > 0);

  const currencyLeaf = pickAll(leaves, ["currency", "currency_code", "moeda"], [], [])
    .find((leaf) => typeof leaf.value === "string" && leaf.value.trim() !== "");
  const currency = currencyLeaf ? String(currencyLeaf.value).trim().toUpperCase() : null;

  const productCycles = new Set<BillingCycle>();
  for (const leaf of leaves) {
    const text = String(leaf.value);
    for (const [id, cycle] of Object.entries(ESCALEPAY_PRODUCT_CYCLE)) {
      if (text === id || new RegExp(`(^|[/=_-])${id}($|[/?&#])`).test(text)) productCycles.add(cycle);
    }
  }

  const refLeaf = pickAll(
    leaves,
    ["transaction_id", "payment_id", "order_id", "sale_id", "charge_id", "purchase_id", "transaction_code", "transaction_reference", "id"],
    ["payment", "transaction", "order", "sale", "purchase", "charge", "data"],
    ["customer", "buyer", "product", "plan", "offer", "webhook", "subscription", "item", ...sellerSide],
  ).find((leaf) => (leaf.key !== "id" || leaf.path.length <= 3) && String(leaf.value).trim() !== "" && typeof leaf.value !== "boolean");
  const providerRef = refLeaf ? String(refLeaf.value).trim().slice(0, 200) : null;

  const isTest = leaves.some((leaf) =>
    leaf.path.length === 1 &&
    ["test", "is_test", "sandbox", "dev_mode", "test_mode", "is_sandbox"].includes(leaf.key) &&
    (leaf.value === true || leaf.value === "true" || leaf.value === 1));

  return { eventType, status, decision, email, amounts, currency, productCycles: [...productCycles], providerRef, isTest };
}

export function decideEscalePayOutcome(facts: EscalePayFacts): EscalePayOutcome {
  const seen = `evento=${facts.eventType ?? "?"}, estado=${facts.status ?? "?"}`;
  if (facts.isTest) return { action: "ignore", note: `Evento de teste da EscalePay (${seen}). Nenhuma subscrição foi alterada.` };
  if (facts.decision === "not_approved") return { action: "ignore", note: `Pagamento não aprovado (${seen}).` };
  if (facts.decision === "unknown") return { action: "fail", note: `Estado do pagamento não reconhecido (${seen}). Rever o payload.` };
  if (!facts.email) return { action: "fail", note: "Pagamento aprovado sem email do comprador. Activar manualmente." };
  if (facts.currency && !ESCALEPAY_CURRENCIES.includes(facts.currency)) {
    return { action: "fail", note: `Moeda inesperada: ${facts.currency}.` };
  }

  let cycle: BillingCycle | null = facts.productCycles.length === 1 ? facts.productCycles[0]! : null;
  if (cycle) {
    if (!facts.amounts.some((amount) => amountMatches(amount, cycle!))) {
      return { action: "fail", note: `Valor inesperado para o plano ${cycle}: ${facts.amounts.join(", ") || "sem valor"}.` };
    }
  } else {
    const byAmount = (Object.keys(ESCALEPAY_EXPECTED_AMOUNT) as BillingCycle[])
      .filter((candidate) => facts.amounts.some((amount) => amountMatches(amount, candidate)));
    if (byAmount.length !== 1) {
      return { action: "fail", note: `Produto ou valor não reconhecido: ${facts.amounts.join(", ") || "sem valor"}.` };
    }
    cycle = byAmount[0]!;
  }

  return {
    action: "activate",
    email: facts.email,
    cycle,
    amount: ESCALEPAY_EXPECTED_AMOUNT[cycle],
    note: `Avançado ${cycle} confirmado (${seen}).`,
  };
}
