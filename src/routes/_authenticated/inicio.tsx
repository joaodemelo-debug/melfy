import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUp, ArrowDown, CreditCard, Maximize2, ReceiptText, Settings } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

  const confirmed = transactions.filter((t) => t.confirmed !== false);
  const balances = useMemo(() => accountBalances(accounts, transactions, payments), [accounts, transactions, payments]);
  const totalAccounts = accounts.reduce((s, a) => s + (balances.get(a.id) ?? 0), 0);

  const inRange = confirmed.filter((t) => inPeriod(t.tx_date, period));
  const income = inRange.filter((t) => t.type === "income").reduce((s, t) => s + num(t.amount), 0);
  const expense = inRange.filter((t) => t.type === "expense").reduce((s, t) => s + num(t.amount), 0);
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

  return (
    <div className="space-y-3 sm:space-y-5">
      <header className="flex items-center justify-end gap-1.5">
        <NotificationCenter alerts={alerts} userId={user?.id ?? "guest"} />
        <Link to="/configuracoes" aria-label="Abrir definições" className="grid size-10 place-items-center rounded-full border bg-card text-muted-foreground hover:text-foreground"><Settings className="size-4" /></Link>
      </header>

      <section className="relative -mt-2 isolate overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-[#064e3b] via-[#022c22] to-[#047857] p-4 text-white shadow-xl shadow-emerald-950/20 sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-20 size-64 rounded-full border-[28px] border-white/10" />
        <div className="pointer-events-none absolute -bottom-28 right-24 size-56 rounded-full bg-white/5 blur-2xl" />
        <div className="relative">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white/80">Saldo consolidado</p>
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

      <section className="space-y-2">
        <div className="flex items-center justify-between"><h2 className="font-bold">Contas</h2><Link to="/contas" className="text-xs font-semibold text-primary">Gerir</Link></div>
        <div className="melfy-account-stack flex items-stretch overflow-x-auto">
          <button type="button" onClick={() => setSelectedAccount("all")} className={cn("melfy-stack-card melfy-stack-primary min-w-[88%] snap-start rounded-3xl p-4 text-left text-white shadow-xl sm:min-w-[76%]", selectedAccount === "all" && "ring-2 ring-primary ring-offset-2")} style={{background:"linear-gradient(135deg,#064e3b,#022c22 60%,#047857)"}}>
            <span className="text-xs font-semibold text-white/75">Todas as contas</span><p className="mt-4 text-2xl font-extrabold">{fmtMoney(totalAccounts, hidden)}</p><span className="mt-2 block text-[10px] text-white/70">Saldo consolidado · {accounts.length} conta{accounts.length === 1 ? "" : "s"}</span>
          </button>
          {accounts.map((account, index) => <button key={account.id} type="button" onClick={() => setSelectedAccount(account.id)} aria-label={`Selecionar conta ${account.name}`} className={cn("melfy-stack-card melfy-stack-account min-w-[82%] snap-start rounded-3xl p-4 text-left text-white shadow-xl", selectedAccount === account.id && "ring-2 ring-primary ring-offset-2")} style={{background:`linear-gradient(135deg,${account.account_color ?? "#166534"},#111827)`, zIndex: accounts.length-index}} >
            <span className="text-xs font-semibold text-white/75">{account.name}</span><p className="mt-4 text-2xl font-extrabold">{fmtMoney(balances.get(account.id) ?? 0, hidden)}</p><span className="mt-2 block text-[10px] text-white/70">•••• {account.account_number?.slice(-4) ?? "MELFY"}</span>
          </button>)}
        </div>
        <p className="text-center text-[10px] text-muted-foreground">Arraste para o lado para alternar entre contas</p>
      </section>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <Link to="/categorias" className="flex items-center justify-center gap-2 rounded-2xl border bg-card px-3 py-3 text-sm font-semibold shadow-sm hover:bg-muted"><span className="grid size-8 place-items-center rounded-xl bg-accent text-accent-foreground">▦</span>Categorias</Link>
        <Link to="/casa" className="flex items-center justify-center gap-2 rounded-2xl border bg-card px-3 py-3 text-sm font-semibold shadow-sm hover:bg-muted"><span className="grid size-8 place-items-center rounded-xl bg-accent text-accent-foreground">⌂</span>Despesas fixas</Link>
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
