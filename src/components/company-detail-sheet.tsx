import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Calendar, MapPin, PackagePlus, Phone, Plus, User } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { dateLabel, money, todayISO } from "@/lib/format";
import {
  VISIT_OUTCOME_META,
  computeCompanyMetrics,
  getStageMeta,
  stageBadgeClasses,
  type CommercialRole,
  type VisitOutcome,
} from "@/lib/orders";
import {
  useSaveVisit,
  type CommercialCompany,
  type CommercialOrder,
  type CommercialVisit,
  type TeamMember,
} from "@/lib/orders-data";

type PeriodFilter = "30d" | "90d" | "this_month" | "all";

function filterBounds(period: PeriodFilter): { from?: string; to?: string } {
  const now = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  if (period === "this_month") {
    return {
      from: iso(new Date(now.getFullYear(), now.getMonth(), 1)),
      to: iso(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
    };
  }
  if (period === "30d") {
    return { from: iso(new Date(now.getTime() - 29 * 86400000)), to: iso(now) };
  }
  if (period === "90d") {
    return { from: iso(new Date(now.getTime() - 89 * 86400000)), to: iso(now) };
  }
  return {};
}

export function CompanyDetailSheet({
  company,
  onClose,
  orders,
  visits,
  team,
  role,
  onSelectOrder,
  onCreateOrderFromVisit,
}: {
  company: CommercialCompany | null;
  onClose: () => void;
  orders: CommercialOrder[];
  visits: CommercialVisit[];
  team: TeamMember[];
  role: CommercialRole;
  onSelectOrder: (order: CommercialOrder) => void;
  onCreateOrderFromVisit: (companyId: string, visitId: string) => void;
}) {
  const saveVisit = useSaveVisit();
  const [period, setPeriod] = useState<PeriodFilter>("all");
  const [visitDate, setVisitDate] = useState(todayISO());
  const [outcome, setOutcome] = useState<VisitOutcome>("bem_sucedida");
  const [notes, setNotes] = useState("");

  const companyOrders = useMemo(
    () => (company ? orders.filter((o) => o.company_id === company.id) : []),
    [company, orders],
  );
  const companyVisits = useMemo(
    () => (company ? visits.filter((v) => v.company_id === company.id) : []),
    [company, visits],
  );
  const seller = useMemo(
    () => team.find((t) => t.id === company?.assigned_seller_id),
    [team, company],
  );
  const sellerMap = useMemo(
    () => new Map(team.map((t) => [t.id, t.display_name || t.email || "Utilizador"])),
    [team],
  );

  const bounds = useMemo(() => filterBounds(period), [period]);
  const metrics = useMemo(
    () =>
      computeCompanyMetrics({
        visits: companyVisits,
        orders: companyOrders,
        ...bounds,
      }),
    [companyVisits, companyOrders, bounds],
  );

  const timeline = useMemo(() => {
    const entries: Array<
      | { kind: "visit"; date: string; id: string; visit: CommercialVisit }
      | { kind: "order"; date: string; id: string; order: CommercialOrder }
    > = [];
    for (const v of companyVisits) {
      entries.push({ kind: "visit", date: v.visit_date, id: `v-${v.id}`, visit: v });
    }
    for (const o of companyOrders) {
      entries.push({
        kind: "order",
        date: o.created_at.slice(0, 10),
        id: `o-${o.id}`,
        order: o,
      });
    }
    return entries.sort((a, b) => b.date.localeCompare(a.date));
  }, [companyVisits, companyOrders]);

  if (!company) return null;

  async function handleLogVisit(e: React.FormEvent) {
    e.preventDefault();
    if (!company) return;
    try {
      await saveVisit.mutateAsync({
        company_id: company.id,
        visit_date: visitDate,
        outcome,
        notes,
      });
      toast.success("Visita comercial registada.");
      setNotes("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível registar a visita.");
    }
  }

  return (
    <Sheet open={Boolean(company)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="w-full overflow-y-auto border-l border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 sm:max-w-xl"
      >
        <SheetHeader className="text-left">
          <SheetTitle className="text-xl font-extrabold">{company.name}</SheetTitle>
          <SheetDescription className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1">
              <User className="size-3.5" />
              {seller?.display_name ?? seller?.email ?? "Sem vendedor"}
            </span>
            {company.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" />
                {company.location}
              </span>
            )}
            {company.contact_phone && (
              <span className="inline-flex items-center gap-1">
                <Phone className="size-3.5" />
                {company.contact_phone}
              </span>
            )}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-5">
          {company.notes && (
            <p className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-glass)] p-3 text-xs text-muted-foreground">
              <strong className="text-foreground">Observações comerciais:</strong> {company.notes}
            </p>
          )}

          {/* Indicadores de desempenho comercial (5.1) */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold">Indicadores comerciais</h4>
              <Select value={period} onValueChange={(v) => setPeriod(v as PeriodFilter)}>
                <SelectTrigger className="h-8 w-40 rounded-full text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todo o período</SelectItem>
                  <SelectItem value="this_month">Este mês</SelectItem>
                  <SelectItem value="30d">Últimos 30 dias</SelectItem>
                  <SelectItem value="90d">Últimos 90 dias</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <MetricCard label="Visitas realizadas" value={String(metrics.totalRealizadas)} />
              <MetricCard label="Bem-sucedidas" value={String(metrics.bemSucedidas)} tone="ok" />
              <MetricCard label="Sem sucesso" value={String(metrics.semSucesso)} tone="bad" />
              <MetricCard
                label="Adiadas / reag."
                value={String(metrics.adiadas + metrics.reagendadas)}
              />
              <MetricCard label="Enc. de visitas" value={String(metrics.encomendasResultantes)} />
              <MetricCard
                label="Taxa conversão"
                value={`${metrics.taxaConversao}%`}
                tone="primary"
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Encomendas: <strong>{metrics.encomendasConcluidas}</strong> concluídas ·{" "}
              <strong>{metrics.encomendasPendentes}</strong> pendentes · Visitas agendadas:{" "}
              <strong>{metrics.agendadas}</strong>.
            </p>
          </section>

          {/* Registar nova visita */}
          {(role === "admin" || role === "vendedor") && (
            <form onSubmit={handleLogVisit} className="melfy-glass-card space-y-3 !p-4">
              <h4 className="text-sm font-bold">Registar visita comercial</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="vis-date">Data</Label>
                  <Input
                    id="vis-date"
                    type="date"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="vis-outcome">Resultado</Label>
                  <Select value={outcome} onValueChange={(v) => setOutcome(v as VisitOutcome)}>
                    <SelectTrigger id="vis-outcome">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(VISIT_OUTCOME_META) as VisitOutcome[]).map((key) => (
                        <SelectItem key={key} value={key}>
                          {VISIT_OUTCOME_META[key].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vis-notes">Observações da visita</Label>
                <Textarea
                  id="vis-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Resumo da conversa, próximos passos…"
                />
              </div>
              <Button
                type="submit"
                size="sm"
                disabled={saveVisit.isPending}
                className="w-full gap-2"
              >
                <Plus className="size-4" />
                {saveVisit.isPending ? "A registar…" : "Guardar visita"}
              </Button>
            </form>
          )}

          {/* Timeline cronológica */}
          <section className="space-y-2.5">
            <h4 className="text-sm font-bold">Timeline cronológica</h4>
            {timeline.length === 0 ? (
              <p className="rounded-2xl border border-dashed p-5 text-center text-xs text-muted-foreground">
                Ainda não há visitas ou encomendas registadas para esta empresa.
              </p>
            ) : (
              <ol className="space-y-2">
                {timeline.map((entry) => {
                  if (entry.kind === "visit") {
                    const meta = VISIT_OUTCOME_META[entry.visit.outcome];
                    return (
                      <li
                        key={entry.id}
                        className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-glass)] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                            <Calendar className="size-3.5 text-primary" />
                            Visita comercial
                          </span>
                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                              meta.badgeClass,
                            )}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {dateLabel(entry.visit.visit_date)} ·{" "}
                          {sellerMap.get(entry.visit.seller_id) ?? "Vendedor"}
                        </p>
                        {entry.visit.notes && (
                          <p className="mt-1 text-xs text-foreground/90">{entry.visit.notes}</p>
                        )}
                        {(role === "admin" || role === "vendedor") &&
                          entry.visit.outcome === "bem_sucedida" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="mt-2 h-8 gap-1.5 text-xs"
                              onClick={() => onCreateOrderFromVisit(company.id, entry.visit.id)}
                            >
                              <PackagePlus className="size-3.5" /> Gerar encomenda
                            </Button>
                          )}
                      </li>
                    );
                  }
                  const stage = getStageMeta(entry.order.status);
                  return (
                    <li key={entry.id}>
                      <button
                        type="button"
                        onClick={() => onSelectOrder(entry.order)}
                        className="w-full cursor-pointer rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-glass)] p-3 text-left transition-colors hover:bg-accent/35"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-primary">
                            {entry.order.order_number}
                          </span>
                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                              stageBadgeClasses(entry.order.status),
                            )}
                          >
                            {stage.step} · {stage.shortLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {dateLabel(entry.order.created_at)} ·{" "}
                          <strong className="melfy-amount text-foreground">
                            {money(entry.order.total_amount)}
                          </strong>
                          {entry.order.from_visit_id ? " · Resultante de visita" : ""}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function MetricCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "ok" | "bad" | "primary";
}) {
  return (
    <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-glass)] p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "melfy-amount mt-1 text-lg font-extrabold",
          tone === "ok" && "text-emerald-400",
          tone === "bad" && "text-rose-400",
          tone === "primary" && "text-primary",
        )}
      >
        {value}
      </p>
    </div>
  );
}
