export interface AccountShape {
  type: string;
  account_icon: string;
}

export type AccountIconId = "wallet" | "bank" | "mobile";
export type InstitutionCategory = "mobile" | "bank" | "cash" | "other";

export const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  corrente: "Conta corrente",
  poupanca: "Conta poupança",
  carteira_movel: "Carteira móvel",
  cartao: "Cartão",
  dinheiro: "Dinheiro em mão",
  outro: "Outra",
  mpesa: "Carteira móvel",
  emola: "Carteira móvel",
  mkesh: "Carteira móvel",
  banco: "Conta bancária",
};

export interface InstitutionPresetRule {
  category: InstitutionCategory;
  defaultType: string;
  allowedTypes: readonly string[];
  typeLocked: boolean;
  defaultIcon: AccountIconId;
  iconLocked: boolean;
  numberLabel: string;
  numberPlaceholder: string;
  hint: string | null;
}

const MOBILE_WALLET_IDS = new Set(["mpesa", "emola", "mkesh"]);
const BANK_IDS = new Set(["bim", "bci", "standard", "nedbank", "absa", "moza", "fnb", "access"]);

const MOBILE_PRESET: InstitutionPresetRule = {
  category: "mobile",
  defaultType: "carteira_movel",
  allowedTypes: ["carteira_movel"],
  typeLocked: true,
  defaultIcon: "mobile",
  iconLocked: true,
  numberLabel: "Número de telemóvel (opcional)",
  numberPlaceholder: "Ex.: 84 123 4567",
  hint: "Definido automaticamente como Móvel e Carteira móvel.",
};

const BANK_PRESET: InstitutionPresetRule = {
  category: "bank",
  defaultType: "corrente",
  allowedTypes: ["corrente", "poupanca"],
  typeLocked: false,
  defaultIcon: "bank",
  iconLocked: true,
  numberLabel: "NIB / número de conta (opcional)",
  numberPlaceholder: "Digite o NIB ou número de conta",
  hint: "Ícone fixado em Banco; escolha apenas conta corrente ou poupança.",
};

const CASH_PRESET: InstitutionPresetRule = {
  category: "cash",
  defaultType: "dinheiro",
  allowedTypes: ["dinheiro"],
  typeLocked: true,
  defaultIcon: "wallet",
  iconLocked: true,
  numberLabel: "Referência ou local (opcional)",
  numberPlaceholder: "Ex.: Carteira principal",
  hint: "Definido automaticamente como Carteira e Dinheiro em mão.",
};

const OTHER_PRESET: InstitutionPresetRule = {
  category: "other",
  defaultType: "outro",
  allowedTypes: ["corrente", "poupanca", "carteira_movel", "dinheiro", "outro"],
  typeLocked: false,
  defaultIcon: "wallet",
  iconLocked: false,
  numberLabel: "NIB / número de conta (opcional)",
  numberPlaceholder: "Digite o NIB, telefone ou referência",
  hint: null,
};

export function getInstitutionPreset(
  institutionId: string | null | undefined,
): InstitutionPresetRule {
  const id = (institutionId ?? "").trim().toLowerCase();
  if (MOBILE_WALLET_IDS.has(id)) return MOBILE_PRESET;
  if (BANK_IDS.has(id)) return BANK_PRESET;
  if (id === "cash" || id === "dinheiro" || id === "melfy") return CASH_PRESET;
  return OTHER_PRESET;
}

export function normalizeAccountWithPreset(input: {
  institution?: string | null | undefined;
  type: string;
  account_icon?: string | null | undefined;
  isCardMode?: boolean | undefined;
}): {
  type: string;
  account_icon: string;
} {
  const isCard =
    input.isCardMode === true || input.type === "cartao" || input.account_icon === "card";
  if (isCard) {
    return { type: "cartao", account_icon: "card" };
  }
  const preset = getInstitutionPreset(input.institution);
  const nextType = preset.typeLocked
    ? preset.defaultType
    : preset.allowedTypes.includes(input.type)
      ? input.type
      : preset.defaultType;
  const nextIcon = preset.iconLocked
    ? preset.defaultIcon
    : input.account_icon === "bank" ||
        input.account_icon === "mobile" ||
        input.account_icon === "wallet"
      ? input.account_icon
      : preset.defaultIcon;
  return { type: nextType, account_icon: nextIcon };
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
