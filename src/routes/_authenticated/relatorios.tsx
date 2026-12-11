import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { ChevronDown, ArrowLeft, ArrowRight } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCategories, useTransactions } from "@/lib/data";
import { money, monthLabel, num } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/relatorios")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Relatórios — Melfy" },
    { name: "description", content: "Uma visão clara da sua vida financeira." },
    { property: "og:title", content: "Relatórios — Melfy" },
  ] }),
  component: ReportsPage,
});

const CATEGORY_COLORS = ["#83d7ef", "#f5a16d", "#64bd88", "#b879ed", "#6578e8", "#e5e99a", "#a4ed8b", "#e0525c", "#858b91", "#e8c36b"];

function ReportsPage() {
  const { data: transactions = [] } = useTransactions();
  const { data: categories = [] } = useCategories();
  const today = new Date();
  const [period, setPeriod] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [type, setType] = useState<"expense" | "income">("expense");
  const [catId, setCatId] = useState("all");
  const prefix = `${period.getFullYear()}-${String(period.getMonth() + 1).padStart(2, "0")}`;
  const periodName = monthLabel(`${prefix}-01`);

  const rows = useMemo(() => transactions.filter((tx) =>
    tx.tx_date.startsWith(prefix) && tx.type === type && (catId === "all" || tx.category_id === catId)
  ), [transactions, prefix, type, catId]);

  const categoryRows = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of rows) {
      const key = tx.category_id ?? "sem";
      totals.set(key, (totals.get(key) ?? 0) + num(tx.amount));
    }
    return Array.from(totals.entries()).map(([id, value]) => ({
      id,
      name: categories.find((category) => category.id === id)?.name ?? "Sem categoria",
      value,
      color: id === "sem" ? "#858b91" : CATEGORY_COLORS[Math.max(0, categories.findIndex((category) => category.id === id)) % CATEGORY_COLORS.length],
    })).sort((a, b) => b.value - a.value);
  }, [rows, categories]);

  const total = categoryRows.reduce((sum, row) => sum + row.value, 0);
  const shiftMonth = (amount: number) => setPeriod((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));

  return (
    <main className="melfy-reports-page -mx-4 -mt-4 min-h-[calc(100dvh-4rem)] px-4 pb-8 pt-5 text-white sm:-mx-6 sm:-mt-6 sm:px-6 sm:pt-7">
      <div className="mx-auto flex w-full max-w-2xl flex-col">
        <header className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[.22em] text-white/40">Melfy · Estatísticas</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">Relatórios</h1>
          </div>
          <div className="flex items-center gap-1 rounded-full bg-white/[.06] p-1">
            <button type="button" aria-label="Mês anterior" onClick={() => shiftMonth(-1)} className="flex size-8 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"><ArrowLeft className="size-4" /></button>
            <span className="min-w-[112px] text-center text-xs font-medium capitalize text-white/80">{periodName}</span>
            <button type="button" aria-label="Próximo mês" onClick={() => shiftMonth(1)} disabled={prefix >= `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`} className="flex size-8 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white disabled:opacity-20"><ArrowRight className="size-4" /></button>
          </div>
        </header>

        <div className="melfy-report-island mx-auto mt-7 grid w-full max-w-[440px] grid-cols-[1fr_1.2fr_1fr] items-center gap-1 rounded-full p-1.5">
          <button type="button" onClick={() => setType("expense")} className={cn("min-w-0 rounded-full px-2 py-3 text-xs font-semibold transition sm:text-sm", type === "expense" ? "bg-white text-[#18211c] shadow-md" : "text-white/55 hover:text-white")}>Saídas</button>
          <Select value={catId} onValueChange={setCatId}>
            <SelectTrigger aria-label="Filtrar por categoria" className="h-10 min-w-0 justify-center gap-1 rounded-full border-0 bg-white/[.09] px-2 text-xs font-semibold text-white shadow-none focus:ring-0 sm:text-sm"><span className="truncate"><SelectValue placeholder="Categoria" /></span><ChevronDown className="size-3 shrink-0 opacity-60" /></SelectTrigger>
            <SelectContent><SelectItem value="all">Categoria</SelectItem>{categories.map((category) => <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>)}</SelectContent>
          </Select>
          <button type="button" onClick={() => setType("income")} className={cn("min-w-0 rounded-full px-2 py-3 text-xs font-semibold transition sm:text-sm", type === "income" ? "bg-white text-[#18211c] shadow-md" : "text-white/55 hover:text-white")}>Entradas</button>
        </div>

        <section className="mt-5">
          <div className="relative mx-auto h-[310px] w-full max-w-[390px] sm:h-[360px]">
            {categoryRows.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categoryRows} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius="65%" outerRadius="88%" paddingAngle={4} cornerRadius={14} stroke="none" animationDuration={650}>
                      {categoryRows.map((row) => <Cell key={row.id} fill={row.color} />)}
                    </Pie>
                    <Tooltip formatter={(value: number | string) => `${money(Number(value))} MT`} contentStyle={{ borderRadius: 14, border: "1px solid rgba(255,255,255,.12)", background: "#18201d", color: "#fff" }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[10px] font-semibold uppercase tracking-[.2em] text-white/40">{type === "expense" ? "Total de saídas" : "Total de entradas"}</span>
                  <strong className="tnum mt-1 text-[2.65rem] font-bold leading-none tracking-tight sm:text-5xl">{money(total)}</strong>
                  <span className="mt-2 text-xs font-medium tracking-wide text-white/40">MZN</span>
                </div>
              </>
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="mb-4 size-24 rounded-full border-[14px] border-dashed border-white/10" />
                <p className="text-sm font-medium text-white/75">Ainda sem {type === "expense" ? "saídas" : "entradas"}</p>
                <p className="mt-1 max-w-[230px] text-xs text-white/40">Quando registar movimentos, as categorias vão aparecer aqui.</p>
              </div>
            )}
          </div>

          <div className="mx-auto mt-1 grid w-full max-w-[440px] grid-cols-2 gap-x-6 gap-y-4 px-2 sm:gap-x-10">
            {categoryRows.map((row) => (
              <div key={row.id} className="flex min-w-0 items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: row.color }} />
                  <span className="truncate text-[13px] text-white/55">{row.name}</span>
                </div>
                <span className="tnum shrink-0 text-[13px] font-semibold text-white/85">{money(row.value)}</span>
              </div>
            ))}
          </div>
        </section>

        <div className="mt-10 flex justify-center pb-4">
          <Link to="/movimentacoes" className="rounded-full border border-white/25 px-8 py-2.5 text-sm font-medium text-white/75 transition hover:border-white/50 hover:bg-white/[.06] hover:text-white">Movimentos</Link>
        </div>
      </div>
    </main>
  );
}
