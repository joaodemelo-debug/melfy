import { useMemo, useRef, useState, type CSSProperties } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Maximize2,
  ReceiptText,
  Target,
} from "lucide-react";
import {
  accountBalances,
  useAccounts,
  useBudgetCategories,
  useBudgets,
  useCategories,
  useCurrentUser,
  useLoanPayments,
  useTransactions,
  type Account,
} from "@/lib/data";
import { dateLabel, money, monthLabel, num } from "@/lib/format";
import { fmtMoney, usePrivacy } from "@/lib/privacy";
import { inPeriod, type Period } from "@/lib/period";
import { cn } from "@/lib/utils";
import { emojiFor } from "@/lib/emoji";
import { InstitutionMark } from "@/components/institution-mark";
import { filterTransactionsForAccount } from "@/lib/dashboard";
import { buildAlerts } from "@/lib/alerts";

export const Route = createFileRoute("/_authenticated/inicio")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Início — Melfy" },
      { name: "description", content: "Veja o seu saldo, receitas, despesas e orçamento." },
      { property: "og:title", content: "Início — Melfy" },
      {
        property: "og:description",
        content: "Veja o seu saldo, receitas, despesas e valores a receber.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

function monthPeriod(offset: number): Period {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0);
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { key: "this_month", from: iso(start), to: iso(end), label: monthLabel(iso(start)) };
}

function splitBalance(value: number, hidden: boolean): { main: string; cents: string | null } {
  if (hidden) return { main: fmtMoney(value, true), cents: null };
  const formatted = money(value);
  const match = /^(.+?)(,\d{2})(\s*MT)?$/.exec(formatted);
  if (match) {
    return { main: match[1] ?? formatted, cents: `${match[2]}${match[3] ?? ""}` };
  }
  return { main: formatted, cents: null };
}

type DeckItem = {
  id: string;
  name: string;
  subtitle: string;
  balance: number;
  background: string;
  glow: string;
  textColor: string;
  isMelfy: boolean;
  account: Account | null;
};

