import { describe, expect, it } from "vitest";
import {
  AccountType,
  TransactionType,
  computeFinancialSnapshot,
  getAllowedAccountTypesForInstitution,
  isCategoryCompatibleWithType,
  isValidInstitutionAccountType,
  validateAccountInput,
  validateTransactionInput,
  type DomainAccountLike,
} from "./financial-domain";
import { calculateDashboardTotals, filterTransactionsForAccount } from "./dashboard";
import type { Period } from "./period";

describe("institution and account_type rules", () => {
  it("restricts mobile wallets to mobile_wallet only and blocks bank types", () => {
    expect(getAllowedAccountTypesForInstitution("mpesa", "account")).toEqual([
      AccountType.MOBILE_WALLET,
    ]);
    expect(getAllowedAccountTypesForInstitution("emola", "card")).toEqual([]);
    expect(isValidInstitutionAccountType("mpesa", AccountType.MOBILE_WALLET)).toBe(true);
    expect(isValidInstitutionAccountType("mpesa", AccountType.CHECKING)).toBe(false);
    expect(isValidInstitutionAccountType("mkesh", AccountType.SAVINGS)).toBe(false);
  });

  it("allows checking, savings, term_deposit and salary for commercial banks and rejects mobile_wallet", () => {
    const allowed = getAllowedAccountTypesForInstitution("bci", "account");
    expect(allowed).toEqual([
      AccountType.CHECKING,
      AccountType.SAVINGS,
      AccountType.TERM_DEPOSIT,
      AccountType.SALARY,
    ]);
    expect(isValidInstitutionAccountType("bci", AccountType.MOBILE_WALLET)).toBe(false);
    expect(isValidInstitutionAccountType("bim", AccountType.DEBIT_CARD)).toBe(true);
    expect(isValidInstitutionAccountType("bim", AccountType.CREDIT_CARD)).toBe(true);
  });

  it("requires linked_account_id for debit_card and rejects linking to another card", () => {
    const bci: DomainAccountLike = {
      id: "acc-bci",
      name: "BCI",
      type: "corrente",
      account_icon: "bank",
      account_kind: AccountType.CHECKING,
    };
    const otherCard: DomainAccountLike = {
      id: "card-credit",
      name: "Visa Crédito",
      type: "cartao",
      account_icon: "card",
      account_kind: AccountType.CREDIT_CARD,
    };

    const missingLink = validateAccountInput(
      {
        name: "Cartão BCI Débito",
        institution: "bci",
        accountType: AccountType.DEBIT_CARD,
        initialBalance: 0,
        linkedAccountId: null,
      },
      [bci, otherCard],
    );
    expect(missingLink.ok).toBe(false);

    const cardToCard = validateAccountInput(
      {
        name: "Cartão BCI Débito",
        institution: "bci",
        accountType: AccountType.DEBIT_CARD,
        initialBalance: 0,
        linkedAccountId: "card-credit",
      },
      [bci, otherCard],
    );
    expect(cardToCard.ok).toBe(false);

    const valid = validateAccountInput(
      {
        name: "Cartão BCI Débito",
        institution: "bci",
        accountType: AccountType.DEBIT_CARD,
        initialBalance: 0,
        linkedAccountId: "acc-bci",
      },
      [bci, otherCard],
    );
    expect(valid.ok).toBe(true);
  });
});

