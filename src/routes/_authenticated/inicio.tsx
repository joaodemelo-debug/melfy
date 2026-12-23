import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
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
  computeFinancialSnapshot,
  useAccounts,
  useBudgetCategories,
  useBudgets,
  useCategories,
  useCurrentUser,
  useLoanPayments,
  useTransactions,
  type Account,
} from "@/lib/data";
import {
  ACCOUNT_TYPE_LABELS,
  inferAccountType,
  isActiveRecord,
  isCardDomainAccount,
  isCreditCard,
  isDebitCard,
} from "@/lib/financial-domain";
import { dateLabel, money, monthLabel, num } from "@/lib/format";
import { fmtMoney, usePrivacy } from "@/lib/privacy";
import { type Period } from "@/lib/period";
import { cn } from "@/lib/utils";
import { emojiFor } from "@/lib/emoji";
import { InstitutionMark } from "@/components/institution-mark";
import { calculateDashboardTotals, filterTransactionsForAccount } from "@/lib/dashboard";
import { buildAlerts } from "@/lib/alerts";
import { UserAvatar } from "@/components/user-avatar";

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
  const match = /^(.+?)(,\d{2})(\s*(?:MZN|MT))?$/.exec(formatted);
  if (match) {
    return { main: match[1] ?? formatted, cents: `${match[2]}${match[3] ?? ""}` };
  }
  return { main: formatted, cents: null };
}

type DeckItem = {
  id: string;
  name: string;
  shortName: string;
  subtitle: string;
  balance: number;
  background: string;
  glow: string;
  textColor: string;
  isMelfy: boolean;
  account: Account | null;
};

function shortCardName(name: string, isMelfy: boolean): string {
  if (isMelfy) return "Melfy";
  const trimmed = name.trim();
  return trimmed.length > 14 ? `${trimmed.slice(0, 13)}…` : trimmed;
}

const SWIPE_DISMISS_PX = 56;
const QUICK_FLICK_PX = 28;
const QUICK_FLICK_MS = 220;