function Dashboard() {
  const [activityDays, setActivityDays] = useState("7");
  const [selectedAccount, setSelectedAccount] = useState<string>("all");
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const swipeStart = useRef<number | null>(null);

  const period = useMemo(() => monthPeriod(0), []);
  const hidden = usePrivacy();
  const { data: user } = useCurrentUser();
  const { data: transactions = [] } = useTransactions();
  const { data: payments = [] } = useLoanPayments();
  const { data: categories = [] } = useCategories();
  const { data: accounts = [] } = useAccounts();
  const { data: budgets = [] } = useBudgets();
  const { data: budgetCategories = [] } = useBudgetCategories();

  const confirmed = transactions.filter((t) => t.confirmed !== false);
  const balances = useMemo(
    () => accountBalances(accounts, transactions, payments),
    [accounts, transactions, payments],
  );
  const totalAccounts = accounts.reduce((s, a) => s + (balances.get(a.id) ?? 0), 0);
  const selectedTransactions = useMemo(
    () => filterTransactionsForAccount(confirmed, selectedAccount),
    [confirmed, selectedAccount],
  );

  const inRange = confirmed.filter((t) => inPeriod(t.tx_date, period));
  const income = inRange.filter((t) => t.type === "income").reduce((s, t) => s + num(t.amount), 0);
  const expense = inRange
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + num(t.amount), 0);
  const alerts = buildAlerts({
    transactions,
    categories,
    budget: budgets.find((b) => b.month === period.from.slice(0, 8) + "01"),
    budgetCategories,
  });

  const activities = useMemo(() => {
    const days = Number(activityDays);
    const cutoff = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
    return selectedTransactions
      .filter((t) => t.tx_date.slice(0, 10) >= cutoff)
      .sort((a, b) => b.tx_date.localeCompare(a.tx_date))
      .slice(0, 8);
  }, [selectedTransactions, activityDays]);

  const deckItems: DeckItem[] = useMemo(
    () => [
      {
        id: "all",
        name: "Melfy · Saldo consolidado",
        subtitle: `${accounts.length} conta${accounts.length === 1 ? "" : "s"} ligada${accounts.length === 1 ? "" : "s"}`,
        balance: totalAccounts,
        background: "var(--grass-gradient)",
        glow: "rgba(34, 197, 94, 0.55)",
        textColor: "#04220f",
        isMelfy: true,
        account: null,
      },
      ...accounts.map((account) => ({
        id: account.id,
        name: account.name,
        subtitle: account.is_savings ? "Poupança" : account.type,
        balance: balances.get(account.id) ?? 0,
        background: `linear-gradient(135deg, ${account.account_color || "#166534"} 0%, #09130c 115%)`,
        glow: account.account_color || "rgba(34, 197, 94, 0.45)",
        textColor: "#f3fbf5",
        isMelfy: false,
        account,
      })),
    ],
    [accounts, balances, totalAccounts],
  );

  const activeIndex = Math.max(
    0,
    deckItems.findIndex((item) => item.id === selectedAccount),
  );
  const activeCard = deckItems[activeIndex] ?? deckItems[0]!;
  const orderedBehind = deckItems.slice(activeIndex + 1).concat(deckItems.slice(0, activeIndex));

  function moveAccount(direction: -1 | 1) {
    if (deckItems.length <= 1) return;
    const nextIndex = (activeIndex + direction + deckItems.length) % deckItems.length;
    const next = deckItems[nextIndex];
    if (next) setSelectedAccount(next.id);
  }

  function handlePointerDown(clientX: number) {
    swipeStart.current = clientX;
    setIsDragging(true);
    setDragX(0);
  }

  function handlePointerMove(clientX: number) {
    if (swipeStart.current === null) return;
    const delta = clientX - swipeStart.current;
    setDragX(Math.max(-140, Math.min(140, delta)));
  }

  function handlePointerEnd(clientX: number) {
    if (swipeStart.current === null) return;
    const delta = clientX - swipeStart.current;
    if (Math.abs(delta) >= 44) {
      moveAccount(delta < 0 ? 1 : -1);
    }
    swipeStart.current = null;
    setIsDragging(false);
    setDragX(0);
  }

  const metadata = user?.user_metadata ?? {};
  const firstName = (
    ((metadata["display_name"] as string | undefined) ??
      (metadata["full_name"] as string | undefined) ??
      user?.email?.split("@")[0] ??
      "") as string
  )
    .trim()
    .split(/\s+/)[0];

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex items-center justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">
            {firstName ? `Olá, ${firstName}` : "Visão geral"}
          </p>
          <h1 className="truncate text-lg font-extrabold tracking-tight sm:text-xl">
            Cartões e saldo
          </h1>
        </div>
        <span className="shrink-0 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-glass)] px-3 py-1 text-xs font-semibold text-foreground">
          {period.label}
        </span>
      </div>

      {/* Pilha de Cartões Arrastáveis */}
      <section aria-label="Cartões e contas" className="space-y-2">
        <div className="melfy-deck-wrapper">
          <div
            className="melfy-deck-stage"
            onPointerDown={(e) => handlePointerDown(e.clientX)}
            onPointerMove={(e) => handlePointerMove(e.clientX)}
            onPointerUp={(e) => handlePointerEnd(e.clientX)}
            onPointerCancel={() => {
              swipeStart.current = null;
              setIsDragging(false);
              setDragX(0);
            }}
          >
            {orderedBehind
              .slice(0, 2)
              .reverse()
              .map((card, idx, arr) => {
                const depth = arr.length - idx;
                return (
                  <div
                    key={card.id}
                    aria-hidden
                    className="melfy-deck-card"
                    style={
                      {
                        background: card.background,
                        color: card.textColor,
                        "--card-glow": card.glow,
                        transform: `translateY(${depth * 6}px) scale(${1 - depth * 0.035})`,
                        opacity: 0.72 - depth * 0.14,
                        zIndex: 10 - depth,
                      } as CSSProperties
                    }
                  />
                );
              })}

            <div
              className="melfy-deck-card"
              style={
                {
                  background: activeCard.background,
                  color: activeCard.textColor,
                  "--card-glow": activeCard.glow,
                  transform: `translateX(${dragX}px) rotate(${dragX * 0.04}deg)`,
                  transition: isDragging
                    ? "none"
                    : "transform 280ms var(--ease-spring), opacity 220ms ease",
                  zIndex: 20,
                } as CSSProperties
              }
            >
              <div className="relative flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold uppercase tracking-[0.12em] opacity-80">
                    {activeCard.name}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium opacity-75">{activeCard.subtitle}</p>
                </div>
                <span
                  className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/25"
                  style={{
                    background: activeCard.isMelfy
                      ? "rgba(4, 34, 15, 0.16)"
                      : "rgba(255, 255, 255, 0.14)",
                  }}
                >
                  {activeCard.account ? (
                    <InstitutionMark
                      institution={activeCard.account.institution ?? activeCard.account.type}
                      size="sm"
                    />
                  ) : (
                    <span className="text-base font-extrabold">M.</span>
                  )}
                </span>
              </div>

              <div className="relative my-auto py-1">
                {(() => {
                  const parts = splitBalance(activeCard.balance, hidden);
                  return (
                    <p className="melfy-hero-balance break-words">
                      {parts.main}
                      {parts.cents && <span className="melfy-balance-cents">{parts.cents}</span>}
                    </p>
                  );
                })()}
              </div>

              {activeCard.isMelfy ? (
                <div className="relative grid grid-cols-2 gap-3 border-t border-black/15 pt-2.5 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-black/15">
                      <ArrowUp className="size-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold opacity-75">Receitas</p>
                      <p className="melfy-amount truncate font-extrabold">
                        {fmtMoney(income, hidden)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-black/15">
                      <ArrowDown className="size-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold opacity-75">Despesas</p>
                      <p className="melfy-amount truncate font-extrabold">
                        {fmtMoney(expense, hidden)}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="relative flex items-center justify-between gap-3 border-t border-white/15 pt-2.5 text-xs">
                  <span className="tracking-[0.18em] opacity-75">
                    •••• •••• {activeCard.account?.account_number?.slice(-4) ?? "MELFY"}
                  </span>
                  <span className="font-semibold opacity-85">Conta selecionada</span>
                </div>
              )}
            </div>
          </div>

          {orderedBehind.length > 0 && (
            <div className="melfy-deck-peek-rail" aria-label="Outras contas">
              {orderedBehind.slice(0, 3).map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setSelectedAccount(card.id)}
                  title={card.name}
                  aria-label={`Selecionar ${card.name}`}
                  className="melfy-deck-peek-tab"
                  style={{ background: card.background, color: card.textColor }}
                >
                  <span className="melfy-deck-peek-label">
                    {card.isMelfy ? "Melfy" : card.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1.5" aria-label="Selecionar cartão">
            {deckItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedAccount(item.id)}
                aria-label={`Mostrar movimentos: ${item.name}`}
                aria-pressed={selectedAccount === item.id}
                className={cn(
                  "h-2 rounded-full transition-all",
                  selectedAccount === item.id ? "w-6 bg-primary" : "w-2 bg-muted-foreground/30",
                )}
              />
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Conta anterior"
              onClick={() => moveAccount(-1)}
              className="melfy-top-pill-btn border border-[var(--border-hairline)] bg-[var(--surface-glass)]"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Próxima conta"
              onClick={() => moveAccount(1)}
              className="melfy-top-pill-btn border border-[var(--border-hairline)] bg-[var(--surface-glass)]"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Bandeja de Ações Rápidas */}
      <nav aria-label="Ações rápidas" className="melfy-action-tray">
        <Link to="/movimentacoes" className="melfy-action-item">
          <span className="melfy-action-circle melfy-action-circle--grass">
            <ArrowLeftRight className="size-5" />
          </span>
          <span>Movimentos</span>
        </Link>
        <Link to="/relatorios" className="melfy-action-item">
          <span className="melfy-action-circle">
            <BarChart3 className="size-5" />
          </span>
          <span>Relatórios</span>
        </Link>
        <Link to="/orcamento" className="melfy-action-item">
          <span className="melfy-action-circle">
            <Target className="size-5" />
          </span>
          <span>Orçamento</span>
        </Link>
        <Link to="/contas" className="melfy-action-item">
          <span className="melfy-action-circle">
            <Landmark className="size-5" />
          </span>
          <span>Contas</span>
        </Link>
      </nav>

      <div className="grid grid-cols-2 gap-3">
        <Link
          to="/categorias"
          className="melfy-glass-card flex items-center justify-center gap-2.5 py-3 text-sm font-semibold transition-transform hover:-translate-y-0.5"
        >
          <span className="grid size-8 place-items-center rounded-xl bg-accent text-accent-foreground">
            ▦
          </span>
          Categorias
        </Link>
        <Link
          to="/casa"
          className="melfy-glass-card flex items-center justify-center gap-2.5 py-3 text-sm font-semibold transition-transform hover:-translate-y-0.5"
        >
          <span className="grid size-8 place-items-center rounded-xl bg-accent text-accent-foreground">
            ⌂
          </span>
          Despesas fixas
        </Link>
      </div>

      {/* Últimas Atividades */}
      <section className="melfy-glass-card min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">
            {selectedAccount === "all"
              ? "Últimas atividades"
              : `Movimentos de ${accounts.find((a) => a.id === selectedAccount)?.name ?? "conta"}`}
          </h2>
          <div className="flex items-center gap-2">
            <select
              aria-label="Período das atividades"
              value={activityDays}
              onChange={(e) => setActivityDays(e.target.value)}
              className="melfy-select !min-h-9 !w-auto !rounded-full !py-1 !text-xs"
            >
              <option value="7">7 dias</option>
              <option value="30">30 dias</option>
              <option value="90">90 dias</option>
            </select>
            <Link
              to="/movimentacoes"
              className="melfy-top-pill-btn border border-[var(--border-hairline)] bg-[var(--surface-control)]"
              aria-label="Ver todas"
            >
              <Maximize2 className="size-4" />
            </Link>
          </div>
        </div>

        {activities.length === 0 ? (
          <div className="flex min-h-40 flex-col items-center justify-center rounded-2xl border border-dashed px-4 text-center">
            <ReceiptText className="mb-2 size-5 text-muted-foreground" />
            <p className="text-sm font-medium">Nenhum lançamento no período</p>
            <p className="mt-1 text-xs text-muted-foreground">
              As suas movimentações aparecerão aqui.
            </p>
          </div>
        ) : (
          <div>
            {activities.map((transaction) => {
              const categoryName =
                categories.find((c) => c.id === transaction.category_id)?.name ?? null;
              const isTransfer =
                transaction.type === "transfer_in" || transaction.type === "transfer_out";
              const isIncome = transaction.type === "income";
              const typeLabel = isTransfer
                ? "Transferência"
                : isIncome
                  ? "Receita registada"
                  : "Despesa registada";
              const movementEmoji = isTransfer
                ? "↔️"
                : emojiFor(transaction.description, categoryName, transaction.type);
              return (
                <div key={transaction.id} className="melfy-tx-row min-w-0">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-lg text-accent-foreground"
                      aria-hidden
                    >
                      {movementEmoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {transaction.description || categoryName || typeLabel}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {categoryName ? `${categoryName} · ` : ""}
                        {dateLabel(transaction.tx_date)}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className="melfy-amount text-sm font-bold"
                      style={{
                        color: isTransfer
                          ? "var(--text-secondary)"
                          : isIncome
                            ? "var(--status-income)"
                            : "var(--status-expense)",
                      }}
                    >
                      {isTransfer ? "↔ " : isIncome ? "+" : "−"}
                      {hidden ? "••••" : money(num(transaction.amount))}
                    </p>
                    {transaction.created_at && (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {new Date(transaction.created_at).toLocaleTimeString("pt-MZ", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className={cn(
                "melfy-glass-card !py-3 text-sm",
                alert.level === "danger"
                  ? "border-destructive/30 text-destructive"
                  : alert.level === "warning"
                    ? "border-warning/30 text-foreground"
                    : "text-muted-foreground",
              )}
            >
              {alert.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
