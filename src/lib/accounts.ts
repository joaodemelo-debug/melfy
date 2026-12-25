export interface AccountShape {
  type: string;
  account_icon: string;
}

export function isCardAccount(account: AccountShape): boolean {
  return account.type === "cartao" || account.account_icon === "card";
}

export function partitionAccountsAndCards<T extends AccountShape>(
  items: readonly T[],
): {
  accounts: T[];
  cards: T[];
} {
  const accounts: T[] = [];
  const cards: T[] = [];

  for (const item of items) {
    if (isCardAccount(item)) {
      cards.push(item);
    } else {
      accounts.push(item);
    }
  }

  return { accounts, cards };
}
