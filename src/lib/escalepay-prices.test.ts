import { describe, expect, it } from "vitest";
import { ESCALEPAY_CHECKOUT } from "@/lib/plans";
import {
  ESCALEPAY_PRODUCT_CYCLE,
  decideEscalePayOutcome,
  readEscalePayFacts,
} from "../../supabase/functions/_shared/escalepay";

function evaluate(payload: unknown) {
  return decideEscalePayOutcome(readEscalePayFacts(payload));
}

describe("EscalePay webhook product-based validation", () => {
  it("maps each checkout link to its billing cycle", () => {
    expect(ESCALEPAY_PRODUCT_CYCLE[ESCALEPAY_CHECKOUT.avancado.monthly.split("/").pop()!]).toBe(
      "mensal",
    );
    expect(ESCALEPAY_PRODUCT_CYCLE[ESCALEPAY_CHECKOUT.avancado.yearly.split("/").pop()!]).toBe(
      "anual",
    );
  });

  it("activates mensal for any confirmed amount with monthly product ID", () => {
    const result = evaluate({
      event: "payment.approved",
      status: "approved",
      amount: 50,
      currency: "MZN",
      customer: { email: "Ana@Example.com" },
      product: { id: "4940788" },
    });
    expect(result.action).toBe("activate");
    if (result.action === "activate") {
      expect(result.cycle).toBe("mensal");
      expect(result.email).toBe("ana@example.com");
      expect(result.amount).toBe(50);
    }
  });

  it("activates anual for promotional amounts with annual product ID", () => {
    const result = evaluate({
      event: "payment_confirmed",
      status: "paid",
      amount: "1.500,00",
      currency: "MT",
      customer: { email: "rui@example.com" },
      checkout_url: "https://checkout.escalepay.com/6142996",
    });
    expect(result.action).toBe("activate");
    if (result.action === "activate") {
      expect(result.cycle).toBe("anual");
      expect(result.amount).toBe(1500);
    }
  });

  it("fails for manual review when product ID is unrecognized or ambiguous", () => {
    const unknown = evaluate({
      event: "payment_confirmed",
      status: "paid",
      amount: 279,
      currency: "MZN",
      customer: { email: "a@b.co" },
      product: { id: "P001" },
    });
    expect(unknown.action).toBe("fail");
    expect(unknown.note).toMatch(/revisão manual/i);

    const ambiguous = evaluate({
      event: "payment.approved",
      status: "approved",
      amount: 2799,
      currency: "MZN",
      customer: { email: "a@b.co" },
      product: { id: "4940788" },
      checkout_url: "https://checkout.escalepay.com/6142996",
    });
    expect(ambiguous.action).toBe("fail");
    expect(ambiguous.note).toMatch(/ambíguo/i);
  });

  it("does not activate test, pending, or missing-email events", () => {
    const testEvt = evaluate({
      event: "payment_confirmed",
      test: true,
      customer: { email: "a@b.co" },
      product: { id: "4940788" },
    });
    expect(testEvt.action).toBe("ignore");

    const pending = evaluate({
      event: "payment.updated",
      status: "pending",
      customer: { email: "a@b.co" },
      product: { id: "4940788" },
    });
    expect(pending.action).toBe("ignore");

    const noEmail = evaluate({
      event: "payment_confirmed",
      status: "paid",
      seller: { email: "loja@melfy.co" },
      product: { id: "4940788" },
    });
    expect(noEmail.action).toBe("fail");
  });
});
