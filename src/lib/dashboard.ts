import { num } from "./format";
import { inPeriod, type Period } from "./period";

export type DashboardAccount = {
  id: string;
  initial_balance: number | string | null | undefined;
  created_at?: string | null | undefined;
};

export type DashboardTransaction = {
  account_id: string | null;
  type: string;
  amount: number | string;
  tx_date: string;
  confirmed?: boolean | null;
};

export function filterTransactionsForAccount<T extends { account_id: string | null }>(
  transactions: readonly T[],
  accountId: string,
): T[] {
  if (accountId === "all") return [...transactions];
  return transactions.filter((transaction) => transaction.account_id === accountId);
}

/**
 * Soma os saldos iniciais positivos das contas criadas dentro do período selecionado.
 * Não altera o saldo real da conta (que já parte de `initial_balance` em `accountBalances`).
 */
export function initialBalanceInPeriod(
  accounts: readonly DashboardAccount[],
  period: Period,
  accountId = "all",
): number {
  return accounts.reduce((sum, account) => {
    if (accountId !== "all" && account.id !== accountId) return sum;
    if (!account.created_at || !inPeriod(account.created_at, period)) return sum;
    const initial = num(account.initial_balance);
    return initial > 0 ? sum + initial : sum;
  }, 0);
}

/**
 * Calcula totais de entradas, despesas e saldo líquido para o período e conta ativos,
 * reconhecendo saldos iniciais positivos de contas criadas no período sem duplicar o saldo.
 */
export function calculateDashboardTotals(args: {
  accounts: readonly DashboardAccount[];
  transactions: readonly DashboardTransaction[];
  period: Period;
  accountId?: string;
}) {
  const { accounts, transactions, period, accountId = "all" } = args;
  const scoped = filterTransactionsForAccount(transactions, accountId).filter(
    (t) => t.confirmed !== false && inPeriod(t.tx_date, period),
  );
  const transactionIncome = scoped
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + num(t.amount), 0);
  const initialBalanceIncome = initialBalanceInPeriod(accounts, period, accountId);
  const expense = scoped
    .filter((t) => t.type === "expense")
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
