import { describe, expect, it } from "vitest";
import { ESCALEPAY_CHECKOUT, PLANS } from "@/lib/plans";
import { ESCALEPAY_EXPECTED_AMOUNT, ESCALEPAY_PRODUCT_CYCLE } from "../../supabase/functions/_shared/escalepay";

describe("EscalePay webhook expectations", () => {
  it("expects the same Avançado prices the app shows", () => {
    expect(ESCALEPAY_EXPECTED_AMOUNT.mensal).toBe(PLANS.avancado.price);
    expect(ESCALEPAY_EXPECTED_AMOUNT.anual).toBe(PLANS.avancado.yearly);
  });

  it("maps each checkout link to its billing cycle", () => {
    expect(ESCALEPAY_PRODUCT_CYCLE[ESCALEPAY_CHECKOUT.avancado.monthly.split("/").pop()!]).toBe("mensal");
    expect(ESCALEPAY_PRODUCT_CYCLE[ESCALEPAY_CHECKOUT.avancado.yearly.split("/").pop()!]).toBe("anual");
  });
});
