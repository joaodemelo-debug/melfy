import { describe, expect, it } from "vitest";
import {
  calculateDashboardTotals,
  filterTransactionsForAccount,
  initialBalanceInPeriod,
} from "./dashboard";
import type { Period } from "./period";

describe("dashboard account filtering", () => {
  const transactions = [
    { id: "tx-mpesa", account_id: "mpesa" },
    { id: "tx-bim", account_id: "bim" },
    { id: "tx-unassigned", account_id: null },
  ];

  it("shows only movements from the selected account", () => {
    expect(filterTransactionsForAccount(transactions, "mpesa")).toEqual([
      { id: "tx-mpesa", account_id: "mpesa" },
    ]);
  });

  it("keeps all movements when all accounts are selected", () => {
    expect(filterTransactionsForAccount(transactions, "all")).toEqual(transactions);
  });
});

describe("dashboard initial balance recognition", () => {
  const december: Period = {
    key: "this_month",
    from: "2026-12-01",
    to: "2026-12-31",
    label: "dezembro de 2026",
  };
  const january: Period = {
    key: "custom",
    from: "2027-01-01",
    to: "2027-01-31",
    label: "janeiro de 2027",
  };

  const accounts = [
    { id: "mpesa", initial_balance: 5000, created_at: "2026-12-10T10:00:00.000Z" },
    { id: "bim", initial_balance: 10000, created_at: "2026-11-15T10:00:00.000Z" },
    { id: "debt", initial_balance: -1500, created_at: "2026-12-12T10:00:00.000Z" },
    { id: "zero", initial_balance: 0, created_at: "2026-12-13T10:00:00.000Z" },
  ];

  it("counts positive initial balance only for accounts created in the period", () => {
    expect(initialBalanceInPeriod(accounts, december)).toBe(5000);
    expect(initialBalanceInPeriod(accounts, january)).toBe(0);
  });

  it("filters initial balance by selected account", () => {
    expect(initialBalanceInPeriod(accounts, december, "mpesa")).toBe(5000);
    expect(initialBalanceInPeriod(accounts, december, "bim")).toBe(0);
    expect(initialBalanceInPeriod(accounts, december, "debt")).toBe(0);
  });

  it("keeps expenses below income when spending from a new account's initial balance", () => {
    const totals = calculateDashboardTotals({
      accounts,
      transactions: [
        {
          account_id: "mpesa",
          type: "expense",
          amount: 1200,
          tx_date: "2026-12-11",
          confirmed: true,
        },
        {
          account_id: "mpesa",
          type: "income",
          amount: 800,
          tx_date: "2026-12-12",
          confirmed: true,
        },
        {
          account_id: "mpesa",
          type: "expense",
          amount: 500,
          tx_date: "2026-12-12",
          confirmed: false,
        },
      ],
      period: december,
    });

    expect(totals).toEqual({
      transactionIncome: 800,
      initialBalanceIncome: 5000,
      income: 5800,
      expense: 1200,
      net: 4600,
    });
    expect(totals.expense).toBeLessThanOrEqual(totals.income);
  });
});
