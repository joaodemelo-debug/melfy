import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { ArrowLeftRight, ArrowUp, ArrowDown, ChevronLeft, ChevronRight, CreditCard, Maximize2, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ThemeToggle } from "@/components/app-shell";
import { NotificationCenter } from "@/components/notification-center";
import { buildAlerts } from "@/lib/alerts";
import {
  accountBalances,
  useAccounts,
  useBudgetCategories,
  useBudgets,
  useCategories,
  useCurrentUser,
  useLoanPayments,
  useTransactions,
} from "@/lib/data";
import { money, monthLabel, num } from "@/lib/format";
import { fmtMoney, usePrivacy } from "@/lib/privacy";
import { inPeriod, type Period } from "@/lib/period";
import { cn } from "@/lib/utils";
import { emojiFor } from "@/lib/emoji";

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

const EXPENSE_PALETTE = ["#f0445f", "#ff9638", "#9254de", "#3488f5", "#e5ad38"];
const INCOME_PALETTE = ["#18b66a", "#3488f5", "#9254de", "#16a085", "#84cc16"];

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
  const period = useMemo(() => monthPeriod(0), []);
  const hidden = usePrivacy();
  const { data: user } = useCurrentUser();
  const { data: transactions = [] } = useTransactions();
  const { data: payments = [] } = useLoanPayments();
  const { data: categories = [] } = useCategories();
  const { data: accounts = [] } = useAccounts();
  const { data: budgets = [] } = useBudgets();
  const { data: budgetCategories = [] } = useBudgetCategories();

  const metadata = user?.user_metadata ?? {};
  const name = ((metadata["display_name"] as string | undefined) ?? (metadata["full_name"] as string | undefined) ?? user?.email?.split("@")[0] ?? "") as string;

  const confirmed = transactions.filter((t) => t.confirmed !== false);
  const balances = useMemo(() => accountBalances(accounts, transactions, payments), [accounts, transactions, payments]);
  const totalAccounts = accounts.reduce((s, a) => s + (balances.get(a.id) ?? 0), 0);

  const inRange = confirmed.filter((t) => inPeriod(t.tx_date, period));
  const income = inRange.filter((t) => t.type === "income").reduce((s, t) => s + num(t.amount), 0);
  const expense = inRange.filter((t) => t.type === "expense").reduce((s, t) => s + num(t.amount), 0);
  function categorySlices(kind: "expense" | "income") {
    const rows = inRange.filter((t) => t.type === kind);
    const total = rows.reduce((s, t) => s + num(t.amount), 0);
    const byCategory = new Map<string, number>();
    for (const t of rows) {
      const key = t.category_id ?? "sem";
      byCategory.set(key, (byCategory.get(key) ?? 0) + num(t.amount));
    }
    const slices = [...byCategory.entries()]
      .map(([id, value]) => ({
        name: categories.find((c) => c.id === id)?.name ?? "Sem categoria",
        value,
      }))
      .sort((a, b) => b.value - a.value);
    return { total, slices };
  }
  const expenseDonut = useMemo(() => categorySlices("expense"), [inRange, categories]);
  const incomeDonut = useMemo(() => categorySlices("income"), [inRange, categories]);

  const alerts = buildAlerts({ transactions, categories, budget: budgets.find((b) => b.month === period.from.slice(0, 8) + "01"), budgetCategories });

  const activities = useMemo(() => {
    const days = Number(activityDays);
    const cutoff = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
    return confirmed
      .filter((t) => t.tx_date.slice(0, 10) >= cutoff)
      .filter((t) => selectedAccount === "all" || t.account_id === selectedAccount)
      .sort((a, b) => b.tx_date.localeCompare(a.tx_date))
      .slice(0, 8);
  }, [confirmed, activityDays, selectedAccount]);

  const todayLabel = new Date()
    .toLocaleDateString("pt-PT", { weekday: "long", day: "numeric", month: "long" })
    .toUpperCase();

  return (
    <div className="space-y-3 sm:space-y-5">
      <header className="space-y-2 sm:space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0"><p className="text-xs font-semibold text-muted-foreground">PAINEL FINANCEIRO</p><h1 className="mt-1 truncate text-xl font-extrabold sm:text-2xl">Olá, {name.split(" ")[0] || "bem-vindo"}</h1></div>
          <div className="flex shrink-0 items-center gap-1.5"><NotificationCenter alerts={alerts} userId={user?.id ?? "guest"} /><Link to="/configuracoes" aria-label="Abrir definições" className="grid size-10 place-items-center rounded-full border bg-card text-muted-foreground hover:text-foreground"><CreditCard className="size-4" /></Link></div>
        </div>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{todayLabel}</p>
      </header>

      <section className="relative isolate overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-[#064e3b] via-[#022c22] to-[#047857] p-4 text-white shadow-xl shadow-emerald-950/20 sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-20 size-64 rounded-full border-[28px] border-white/10" />
        <div className="pointer-events-none absolute -bottom-28 right-24 size-56 rounded-full bg-white/5 blur-2xl" />
        <div className="relative">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white/80">{name ? name : "A sua carteira"} · Saldo consolidado</p>
              <p className="tnum mt-2 break-words text-3xl font-extrabold tracking-tight sm:text-5xl">{fmtMoney(totalAccounts, hidden)}</p>
              <p className="mt-2 text-xs font-medium text-white/75">Total disponível em {accounts.length} conta{accounts.length === 1 ? "" : "s"}</p>
            </div>
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-lime-400/90 text-emerald-950 shadow-inner sm:size-16">
              <CreditCard className="size-7 sm:size-8" />
            </span>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/20 pt-4 sm:mt-7 sm:gap-6 sm:pt-5">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-white/80">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-500 text-white"><ArrowUp className="size-5" /></span>
                <p className="text-xs font-semibold">Receitas</p>
              </div>
              <p className="tnum mt-2 break-words text-base font-extrabold sm:text-xl">{fmtMoney(income, hidden)}</p>
            </div>
            <div className="min-w-0 border-l border-white/20 pl-3 sm:pl-6">
              <div className="flex items-center gap-2 text-white/80">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-pink-500 text-white"><ArrowDown className="size-5" /></span>
                <p className="text-xs font-semibold">Despesas</p>
              </div>
              <p className="tnum mt-2 break-words text-base font-extrabold sm:text-xl">{fmtMoney(expense, hidden)}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between"><h2 className="font-bold">As minhas contas</h2><Link to="/contas" className="text-xs font-semibold text-primary">Gerir contas</Link></div>
        <div className="melfy-account-carousel flex snap-x gap-3 overflow-x-auto pb-2">
          <button type="button" onClick={() => setSelectedAccount("all")} className={cn("melfy-mini-card min-w-[230px] snap-start rounded-2xl p-4 text-left text-white shadow-lg", selectedAccount === "all" && "ring-2 ring-primary ring-offset-2")} style={{background:"linear-gradient(135deg,#064e3b,#022c22 60%,#047857)"}}>
            <span className="text-xs font-semibold text-white/75">Todas as contas</span><p className="mt-5 text-xl font-extrabold">{fmtMoney(totalAccounts, hidden)}</p><span className="mt-2 block text-[10px] text-white/70">Saldo consolidado</span>
          </button>
          {accounts.map((account) => <button key={account.id} type="button" onClick={() => setSelectedAccount(account.id)} className={cn("melfy-mini-card min-w-[230px] snap-start rounded-2xl p-4 text-left text-white shadow-lg", selectedAccount === account.id && "ring-2 ring-primary ring-offset-2")} style={{background: `linear-gradient(135deg,${account.account_color ?? "#166534"},#111827)`}}>
            <span className="text-xs font-semibold text-white/75">{account.name}</span><p className="mt-5 text-xl font-extrabold">{fmtMoney(balances.get(account.id) ?? 0, hidden)}</p><span className="mt-2 block text-[10px] text-white/70">•••• {account.account_number?.slice(-4) ?? "MELFY"}</span>
          </button>)}
        </div>
      </section>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <Link to="/categorias" className="flex items-center justify-center gap-2 rounded-2xl border bg-card px-3 py-3 text-sm font-semibold shadow-sm hover:bg-muted"><span className="grid size-8 place-items-center rounded-xl bg-accent text-accent-foreground">▦</span>Categorias</Link>
        <Link to="/casa" className="flex items-center justify-center gap-2 rounded-2xl border bg-card px-3 py-3 text-sm font-semibold shadow-sm hover:bg-muted"><span className="grid size-8 place-items-center rounded-xl bg-accent text-accent-foreground">⌂</span>Despesas fixas</Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <DonutPanel title="Despesas por categoria" total={expenseDonut.total} slices={expenseDonut.slices} hidden={hidden} kind="expense" />
        <DonutPanel title="Receitas por categoria" total={incomeDonut.total} slices={incomeDonut.slices} hidden={hidden} kind="income" />
      </div>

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
              const tone = isTransfer ? "bg-violet-100 text-violet-700" : isIncome ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-600";
              return (
                <div key={transaction.id} className="flex min-w-0 items-center gap-3 py-2.5 sm:py-3">
                  <span className={cn("grid size-12 shrink-0 place-items-center rounded-full text-xl", tone)} aria-hidden>{movementEmoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{typeLabel}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{transaction.description || categoryName || typeLabel}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={cn("tnum text-sm font-bold", isTransfer ? "text-violet-700" : isIncome ? "text-emerald-600" : "text-rose-600")}>{isIncome ? "+" : "−"}{money(num(transaction.amount))}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{new Date(transaction.tx_date).toLocaleDateString("pt-PT", { day: "2-digit", month: "short" })} {transaction.created_at ? "· " + new Date(transaction.created_at).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" }) : ""}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((a) => (
            <div
              key={a.id}
              className={cn(
                "rounded-lg border px-3 py-2 text-sm",
                a.level === "danger"
                  ? "border-destructive/30 bg-destructive/5 text-destructive"
                  : a.level === "warning"
                    ? "border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-400"
                    : "text-muted-foreground",
              )}
            >
              {a.text}
            </div>
          ))}
        </div>
      )}

    </div>
  );
}

