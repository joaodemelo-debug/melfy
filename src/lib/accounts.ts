import { isCardDomainAccount } from "./financial-domain";

export interface AccountShape {
  type: string;
  account_icon: string;
  account_kind?: string | null;
}

export function isCardAccount(account: AccountShape): boolean {
  return isCardDomainAccount(account);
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
