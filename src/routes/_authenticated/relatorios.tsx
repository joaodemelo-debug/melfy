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
  const [catName, setCatName] = useState("all");
  const prefix = `${period.getFullYear()}-${String(period.getMonth() + 1).padStart(2, "0")}`;
  const periodName = monthLabel(`${prefix}-01`);

  const rows = useMemo(() => transactions.filter((tx) =>
    tx.tx_date.startsWith(prefix) && tx.type === type && (catName === "all" || (categories.find((c) => c.id === tx.category_id)?.name ?? "Sem categoria").trim().toLocaleLowerCase() === catName)
  ), [transactions, prefix, type, catName, categories]);

  const uniqueCategories = useMemo(() => {
    const seen = new Set<string>();
    return categories.filter((category) => {
      const key = category.name.trim().toLocaleLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [categories]);

  const categoryRows = useMemo(() => {
    const totals = new Map<string, { name: string; value: number }>();
    for (const tx of rows) {
      const name = (categories.find((category) => category.id === tx.category_id)?.name ?? "Sem categoria").trim();
      const key = name.toLocaleLowerCase();
      const current = totals.get(key);
      totals.set(key, { name, value: (current?.value ?? 0) + num(tx.amount) });
    }
    return Array.from(totals.entries()).map(([id, item]) => ({
      id,
      name: item.name,
      value: item.value,
      color: id === "sem categoria" ? "#858b91" : CATEGORY_COLORS[Math.max(0, uniqueCategories.findIndex((category) => category.name.trim().toLocaleLowerCase() === id)) % CATEGORY_COLORS.length],
    })).sort((a, b) => b.value - a.value);
  }, [rows, categories, uniqueCategories]);