function DonutPanel({ title, total, slices, hidden, kind }: { title: string; total: number; slices: { name: string; value: number }[]; hidden: boolean; kind: "income" | "expense" }) {
  const palette = kind === "income" ? INCOME_PALETTE : EXPENSE_PALETTE;
  return (
    <section className="min-w-0 rounded-3xl border bg-card p-3 sm:p-5">
      <h2 className="mb-3 min-h-10 text-xs font-bold leading-snug sm:mb-4 sm:min-h-0 sm:text-base">{title}</h2>
      {slices.length === 0 ? (
        <div className="flex min-h-44 flex-col items-center justify-center rounded-2xl border border-dashed px-4 text-center">
          <p className="text-sm font-medium">Nada registado neste mês</p>
          <p className="mt-1 text-xs text-muted-foreground">Os lançamentos do mês aparecem aqui.</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-4">
          <div className="relative h-[104px] w-full max-w-[120px] shrink-0 sm:h-[190px] sm:w-[46%] sm:max-w-none">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={slices} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="95%" paddingAngle={2} strokeWidth={0}>
                  {slices.slice(0, 5).map((slice, index) => (
                    <Cell key={slice.name} fill={palette[index % palette.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Total</span>
              <span className="tnum mt-1 max-w-[90%] truncate text-base font-extrabold">{money(total)}</span>
            </div>
          </div>
          <div className="flex w-full min-w-0 flex-1 flex-col gap-1.5 sm:gap-3">
            {slices.slice(0, 5).map((slice, index) => (
              <div key={slice.name} className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                <span className="size-1.5 shrink-0 rounded-full sm:size-2" style={{ backgroundColor: palette[index % palette.length] }} />
                <span className="min-w-0 flex-1 truncate text-[10px] text-muted-foreground sm:text-xs">{slice.name}</span>
                <span className="tnum shrink-0 text-[10px] font-bold sm:text-xs">{money(slice.value)}<small className="ml-0.5 font-medium text-muted-foreground sm:ml-1">{total > 0 ? `${Math.round((slice.value / total) * 100)}%` : ""}</small></span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