describe("single source of truth (accounts vs debit card vs credit card)", () => {
  const bci: DomainAccountLike = {
    id: "acc-bci",
    name: "BCI Corrente",
    type: "corrente",
    account_icon: "bank",
    account_kind: AccountType.CHECKING,
    initial_balance: 50000,
    deleted_at: null,
  };
  const bciDebit: DomainAccountLike = {
    id: "card-bci-debit",
    name: "Cartão Débito BCI",
    type: "cartao",
    account_icon: "card",
    account_kind: AccountType.DEBIT_CARD,
    linked_account_id: "acc-bci",
    // Even if a legacy row accidentally stored initial_balance = 50000, it must NOT double-count!
    initial_balance: 50000,
    deleted_at: null,
  };
  const visaCredit: DomainAccountLike = {
    id: "card-visa-credit",
    name: "Visa Crédito",
    type: "cartao",
    account_icon: "card",
    account_kind: AccountType.CREDIT_CARD,
    credit_limit: 80000,
    current_statement: 12000,
    closing_day: 20,
    due_day: 5,
    initial_balance: 80000,
    deleted_at: null,
  };

  it("mirrors debit card balance from linked account and never duplicates in totalAvailableBalance", () => {
    const snap = computeFinancialSnapshot(
      [bci, bciDebit, visaCredit],
      [
        {
          id: "tx-1",
          type: "expense",
          amount: 5000,
          account_id: "card-bci-debit",
          tx_date: "2026-12-10",
          confirmed: true,
          deleted_at: null,
        },
        {
          id: "tx-deleted",
          type: "income",
          amount: 100000,
          account_id: "acc-bci",
          tx_date: "2026-12-09",
          confirmed: true,
          deleted_at: "2026-12-12T10:00:00.000Z",
        },
      ],
    );

    // 50,000 - 5,000 = 45,000 (NOT 100,000, NOT +100,000 deleted, NOT +80,000 credit limit)
    expect(snap.accountBalances.get("acc-bci")).toBe(45000);
    expect(snap.accountBalances.get("card-bci-debit")).toBe(45000);
    expect(snap.totalAvailableBalance).toBe(45000);
    expect(snap.totalCreditStatements).toBe(12000);
    expect(snap.totalCreditLimit).toBe(80000);
    expect(snap.accountBalances.get("card-visa-credit")).toBe(68000);
    expect(snap.netWorth).toBe(33000);
  });

  it("filters dashboard movements of linked account when selecting debit card", () => {
    const filtered = filterTransactionsForAccount(
      [
        { id: "1", account_id: "acc-bci", deleted_at: null },
        { id: "2", account_id: "card-bci-debit", deleted_at: null },
        { id: "3", account_id: "acc-bci", deleted_at: "2026-12-12T00:00:00Z" },
      ],
      "card-bci-debit",
      [bci, bciDebit],
    );
    expect(filtered.map((t) => t.id)).toEqual(["1", "2"]);
  });

  it("excludes deleted records and card initial_balance from dashboard period totals", () => {
    const dec: Period = {
      key: "this_month",
      from: "2026-12-01",
      to: "2026-12-31",
      label: "dezembro de 2026",
    };
    const totals = calculateDashboardTotals({
      accounts: [
        { ...bci, created_at: "2026-12-01T10:00:00Z" },
        { ...bciDebit, created_at: "2026-12-01T10:00:00Z" },
        { ...visaCredit, created_at: "2026-12-01T10:00:00Z" },
      ],
      transactions: [
        {
          account_id: "acc-bci",
          type: TransactionType.OPENING_BALANCE,
          amount: 1000,
          tx_date: "2026-12-02",
          confirmed: true,
        },
        {
          account_id: "acc-bci",
          type: TransactionType.INCOME,
          amount: 100000,
          tx_date: "2026-12-03",
          confirmed: true,
          deleted_at: "2026-12-04T00:00:00Z",
        },
      ],
      period: dec,
    });
    expect(totals.initialBalanceIncome).toBe(51000);
    expect(totals.income).toBe(51000);
    expect(totals.expense).toBe(0);
  });
});

describe("category compatibility and transaction validation", () => {
  const categories = [
    { id: "c-inc", kind: "income" },
    { id: "c-exp", kind: "expense" },
  ];
  const accounts: DomainAccountLike[] = [
    { id: "acc-1", type: "corrente", account_icon: "bank", account_kind: AccountType.CHECKING },
    {
      id: "card-1",
      type: "cartao",
      account_icon: "card",
      account_kind: AccountType.DEBIT_CARD,
      linked_account_id: "acc-1",
    },
    {
      id: "acc-2",
      type: "carteira_movel",
      account_icon: "mobile",
      account_kind: AccountType.MOBILE_WALLET,
    },
  ];

  it("blocks mismatched category kind for expense, income and opening_balance", () => {
    expect(isCategoryCompatibleWithType("income", TransactionType.EXPENSE)).toBe(false);
    expect(isCategoryCompatibleWithType("expense", TransactionType.INCOME)).toBe(false);
    expect(isCategoryCompatibleWithType("income", TransactionType.OPENING_BALANCE)).toBe(false);
    expect(isCategoryCompatibleWithType("expense", TransactionType.TRANSFER)).toBe(false);

    const bad = validateTransactionInput(
      {
        type: TransactionType.EXPENSE,
        amount: 500,
        accountId: "acc-1",
        categoryId: "c-inc",
      },
      categories,
      accounts,
    );
    expect(bad.ok).toBe(false);
  });

  it("blocks transfers between an account and its own debit card", () => {
    const selfViaDebit = validateTransactionInput(
      {
        type: TransactionType.TRANSFER,
        amount: 1000,
        accountId: "acc-1",
        toAccountId: "card-1",
        categoryId: null,
      },
      categories,
      accounts,
    );
    expect(selfViaDebit.ok).toBe(false);

    const valid = validateTransactionInput(
      {
        type: TransactionType.TRANSFER,
        amount: 1000,
        accountId: "card-1",
        toAccountId: "acc-2",
        categoryId: null,
      },
      categories,
      accounts,
    );
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.effectiveAccountId).toBe("acc-1");
      expect(valid.effectiveToAccountId).toBe("acc-2");
    }
  });
});
