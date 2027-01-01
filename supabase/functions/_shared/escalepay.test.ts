import { decideEscalePayOutcome, parseAmount, readEscalePayFacts } from "./escalepay.ts";

function outcome(payload: unknown) {
  return decideEscalePayOutcome(readEscalePayFacts(payload));
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

Deno.test("pagamento confirmado de 50 MZN com produto mensal activa o ciclo mensal", () => {
  const result = outcome({
    id: "evt_1",
    event: "payment.approved",
    data: {
      id: "tx_100",
      status: "approved",
      amount: 50,
      currency: "MZN",
      customer: { email: "Ana@Example.com" },
      product: { id: 4940788 },
    },
  });
  assert(
    result.action === "activate" &&
      result.cycle === "mensal" &&
      result.email === "ana@example.com" &&
      result.amount === 50,
    JSON.stringify(result),
  );
});

Deno.test("pagamento confirmado promocional com produto anual activa o ciclo anual", () => {
  const result = outcome({
    type: "PAYMENT",
    status: "PAID",
    amount: "1.500,00",
    currency: "MT",
    payer: { email: "rui@example.com" },
    checkout_url: "https://checkout.escalepay.com/6142996",
  });
  assert(
    result.action === "activate" && result.cycle === "anual" && result.amount === 1500,
    JSON.stringify(result),
  );
});

Deno.test("pagamento confirmado sem produto reconhecido falha para revisão manual", () => {
  const result = outcome({
    event: "payment_confirmed",
    status: "paid",
    amount: 279,
    currency: "MZN",
    customer: { email: "a@b.co" },
    product: { id: "P001" },
  });
  assert(
    result.action === "fail" && result.note.toLowerCase().includes("revisão manual"),
    JSON.stringify(result),
  );

  const withoutProduct = outcome({
    type: "PAYMENT",
    status: "PAID",
    amount: "2.799,00",
    payer: { email: "rui@example.com" },
  });
  assert(withoutProduct.action === "fail", JSON.stringify(withoutProduct));
});

Deno.test("payload ambíguo com dois ciclos diferentes falha para revisão manual", () => {
  const result = outcome({
    event: "payment.approved",
    status: "approved",
    amount: 279,
    currency: "MZN",
    customer: { email: "a@b.co" },
    product: { id: "4940788" },
    checkout_url: "https://checkout.escalepay.com/6142996",
  });
  assert(
    result.action === "fail" && result.note.toLowerCase().includes("ambíguo"),
    JSON.stringify(result),
  );
});

Deno.test("pagamento pendente, reembolsado ou recusado nunca activa", () => {
  for (const status of ["pending", "refunded", "chargeback", "rejected", "canceled"]) {
    const result = outcome({
      event: "payment.updated",
      status,
      amount: 279,
      customer: { email: "a@b.co" },
      product: { id: "4940788" },
    });
    assert(result.action === "ignore", `${status}: ${JSON.stringify(result)}`);
  }
  const refund = outcome({
    event: "payment.refunded",
    amount: 279,
    customer: { email: "a@b.co" },
    product: { id: "4940788" },
  });
  assert(refund.action === "ignore", JSON.stringify(refund));
});

Deno.test("estado desconhecido não activa", () => {
  const result = outcome({
    event: "ping",
    amount: 279,
    customer: { email: "a@b.co" },
    product: { id: "4940788" },
  });
  assert(result.action === "fail", JSON.stringify(result));
});

Deno.test("moeda diferente de MZN não activa", () => {
  const result = outcome({
    status: "paid",
    amount: 279,
    currency: "BRL",
    customer: { email: "a@b.co" },
    product: { id: "4940788" },
  });
  assert(result.action === "fail", JSON.stringify(result));
});

Deno.test("sem email do comprador não activa e ignora o email do vendedor", () => {
  const result = outcome({
    status: "paid",
    amount: 279,
    seller: { email: "loja@melfy.co" },
    product: { id: "4940788" },
  });
  assert(result.action === "fail", JSON.stringify(result));
});

Deno.test("referência da transacção tem prioridade sobre o id da entrega", () => {
  const facts = readEscalePayFacts({ id: "delivery_9", payment: { id: "pay_77", status: "paid" } });
  assert(facts.providerRef === "pay_77", JSON.stringify(facts));
});

Deno.test("interpreta formatos de valor", () => {
  assert(parseAmount("279.00") === 279, "ponto decimal");
  assert(parseAmount("2,799.00") === 2799, "milhar com vírgula");
  assert(parseAmount("2.799,00 MT") === 2799, "formato local");
  assert(parseAmount("abc") === null, "texto");
});

// Shape of the real delivery EscalePay sent to the inbox (v3.1.2).
const realShape = {
  event: "payment_confirmed",
  order_id: "ORD-1797481662",
  webhook_id: "412bbdca-dcf3-4cbb-96c9-a77aaf199be5",
  source: "escalepay",
  version: "3.1.2",
  timestamp: "2026-12-17T04:27:42.918620Z",
  customer: { name: "Cliente", email: "cliente@example.com", phone: "+258840000000", country: "MZ" },
  payment: { amount: 279, currency: "MZN", method: "mpesa" },
  product: { id: "4940788", title: "Melfy Avançado", type: "subscription" },
  order_bumps: [],
};

Deno.test("formato real da EscalePay: activa pelo produto e falha se o produto não for reconhecido", () => {
  const facts = readEscalePayFacts(realShape);
  assert(
    facts.providerRef === "ORD-1797481662" && facts.email === "cliente@example.com",
    JSON.stringify(facts),
  );
  const monthly = decideEscalePayOutcome(facts);
  assert(monthly.action === "activate" && monthly.cycle === "mensal", JSON.stringify(monthly));

  const yearly = outcome({
    ...realShape,
    payment: { amount: 99, currency: "MZN", method: "mpesa" },
    product: { id: "6142996", title: "Melfy Avançado Anual", type: "subscription" },
  });
  assert(
    yearly.action === "activate" && yearly.cycle === "anual" && yearly.amount === 99,
    JSON.stringify(yearly),
  );

  const unknownProduct = outcome({
    ...realShape,
    product: { id: "P001", title: "Melfy Avançado", type: "subscription" },
  });
  assert(unknownProduct.action === "fail", JSON.stringify(unknownProduct));
});

Deno.test("evento marcado como teste nunca activa", () => {
  const result = outcome({ ...realShape, test: true });
  assert(result.action === "ignore", JSON.stringify(result));
});

Deno.test("referência dentro de data tem prioridade sobre o id do envelope", () => {
  const facts = readEscalePayFacts({ id: "evt_1", data: { id: "tx_100", status: "approved" } });
  assert(facts.providerRef === "tx_100", JSON.stringify(facts));
});
