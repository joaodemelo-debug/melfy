import { decideEscalePayOutcome, parseAmount, readEscalePayFacts } from "./escalepay.ts";

function outcome(payload: unknown) {
  return decideEscalePayOutcome(readEscalePayFacts(payload));
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

Deno.test("pagamento mensal aprovado de 279 MZN activa o ciclo mensal", () => {
  const result = outcome({
    id: "evt_1",
    event: "payment.approved",
    data: { id: "tx_100", status: "approved", amount: 279, currency: "MZN", customer: { email: "Ana@Example.com" }, product: { id: 4940788 } },
  });
  assert(result.action === "activate" && result.cycle === "mensal" && result.email === "ana@example.com", JSON.stringify(result));
});

Deno.test("pagamento anual de 2799 é reconhecido pelo valor quando não há produto", () => {
  const result = outcome({ type: "PAYMENT", status: "PAID", amount: "2.799,00", payer: { email: "rui@example.com" } });
  assert(result.action === "activate" && result.cycle === "anual", JSON.stringify(result));
});

Deno.test("valor em centavos é aceite", () => {
  const result = outcome({ event: "transaction.paid", transaction: { status: "paid", amount: 27900 }, customer_email: "a@b.co" });
  assert(result.action === "activate" && result.cycle === "mensal", JSON.stringify(result));
});

Deno.test("pagamento pendente, reembolsado ou recusado nunca activa", () => {
  for (const status of ["pending", "refunded", "chargeback", "rejected", "canceled"]) {
    const result = outcome({ event: "payment.updated", status, amount: 279, customer: { email: "a@b.co" } });
    assert(result.action === "ignore", `${status}: ${JSON.stringify(result)}`);
  }
  const refund = outcome({ event: "payment.refunded", amount: 279, customer: { email: "a@b.co" } });
  assert(refund.action === "ignore", JSON.stringify(refund));
});

Deno.test("estado desconhecido não activa", () => {
  const result = outcome({ event: "ping", amount: 279, customer: { email: "a@b.co" } });
  assert(result.action === "fail", JSON.stringify(result));
});

Deno.test("valor errado para o produto não activa", () => {
  const result = outcome({ status: "paid", amount: 279, customer: { email: "a@b.co" }, checkout_url: "https://checkout.escalepay.com/6142996" });
  assert(result.action === "fail", JSON.stringify(result));
  const other = outcome({ status: "paid", amount: 100, customer: { email: "a@b.co" } });
  assert(other.action === "fail", JSON.stringify(other));
});

Deno.test("moeda diferente de MZN não activa", () => {
  const result = outcome({ status: "paid", amount: 279, currency: "BRL", customer: { email: "a@b.co" } });
  assert(result.action === "fail", JSON.stringify(result));
});

Deno.test("sem email do comprador não activa e ignora o email do vendedor", () => {
  const result = outcome({ status: "paid", amount: 279, seller: { email: "loja@melfy.co" } });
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
