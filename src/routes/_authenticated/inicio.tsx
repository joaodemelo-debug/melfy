import { useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUp, ArrowDown, Maximize2, ReceiptText, ChevronLeft, ChevronRight } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  accountBalances,
  useAccounts,
  useCategories,
  useBudgetCategories,
  useBudgets,
  useLoanPayments,
  useTransactions,
  useCurrentUser,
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
      { property: "og:description", content: "Veja o seu saldo, receitas, despesas e valores a receber." },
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
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { key: "this_month", from: iso(start), to: iso(end), label: monthLabel(iso(start)) };
}

function Dashboard() {

  const [activityDays, setActivityDays] = useState("7");
  const [selectedAccount, setSelectedAccount] = useState<string>("all");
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
  const balances = useMemo(() => accountBalances(accounts, transactions, payments), [accounts, transactions, payments]);
  const totalAccounts = accounts.reduce((s, a) => s + (balances.get(a.id) ?? 0), 0);
  const selectedTransactions = useMemo(() => filterTransactionsForAccount(confirmed, selectedAccount), [confirmed, selectedAccount]);

  const inRange = confirmed.filter((t) => inPeriod(t.tx_date, period));
  const income = inRange.filter((t) => t.type === "income").reduce((s, t) => s + num(t.amount), 0);
  const expense = inRange.filter((t) => t.type === "expense").reduce((s, t) => s + num(t.amount), 0);
  const alerts = buildAlerts({ transactions, categories, budget: budgets.find((b) => b.month === period.from.slice(0, 8) + "01"), budgetCategories });

  const activities = useMemo(() => {
    const days = Number(activityDays);
    const cutoff = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
    return selectedTransactions
      .filter((t) => t.tx_date.slice(0, 10) >= cutoff)
      .sort((a, b) => b.tx_date.localeCompare(a.tx_date))
      .slice(0, 8);
  }, [selectedTransactions, activityDays]);

  function moveAccount(direction: -1 | 1) {
    const ids = ["all", ...accounts.map((account) => account.id)];
    const index = Math.max(0, ids.indexOf(selectedAccount));
    const next = ids[(index + direction + ids.length) % ids.length];
    if (next) setSelectedAccount(next);
  }

  function selectBySwipe(startX: number, endX: number) {
    if (Math.abs(endX - startX) < 38) return;
    moveAccount(endX < startX ? 1 : -1);
  }

  function finishSwipe(endX: number) {
    if (swipeStart.current === null) return;
    selectBySwipe(swipeStart.current, endX);
    swipeStart.current = null;
  }

  const selectedAccountData: Account | null = accounts.find((account) => account.id === selectedAccount) ?? null;

  return (
    <div className="space-y-3 sm:space-y-5">
      <div className="flex items-center justify-end px-1">
        <span className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">{period.label}</span>
      </div>
      <section className="relative isolate overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary via-primary to-accent p-4 text-primary-foreground shadow-xl sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-20 size-64 rounded-full border-[28px] border-primary-foreground/10" />
        <div className="pointer-events-none absolute -bottom-28 right-24 size-56 rounded-full bg-primary-foreground/5 blur-2xl" />
        <div className="relative">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-foreground/70">{selectedAccountData?.name ?? "Saldo consolidado"}</p>
              <p className="tnum mt-2 break-words text-3xl font-extrabold tracking-tight sm:text-5xl">{fmtMoney(selectedAccountData ? balances.get(selectedAccountData.id) ?? 0 : totalAccounts, hidden)}</p>
              <p className="mt-2 text-xs font-medium text-primary-foreground/75">{selectedAccountData ? "Saldo disponível nesta conta" : `Disponível em ${accounts.length} conta${accounts.length === 1 ? "" : "s"}`}</p>
            </div>
            <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-primary-foreground/25 bg-primary-foreground/15 shadow-inner sm:size-16">
              {selectedAccountData ? <InstitutionMark institution={selectedAccountData.institution ?? selectedAccountData.type} size="lg" /> : <span className="text-3xl" aria-hidden>▤</span>}
            </span>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-primary-foreground/20 pt-4 sm:mt-7 sm:gap-6 sm:pt-5">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-primary-foreground/80">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-foreground/10 text-primary-foreground"><ArrowUp className="size-5" /></span>
                <p className="text-xs font-semibold">Receitas</p>
              </div>
              <p className="tnum mt-2 break-words text-base font-extrabold sm:text-xl">{fmtMoney(income, hidden)}</p>
            </div>
            <div className="min-w-0 border-l border-white/20 pl-3 sm:pl-6">
              <div className="flex items-center gap-2 text-primary-foreground/80">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-foreground/10 text-primary-foreground"><ArrowDown className="size-5" /></span>
                <p className="text-xs font-semibold">Despesas</p>
              </div>
              <p className="tnum mt-2 break-words text-base font-extrabold sm:text-xl">{fmtMoney(expense, hidden)}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between"><div><h2 className="font-bold">Cartões e contas</h2><p className="text-xs text-muted-foreground">{selectedAccountData?.name ?? "Todas as contas"} · {accounts.length} conta{accounts.length === 1 ? "" : "s"}</p></div><div className="flex items-center gap-1"><button type="button" aria-label="Conta anterior" onClick={() => moveAccount(-1)} className="grid size-9 place-items-center rounded-full border bg-card text-muted-foreground"><ChevronLeft className="size-4" /></button><button type="button" aria-label="Próxima conta" onClick={() => moveAccount(1)} className="grid size-9 place-items-center rounded-full border bg-card text-muted-foreground"><ChevronRight className="size-4" /></button><Link to="/contas" className="ml-2 text-xs font-semibold text-primary">Gerir</Link></div></div>
        <div className="melfy-card-deck" onPointerDown={(event) => { swipeStart.current = event.clientX; }} onPointerUp={(event) => finishSwipe(event.clientX)} onPointerCancel={() => { swipeStart.current = null; }}>
          <div className="melfy-card-deck__behind" aria-hidden>
            {accounts.filter((account) => account.id !== selectedAccount).slice(0, 2).map((account, index) => <div key={account.id} className={`melfy-virtual-card melfy-virtual-card--back melfy-virtual-card--back-${index + 1}`}><span className="sr-only">{account.name}</span></div>)}
          </div>
          <div className="melfy-virtual-card relative z-10 w-full overflow-hidden rounded-3xl p-5 text-left text-primary-foreground shadow-xl sm:p-7" aria-label={selectedAccountData ? `Cartão ${selectedAccountData.name}` : "Cartão com todas as contas"}>
            <div className="pointer-events-none absolute -right-10 -top-20 size-56 rounded-full border-[24px] border-primary-foreground/10" />
            <span className="relative flex items-start justify-between gap-3"><span className="min-w-0"><span className="block text-xs font-medium tracking-wide text-primary-foreground/75">{selectedAccountData?.name ?? "Todas as contas"}</span><span className="mt-1 block text-[10px] text-primary-foreground/65">{selectedAccountData?.type ?? "Visão consolidada"}</span></span><span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-primary-foreground/25 bg-primary-foreground/15"><InstitutionMark institution={selectedAccountData?.institution ?? selectedAccountData?.type ?? "other"} size="sm" /></span></span>
            <span className="relative mt-8 block text-[10px] font-semibold uppercase tracking-[0.16em] text-primary-foreground/65">Saldo disponível</span><span className="tnum relative mt-1 block break-words text-2xl font-extrabold sm:text-3xl">{fmtMoney(selectedAccountData ? balances.get(selectedAccountData.id) ?? 0 : totalAccounts, hidden)}</span>
            <span className="relative mt-7 flex items-end justify-between gap-3"><span className="text-xs tracking-[0.2em] text-primary-foreground/65">•••• •••• {selectedAccountData?.account_number?.slice(-4) ?? "MELFY"}</span><span className="text-xs font-semibold text-primary-foreground/75">{selectedAccountData ? "Conta selecionada" : `${accounts.length} contas`}</span></span>
          </div>
        </div>
        <div className="flex items-center justify-center gap-1.5" aria-label="Selecionar cartão">
          {[{ id: "all", name: "Todas" }, ...accounts.map((account) => ({ id: account.id, name: account.name }))].map((item) => <button key={item.id} type="button" onClick={() => setSelectedAccount(item.id)} aria-label={`Mostrar movimentos: ${item.name}`} aria-pressed={selectedAccount === item.id} className={cn("h-2 rounded-full transition-all", selectedAccount === item.id ? "w-6 bg-primary" : "w-2 bg-muted-foreground/30")} />)}
        </div>
        <p className="text-center text-[10px] text-muted-foreground">Deslize o cartão para ver outra conta. Os movimentos abaixo acompanham a seleção.</p>
      </section>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <Link to="/categorias" className="flex items-center justify-center gap-2 rounded-2xl border bg-card px-3 py-3 text-sm font-semibold shadow-sm hover:bg-muted"><span className="grid size-8 place-items-center rounded-xl bg-accent text-accent-foreground">▦</span>Categorias</Link>
        <Link to="/casa" className="flex items-center justify-center gap-2 rounded-2xl border bg-card px-3 py-3 text-sm font-semibold shadow-sm hover:bg-muted"><span className="grid size-8 place-items-center rounded-xl bg-accent text-accent-foreground">⌂</span>Despesas fixas</Link>
      </div>
      <section className="grid grid-cols-2 gap-3" aria-label="Acesso rápido">
        <Link to="/orcamento" className="melfy-glass-card flex min-h-24 flex-col justify-between gap-3 transition-transform hover:-translate-y-0.5">
          <span className="grid size-9 place-items-center rounded-full bg-[rgba(74,222,128,.12)] text-[#4ade80]"><span aria-hidden>◷</span></span>
          <span className="text-sm font-semibold">Orçamento <span className="ml-1 text-[#4ade80]">↗</span></span>
        </Link>
        <Link to="/relatorios" className="melfy-glass-card flex min-h-24 flex-col justify-between gap-3 transition-transform hover:-translate-y-0.5">
          <span className="grid size-9 place-items-center rounded-full bg-[rgba(74,222,128,.12)] text-[#4ade80]"><span aria-hidden>▥</span></span>
          <span className="text-sm font-semibold">Relatórios <span className="ml-1 text-[#4ade80]">↗</span></span>
        </Link>
      </section>
      <section className="min-w-0 rounded-3xl border bg-card p-3 sm:p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 sm:mb-4 sm:gap-3">
          <h2 className="font-bold">{selectedAccount === "all" ? "Últimas atividades" : `Movimentos de ${accounts.find((a) => a.id === selectedAccount)?.name ?? "conta"}`}</h2>
          <div className="flex items-center gap-2">
            <Select value={activityDays} onValueChange={setActivityDays}>
              <SelectTrigger className="h-9 w-[110px] rounded-full" aria-label="Período das atividades">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">7 dias</SelectItem>
                <SelectItem value="30">30 dias</SelectItem>
                <SelectItem value="90">90 dias</SelectItem>
              </SelectContent>
            </Select>
            <Link to="/movimentacoes" className="grid size-9 place-items-center rounded-lg bg-muted text-muted-foreground hover:text-foreground" aria-label="Ver todas"><Maximize2 className="size-4" /></Link>
          </div>
        </div>
        {activities.length === 0 ? (
          <div className="flex min-h-40 flex-col items-center justify-center rounded-2xl border border-dashed px-4 text-center">
            <ReceiptText className="mb-2 size-5 text-muted-foreground" />
            <p className="text-sm font-medium">Nenhum lançamento no período</p>
            <p className="mt-1 text-xs text-muted-foreground">As suas movimentações aparecerão aqui.</p>
          </div>
        ) : (
          <div className="divide-y">
            {activities.map((transaction) => {
              const categoryName = categories.find((c) => c.id === transaction.category_id)?.name ?? null;
              const isTransfer = transaction.type === "transfer_in" || transaction.type === "transfer_out";
              const isIncome = transaction.type === "income";
              const typeLabel = isTransfer ? "Transferência enviada" : isIncome ? "Receita registada" : "Despesa registada";
              const movementEmoji = isTransfer ? "↔️" : emojiFor(transaction.description, categoryName, transaction.type);
              const tone = isTransfer ? "bg-muted text-muted-foreground" : "bg-accent text-accent-foreground";
              return (
                <div key={transaction.id} className="flex min-w-0 items-center gap-3 py-2.5 sm:py-3">
                  <span className={cn("grid size-12 shrink-0 place-items-center rounded-full text-xl", tone)} aria-hidden>{movementEmoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{typeLabel}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{transaction.description || categoryName || typeLabel}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={cn("tnum text-sm font-bold", isIncome ? "text-positive" : "text-foreground")}>{isTransfer ? "↔ " : isIncome ? "+" : "−"}{money(num(transaction.amount))}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{dateLabel(transaction.tx_date)} {transaction.created_at ? "· " + new Date(transaction.created_at).toLocaleTimeString("pt-MZ", { hour: "2-digit", minute: "2-digit" }) : ""}</p>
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
            <div key={alert.id} className={cn("rounded-xl border px-3 py-2 text-sm", alert.level === "danger" ? "border-destructive/30 bg-destructive/5 text-destructive" : alert.level === "warning" ? "border-warning/30 bg-warning/10 text-foreground" : "text-muted-foreground")}>
              {alert.text}
            </div>
          ))}
        </div>
      )}

    </div>
  );
}
