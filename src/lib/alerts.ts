import { type Budget, type BudgetCategory, type Category, type Transaction } from "./data";
import { money, num, todayISO } from "./format";
import { monthStartISO } from "./period";

export type Alert = { id: string; level: "info" | "warning" | "danger"; text: string };

export function buildAlerts(args: {
  transactions: Transaction[];
  categories: Category[];
  budget?: Budget | undefined;
  budgetCategories: BudgetCategory[];
}): Alert[] {
  const { transactions, categories, budget, budgetCategories } = args;
  const activeTransactions = transactions.filter((t) => !t.deleted_at);
  const alerts: Alert[] = [];
  const today = todayISO();

  const monthStart = monthStartISO();
  const monthExpenses = activeTransactions.filter(
    (t) => t.type === "expense" && t.tx_date >= monthStart && t.tx_date <= today,
  );
  const spent = monthExpenses.reduce((s, t) => s + num(t.amount), 0);

  if (budget && num(budget.total_amount) > 0) {
    const limit = num(budget.total_amount);
    if (spent > limit) {
      alerts.push({
        id: "budget-over",
        level: "danger",
        text: `Orçamento mensal ultrapassado em ${money(spent - limit)}.`,
      });
    } else if (spent >= limit * 0.8) {
      alerts.push({
        id: "budget-near",
        level: "warning",
        text: `Já usou ${Math.round((spent / limit) * 100)}% do orçamento mensal.`,
      });
    }
  }

  for (const bc of budgetCategories) {
    if (budget && bc.budget_id !== budget.id) continue;
    const limit = num(bc.limit_amount);
    if (limit <= 0) continue;
    const name = categories.find((c) => c.id === bc.category_id)?.name ?? "Categoria";
    const used = monthExpenses
      .filter((t) => t.category_id === bc.category_id)
      .reduce((s, t) => s + num(t.amount), 0);
    if (used > limit) {
      alerts.push({
        id: `cat-over-${bc.id}`,
        level: "danger",
        text: `${name}: limite ultrapassado (${money(used)} de ${money(limit)}).`,
      });
    } else if (used >= limit * 0.8) {
      alerts.push({
        id: `cat-near-${bc.id}`,
        level: "warning",
        text: `${name}: perto do limite (${money(used)} de ${money(limit)}).`,
      });
    }
  }

  const expenses = transactions.filter((t) => t.type === "expense");
  if (expenses.length >= 5) {
    const avg = expenses.reduce((s, t) => s + num(t.amount), 0) / expenses.length;
    const big = monthExpenses.filter((t) => num(t.amount) > avg * 3);
    for (const t of big.slice(0, 2)) {
      alerts.push({
        id: `big-${t.id}`,
        level: "info",
        text: `Despesa acima da média: ${t.description} (${money(t.amount)}).`,
      });
    }
  }

  return alerts;
}
