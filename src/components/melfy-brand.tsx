import { cn } from "@/lib/utils";

export function MelfyBrand({ className }: { className?: string }) {
  return (
    <span
      aria-label="Melfy"
      className={cn(
        "relative z-10 inline-flex shrink-0 items-center gap-[0.06em] whitespace-nowrap text-2xl font-extrabold leading-none tracking-tight",
        className,
      )}
    >
      <svg
        className="size-[1.08em] shrink-0 translate-y-[0.02em] text-primary"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M4 25V12L11 6L16 15L21 6L28 12V25"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span aria-hidden="true">
        elfy<span className="text-primary">.</span>
      </span>
    </span>
  );
}
