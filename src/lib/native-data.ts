export interface NativeCategorySeed {
  name: string;
  kind: "expense" | "income";
}

export const NATIVE_EXPENSE_CATEGORIES = [
  "Alimentação",
  "Transporte",
  "Casa",
  "Internet/Telefone",
  "Roupas",
  "Estudos",
  "Trabalho",
  "Negócio",
  "Igreja",
  "Lazer",
  "Compras",
  "Investimentos",
  "Outros",
] as const;

export const NATIVE_INCOME_CATEGORIES = [
  "Salário",
  "Negócio",
  "Freelance",
  "Venda",
  "Presente",
  "Reembolso",
  "Investimento",
  "Outros",
] as const;

export const NATIVE_CATEGORIES: readonly NativeCategorySeed[] = [
  ...NATIVE_EXPENSE_CATEGORIES.map((name) => ({ name, kind: "expense" as const })),
  ...NATIVE_INCOME_CATEGORIES.map((name) => ({ name, kind: "income" as const })),
];

export const NATIVE_ACCOUNT = {
  name: "Carteira principal",
  type: "dinheiro",
  initial_balance: 0,
  is_savings: false,
} as const;

function categoryKey(kind: string, name: string): string {
  return `${kind.trim().toLowerCase()}::${name.trim().toLowerCase()}`;
}

export function partitionCategoriesForClear<T extends { id: string; name: string; kind: string }>(
  existing: readonly T[],
): {
  keepIds: string[];
  deleteIds: string[];
  missingSeeds: NativeCategorySeed[];
} {
  const nativeKeys = new Set(NATIVE_CATEGORIES.map((c) => categoryKey(c.kind, c.name)));
  const seenNativeKeys = new Set<string>();
  const keepIds: string[] = [];
  const deleteIds: string[] = [];

  for (const row of existing) {
    const key = categoryKey(row.kind, row.name);
    if (nativeKeys.has(key) && !seenNativeKeys.has(key)) {
      seenNativeKeys.add(key);
      keepIds.push(row.id);
    } else {
      deleteIds.push(row.id);
    }
  }

  const missingSeeds = NATIVE_CATEGORIES.filter(
    (seed) => !seenNativeKeys.has(categoryKey(seed.kind, seed.name)),
  );

  return { keepIds, deleteIds, missingSeeds };
}

export function findMissingNativeCategories<T extends { name: string; kind: string }>(
  existing: readonly T[],
): NativeCategorySeed[] {
  const existingKeys = new Set(existing.map((row) => categoryKey(row.kind, row.name)));
  return NATIVE_CATEGORIES.filter((seed) => !existingKeys.has(categoryKey(seed.kind, seed.name)));
}

export function partitionAccountsForClear<T extends { id: string; name: string }>(
  existing: readonly T[],
): {
  nativeAccount: T | null;
  deleteIds: string[];
} {
  const nativeLower = NATIVE_ACCOUNT.name.toLowerCase();
  const nativeAccount =
    existing.find((acc) => acc.name.trim().toLowerCase() === nativeLower) ?? null;
  const deleteIds = existing.filter((acc) => acc.id !== nativeAccount?.id).map((acc) => acc.id);

  return { nativeAccount, deleteIds };
}
