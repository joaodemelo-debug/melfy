import { MelfyLogoMark } from "@/components/melfy-brand";

/** Mozambican banks and mobile wallets with official colours and SVG logos from /public/banks. */
export const MOZAMBIQUE_INSTITUTIONS = [
  {
    id: "mpesa",
    name: "M-Pesa",
    provider: "Vodacom",
    color: "#e31b36",
    ink: "#ffffff",
    mark: "M",
    kind: "mobile",
  },
  {
    id: "emola",
    name: "e-Mola",
    provider: "Movitel",
    color: "#f5a623",
    ink: "#35220a",
    mark: "e",
    kind: "mobile",
  },
  {
    id: "mkesh",
    name: "mKesh",
    provider: "Tmcel",
    color: "#f5c928",
    ink: "#183d79",
    mark: "m",
    kind: "mobile",
  },
  {
    id: "bim",
    name: "Millennium BIM",
    provider: "Millennium bim",
    color: "#bd1744",
    ink: "#ffffff",
    mark: "bim",
    kind: "bank",
  },
  {
    id: "bci",
    name: "BCI",
    provider: "Banco Comercial e de Investimentos",
    color: "#d97927",
    ink: "#ffffff",
    mark: "BCI",
    kind: "bank",
  },
  {
    id: "standard",
    name: "Standard Bank",
    provider: "Standard Bank Moçambique",
    color: "#0875bd",
    ink: "#ffffff",
    mark: "SB",
    kind: "bank",
  },
  {
    id: "nedbank",
    name: "Nedbank Moçambique",
    provider: "Nedbank",
    color: "#16844a",
    ink: "#ffffff",
    mark: "N",
    kind: "bank",
  },
  {
    id: "absa",
    name: "Absa Bank",
    provider: "Absa",
    color: "#d7193f",
    ink: "#ffffff",
    mark: "ab",
    kind: "bank",
  },
  {
    id: "moza",
    name: "Moza Banco",
    provider: "Moza Banco",
    color: "#1768a9",
    ink: "#ffffff",
    mark: "MOZA",
    kind: "bank",
  },
  {
    id: "fnb",
    name: "FNB Moçambique",
    provider: "FNB",
    color: "#00a5a8",
    ink: "#ffffff",
    mark: "FNB",
    kind: "bank",
  },
  {
    id: "access",
    name: "Access Bank",
    provider: "Access Bank",
    color: "#07569c",
    ink: "#ffffff",
    mark: "A",
    kind: "bank",
  },
  {
    id: "cash",
    name: "Dinheiro em Carteira",
    provider: "Dinheiro físico",
    color: "#f3f5ee",
    ink: "#173b2a",
    mark: "melfy",
    kind: "cash",
  },
  {
    id: "other",
    name: "Outra instituição",
    provider: "Personalizada",
    color: "#68756a",
    ink: "#ffffff",
    mark: "+",
    kind: "other",
  },
] as const;

// Brand SVGs sourced from the Mozambique logo directory. mKesh keeps its bundled mark.
// Cash and custom institutions use the Melfy logo mark or text fallback.
const LOGO_FILES: Record<string, string> = {
  mpesa: "https://logos.wei.co.mz/library/mpesa.svg",
  emola: "https://logos.wei.co.mz/library/emola.svg",
  mkesh: "/banks/mkesh.svg",
  bim: "https://logos.wei.co.mz/library/millenniumbim.svg",
  bci: "https://logos.wei.co.mz/library/bci.svg",
  standard: "https://logos.wei.co.mz/library/standard.svg",
  nedbank: "https://logos.wei.co.mz/library/nedbank.svg",
  absa: "https://logos.wei.co.mz/library/absa.svg",
  moza: "https://logos.wei.co.mz/library/moza.svg",
  fnb: "https://logos.wei.co.mz/library/fnb.svg",
  access: "https://logos.wei.co.mz/library/acess-bank.svg",
};

export function findInstitution(id: string | null | undefined) {
  if (id === "dinheiro" || id === "melfy") return MOZAMBIQUE_INSTITUTIONS[11];
  return MOZAMBIQUE_INSTITUTIONS.find((bank) => bank.id === id) ?? MOZAMBIQUE_INSTITUTIONS[12];
}

export function InstitutionMark({
  institution,
  size = "md",
}: {
  institution: string;
  size?: "sm" | "md" | "lg";
}) {
  const item = findInstitution(institution);
  const dimensions =
    size === "lg"
      ? "size-14 rounded-2xl"
      : size === "sm"
        ? "size-9 rounded-xl"
        : "size-11 rounded-2xl";
  const logo = LOGO_FILES[institution];
  const isMelfyMark = item.kind === "cash" || institution === "melfy";
  const markSize = size === "lg" ? "size-8" : size === "sm" ? "size-5" : "size-6";
  return (
    <span
      title={institution === "melfy" ? "Melfy" : item.name}
      aria-label={institution === "melfy" ? "Melfy" : item.name}
      className={
        "inline-flex aspect-square shrink-0 items-center justify-center overflow-hidden " +
        dimensions
      }
      style={{ backgroundColor: isMelfyMark ? "#16a34a" : item.color }}
    >
      {logo ? (
        <img
          src={logo}
          alt={item.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="block h-full w-full min-h-0 min-w-0 bg-white object-contain p-1.5"
        />
      ) : isMelfyMark ? (
        <MelfyLogoMark className={markSize + " text-[#04220f]"} />
      ) : (
        <span className="font-extrabold" style={{ color: item.ink }}>
          {item.mark}
        </span>
      )}
    </span>
  );
}
