import {
  TransactionType,
  isActiveRecord,
  isCardDomainAccount,
  resolveEffectiveAccountId,
  type DomainAccountLike,
} from "./financial-domain";
import { num } from "./format";
import { inPeriod, type Period } from "./period";

export type DashboardAccount = {
  id: string;
  initial_balance?: number | string | null | undefined;
  created_at?: string | null | undefined;
  type?: string | undefined;
  account_icon?: string | undefined;
  account_kind?: string | null | undefined;
  linked_account_id?: string | null | undefined;
  deleted_at?: string | null | undefined;
};

export type DashboardTransaction = {
  account_id: string | null;
  type: string;
  amount: number | string;
  tx_date: string;
  confirmed?: boolean | null;
  deleted_at?: string | null;
};

function asDomainAccount(a: DashboardAccount): DomainAccountLike {
  return {
    id: a.id,
    type: a.type ?? "",
    account_icon: a.account_icon ?? "",
    account_kind: a.account_kind ?? null,
    linked_account_id: a.linked_account_id ?? null,
    initial_balance: a.initial_balance,
    deleted_at: a.deleted_at ?? null,
  };
}

export function filterTransactionsForAccount<
  T extends { account_id: string | null; deleted_at?: string | null },
>(transactions: readonly T[], accountId: string, accounts?: readonly DashboardAccount[]): T[] {
  const active = transactions.filter(isActiveRecord);
  if (accountId === "all") return active;
  const domainAccounts = accounts?.map(asDomainAccount);
  const resolvedSelected = domainAccounts
    ? resolveEffectiveAccountId(accountId, domainAccounts)
    : accountId;
  return active.filter((transaction) => {
    const resolvedTx =
      domainAccounts && transaction.account_id
        ? resolveEffectiveAccountId(transaction.account_id, domainAccounts)
        : transaction.account_id;
    return resolvedTx === resolvedSelected;
  });
}

/**
 * Soma os saldos iniciais positivos das contas reais (não cartões) ativas criadas dentro do período.
 * Não altera o saldo real da conta (que já parte de `initial_balance` em `computeFinancialSnapshot`).
 */
export function initialBalanceInPeriod(
  accounts: readonly DashboardAccount[],
  period: Period,
  accountId = "all",
): number {
  const domainAccounts = accounts.map(asDomainAccount);
  const resolvedSelected =
    accountId === "all" ? "all" : resolveEffectiveAccountId(accountId, domainAccounts);

  return accounts.reduce((sum, account) => {
    if (!isActiveRecord(account)) return sum;
    if (isCardDomainAccount(asDomainAccount(account))) return sum;
    if (resolvedSelected !== "all" && account.id !== resolvedSelected) return sum;
    if (!account.created_at || !inPeriod(account.created_at, period)) return sum;
    const initial = num(account.initial_balance);
    return initial > 0 ? sum + initial : sum;
  }, 0);
}

/**
 * Calcula totais de entradas, despesas e saldo líquido para o período e conta ativos,
 * ignorando registos excluídos (`deleted_at`), cartões de débito/crédito duplicados e
 * reconhecendo `opening_balance` sem duplicar com `initial_balance`.
 */
export function calculateDashboardTotals(args: {
  accounts: readonly DashboardAccount[];
  transactions: readonly DashboardTransaction[];
  period: Period;
  accountId?: string;
}) {
  const { accounts, transactions, period, accountId = "all" } = args;
  const scoped = filterTransactionsForAccount(transactions, accountId, accounts).filter(
    (t) => t.confirmed !== false && inPeriod(t.tx_date, period),
  );
  const transactionIncome = scoped
    .filter((t) => t.type === TransactionType.INCOME)
    .reduce((sum, t) => sum + num(t.amount), 0);
  const openingBalanceTxIncome = scoped
    .filter((t) => t.type === TransactionType.OPENING_BALANCE)
    .reduce((sum, t) => sum + num(t.amount), 0);
  const initialBalanceIncome =
    initialBalanceInPeriod(accounts, period, accountId) + openingBalanceTxIncome;
  const expense = scoped
    .filter((t) => t.type === TransactionType.EXPENSE)
    .reduce((sum, t) => sum + num(t.amount), 0);
  const income = transactionIncome + initialBalanceIncome;

  return {
    transactionIncome,
    initialBalanceIncome,
    income,
    expense,
    net: income - expense,
  };
}
