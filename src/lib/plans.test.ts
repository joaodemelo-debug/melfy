import { describe, expect, it } from "vitest";
import { ACCOUNT_LIMIT, PLANS, effectivePlan, hasFeature, hasSubscriptionAccess } from "./plans";

describe("planos", () => {
  it("Free é gratuito e Avançado custa 279 MT por mês ou 2.799 MT por ano", () => {
    expect(PLANS.pessoal.price).toBe(0);
    expect(PLANS.avancado.price).toBe(279);
    expect(PLANS.avancado.yearly).toBe(2799);
  });
  it("Free tem até 2 contas e funcionalidades avançadas bloqueadas", () => {
    expect(ACCOUNT_LIMIT.pessoal).toBe(2);
    expect(hasFeature("pessoal", "photos")).toBe(false);
    expect(hasFeature("pessoal", "export")).toBe(false);
    expect(hasFeature("avancado", "photos")).toBe(true);
  });
  it("plano expirado ou suspenso volta a pessoal", () => {
    expect(effectivePlan({ plan: "avancado", status: "active", expires_at: "2026-01-01" }, "2026-02-01")).toBe("pessoal");
    expect(effectivePlan({ plan: "avancado", status: "active", expires_at: "2026-03-01" }, "2026-02-01")).toBe("avancado");
    expect(effectivePlan({ plan: "avancado", status: "suspended", expires_at: null }, "2026-02-01")).toBe("pessoal");
  });
  it("uma conta nova fica bloqueada até o administrador confirmar o pagamento", () => {
    const subscription = { plan: "avancado", status: "suspended", expires_at: null };
    expect(hasSubscriptionAccess(subscription, "2026-11-23")).toBe(false);
    expect(effectivePlan(subscription, "2026-11-23")).toBe("pessoal");
  });
});
