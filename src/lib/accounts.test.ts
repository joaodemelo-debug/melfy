import { describe, expect, it } from "vitest";
import {
  getInstitutionPreset,
  isCardAccount,
  normalizeAccountWithPreset,
  partitionAccountsAndCards,
} from "./accounts";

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

describe("institution preset rules", () => {
  it("locks M-Pesa, e-Mola, and mKesh to mobile icon and carteira_movel type", () => {
    for (const id of ["mpesa", "emola", "mkesh"]) {
      const preset = getInstitutionPreset(id);
      expect(preset.defaultType).toBe("carteira_movel");
      expect(preset.typeLocked).toBe(true);
      expect(preset.allowedTypes).toEqual(["carteira_movel"]);
      expect(preset.defaultIcon).toBe("mobile");
      expect(preset.iconLocked).toBe(true);

      expect(
        normalizeAccountWithPreset({ institution: id, type: "corrente", account_icon: "bank" }),
      ).toEqual({ type: "carteira_movel", account_icon: "mobile" });
    }
  });

  it("locks commercial banks to bank icon and restricts account types to corrente/poupanca", () => {
    for (const id of ["bim", "bci", "standard", "nedbank", "absa", "moza", "fnb", "access"]) {
      const preset = getInstitutionPreset(id);
      expect(preset.defaultIcon).toBe("bank");
      expect(preset.iconLocked).toBe(true);
      expect(preset.typeLocked).toBe(false);
      expect(preset.allowedTypes).toEqual(["corrente", "poupanca"]);

      expect(
        normalizeAccountWithPreset({
          institution: id,
          type: "carteira_movel",
          account_icon: "mobile",
        }),
      ).toEqual({ type: "corrente", account_icon: "bank" });

      expect(
        normalizeAccountWithPreset({
          institution: id,
          type: "poupanca",
          account_icon: "wallet",
        }),
      ).toEqual({ type: "poupanca", account_icon: "bank" });
    }
  });

  it("locks cash/melfy to wallet icon and dinheiro type while leaving other unlocked", () => {
    expect(
      normalizeAccountWithPreset({ institution: "cash", type: "corrente", account_icon: "bank" }),
    ).toEqual({ type: "dinheiro", account_icon: "wallet" });

    const other = getInstitutionPreset("other");
    expect(other.typeLocked).toBe(false);
    expect(other.iconLocked).toBe(false);
    expect(
      normalizeAccountWithPreset({ institution: "other", type: "poupanca", account_icon: "bank" }),
    ).toEqual({ type: "poupanca", account_icon: "bank" });
  });

  it("preserves card mode regardless of institution", () => {
    expect(
      normalizeAccountWithPreset({
        institution: "bci",
        type: "cartao",
        account_icon: "card",
        isCardMode: true,
      }),
    ).toEqual({ type: "cartao", account_icon: "card" });
  });
});
