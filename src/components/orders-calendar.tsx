import { useMemo, useState } from "react";
import { AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { money, todayISO } from "@/lib/format";
import {
  getCalendarDays,
  getStageMeta,
  isOrderDelayed,
  shiftCalendarAnchor,
  stageBadgeClasses,
  type CalendarViewMode,
} from "@/lib/orders";
import type { CommercialCompany, CommercialOrder, TeamMember } from "@/lib/orders-data";

const WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

function formatAnchorHeading(anchorISO: string, view: CalendarViewMode): string {
  const [y = 2026, m = 1, day = 1] = anchorISO.slice(0, 10).split("-").map(Number);
  const d = new Date(y, m - 1, day);
  if (view === "day") {
    return d.toLocaleDateString("pt-MZ", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }
  if (view === "week") {
    const days = getCalendarDays(anchorISO, "week");
    const first = days[0]?.date ?? anchorISO;
    const last = days[days.length - 1]?.date ?? anchorISO;
    const fmt = (iso: string) => {
      const [yy = 2026, mm = 1, dd = 1] = iso.split("-").map(Number);
      return new Date(yy, mm - 1, dd).toLocaleDateString("pt-MZ", {
        day: "numeric",
        month: "short",
      });
    };
    return `${fmt(first)} – ${fmt(last)}`;
  }
  return d.toLocaleDateString("pt-MZ", { month: "long", year: "numeric" });
}

export function OrdersCalendar({
  orders,
  companies,
  team,
  onSelectOrder,
}: {
  orders: CommercialOrder[];
  companies: CommercialCompany[];
  team: TeamMember[];
  onSelectOrder: (order: CommercialOrder) => void;
}) {
  const today = todayISO();
  const [view, setView] = useState<CalendarViewMode>("month");
  const [anchor, setAnchor] = useState(today);

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);
  const sellerMap = useMemo(
    () => new Map(team.map((t) => [t.id, t.display_name || t.email || "Utilizador"])),
    [team],
  );

  const cells = useMemo(() => getCalendarDays(anchor, view), [anchor, view]);
  const ordersByDate = useMemo(() => {
    const map = new Map<string, CommercialOrder[]>();
    for (const order of orders) {
      const key = order.expected_delivery_date.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(order);
      map.set(key, list);
    }
    return map;
  }, [orders]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Período anterior"
            onClick={() => setAnchor((prev) => shiftCalendarAnchor(prev, view, -1))}
            className="melfy-top-pill-btn cursor-pointer border border-[var(--border-hairline)] bg-[var(--surface-glass)]"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setAnchor(today)}
            className="min-h-9 cursor-pointer rounded-full border border-[var(--border-hairline)] bg-[var(--surface-glass)] px-3 text-xs font-semibold hover:bg-accent"
          >
            Hoje
          </button>
          <button
            type="button"
            aria-label="Próximo período"
            onClick={() => setAnchor((prev) => shiftCalendarAnchor(prev, view, 1))}
            className="melfy-top-pill-btn cursor-pointer border border-[var(--border-hairline)] bg-[var(--surface-glass)]"
          >
            <ChevronRight className="size-4" />
          </button>
          <h3 className="ml-1 text-sm font-bold capitalize sm:text-base">
            {formatAnchorHeading(anchor, view)}
          </h3>
        </div>

        <div className="inline-flex rounded-full border border-[var(--border-hairline)] bg-[var(--surface-glass)] p-1">
          {(
            [
              ["day", "Dia"],
              ["week", "Semana"],
              ["month", "Mês"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={cn(
                "min-h-8 cursor-pointer rounded-full px-3 text-xs font-semibold transition-colors",
                view === key
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {view === "day" ? (
        <div className="space-y-2.5">
          {(() => {
            const list = ordersByDate.get(anchor) ?? [];
            if (list.length === 0) {
              return (
                <div className="melfy-glass-card flex min-h-36 flex-col items-center justify-center text-center">
                  <CalendarDays className="mb-2 size-6 text-muted-foreground" />
                  <p className="text-sm font-semibold">Sem entregas previstas para este dia</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Navegue pelas datas ou ajuste os filtros acima.
                  </p>
                </div>
              );
            }
            return list.map((order) => {
              const stage = getStageMeta(order.status);
              const delayed = isOrderDelayed(order, today);
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onSelectOrder(order)}
                  className="melfy-glass-card flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 text-left transition-transform hover:-translate-y-0.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">
                        {order.order_number}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                          stageBadgeClasses(order.status),
                        )}
                      >
                        {stage.step} · {stage.label}
                      </span>
                      {delayed && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                          <AlertTriangle className="size-3" /> Atrasada
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-sm font-bold">
                      {companyMap.get(order.company_id) ?? "Empresa"}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Vendedor: {sellerMap.get(order.seller_id) ?? "—"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="melfy-amount text-sm font-extrabold">
                      {money(order.total_amount)}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock className="size-3" /> Entrega {order.expected_delivery_date}
                    </p>
                  </div>
                </button>
              );
            });
          })()}
        </div>
      ) : (
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[640px] space-y-1.5">
            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAYS.map((dayName) => (
                <div
                  key={dayName}
                  className="px-2 py-1 text-center text-[11px] font-bold uppercase tracking-wider text-muted-foreground"
                >
                  {dayName}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {cells.map((cell) => {
                const list = ordersByDate.get(cell.date) ?? [];
                const isToday = cell.date === today;
                const dayNumber = Number(cell.date.slice(8, 10));
                return (
                  <div
                    key={cell.date}
                    className={cn(
                      "flex flex-col rounded-2xl border border-[var(--border-hairline)] p-2 transition-colors",
                      view === "week" ? "min-h-40" : "min-h-24",
                      cell.inCurrentMonth
                        ? "bg-[var(--surface-glass)]"
                        : "bg-background/30 opacity-55",
                      isToday && "border-primary/60 ring-1 ring-primary/35",
                    )}
                  >
                    <div className="mb-1.5 flex items-center justify-between">
                      <span
                        className={cn(
                          "inline-flex size-6 items-center justify-center rounded-full text-xs font-bold",
                          isToday ? "bg-primary text-primary-foreground" : "text-foreground",
                        )}
                      >
                        {dayNumber}
                      </span>
                      {list.length > 0 && (
                        <span className="text-[10px] font-semibold text-muted-foreground">
                          {list.length} enc.
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      {list.slice(0, view === "week" ? 6 : 3).map((order) => {
                        const stage = getStageMeta(order.status);
                        const delayed = isOrderDelayed(order, today);
                        return (
                          <button
                            key={order.id}
                            type="button"
                            onClick={() => onSelectOrder(order)}
                            className={cn(
                              "w-full cursor-pointer rounded-lg border px-1.5 py-1 text-left text-[10px] leading-tight transition-opacity hover:opacity-90",
                              stageBadgeClasses(order.status),
                              delayed && "ring-1 ring-rose-400/70",
                            )}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate font-bold">
                                {companyMap.get(order.company_id) ?? order.order_number}
                              </span>
                              {delayed && (
                                <AlertTriangle className="size-2.5 shrink-0 text-rose-300" />
                              )}
                            </div>
                            <p className="truncate opacity-85">
                              {stage.step} · {stage.shortLabel}
                            </p>
                          </button>
                        );
                      })}
                      {list.length > (view === "week" ? 6 : 3) && (
                        <button
                          type="button"
                          onClick={() => {
                            setAnchor(cell.date);
                            setView("day");
                          }}
                          className="w-full cursor-pointer px-1 text-left text-[10px] font-semibold text-primary hover:underline"
                        >
                          +{list.length - (view === "week" ? 6 : 3)} mais
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
