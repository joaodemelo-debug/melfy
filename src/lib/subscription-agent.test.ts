import { describe, expect, it } from "vitest";
import {
  addBillingCycle,
  addCalendarMonths,
  computeSubscriptionPeriod,
  daysUntilExpiry,
  evaluateSubscriptionLifecycle,
  summarizeSubscriptions,
} from "./subscription-agent";

describe("subscription-agent calendar anniversary math", () => {
  it("keeps the exact day of the month when paying on day 2", () => {
    expect(addBillingCycle("2027-01-02", "mensal")).toBe("2027-02-02");
    expect(addBillingCycle("2027-02-02", "mensal")).toBe("2027-03-02");
    expect(addBillingCycle("2027-12-02", "mensal")).toBe("2028-01-02");
  });

  it("clamps month-end dates safely in non-leap and leap years", () => {
    expect(addCalendarMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addCalendarMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addCalendarMonths("2027-03-31", 1)).toBe("2027-04-30");
  });

  it("calculates annual cycle on the same calendar day next year", () => {
    expect(addBillingCycle("2027-01-02", "anual")).toBe("2028-01-02");
    expect(addBillingCycle("2028-02-29", "anual")).toBe("2029-02-28");
  });

  it("starts a fresh period from today for new, free, suspended, or expired subscriptions", () => {
    expect(
      computeSubscriptionPeriod({
        today: "2027-01-02",
        cycle: "mensal",
        currentPlan: "pessoal",
        currentStatus: "active",
        currentExpiresAt: null,
      }),
    ).toEqual({
      startedAt: "2027-01-02",
      expiresAt: "2027-02-02",
      nextPaymentDate: "2027-02-02",
      action: "activated",
    });

    expect(
      computeSubscriptionPeriod({
        today: "2027-03-10",
        cycle: "mensal",
        currentPlan: "avancado",
        currentStatus: "active",
        currentExpiresAt: "2027-02-10",
        currentStartedAt: "2027-01-10",
      }),
    ).toEqual({
      startedAt: "2027-03-10",
      expiresAt: "2027-04-10",
      nextPaymentDate: "2027-04-10",
      action: "activated",
    });
  });

  it("extends from current expiration date when paid subscription is still active", () => {
    expect(
      computeSubscriptionPeriod({
        today: "2027-01-20",
        cycle: "mensal",
        currentPlan: "avancado",
        currentStatus: "active",
        currentExpiresAt: "2027-02-02",
        currentStartedAt: "2027-01-02",
      }),
    ).toEqual({
      startedAt: "2027-01-02",
      expiresAt: "2027-03-02",
      nextPaymentDate: "2027-03-02",
      action: "renewed",
    });
  });
});

describe("subscription-agent lifecycle evaluation", () => {
  it("computes signed days until expiry", () => {
    expect(daysUntilExpiry("2027-01-07", "2027-01-02")).toBe(5);
    expect(daysUntilExpiry("2027-01-02", "2027-01-02")).toBe(0);
    expect(daysUntilExpiry("2027-01-01", "2027-01-02")).toBe(-1);
    expect(daysUntilExpiry(null, "2027-01-02")).toBeNull();
  });

  it("classifies lifecycle states and summarizes counts", () => {
    const today = "2027-01-02";
    const subs = [
      null,
      { plan: "pessoal", status: "active", expires_at: null },
      { plan: "avancado", status: "active", expires_at: "2027-02-02" },
      { plan: "avancado", status: "active", expires_at: "2027-01-05" },
      { plan: "avancado", status: "active", expires_at: "2027-01-01" },
      { plan: "avancado", status: "suspended", expires_at: "2027-02-02" },
    ];

    expect(subs.map((s) => evaluateSubscriptionLifecycle(s, today))).toEqual([
      "pending",
      "free",
      "active",
      "expiring_soon",
      "expired",
      "suspended",
    ]);

    expect(summarizeSubscriptions(subs, today)).toEqual({
      total: 6,
      activePaid: 2,
      expiringSoon: 1,
      expired: 1,
      suspended: 1,
      free: 1,
      pending: 1,
    });
  });
});
