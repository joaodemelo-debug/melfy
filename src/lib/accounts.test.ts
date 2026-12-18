import { describe, expect, it } from "vitest";
import { isCardAccount, partitionAccountsAndCards } from "./accounts";

describe("accounts vs cards partitioning", () => {
  it("treats type=cartao or account_icon=card as cards and keeps wallets/banks as accounts", () => {
    const items = [
      { id: "1", type: "dinheiro", account_icon: "wallet" },
      { id: "2", type: "carteira_movel", account_icon: "mobile" },
      { id: "3", type: "cartao", account_icon: "card" },
      { id: "4", type: "corrente", account_icon: "card" },
      { id: "5", type: "corrente", account_icon: "bank" },
    ];

    const { accounts, cards } = partitionAccountsAndCards(items);

    expect(accounts.map((i) => i.id)).toEqual(["1", "2", "5"]);
    expect(cards.map((i) => i.id)).toEqual(["3", "4"]);
    expect(isCardAccount(items[0]!)).toBe(false);
    expect(isCardAccount(items[2]!)).toBe(true);
  });
});
