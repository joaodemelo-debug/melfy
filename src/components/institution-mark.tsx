import { FINANCIAL_INSTITUTIONS, findInstitutionById } from "@/lib/financial-domain";

/** Mozambican banks and mobile wallets with official colours and SVG logos from /public/banks. */
export const MOZAMBIQUE_INSTITUTIONS = FINANCIAL_INSTITUTIONS;

// Brand SVGs sourced from the Mozambique logo directory. mKesh keeps its bundled mark.
// Cash and custom institutions intentionally use the text fallback.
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
  return findInstitutionById(id);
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
  return (
    <span
      title={item.name}
      aria-label={item.name}
      className={
        "inline-flex aspect-square shrink-0 items-center justify-center overflow-hidden " +
        dimensions
      }
      style={{ backgroundColor: item.color }}
    >
      {logo ? (
        <img
          src={logo}
          alt={item.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="block h-full w-full min-h-0 min-w-0 bg-white object-contain p-1.5"
        />
      ) : item.kind === "cash" ? (
        <span
          className="max-w-full truncate px-1 text-[10px] font-black tracking-[-0.06em]"
          style={{ color: item.ink }}
        >
          melfy
        </span>
      ) : (
        <span className="font-extrabold" style={{ color: item.ink }}>
          {item.mark}
        </span>
      )}
    </span>
  );
}
