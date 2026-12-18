import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BarChart3,
  CreditCard,
  HandCoins,
  House,
  Landmark,
  Plus,
  ReceiptText,
  Smartphone,
  Target,
  Wallet,
} from "lucide-react";
import { PublicPlans } from "@/components/public-plans";
import { PublicShell } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Melfy — Seu dinheiro sob seu controlo" },
      {
        name: "description",
        content:
          "Organize contas M-Pesa, e-Mola, bancos, cartões e despesas em meticais num só lugar.",
      },
      { property: "og:title", content: "Melfy — Seu dinheiro sob seu controlo" },
      {
        property: "og:description",
        content: "Controle receitas, despesas, contas e relatórios em meticais.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

type ShowcaseScreenId = "dashboard" | "receitas" | "despesas" | "cartoes" | "relatorios";

interface ShowcaseStep {
  id: ShowcaseScreenId;
  title: string;
  description: string;
}

const SHOWCASE_STEPS: readonly ShowcaseStep[] = [
  {
    id: "dashboard",
    title: "Dashboard",
    description:
      "Saldo atualizado, receitas e despesas do mês, contas e cartões. Tudo na primeira tela.",
  },
  {
    id: "receitas",
    title: "Receitas",
    description: "Registe cada entrada com categoria e veja de onde vem o seu dinheiro.",
  },
  {
    id: "despesas",
    title: "Despesas",
    description: "Categorize cada lançamento e entenda os seus hábitos de consumo, mês a mês.",
  },
  {
    id: "cartoes",
    title: "Contas e Cartões",
    description:
      "Separe carteiras móveis, contas bancárias e cartões, acompanhando cada saldo sem esforço.",
  },
  {
    id: "relatorios",
    title: "Relatórios",
    description:
      "Gráficos claros da evolução do seu dinheiro: entradas, saídas e património ao longo do tempo.",
  },
];

const SCATTER_ITEMS = [
  {
    label: "M-Pesa",
    icon: Smartphone,
    accent: "#4ade80",
    pos: "md:left-[6%] md:top-[12%]",
    dx: "6px",
    dy: "-10px",
    rot: "-4deg",
    dur: "5.8s",
    delay: "0s",
  },
  {
    label: "Orçamentos",
    icon: Target,
    accent: "#22c55e",
    pos: "md:left-[42%] md:top-[4%]",
    dx: "-5px",
    dy: "-8px",
    rot: "-3deg",
    dur: "6.4s",
    delay: "0.4s",
  },
  {
    label: "Cartões",
    icon: CreditCard,
    accent: "#a855f7",
    pos: "md:right-[9%] md:top-[13%]",
    dx: "-6px",
    dy: "9px",
    rot: "4deg",
    dur: "6.1s",
    delay: "0.2s",
  },
  {
    label: "Receitas",
    icon: ArrowUp,
    accent: "#4ade80",
    pos: "md:left-[2%] md:top-[50%]",
    dx: "8px",
    dy: "-7px",
    rot: "-2deg",
    dur: "5.4s",
    delay: "0.6s",
  },
  {
    label: "Despesas",
    icon: ArrowDown,
    accent: "#fb7185",
    pos: "md:right-[4%] md:top-[48%]",
    dx: "-7px",
    dy: "-9px",
    rot: "3deg",
    dur: "6.6s",
    delay: "0.3s",
  },
  {
    label: "Bancos",
    icon: Landmark,
    accent: "#38bdf8",
    pos: "md:left-[18%] md:bottom-[10%]",
    dx: "5px",
    dy: "8px",
    rot: "-3deg",
    dur: "6.0s",
    delay: "0.5s",
  },
  {
    label: "e-Mola",
    icon: Wallet,
    accent: "#f59e0b",
    pos: "md:left-[38%] md:bottom-[5%]",
    dx: "-4px",
    dy: "-8px",
    rot: "2deg",
    dur: "5.7s",
    delay: "0.1s",
  },
  {
    label: "Empréstimos",
    icon: HandCoins,
    accent: "#fb923c",
    pos: "md:right-[16%] md:bottom-[11%]",
    dx: "6px",
    dy: "7px",
    rot: "4deg",
    dur: "6.2s",
    delay: "0.7s",
  },
] as const;

function RevealBlock({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.14 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-visible={visible ? "true" : "false"}
      className={cn("melfy-reveal", className)}
    >
      {children}
    </div>
  );
}

function PhoneMockup({
  screen,
  interactive = false,
  onSelectScreen,
}: {
  screen: ShowcaseScreenId;
  interactive?: boolean;
  onSelectScreen?: (screen: ShowcaseScreenId) => void;
}) {
  return (
    <div className="relative mx-auto w-full max-w-[330px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[3.5rem] bg-[radial-gradient(circle_at_50%_40%,rgba(74,222,128,0.22),transparent_70%)] blur-2xl"
      />
      <div className="relative overflow-hidden rounded-[2.85rem] border-[6px] border-[#18281e] bg-[#060d09] shadow-[0_32px_80px_-20px_rgba(0,0,0,0.9)]">
        <div className="flex justify-center pt-3">
          <div className="h-5 w-24 rounded-full bg-black" />
        </div>

        <div key={screen} className="melfy-screen-enter min-h-[455px] px-4 pb-3 pt-4">
          {screen === "dashboard" && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">
                    A
                  </span>
                  <span className="text-xs font-bold text-foreground">Olá, Ana</span>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  MAIO 2026
                </span>
              </div>

              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  SALDO ATUAL
                </p>
                <p className="melfy-amount mt-0.5 text-2xl font-extrabold text-primary">
                  48.250,00 MZN
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-white/10 bg-[#0d1812] p-2.5">
                  <p className="text-[9px] font-semibold uppercase text-muted-foreground">
                    RECEITAS
                  </p>
                  <p className="melfy-amount mt-0.5 text-xs font-extrabold text-[var(--status-income)]">
                    +32.000,00 MZN
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0d1812] p-2.5">
                  <p className="text-[9px] font-semibold uppercase text-muted-foreground">
                    DESPESAS
                  </p>
                  <p className="melfy-amount mt-0.5 text-xs font-extrabold text-[var(--status-expense)]">
                    -9.450,00 MZN
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  CONTAS
                </p>
                <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#0d1812] px-3">
                  <div className="flex items-center justify-between py-2 text-xs">
                    <span className="flex items-center gap-2 font-medium text-foreground">
                      <span className="grid size-5 place-items-center rounded-full bg-[#e31b36] text-[10px] font-bold text-white">
                        M
                      </span>
                      M-Pesa
                    </span>
                    <span className="melfy-amount font-bold text-primary">16.750 MZN</span>
                  </div>
                  <div className="flex items-center justify-between py-2 text-xs">
                    <span className="flex items-center gap-2 font-medium text-foreground">
                      <span className="grid size-5 place-items-center rounded-full bg-[#bd1744] text-[10px] font-bold text-white">
                        B
                      </span>
                      Millennium BIM
                    </span>
                    <span className="melfy-amount font-bold text-primary">31.500 MZN</span>
                  </div>
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  CARTÕES
                </p>
                <div className="space-y-2">
                  <div
                    className="rounded-xl p-3 text-white"
                    style={{ background: "linear-gradient(135deg, #22c55e, #15803d)" }}
                  >
                    <p className="text-xs font-bold text-[#04220f]">Cartão Melfy</p>
                    <p className="melfy-amount mt-1 text-[11px] font-semibold text-[#04220f]/85">
                      Saldo disponível · 48.250 MZN
                    </p>
                  </div>
                  <div
                    className="rounded-xl p-3 text-white"
                    style={{ background: "linear-gradient(135deg, #d97927, #7c2d12)" }}
                  >
                    <p className="text-xs font-bold">Cartão BCI</p>
                    <p className="melfy-amount mt-1 text-[11px] text-white/85">
                      Gasto atual · 3.100 MZN
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {screen === "receitas" && (
            <div className="space-y-5">
              <div className="text-center">
                <p className="text-xs font-bold text-foreground">Receitas Mensais</p>
                <p className="mt-1 text-[11px] text-muted-foreground">‹ Maio 2026 ›</p>
              </div>

              <div className="relative mx-auto grid size-36 place-items-center">
                <svg viewBox="0 0 100 100" className="-rotate-90 size-full">
                  <circle cx="50" cy="50" r="40" fill="none" stroke="#15241b" strokeWidth="13" />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#22c55e"
                    strokeWidth="13"
                    strokeDasharray="251.2"
                    className="melfy-donut-arc"
                    style={
                      {
                        "--donut-circ": "251.2",
                        "--donut-offset": "55",
                      } as CSSProperties
                    }
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#86efac"
                    strokeWidth="13"
                    strokeDasharray="251.2"
                    className="melfy-donut-arc"
                    style={
                      {
                        "--donut-circ": "251.2",
                        "--donut-offset": "196",
                        strokeDashoffset: "196",
                      } as CSSProperties
                    }
                  />
                </svg>
                <div className="absolute text-center">
                  <p className="text-[10px] text-muted-foreground">Total</p>
                  <p className="melfy-amount text-sm font-extrabold text-foreground">32.000 MZN</p>
                </div>
              </div>

              <div className="divide-y divide-white/10">
                {[
                  { name: "Salário", amount: "25.000,00 MZN", color: "#22c55e" },
                  { name: "Negócio", amount: "5.200,00 MZN", color: "#4ade80" },
                  { name: "Freelance", amount: "1.800,00 MZN", color: "#86efac" },
                ].map((row) => (
                  <div key={row.name} className="flex items-center justify-between py-3 text-xs">
                    <span className="flex items-center gap-2.5 text-foreground">
                      <span
                        className="size-3 rounded-full"
                        style={{ backgroundColor: row.color }}
                      />
                      {row.name}
                    </span>
                    <span className="melfy-amount font-bold text-primary">{row.amount}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {screen === "despesas" && (
            <div className="space-y-4">
              <div className="text-center">
                <p className="text-xs font-bold text-foreground">Despesas Mensais</p>
                <p className="mt-1 text-[11px] text-muted-foreground">‹ Maio 2026 ›</p>
              </div>

              <div className="relative mx-auto grid size-36 place-items-center">
                <svg viewBox="0 0 100 100" className="-rotate-90 size-full">
                  <circle cx="50" cy="50" r="40" fill="none" stroke="#15241b" strokeWidth="13" />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#4ade80"
                    strokeWidth="13"
                    strokeDasharray="130 251"
                    className="melfy-donut-arc"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#a855f7"
                    strokeWidth="13"
                    strokeDasharray="65 251"
                    strokeDashoffset="-130"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#f97316"
                    strokeWidth="13"
                    strokeDasharray="34 251"
                    strokeDashoffset="-195"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#fb7185"
                    strokeWidth="13"
                    strokeDasharray="22 251"
                    strokeDashoffset="-229"
                  />
                </svg>
                <div className="absolute text-center">
                  <p className="text-[10px] text-muted-foreground">Total</p>
                  <p className="melfy-amount text-sm font-extrabold text-foreground">12.935 MZN</p>
                </div>
              </div>

              <div className="divide-y divide-white/10">
                {[
                  { label: "Alimentação · 52%", val: "6.725 MZN", color: "#4ade80" },
                  { label: "Casa · 26%", val: "3.360 MZN", color: "#a855f7" },
                  { label: "Transporte · 14%", val: "1.810 MZN", color: "#f97316" },
                  { label: "Internet · 8%", val: "1.040 MZN", color: "#fb7185" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <span className="flex items-center gap-2 text-foreground">
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </span>
                    <span className="melfy-amount font-bold text-[var(--status-expense)]">
                      {item.val}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {screen === "cartoes" && (
            <div className="space-y-3.5">
              <p className="text-center text-xs font-bold text-foreground">Contas e Cartões</p>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-primary py-1.5 text-center text-[11px] font-bold text-primary-foreground">
                  Contas
                </div>
                <div className="rounded-lg border border-white/10 bg-[#0d1812] py-1.5 text-center text-[11px] font-semibold text-muted-foreground">
                  Cartões
                </div>
              </div>

              <div
                className="rounded-2xl p-3.5 text-white"
                style={{ background: "linear-gradient(135deg, #a855f7, #5b21b6)" }}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>Cartão Millennium</span>
                  <span className="text-[10px] opacity-80">Ativo</span>
                </div>
                <p className="melfy-amount mt-2 text-lg font-extrabold">18.400,00 MZN</p>
                <p className="mt-1 text-[10px] opacity-80">•••• •••• 4821</p>
              </div>

              <div
                className="rounded-2xl p-3.5 text-white"
                style={{ background: "linear-gradient(135deg, #e11d48, #881337)" }}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>Cartão M-Pesa</span>
                  <span className="text-[10px] opacity-80">Ativo</span>
                </div>
                <p className="melfy-amount mt-2 text-lg font-extrabold">12.400,00 MZN</p>
                <p className="mt-1 text-[10px] opacity-80">•••• •••• 9104</p>
              </div>

              <div>
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  ÚLTIMOS LANÇAMENTOS
                </p>
                <div className="divide-y divide-white/10 text-xs">
                  <div className="flex justify-between py-2">
                    <span className="text-foreground">Internet fibra</span>
                    <span className="melfy-amount font-bold text-[var(--status-expense)]">
                      -1.200 MZN
                    </span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-foreground">Supermercado</span>
                    <span className="melfy-amount font-bold text-[var(--status-expense)]">
                      -2.450 MZN
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {screen === "relatorios" && (
            <div className="space-y-3.5">
              <div className="text-center">
                <p className="text-xs font-bold text-foreground">Relatórios</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">‹ 2026 ›</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0d1812] p-3">
                <p className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  RECEITAS × DESPESAS
                </p>
                <div className="flex h-24 items-end justify-between gap-1.5">
                  {[
                    { inH: 62, outH: 42 },
                    { inH: 74, outH: 48 },
                    { inH: 68, outH: 38 },
                    { inH: 85, outH: 52 },
                    { inH: 78, outH: 44 },
                    { inH: 94, outH: 36 },
                  ].map((pair, i) => (
                    <div key={i} className="flex flex-1 items-end gap-0.5 h-full">
                      <div
                        className="melfy-bar-grow w-full rounded-t bg-primary"
                        style={
                          {
                            height: `${pair.inH}%`,
                            "--bar-delay": `${i * 55}ms`,
                          } as CSSProperties
                        }
                      />
                      <div
                        className="melfy-bar-grow w-full rounded-t bg-[var(--status-expense)]"
                        style={
                          {
                            height: `${pair.outH}%`,
                            "--bar-delay": `${i * 55 + 30}ms`,
                          } as CSSProperties
                        }
                      />
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex justify-between text-[9px] text-muted-foreground">
                  <span>DEZ</span>
                  <span>MAI</span>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0d1812] p-3">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  EVOLUÇÃO DO SALDO
                </p>
                <div className="flex h-12 items-end gap-1.5">
                  {[28, 36, 44, 58, 66, 76, 98].map((h, i) => (
                    <div
                      key={i}
                      className={cn(
                        "melfy-bar-grow flex-1 rounded-t",
                        i === 6 ? "bg-primary" : "bg-white/15",
                      )}
                      style={
                        {
                          height: `${h}%`,
                          "--bar-delay": `${i * 45}ms`,
                        } as CSSProperties
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-white/10 bg-[#0d1812] p-2.5">
                  <p className="text-[9px] font-semibold uppercase text-muted-foreground">
                    BALANÇO MENSAL
                  </p>
                  <p className="melfy-amount mt-1 text-xs font-extrabold text-primary">
                    19.065 MZN
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0d1812] p-2.5">
                  <p className="text-[9px] font-semibold uppercase text-muted-foreground">
                    PATRIMÓNIO
                  </p>
                  <p className="melfy-amount mt-1 text-xs font-extrabold text-primary">
                    48.250 MZN
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Dynamic Island inside the phone preview */}
        <div className="flex items-center justify-around border-t border-white/10 bg-[#09120d] px-4 py-2.5">
          <button
            type="button"
            disabled={!interactive}
            aria-label={interactive ? "Ver Dashboard" : undefined}
            onClick={() => onSelectScreen?.("dashboard")}
            className={cn(
              "p-1 transition-colors",
              screen === "dashboard" ? "text-primary" : "text-muted-foreground",
              interactive && "cursor-pointer hover:text-foreground",
            )}
          >
            <House className="size-4" />
          </button>
          <button
            type="button"
            disabled={!interactive}
            aria-label={interactive ? "Ver Contas e Cartões" : undefined}
            onClick={() => onSelectScreen?.("cartoes")}
            className={cn(
              "p-1 transition-colors",
              screen === "cartoes" ? "text-primary" : "text-muted-foreground",
              interactive && "cursor-pointer hover:text-foreground",
            )}
          >
            <ReceiptText className="size-4" />
          </button>
          <span className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground shadow-md">
            <Plus className="size-4" />
          </span>
          <button
            type="button"
            disabled={!interactive}
            aria-label={interactive ? "Ver Relatórios" : undefined}
            onClick={() => onSelectScreen?.("relatorios")}
            className={cn(
              "p-1 transition-colors",
              screen === "relatorios" ? "text-primary" : "text-muted-foreground",
              interactive && "cursor-pointer hover:text-foreground",
            )}
          >
            <BarChart3 className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function HomePage() {
  const [activeScreen, setActiveScreen] = useState<ShowcaseScreenId>("dashboard");
  const stepRefs = useRef<Record<ShowcaseScreenId, HTMLButtonElement | null>>({
    dashboard: null,
    receitas: null,
    despesas: null,
    cartoes: null,
    relatorios: null,
  });

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute("data-step-id") as ShowcaseScreenId | null;
            if (id) setActiveScreen(id);
          }
        }
      },
      { rootMargin: "-38% 0px -38% 0px", threshold: 0.1 },
    );

    for (const step of SHOWCASE_STEPS) {
      const node = stepRefs.current[step.id];
      if (node) observer.observe(node);
    }

    return () => observer.disconnect();
  }, []);

  const activeIndex = SHOWCASE_STEPS.findIndex((s) => s.id === activeScreen);
  const progressPct = ((activeIndex + 1) / SHOWCASE_STEPS.length) * 100;

  return (
    <PublicShell>
      {/* 1. Hero Section: Minimalista, tipografia forte e iPhone animado */}
      <section className="mx-auto max-w-6xl px-5 pb-16 pt-10 sm:px-8 md:pb-24 md:pt-16">
        <div className="grid items-center gap-12 lg:grid-cols-[1.08fr_0.92fr]">
          <div>
            <p className="melfy-hero-stagger-1 text-xs font-bold uppercase tracking-[0.18em] text-primary">
              MELFY · MOÇAMBIQUE
            </p>
            <h1 className="melfy-hero-stagger-1 mt-5 text-balance text-5xl font-extrabold leading-[0.95] tracking-tight text-foreground sm:text-6xl lg:text-[4.85rem]">
              Seu dinheiro. Sob seu controlo.
            </h1>
            <p className="melfy-hero-stagger-2 mt-6 max-w-lg text-base leading-7 text-muted-foreground sm:text-lg">
              Organize, entenda e planeie a sua vida financeira num único lugar.
            </p>
            <div className="melfy-hero-stagger-3 mt-8 flex flex-wrap items-center gap-3.5">
              <Button
                asChild
                size="lg"
                className="h-12 whitespace-nowrap rounded-full bg-primary px-7 text-sm font-bold text-primary-foreground shadow-lg transition-transform hover:scale-[1.02]"
              >
                <Link to="/auth" search={{ mode: "signup", plan: "pessoal" }}>
                  Começar grátis <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 whitespace-nowrap rounded-full px-6 text-sm"
              >
                <Link to="/precos">Ver planos</Link>
              </Button>
            </div>
          </div>

          <div className="melfy-hero-stagger-2">
            <div className="melfy-phone-float">
              <PhoneMockup screen="dashboard" />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Seu dinheiro está espalhado: elementos flutuantes animados */}
      <section className="relative overflow-hidden border-y border-border/60 bg-background/40 py-24 md:py-36">
        <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
          <div className="relative mx-auto flex min-h-[260px] flex-col items-center justify-center text-center md:min-h-[380px]">
            <RevealBlock className="relative z-10 max-w-2xl">
              <h2 className="text-balance text-4xl font-extrabold leading-[1.02] tracking-tight text-foreground sm:text-6xl">
                Seu dinheiro está espalhado.
              </h2>
              <p className="mx-auto mt-4 max-w-md text-sm text-muted-foreground sm:text-base">
                M-Pesa, e-Mola, bancos, cartões e despesas do mês reunidos num só painel.
              </p>
            </RevealBlock>

            {/* Chips flutuantes no desktop (espalhados à volta do título) */}
            <div aria-hidden="true" className="mt-8 flex flex-wrap justify-center gap-2.5 md:mt-0">
              {SCATTER_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <span
                    key={item.label}
                    className={cn(
                      "melfy-scatter-chip inline-flex items-center gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-glass-strong)] px-3.5 py-2 text-xs font-semibold text-foreground shadow-lg backdrop-blur-md md:absolute",
                      item.pos,
                    )}
                    style={
                      {
                        "--scatter-dx": item.dx,
                        "--scatter-dy": item.dy,
                        "--scatter-rot": item.rot,
                        "--scatter-dur": item.dur,
                        "--scatter-delay": item.delay,
                      } as CSSProperties
                    }
                  >
                    <Icon className="size-3.5 shrink-0" style={{ color: item.accent }} />
                    <span>{item.label}</span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Demonstração interativa por scroll: 5 ecrãs essenciais do Melfy */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 md:py-24">
        {/* Seletor rápido no telemóvel */}
        <div
          role="tablist"
          aria-label="Ecrãs da aplicação"
          className="mb-8 flex gap-2 overflow-x-auto pb-2 lg:hidden"
        >
          {SHOWCASE_STEPS.map((step) => {
            const active = activeScreen === step.id;
            return (
              <button
                key={step.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveScreen(step.id)}
                className={cn(
                  "min-h-10 shrink-0 cursor-pointer whitespace-nowrap rounded-full px-4 text-xs font-bold transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "border border-[var(--border-hairline)] bg-[var(--surface-glass)] text-muted-foreground",
                )}
              >
                {step.title}
              </button>
            );
          })}
        </div>

        <div className="grid items-start gap-12 lg:grid-cols-[0.92fr_1.08fr]">
          {/* Coluna esquerda: 5 secções essenciais sincronizadas com o scroll */}
          <div className="hidden space-y-6 lg:block">
            {SHOWCASE_STEPS.map((step) => {
              const active = activeScreen === step.id;
              return (
                <button
                  key={step.id}
                  ref={(el) => {
                    stepRefs.current[step.id] = el;
                  }}
                  type="button"
                  data-step-id={step.id}
                  onClick={() => setActiveScreen(step.id)}
                  className={cn(
                    "block w-full cursor-pointer rounded-3xl py-16 text-left transition-all duration-300",
                    active ? "opacity-100" : "opacity-35 hover:opacity-70",
                  )}
                >
                  <h2 className="text-4xl font-extrabold tracking-tight text-foreground xl:text-5xl">
                    {step.title}
                  </h2>
                  <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground">
                    {step.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Mobile: descrição do passo selecionado */}
          <div className="space-y-2 lg:hidden">
            <h2 className="text-3xl font-extrabold tracking-tight text-foreground">
              {SHOWCASE_STEPS[activeIndex]?.title}
            </h2>
            <p className="text-sm leading-6 text-muted-foreground">
              {SHOWCASE_STEPS[activeIndex]?.description}
            </p>
          </div>

          {/* Coluna direita: iPhone sticky com transição suave */}
          <div className="lg:sticky lg:top-24">
            <PhoneMockup
              screen={activeScreen}
              interactive
              onSelectScreen={(s) => setActiveScreen(s)}
            />
            <div className="mx-auto mt-5 max-w-[330px]">
              <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                <span>{SHOWCASE_STEPS[activeIndex]?.title}</span>
                <span className="melfy-amount">
                  {activeIndex + 1} / {SHOWCASE_STEPS.length}
                </span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Planos essenciais */}
      <section
        id="planos"
        className="border-y border-border/60 bg-background/40 px-5 py-16 sm:px-8 md:py-20"
      >
        <RevealBlock className="mx-auto max-w-6xl">
          <div className="mb-10 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Planos</p>
            <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
              Simples para começar.
            </h2>
          </div>
          <PublicPlans />
        </RevealBlock>
      </section>

      {/* 5. Chamada final objetiva */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <RevealBlock>
          <div className="melfy-glow-card flex flex-col items-start justify-between gap-6 rounded-3xl border p-8 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-balance text-2xl font-extrabold text-foreground sm:text-3xl">
                Pronto para ter clareza em cada metical?
              </h2>
              <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                Crie a sua conta gratuita em segundos.
              </p>
            </div>
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
              <Button
                asChild
                size="lg"
                className="whitespace-nowrap rounded-full bg-primary px-7 font-bold text-primary-foreground"
              >
                <Link to="/auth" search={{ mode: "signup", plan: "pessoal" }}>
                  Criar conta grátis <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="whitespace-nowrap rounded-full px-6"
              >
                <Link to="/auth" search={{ mode: "signin", plan: undefined }}>
                  Entrar
                </Link>
              </Button>
            </div>
          </div>
        </RevealBlock>
      </section>
    </PublicShell>
  );
}
