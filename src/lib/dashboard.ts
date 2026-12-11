export function filterTransactionsForAccount<T extends { account_id: string | null }>(
  transactions: readonly T[],
  accountId: string,
): T[] {
  if (accountId === "all") return [...transactions];
  return transactions.filter((transaction) => transaction.account_id === accountId);
}