import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Circle, Clock, FileText, Send, User } from "lucide-react";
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
  ORDER_STAGES,
  ROLE_META,
  allowedNextStatuses,
  computeStageDurations,
  formatDurationMs,
  getStageMeta,
  isOrderDelayed,
  stageBadgeClasses,
  type CommercialRole,
  type OrderStatus,
} from "@/lib/orders";
import {
  useCommercialOrderEvents,
  useTransitionOrder,
  type CommercialCompany,
  type CommercialOrder,
  type TeamMember,
} from "@/lib/orders-data";

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-MZ", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function OrderDetailSheet({
  order,
  onClose,
  role,
  userId,
  company,
  seller,
}: {
  order: CommercialOrder | null;
  onClose: () => void;
  role: CommercialRole;
  userId: string;
  company?: CommercialCompany | undefined;
  seller?: TeamMember | undefined;
}) {
  const { data: events = [] } = useCommercialOrderEvents(order?.id ?? null);
  const transition = useTransitionOrder();

  const allowed = useMemo(
    () => (order ? allowedNextStatuses(role, userId, order) : []),
    [order, role, userId],
  );
  const [nextStatus, setNextStatus] = useState<string>("");
  const [primaveraRef, setPrimaveraRef] = useState("");
  const [note, setNote] = useState("");
  const [isDelay, setIsDelay] = useState(false);

  const selectedStatus = (
    nextStatus && allowed.includes(nextStatus as OrderStatus) ? nextStatus : (allowed[0] ?? "")
  ) as OrderStatus | "";

  const durations = useMemo(() => computeStageDurations(events), [events]);
  const eventByStage = useMemo(() => {
    const map = new Map<OrderStatus, typeof events>();
    for (const ev of events) {
      const list = map.get(ev.to_status) ?? [];
      list.push(ev);
      map.set(ev.to_status, list);
    }
    return map;
  }, [events]);

  if (!order) return null;

  const currentStage = getStageMeta(order.status);
  const delayed = isOrderDelayed(order, todayISO());

  async function handleTransition(e: React.FormEvent) {
    e.preventDefault();
    if (!order || !selectedStatus) return;
    try {
      await transition.mutateAsync({
        order_id: order.id,
        to_status: selectedStatus,
        note,
        is_delay: isDelay,
        primavera_ref: primaveraRef,
      });
      toast.success(`Estado atualizado para "${getStageMeta(selectedStatus).label}".`);
      setNote("");
      setIsDelay(false);
      setPrimaveraRef("");
      setNextStatus("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível atualizar a encomenda.");
    }
  }

  return (
    <Sheet open={Boolean(order)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="w-full overflow-y-auto border-l border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 sm:max-w-xl"
      >
        <SheetHeader className="text-left">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-primary">{order.order_number}</span>
            <span
              className={cn(
                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                stageBadgeClasses(order.status),
              )}
            >
              Etapa {currentStage.step} · {currentStage.label}
            </span>
            {delayed && (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-300">
                <AlertTriangle className="size-3" /> Em atraso
              </span>
            )}
          </div>
          <SheetTitle className="mt-2 text-xl font-extrabold">
            {company?.name ?? "Empresa cliente"}
          </SheetTitle>
          <SheetDescription>
            Entrega prevista: {dateLabel(order.expected_delivery_date)} · Vendedor:{" "}
            {seller?.display_name ?? seller?.email ?? "—"}
            {order.primavera_ref ? ` · Primavera: ${order.primavera_ref}` : ""}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-5">
          {/* Resumo dos artigos e valor */}
          <div className="melfy-glass-card space-y-2 !p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Valor da encomenda
              </span>
              <span className="melfy-amount text-lg font-extrabold text-primary">
                {money(order.total_amount)}
              </span>
            </div>
            {order.items.length > 0 && (
              <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] pt-2 text-xs">
                {order.items.map((item, idx) => (
                  <div
                    key={`${item.product_id}-${idx}`}
                    className="flex justify-between gap-2 py-1.5"
                  >
                    <span className="truncate">
                      {item.qty}× {item.name}
                    </span>
                    <span className="melfy-amount shrink-0 font-semibold">
                      {money(item.qty * item.unit_price)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {order.notes && (
              <p className="flex items-start gap-2 rounded-xl bg-accent/40 p-2.5 text-xs text-foreground">
                <FileText className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <span>{order.notes}</span>
              </p>
            )}
          </div>

          {/* Ação de mudança de estado (filtrada por permissão) */}
          {allowed.length > 0 ? (
            <form onSubmit={handleTransition} className="melfy-glass-card space-y-3 !p-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold">Atualizar etapa operacional</h4>
                <span className="text-[11px] text-muted-foreground">
                  Perfil: {ROLE_META[role].label}
                </span>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="next-status">Próximo estado</Label>
                <Select value={selectedStatus} onValueChange={(value) => setNextStatus(value)}>
                  <SelectTrigger id="next-status">
                    <SelectValue placeholder="Selecione o estado" />
                  </SelectTrigger>
                  <SelectContent>
                    {allowed.map((status) => {
                      const meta = getStageMeta(status);
                      return (
                        <SelectItem key={status} value={status}>
                          {meta.step} — {meta.label}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
              {(role === "admin" || selectedStatus === "pendente_aprovacao") && (
                <div className="space-y-1.5">
                  <Label htmlFor="primavera-ref">Referência Primavera (opcional)</Label>
                  <Input
                    id="primavera-ref"
                    value={primaveraRef}
                    onChange={(e) => setPrimaveraRef(e.target.value)}
                    placeholder="Ex.: PRV-8860"
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="transition-note">Observação / motivo</Label>
                <Textarea
                  id="transition-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ex.: Fatura emitida, volumes conferidos, atraso de transporte…"
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={isDelay}
                  onChange={(e) => setIsDelay(e.target.checked)}
                  className="size-4 accent-rose-500"
                />
                Assinalar esta atualização como atraso operacional
              </label>
              <Button type="submit" disabled={transition.isPending} className="w-full gap-2">
                <Send className="size-4" />
                {transition.isPending ? "A atualizar…" : "Registar atualização"}
              </Button>
            </form>
          ) : (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-glass)] p-3.5 text-xs text-muted-foreground">
              O seu perfil ({ROLE_META[role].label}) tem acesso apenas de leitura neste estado da
              encomenda.
            </div>
          )}

          {/* Timeline das 9 etapas */}
          <section className="space-y-3">
            <h4 className="text-sm font-bold">Timeline operacional (01 a 09)</h4>
            <ol className="space-y-2.5">
              {ORDER_STAGES.map((stage) => {
                const stageEvents = eventByStage.get(stage.status) ?? [];
                const lastEvent = stageEvents[stageEvents.length - 1];
                const isCurrent = stage.status === order.status;
                const isCompleted = stage.index < currentStage.index || stageEvents.length > 0;
                const durationMs = durations.get(stage.status);
                return (
                  <li
                    key={stage.status}
                    className={cn(
                      "rounded-2xl border p-3 transition-colors",
                      isCurrent
                        ? "border-primary/50 bg-accent/45"
                        : isCompleted
                          ? "border-[var(--border-hairline)] bg-[var(--surface-glass)]"
                          : "border-[var(--border-hairline)]/60 bg-background/25 opacity-65",
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 shrink-0">
                        {isCurrent ? (
                          <Clock className="size-4 text-primary" />
                        ) : isCompleted ? (
                          <CheckCircle2 className="size-4 text-emerald-400" />
                        ) : (
                          <Circle className="size-4 text-muted-foreground" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold">
                            {stage.step} · {stage.label}
                          </p>
                          {durationMs !== undefined && (
                            <span className="rounded-full bg-background/60 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                              {formatDurationMs(durationMs)}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground">{stage.description}</p>
                        {lastEvent && (
                          <div className="mt-1.5 space-y-0.5 border-t border-[var(--border-hairline)]/60 pt-1.5 text-[11px]">
                            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-foreground/90">
                              <span className="inline-flex items-center gap-1 font-medium">
                                <User className="size-3 text-muted-foreground" />
                                {lastEvent.changed_by_name ?? "Sistema"}
                              </span>
                              <span className="text-muted-foreground">
                                {formatTimestamp(lastEvent.created_at)}
                              </span>
                              {lastEvent.is_delay && (
                                <span className="font-semibold text-rose-300">· Atraso</span>
                              )}
                            </p>
                            {lastEvent.note && (
                              <p className="text-muted-foreground">{lastEvent.note}</p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Histórico completo de alterações */}
          {events.length > 0 && (
            <section className="space-y-2">
              <h4 className="text-sm font-bold">Histórico de alterações</h4>
              <div className="divide-y divide-[var(--border-hairline)] rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-glass)]">
                {[...events].reverse().map((ev) => (
                  <div key={ev.id} className="p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        {ev.from_status
                          ? `${getStageMeta(ev.from_status).shortLabel} → ${getStageMeta(ev.to_status).shortLabel}`
                          : getStageMeta(ev.to_status).label}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {formatTimestamp(ev.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Por {ev.changed_by_name ?? "Sistema"}
                      {ev.note ? ` · ${ev.note}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