function Dashboard() {
  const [activityDays, setActivityDays] = useState("7");
  const [cardOrder, setCardOrder] = useState<string[]>([]);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [exitingDir, setExitingDir] = useState<-1 | 1 | null>(null);
  const swipeStart = useRef<{
    x: number;
    y: number;
    time: number;
    pointerId: number;
    lockedAxis: "x" | "y" | null;
  } | null>(null);
  const dismissTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (dismissTimer.current !== null) {
        window.clearTimeout(dismissTimer.current);
      }
    };
  }, []);

  const period = useMemo(() => monthPeriod(0), []);
  const hidden = usePrivacy();
  const { data: user } = useCurrentUser();
  const { data: transactions = [] } = useTransactions();
  const { data: payments = [] } = useLoanPayments();
  const { data: categories = [] } = useCategories();
  const { data: accounts = [] } = useAccounts();
  const { data: budgets = [] } = useBudgets();
  const { data: budgetCategories = [] } = useBudgetCategories();

  const confirmed = useMemo(
    () => transactions.filter((t) => isActiveRecord(t) && t.confirmed !== false),
    [transactions],
  );
  const snapshot = useMemo(
    () => computeFinancialSnapshot(accounts, transactions, payments),
    [accounts, transactions, payments],
  );
  const balances = snapshot.accountBalances;
  const realAccountCount = useMemo(
    () => accounts.filter((a) => isActiveRecord(a) && !isCardDomainAccount(a)).length,
    [accounts],
  );

  const deckItems: DeckItem[] = useMemo(
    () => [
      {
        id: "all",
        name: "Cartão Melfy",
        shortName: "Melfy",
        subtitle:
          snapshot.totalCreditStatements > 0
            ? `Disponível · Faturas: ${fmtMoney(snapshot.totalCreditStatements, hidden)}`
            : `Saldo Consolidado · ${realAccountCount} conta${realAccountCount === 1 ? "" : "s"}`,
        balance: snapshot.totalAvailableBalance,
        background: "var(--grass-gradient)",
        glow: "rgba(34, 197, 94, 0.55)",
        textColor: "#04220f",
        isMelfy: true,
        account: null,
      },
      ...accounts.map((account) => {
        const domainType = inferAccountType(account);
        const linked = account.linked_account_id
          ? accounts.find((a) => a.id === account.linked_account_id)
          : null;
        const subtitle = isDebitCard(account)
          ? linked
            ? `Débito · espelha ${linked.name}`
            : "Débito · sem vínculo"
          : isCreditCard(account)
            ? `Crédito · Fatura atual`
            : account.is_savings
              ? "Poupança"
              : ACCOUNT_TYPE_LABELS[domainType];
        const cardBalance = isCreditCard(account)
          ? num(account.current_statement)
          : (balances.get(account.id) ?? 0);
        return {
          id: account.id,
          name: account.name,
          shortName: shortCardName(account.name, false),
          subtitle,
          balance: cardBalance,
          background: `linear-gradient(135deg, ${account.account_color || "#166534"} 0%, #09130c 115%)`,
          glow: account.account_color || "rgba(34, 197, 94, 0.45)",
          textColor: "#f3fbf5",
          isMelfy: false,
          account,
        };
      }),
    ],
    [
      accounts,
      balances,
      snapshot.totalAvailableBalance,
      snapshot.totalCreditStatements,
      realAccountCount,
      hidden,
    ],
  );

  const orderedCards = useMemo(() => {
    if (cardOrder.length === 0) return deckItems;

    const byId = new Map(deckItems.map((item) => [item.id, item]));
    const arranged: DeckItem[] = [];
    for (const id of cardOrder) {
      const card = byId.get(id);
      if (card) {
        arranged.push(card);
        byId.delete(id);
      }
    }
    return [...arranged, ...byId.values()];
  }, [deckItems, cardOrder]);

  const activeCard = orderedCards[0] ?? deckItems[0]!;
  const behindCards = orderedCards.slice(1, 4);
  const selectedAccount = activeCard.id;

  const selectedTransactions = useMemo(
    () => filterTransactionsForAccount(confirmed, selectedAccount, accounts),
    [confirmed, selectedAccount, accounts],
  );

  const { income, expense, initialBalanceIncome } = useMemo(
    () => calculateDashboardTotals({ accounts, transactions: confirmed, period }),
    [accounts, confirmed, period],
  );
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

  function cycleFrontToLast(direction: -1 | 1) {
    if (orderedCards.length <= 1 || exitingDir !== null) return;
    const currentOrder = orderedCards.map((item) => item.id);
    setExitingDir(direction);
    setIsDragging(false);

    dismissTimer.current = window.setTimeout(() => {
      const [first, ...rest] = currentOrder;
      if (first) {
        setCardOrder([...rest, first]);
      }
      setExitingDir(null);
      setDragX(0);
      dismissTimer.current = null;
    }, 160);
  }

  function cycleLastToFront() {
    if (orderedCards.length <= 1 || exitingDir !== null) return;
    const currentOrder = orderedCards.map((item) => item.id);
    const last = currentOrder[currentOrder.length - 1];
    if (!last) return;
    setDragX(0);
    setIsDragging(false);
    setCardOrder([last, ...currentOrder.slice(0, -1)]);
  }

  function jumpToCard(id: string) {
    if (dismissTimer.current !== null) {
      window.clearTimeout(dismissTimer.current);
      dismissTimer.current = null;
    }
    setExitingDir(null);
    setIsDragging(false);
    setDragX(0);

    const currentOrder = orderedCards.map((item) => item.id);
    const idx = currentOrder.indexOf(id);
    if (idx <= 0) return;
    setCardOrder([...currentOrder.slice(idx), ...currentOrder.slice(0, idx)]);
  }

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    if (exitingDir !== null) return;
    swipeStart.current = {
      x: e.clientX,
      y: e.clientY,
      time: Date.now(),
      pointerId: e.pointerId,
      lockedAxis: null,
    };
    setIsDragging(true);
    setDragX(0);
    if (e.pointerType === "mouse") {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore capture errors on unsupported targets
      }
    }
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!swipeStart.current || exitingDir !== null) return;
    const deltaX = e.clientX - swipeStart.current.x;
    const deltaY = e.clientY - swipeStart.current.y;

    if (swipeStart.current.lockedAxis === null) {
      if (Math.abs(deltaX) < 6 && Math.abs(deltaY) < 6) return;
      swipeStart.current.lockedAxis = Math.abs(deltaX) >= Math.abs(deltaY) ? "x" : "y";
    }

    if (swipeStart.current.lockedAxis === "y") return;

    const canCycle = orderedCards.length > 1;
    const nextX = canCycle
      ? Math.max(-240, Math.min(240, deltaX))
      : Math.max(-55, Math.min(55, deltaX * 0.35));
    setDragX(nextX);
  }

  function handlePointerUp(e: PointerEvent<HTMLDivElement>) {
    if (!swipeStart.current) return;
    const { x, time, pointerId, lockedAxis } = swipeStart.current;
    const delta = e.clientX - x;
    const elapsed = Date.now() - time;

    if (e.currentTarget.hasPointerCapture?.(pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(pointerId);
      } catch {
        // ignore release errors
      }
    }
    swipeStart.current = null;

    const isQuickFlick = elapsed <= QUICK_FLICK_MS && Math.abs(delta) > QUICK_FLICK_PX;
    if (
      orderedCards.length > 1 &&
      lockedAxis !== "y" &&
      (Math.abs(delta) > SWIPE_DISMISS_PX || isQuickFlick)
    ) {
      cycleFrontToLast(delta < 0 ? -1 : 1);
      return;
    }
    setIsDragging(false);
    setDragX(0);
  }

  function handlePointerCancel() {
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
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/configuracoes/$section"
            params={{ section: "perfil" }}
            aria-label="Editar foto de perfil"
            className="shrink-0 rounded-full transition-transform hover:scale-105"
          >
            <UserAvatar
              className="size-10 border border-[var(--border-hairline)]"
              fallbackClassName="text-sm"
            />
          </Link>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">
              {firstName ? `Olá, ${firstName}` : "Visão geral"}
            </p>
            <h1 className="truncate text-lg font-extrabold tracking-tight sm:text-xl">
              Cartões e saldo
            </h1>
          </div>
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
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
          >
            {behindCards
              .slice()
              .reverse()
              .map((card, idx, arr) => {
                const depth = arr.length - idx;
                const dragProgress = Math.min(1, Math.abs(dragX) / SWIPE_DISMISS_PX);
                const lift = exitingDir !== null ? 1 : dragProgress;
                const effectiveDepth = Math.max(0, depth - lift * 0.55);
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
                        transform: `translateY(${effectiveDepth * 7}px) scale(${1 - effectiveDepth * 0.035})`,
                        opacity: Math.max(0.4, 0.9 - effectiveDepth * 0.16),
                        zIndex: 10 - depth,
                        transition: isDragging
                          ? "none"
                          : "transform 240ms var(--ease-spring), opacity 220ms ease",
                      } as CSSProperties
                    }
                  >
                    <div className="relative flex items-start justify-between gap-3 opacity-80">
                      <p className="truncate text-xs font-bold uppercase tracking-[0.12em]">
                        {card.name}
                      </p>
                      <span className="melfy-amount shrink-0 text-xs font-bold">
                        {fmtMoney(card.balance, hidden)}
                      </span>
                    </div>
                  </div>
                );
              })}

            <div
              key={activeCard.id}
              className="melfy-deck-card"
              style={
                {
                  background: activeCard.background,
                  color: activeCard.textColor,
                  "--card-glow": activeCard.glow,
                  transform:
                    exitingDir !== null
                      ? `translateX(${exitingDir * 280}px) rotate(${exitingDir * 11}deg)`
                      : `translateX(${dragX}px) rotate(${dragX * 0.045}deg)`,
                  opacity: exitingDir !== null ? 0 : 1,
                  transition: isDragging
                    ? "none"
                    : "transform 260ms var(--ease-spring), opacity 180ms ease",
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
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-black/15">
                      <ArrowUp className="size-3.5" />
                    </span>
                    <div
                      className="min-w-0"
                      title={
                        initialBalanceIncome > 0
                          ? `Inclui ${fmtMoney(initialBalanceIncome, hidden)} de saldo inicial`
                          : undefined
                      }
                    >
                      <p className="truncate text-[10px] font-semibold opacity-75">
                        {initialBalanceIncome > 0 ? "Entradas (c/ inicial)" : "Entradas (+)"}
                      </p>
                      <p className="melfy-amount truncate font-extrabold">
                        +{fmtMoney(income, hidden)}
                      </p>
                    </div>
                  </div>
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-black/15">
                      <ArrowDown className="size-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold opacity-75">Despesas (-)</p>
                      <p className="melfy-amount truncate font-extrabold">
                        -{fmtMoney(expense, hidden)}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="relative flex items-center justify-between gap-3 border-t border-white/15 pt-2.5 text-xs">
                  <span className="tracking-[0.18em] opacity-75">
                    •••• •••• {activeCard.account?.account_number?.slice(-4) ?? "MELFY"}
                  </span>
                  <span className="font-semibold opacity-85">
                    {orderedCards.length > 1 ? "Arraste para trocar" : "Cartão único"}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-0.5" aria-label="Cartões no loop">
            {deckItems.map((item) => {
              const active = item.id === activeCard.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpToCard(item.id)}
                  aria-label={`Ver ${item.name}`}
                  aria-pressed={active}
                  className="group flex h-9 cursor-pointer items-center px-1"
                >
                  <span
                    className={cn(
                      "block h-2 rounded-full transition-all",
                      active
                        ? "w-6 bg-primary"
                        : "w-2 bg-muted-foreground/30 group-hover:bg-muted-foreground/55",
                    )}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Cartão anterior"
              disabled={orderedCards.length <= 1}
              onClick={cycleLastToFront}
              className="melfy-top-pill-btn cursor-pointer border border-[var(--border-hairline)] bg-[var(--surface-glass)] disabled:cursor-default disabled:opacity-40"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Próximo cartão"
              disabled={orderedCards.length <= 1}
              onClick={() => cycleFrontToLast(-1)}
              className="melfy-top-pill-btn cursor-pointer border border-[var(--border-hairline)] bg-[var(--surface-glass)] disabled:cursor-default disabled:opacity-40"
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
