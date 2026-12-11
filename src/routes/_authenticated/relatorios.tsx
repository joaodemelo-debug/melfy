import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  ArrowDownRight, ArrowUpRight, CalendarDays, ChartNoAxesCombined, Download,
  FileSpreadsheet, Sparkles, TrendingDown, TrendingUp, Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useCategories, useTransactions, usePlan, useCurrentUser } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { UpgradeButton } from "@/components/upgrade-notice";
import { exportMonthCSV, printMonthReport } from "@/lib/report-export";
import { dateLabel, money, monthLabel, num, shortMonth } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/relatorios")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Relatórios — Melfy" },
    { name: "description", content: "Uma visão clara e elegante da sua vida financeira." },
    { property: "og:title", content: "Relatórios — Melfy" },
  ] }),
  component: ReportsPage,
});

function ReportsPage() {
  const { data: transactions = [] } = useTransactions();
  const { data: categories = [] } = useCategories();
  const { can } = usePlan();
  const { data: user } = useCurrentUser();
  const now = new Date();
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(String(now.getMonth() + 1).padStart(2, "0"));
  const [catId, setCatId] = useState("all");
  const [chartMode, setChartMode] = useState<"flow" | "balance">("flow");

  const years = useMemo(() => {
    const values = new Set(transactions.map((t) => t.tx_date.slice(0, 4)));
    values.add(String(now.getFullYear()));
    return Array.from(values).sort().reverse();
  }, [transactions]);

  const prefix = `${year}-${month}`;
  const monthRows = useMemo(() => transactions.filter(
    (t) => t.tx_date.startsWith(prefix) && (catId === "all" || t.category_id === catId),
  ), [transactions, prefix, catId]);
  const income = monthRows.filter((t) => t.type === "income").reduce((s, t) => s + num(t.amount), 0);
  const expense = monthRows.filter((t) => t.type === "expense").reduce((s, t) => s + num(t.amount), 0);
  const net = income - expense;
  const count = monthRows.length;
  const expenseShare = income > 0 ? Math.min(100, (expense / income) * 100) : 0;

  const evolution = useMemo(() => Array.from({ length: 12 }, (_, i) => {
    const p = `${year}-${String(i + 1).padStart(2, "0")}`;
    const rows = transactions.filter((t) => t.tx_date.startsWith(p) && (catId === "all" || t.category_id === catId));
    const inc = rows.filter((t) => t.type === "income").reduce((s, t) => s + num(t.amount), 0);
    const exp = rows.filter((t) => t.type === "expense").reduce((s, t) => s + num(t.amount), 0);
    return { month: shortMonth(`${p}-01`), Receitas: inc, Despesas: exp, Saldo: inc - exp };
  }), [transactions, year, catId]);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of monthRows) {
      if (t.type !== "expense") continue;
      const key = t.category_id ?? "sem";
      map.set(key, (map.get(key) ?? 0) + num(t.amount));
    }
    return Array.from(map.entries()).map(([id, value]) => ({
      id, name: categories.find((c) => c.id === id)?.name ?? "Sem categoria", value,
    })).sort((a, b) => b.value - a.value);
  }, [monthRows, categories]);

  const biggest = [...monthRows].filter((t) => t.type === "expense")
    .sort((a, b) => num(b.amount) - num(a.amount)).slice(0, 6);
  const topCategory = byCategory[0];
  const monthName = monthLabel(`${prefix}-01`);

  return (
    <div className="melfy-reports space-y-5 sm:space-y-7">
      <PageHeader title="Relatórios" subtitle="A sua vida financeira, com outra perspetiva." action={
        can("export") ? (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => printMonthReport({ prefix, rows: monthRows, categories, owner: user?.email ?? "" })}><Download className="mr-2 size-4" /> PDF</Button>
            <Button size="sm" variant="outline" onClick={() => exportMonthCSV(prefix, monthRows, categories)}><FileSpreadsheet className="mr-2 size-4" /> CSV</Button>
          </div>
        ) : <UpgradeButton size="sm" variant="outline">🔒 Exportar relatório</UpgradeButton>
      } />

      <section className="melfy-report-hero relative isolate overflow-hidden rounded-[2rem] p-5 text-white shadow-2xl sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full border-[36px] border-white/[0.07]" />
        <div className="pointer-events-none absolute -bottom-28 right-1/4 size-64 rounded-full bg-emerald-300/10 blur-3xl" />
        <div className="relative flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.18em] text-emerald-100/80"><Sparkles className="size-4" /> Visão financeira</div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{monthName}</h2>
              <p className="mt-1 text-sm text-white/65">Um momento para perceber o seu progresso.</p>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 p-2 backdrop-blur-xl">
              <CalendarDays className="ml-1 size-4 text-white/70" />
              <Select value={month} onValueChange={setMonth}>
                <SelectTrigger aria-label="Selecionar mês" className="h-9 w-[118px] border-0 bg-transparent text-white shadow-none focus:ring-white/30"><SelectValue /></SelectTrigger>
                <SelectContent>{Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0")).map((m) => <SelectItem key={m} value={m}>{monthLabel(`${year}-${m}-01`).split(" de ")[0]}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={year} onValueChange={setYear}>
                <SelectTrigger aria-label="Selecionar ano" className="h-9 w-[88px] border-0 bg-transparent text-white shadow-none focus:ring-white/30"><SelectValue /></SelectTrigger>
                <SelectContent>{years.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/15 bg-white/[0.09] p-4 backdrop-blur-xl">
              <div className="flex items-center gap-2 text-sm text-emerald-100/80"><ArrowUpRight className="size-4" /> Receitas</div>
              <p className="tnum mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{money(income)} <span className="text-xs font-medium text-white/60">MT</span></p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/[0.09] p-4 backdrop-blur-xl">
              <div className="flex items-center gap-2 text-sm text-rose-100/80"><ArrowDownRight className="size-4" /> Despesas</div>
              <p className="tnum mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{money(expense)} <span className="text-xs font-medium text-white/60">MT</span></p>
            </div>
            <div className="rounded-2xl border border-white/20 bg-white/[0.15] p-4 backdrop-blur-xl">
              <div className="flex items-center gap-2 text-sm text-white/75"><Wallet className="size-4" /> Saldo do período</div>
              <p className="tnum mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{money(net)} <span className="text-xs font-medium text-white/60">MT</span></p>
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card/80 p-3 shadow-sm backdrop-blur-xl sm:px-4">
        <div><p className="text-sm font-semibold">Personalizar análise</p><p className="text-xs text-muted-foreground">Filtre os dados apresentados.</p></div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1"><Label className="text-xs">Categoria</Label><Select value={catId} onValueChange={setCatId}><SelectTrigger className="h-9 w-[180px] rounded-xl"><SelectValue placeholder="Todas as categorias" /></SelectTrigger><SelectContent><SelectItem value="all">Todas as categorias</SelectItem>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
          <Button size="sm" variant="ghost" className="h-9 rounded-xl" onClick={() => { setCatId("all"); setMonth(String(now.getMonth() + 1).padStart(2, "0")); setYear(String(now.getFullYear())); }}>Limpar filtros</Button>
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="melfy-report-stat rounded-2xl border bg-card p-4 sm:p-5"><div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">Movimentos analisados</span><ChartNoAxesCombined className="size-5 text-primary" /></div><p className="tnum mt-3 text-3xl font-bold">{count}</p><p className="mt-1 text-xs text-muted-foreground">Registos neste período</p></div>
        <div className="melfy-report-stat rounded-2xl border bg-card p-4 sm:p-5"><div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">Peso das despesas</span><TrendingDown className="size-5 text-rose-500" /></div><p className="tnum mt-3 text-3xl font-bold">{expenseShare.toFixed(1)}%</p><div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-rose-500 transition-all duration-500" style={{ width: `${expenseShare}%` }} /></div><p className="mt-1 text-xs text-muted-foreground">Despesas em relação às receitas</p></div>
        <div className="melfy-report-stat rounded-2xl border bg-card p-4 sm:p-5"><div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">Maior categoria</span><TrendingUp className="size-5 text-primary" /></div><p className="mt-3 truncate text-xl font-bold">{topCategory?.name ?? "—"}</p><p className="tnum mt-1 text-xs text-muted-foreground">{topCategory ? `${money(topCategory.value)} MT em despesas` : "Sem despesas registadas"}</p></div>
      </section>

      <section className="rounded-[1.75rem] border bg-card p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="font-bold">Ritmo financeiro</h3><p className="mt-1 text-xs text-muted-foreground">Acompanhe a evolução ao longo de {year}.</p></div>
          <div className="flex rounded-xl bg-muted p-1">
            <button type="button" onClick={() => setChartMode("flow")} className={cn("rounded-lg px-3 py-2 text-xs font-semibold transition", chartMode === "flow" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground")}>Receitas e despesas</button>
            <button type="button" onClick={() => setChartMode("balance")} className={cn("rounded-lg px-3 py-2 text-xs font-semibold transition", chartMode === "balance" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground")}>Saldo</button>
          </div>
        </div>
        <div className="mt-5 h-[280px] w-full sm:h-[340px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={evolution} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--border)" opacity={0.65} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={11} tick={{ fill: "var(--muted-foreground)" }} />
              <YAxis tickLine={false} axisLine={false} fontSize={10} width={64} tick={{ fill: "var(--muted-foreground)" }} />
              <Tooltip formatter={(v: number | string) => `${money(Number(v))} MT`} contentStyle={{ borderRadius: 16, border: "1px solid var(--border)", background: "var(--popover)", color: "var(--popover-foreground)" }} />
              {chartMode === "flow" ? <>
                <Line type="monotone" dataKey="Receitas" stroke="#34d399" strokeWidth={3} dot={false} activeDot={{ r: 5 }} />
                <Line type="monotone" dataKey="Despesas" stroke="#fb7185" strokeWidth={3} dot={false} activeDot={{ r: 5 }} />
              </> : <Line type="monotone" dataKey="Saldo" stroke="#60a5fa" strokeWidth={3} dot={false} activeDot={{ r: 5 }} />}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">{chartMode === "flow" ? <><span className="flex items-center gap-2"><i className="size-2 rounded-full bg-emerald-400" /> Receitas</span><span className="flex items-center gap-2"><i className="size-2 rounded-full bg-rose-400" /> Despesas</span></> : <span className="flex items-center gap-2"><i className="size-2 rounded-full bg-blue-400" /> Saldo mensal</span>}</div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-[1.75rem] border bg-card p-4 shadow-sm sm:p-6">
          <div className="mb-5"><h3 className="font-bold">Onde utiliza o seu dinheiro</h3><p className="mt-1 text-xs text-muted-foreground">Distribuição das despesas por categoria.</p></div>
          {byCategory.length === 0 ? <p className="rounded-xl bg-muted/50 p-5 text-sm text-muted-foreground">Ainda não existem despesas neste período.</p> : <div className="space-y-4">{byCategory.map((row, index) => <div key={row.id}><div className="tnum mb-2 flex items-center justify-between gap-3 text-sm"><span className="font-medium">{row.name}</span><span className="font-semibold">{money(row.value)} MT</span></div><div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${expense > 0 ? (row.value / expense) * 100 : 0}%`, opacity: Math.max(.48, 1 - index * .09) }} /></div></div>)}</div>}
        </div>
        <div className="rounded-[1.75rem] border bg-card p-4 shadow-sm sm:p-6">
          <div className="mb-4"><h3 className="font-bold">Movimentos de maior valor</h3><p className="mt-1 text-xs text-muted-foreground">As despesas mais expressivas do período.</p></div>
          {biggest.length === 0 ? <p className="rounded-xl bg-muted/50 p-5 text-sm text-muted-foreground">Sem despesas para apresentar.</p> : <div className="divide-y">{biggest.map((t) => <div key={t.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{t.description || "Despesa"}</p><p className="mt-1 text-xs text-muted-foreground">{dateLabel(t.tx_date)}</p></div><span className="tnum shrink-0 text-sm font-bold">{money(t.amount)} MT</span></div>)}</div>}
        </div>
      </section>
      <p className="pb-2 text-center text-xs text-muted-foreground">Os relatórios refletem os movimentos registados no Melfy. {count} registo(s) considerados.</p>
    </div>
  );
}
