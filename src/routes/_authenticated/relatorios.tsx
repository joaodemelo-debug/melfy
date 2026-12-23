import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Download,
  FileSpreadsheet,
  History,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useAccounts, useCategories, useTransactions, usePlan, useCurrentUser } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { UpgradeButton } from "@/components/upgrade-notice";
import { exportMonthCSV, printMonthReport } from "@/lib/report-export";
import { initialBalanceInPeriod } from "@/lib/dashboard";
import { TransactionType, isActiveRecord } from "@/lib/financial-domain";
import { dateLabel, formatAmount, money, monthLabel, num } from "@/lib/format";
import { type Period } from "@/lib/period";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/relatorios")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Relatórios — Melfy" },
      { name: "description", content: "Uma visão clara e elegante da sua vida financeira." },
      { property: "og:title", content: "Relatórios — Melfy" },
    ],
  }),
  component: ReportsPage,
});

const CATEGORY_COLORS = [
  "#83d7ef",
  "#f5a16d",
  "#64bd88",
  "#b879ed",
  "#6578e8",
  "#e5e99a",
  "#a4ed8b",
  "#e0525c",
  "#858b91",
  "#e8c36b",
];

function ReportsPage() {
  const { data: accounts = [] } = useAccounts();
  const { data: transactions = [] } = useTransactions();
  const { data: categories = [] } = useCategories();
  const { can } = usePlan();
  const { data: user } = useCurrentUser();
  const now = new Date();
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(String(now.getMonth() + 1).padStart(2, "0"));
  const [categoryType, setCategoryType] = useState<"expense" | "income">("expense");
  const [catId, setCatId] = useState("all");

  const years = useMemo(() => {
    const values = new Set(transactions.map((t) => t.tx_date.slice(0, 4)));
    values.add(String(now.getFullYear()));
    return Array.from(values).sort().reverse();
  }, [transactions]);

  const prefix = `${year}-${month}`;
  const monthRows = useMemo(
    () =>
      transactions.filter(
        (t) =>
          isActiveRecord(t) &&
          t.tx_date.startsWith(prefix) &&
          (catId === "all" || t.category_id === catId),
      ),
    [transactions, prefix, catId],
  );

  const categoryRows = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of monthRows) {
      if (tx.type !== categoryType) continue;
      const key = tx.category_id ?? "sem";
      totals.set(key, (totals.get(key) ?? 0) + num(tx.amount));
    }
    return Array.from(totals.entries())
      .map(([id, value], index) => ({
        id,
        name: categories.find((category) => category.id === id)?.name ?? "Sem categoria",
        value,
        color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
      }))
      .sort((a, b) => b.value - a.value);
  }, [monthRows, categories, categoryType]);

  const monthName = monthLabel(`${prefix}-01`);
  const reportPeriod: Period = useMemo(() => {
    const lastDay = String(new Date(Number(year), Number(month), 0).getDate()).padStart(2, "0");
    return {
      key: "custom",
      from: `${prefix}-01`,
      to: `${prefix}-${lastDay}`,
      label: monthName,
    };
  }, [prefix, year, month, monthName]);
  const initialBalanceIncome = useMemo(
    () =>
      (catId === "all" ? initialBalanceInPeriod(accounts, reportPeriod) : 0) +
      monthRows
        .filter((tx) => tx.type === TransactionType.OPENING_BALANCE)
        .reduce((sum, tx) => sum + num(tx.amount), 0),
    [accounts, reportPeriod, catId, monthRows],
  );
  const total = categoryRows.reduce((sum, row) => sum + row.value, 0);
  const income =
    monthRows
      .filter((tx) => tx.type === TransactionType.INCOME)
      .reduce((sum, tx) => sum + num(tx.amount), 0) + initialBalanceIncome;
  const expense = monthRows
    .filter((tx) => tx.type === TransactionType.EXPENSE)
    .reduce((sum, tx) => sum + num(tx.amount), 0);
  const net = income - expense;
  const count = monthRows.length;
  const latestRows = [...monthRows]
    .filter((tx) => tx.type === categoryType)
    .sort((a, b) => b.tx_date.localeCompare(a.tx_date))
    .slice(0, 5);

  return (
    <div className="melfy-reports space-y-5 sm:space-y-6">
      <PageHeader
        title="Relatórios"
        subtitle="Veja para onde vai o seu dinheiro."
        action={
          can("export") ? (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() =>
                  printMonthReport({
                    prefix,
                    rows: monthRows,
                    categories,
                    owner: user?.email ?? "",
                  })
                }
              >
                <Download className="mr-2 size-4" /> PDF
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => exportMonthCSV(prefix, monthRows, categories)}
              >
                <FileSpreadsheet className="mr-2 size-4" /> CSV
              </Button>
            </div>
          ) : (
            <UpgradeButton size="sm" variant="outline">
              🔒 Exportar
            </UpgradeButton>
          )
        }
      />

      <section className="melfy-statistics-panel overflow-hidden rounded-[2rem] p-4 text-white shadow-2xl sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.16em] text-white/55">
              <Sparkles className="size-3.5" /> Estatísticas
            </div>
            <h2 className="text-xl font-semibold tracking-tight">{monthName}</h2>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[.07] px-2 py-1">
            <CalendarDays className="ml-1 size-4 text-white/55" />
            <Select value={month} onValueChange={setMonth}>
              <SelectTrigger
                aria-label="Selecionar mês"
                className="h-8 w-[105px] border-0 bg-transparent text-white shadow-none focus:ring-white/20"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0")).map((m) => (
                  <SelectItem key={m} value={m}>
                    {monthLabel(`${year}-${m}-01`).split(" de ")[0]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={year} onValueChange={setYear}>
              <SelectTrigger
                aria-label="Selecionar ano"
                className="h-8 w-[78px] border-0 bg-transparent text-white shadow-none focus:ring-white/20"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {years.map((y) => (
                  <SelectItem key={y} value={y}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex rounded-full bg-white/[.07] p-1">
            <button
              type="button"
              onClick={() => setCategoryType("expense")}
              className={cn(
                "rounded-full px-4 py-2 text-sm font-medium transition",
                categoryType === "expense" ? "bg-white text-[#14221c] shadow-sm" : "text-white/55",
              )}
            >
              Despesas
            </button>
            <button
              type="button"
              onClick={() => setCategoryType("income")}
              className={cn(
                "rounded-full px-4 py-2 text-sm font-medium transition",
                categoryType === "income" ? "bg-white text-[#14221c] shadow-sm" : "text-white/55",
              )}
            >
              Receitas
            </button>
          </div>
          <div className="min-w-[150px]">
            <Label className="sr-only">Filtrar categoria</Label>
            <Select value={catId} onValueChange={setCatId}>
              <SelectTrigger className="h-9 rounded-full border-white/10 bg-white/[.07] text-xs text-white shadow-none">
                <SelectValue placeholder="Todas as categorias" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as categorias</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="relative mx-auto mt-2 h-[280px] w-full max-w-[360px] sm:mt-4 sm:h-[340px]">
          {categoryRows.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryRows}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius="66%"
                    outerRadius="88%"
                    paddingAngle={4}
                    cornerRadius={13}
                    stroke="none"
                    animationDuration={700}
                  >
                    {categoryRows.map((row) => (
                      <Cell key={row.id} fill={row.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number | string) => money(Number(value))}
                    contentStyle={{
                      borderRadius: 14,
                      border: "1px solid rgba(255,255,255,.12)",
                      background: "#18201d",
                      color: "#fff",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                <span className="text-[11px] font-medium uppercase tracking-[.18em] text-white/45">
                  {categoryType === "expense" ? "Total de despesas" : "Total de receitas"}
                </span>
                <strong className="tnum mt-1 text-4xl font-bold tracking-tight sm:text-5xl">
                  {formatAmount(total)}
                </strong>
                <span className="mt-1 text-xs font-medium text-white/45">MZN</span>
              </div>
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-3 flex size-20 items-center justify-center rounded-full border border-dashed border-white/20 text-white/35">
                <Sparkles className="size-7" />
              </div>
              <p className="font-medium text-white/75">Sem dados para apresentar</p>
              <p className="mt-1 text-xs text-white/40">
                Registe movimentos neste período para ver as estatísticas.
              </p>
            </div>
          )}
        </div>

        <div className="mt-2 grid grid-cols-1 gap-x-7 gap-y-3 sm:grid-cols-2">
          {categoryRows.map((row) => (
            <div key={row.id} className="flex min-w-0 items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="size-3 shrink-0 rounded-full"
                  style={{ backgroundColor: row.color }}
                />
                <span className="truncate text-sm text-white/60">{row.name}</span>
              </div>
              <span className="tnum shrink-0 text-sm font-semibold text-white/85">
                {money(row.value)}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-6 grid grid-cols-3 gap-2 border-t border-white/10 pt-4">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-white/40">
              {initialBalanceIncome > 0 ? "Receitas (c/ inicial)" : "Receitas"}
            </p>
            <p className="tnum mt-1 truncate text-sm font-semibold text-emerald-300">
              {money(income)}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-white/40">Despesas</p>
            <p className="tnum mt-1 truncate text-sm font-semibold text-rose-300">
              {money(expense)}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-white/40">Saldo líquido</p>
            <p className="tnum mt-1 truncate text-sm font-semibold text-white">{money(net)}</p>
          </div>
        </div>
      </section>

      <section className="rounded-[1.75rem] border bg-card p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold">Movimentos recentes</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {count} registos no período selecionado
            </p>
          </div>
          <a
            href="/movimentacoes"
            className="inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
          >
            <History className="size-3.5" /> Histórico
          </a>
        </div>
        {latestRows.length === 0 ? (
          <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
            Não existem movimentos deste tipo no período.
          </p>
        ) : (
          <div className="divide-y">
            {latestRows.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-full",
                      categoryType === "income"
                        ? "bg-emerald-500/10 text-emerald-500"
                        : "bg-rose-500/10 text-rose-400",
                    )}
                  >
                    {categoryType === "income" ? (
                      <ArrowUpRight className="size-4" />
                    ) : (
                      <ArrowDownRight className="size-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {tx.description || (categoryType === "income" ? "Receita" : "Despesa")}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {dateLabel(tx.tx_date)} ·{" "}
                      {categories.find((c) => c.id === tx.category_id)?.name ?? "Sem categoria"}
                    </p>
                  </div>
                </div>
                <span className="tnum shrink-0 text-sm font-bold">{money(tx.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
      <p className="pb-2 text-center text-xs text-muted-foreground">
        Estatísticas calculadas a partir dos movimentos registados no Melfy.
      </p>
    </div>
  );
}
