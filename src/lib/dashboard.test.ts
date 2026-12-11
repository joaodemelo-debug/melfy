import { describe, expect, it } from "vitest";
import { filterTransactionsForAccount } from "./dashboard";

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