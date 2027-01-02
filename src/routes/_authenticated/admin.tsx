import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Activity, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { PaymentRequestsSection } from "@/components/admin-payment-requests";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useActivateSubscriptionCycle,
  useAdminUsers,
  useIsAdmin,
  useRunSubscriptionAgent,
  useSubscriptionAgentLogs,
  useUpdateSubscription,
  type Subscription,
  type SubscriptionAgentLog,
} from "@/lib/data";
import { dateLabel, money } from "@/lib/format";
import { timeAgo } from "@/lib/payments";
import { PLANS, PLAN_IDS, effectivePlan, type PlanId } from "@/lib/plans";
import {
  AGENT_ACTION_LABEL,
  AGENT_SOURCE_LABEL,
  daysUntilExpiry,
  evaluateSubscriptionLifecycle,
  isBillingCycle,
  summarizeSubscriptions,
  todayMaputoISO,
  type BillingCycle,
} from "@/lib/subscription-agent";

export const Route = createFileRoute("/_authenticated/admin")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Administração — Meu Financeiro" },
      { name: "description", content: "Painel do dono: utilizadores, planos e receita." },
      { property: "og:title", content: "Administração — Meu Financeiro" },
      { property: "og:description", content: "Painel do dono: utilizadores, planos e receita." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

function extractErrorDetail(err: unknown, fallback: string): string {
  if (!err || typeof err !== "object") return fallback;
  const value = err as Record<string, unknown>;
  const detail = [
    value["message"],
    value["details"],
    value["hint"],
    value["code"] ? "Código: " + String(value["code"]) : "",
  ]
    .filter(Boolean)
    .map(String)
    .join(" — ");
  return detail || fallback;
}

function AdminPage() {
  const { data: isAdmin, isLoading } = useIsAdmin();
  const { data: users = [] } = useAdminUsers();
  const { data: logs = [] } = useSubscriptionAgentLogs(isAdmin === true);
  const [search, setSearch] = useState("");
  const userLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of users) {
      map.set(u.profile.id, u.profile.display_name || u.profile.email || u.profile.id.slice(0, 8));
    }
    return map;
  }, [users]);

  if (isLoading) return null;
  if (!isAdmin)
    return (
      <p className="p-6 text-sm text-muted-foreground">Esta área é só para o administrador.</p>
    );

  const today = todayMaputoISO();
  const counts: Record<PlanId, number> = { pessoal: 0, avancado: 0 };
  for (const u of users) counts[effectivePlan(u.sub, today)]++;
  const revenue = counts.pessoal * PLANS.pessoal.price + counts.avancado * PLANS.avancado.price;
  const summary = summarizeSubscriptions(
    users.map((u) => u.sub),
    today,
  );
  const term = search.trim().toLowerCase();
  const list = users.filter(
    (u) =>
      !term ||
      (u.profile.email ?? "").toLowerCase().includes(term) ||
      (u.profile.display_name ?? "").toLowerCase().includes(term),
  );

  return (
    <div>
      <PageHeader title="Administração" subtitle="Painel do dono" />
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Utilizadores" value={String(users.length)} />
        <Stat label="Free" value={String(counts.pessoal)} />
        <Stat label="Avançado" value={String(counts.avancado)} />
        <Stat label="Receita mensal estimada" value={money(revenue)} />
      </div>
      <SubscriptionAgentPanel today={today} summary={summary} logs={logs} userLabels={userLabels} />
      <PaymentRequestsSection />
      <Input
        placeholder="Pesquisar por nome ou email…"
        className="mb-3 max-w-sm"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="divide-y rounded-xl border bg-card">
        {list.map((u) => (
          <UserRow
            key={u.profile.id}
            userId={u.profile.id}
            name={u.profile.display_name}
            email={u.profile.email}
            joined={u.profile.created_at}
            sub={u.sub}
            today={today}
          />
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="tnum mt-1 text-xl font-bold">{value}</p>
    </div>
  );
}

function SubscriptionAgentPanel({
  today,
  summary,
  logs,
  userLabels,
}: {
  today: string;
  summary: ReturnType<typeof summarizeSubscriptions>;
  logs: SubscriptionAgentLog[];
  userLabels: Map<string, string>;
}) {
  const runAgent = useRunSubscriptionAgent();

  async function handleRun() {
    try {
      const result = await runAgent.mutateAsync();
      toast.success(
        `Verificação concluída: ${result.downgraded} expirada(s) revertida(s) para Free · ${result.expiring_soon} a vencer em breve.`,
      );
    } catch (err) {
      toast.error(
        extractErrorDetail(err, "Não foi possível executar o agente de subscrições agora."),
      );
    }
  }

  return (
    <section
      className="mb-6 rounded-xl border bg-card p-4"
      aria-labelledby="subscription-agent-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="size-4 text-primary" aria-hidden="true" />
            <h2 id="subscription-agent-title" className="text-base font-semibold">
              Agente de Subscrições (Tempo Real)
            </h2>
            <Badge variant="outline">Dia base: {dateLabel(today)}</Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Ativações usam o dia exato de aniversário (ex.: pagar no dia 2 define o próximo
            pagamento para o dia 2 do mês seguinte). Subscrições vencidas voltam automaticamente ao
            plano Free.
          </p>
        </div>
        <Button size="sm" onClick={() => void handleRun()} disabled={runAgent.isPending}>
          <RefreshCw
            className={`mr-1.5 size-3.5 ${runAgent.isPending ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          {runAgent.isPending ? "A verificar…" : "Executar verificação agora"}
        </Button>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <MiniStat label="Ativos pagos" value={summary.activePaid} />
        <MiniStat label="A vencer (≤5 dias)" value={summary.expiringSoon} tone="warn" />
        <MiniStat label="Expirados" value={summary.expired} tone="danger" />
        <MiniStat label="Suspensos" value={summary.suspended} tone="danger" />
        <MiniStat label="Free / Pendente" value={summary.free + summary.pending} />
      </div>

      {logs.length > 0 && (
        <div className="mt-4 border-t pt-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            Últimas ações registadas pelo agente
          </p>
          <div className="max-h-52 divide-y overflow-y-auto rounded-lg border bg-background/40">
            {logs.slice(0, 10).map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-medium">
                    {userLabels.get(log.user_id) ?? log.user_id.slice(0, 8)}
                  </span>{" "}
                  <span className="text-muted-foreground">
                    · {AGENT_ACTION_LABEL[log.action] ?? log.action}
                  </span>
                  {log.billing_cycle && (
                    <span className="text-muted-foreground">
                      {" "}
                      ({log.billing_cycle === "anual" ? "Anual" : "Mensal"})
                    </span>
                  )}
                  {log.reason && <p className="truncate text-muted-foreground">{log.reason}</p>}
                </div>
                <div className="shrink-0 text-right text-muted-foreground">
                  <span className="block">{AGENT_SOURCE_LABEL[log.source] ?? log.source}</span>
                  <span>
                    {log.expires_at ? `até ${dateLabel(log.expires_at)} · ` : ""}
                    {timeAgo(log.created_at)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "warn" | "danger";
}) {
  const valueClass =
    tone === "danger" && value > 0
      ? "text-destructive"
      : tone === "warn" && value > 0
        ? "text-amber-600 dark:text-amber-400"
        : "";
  return (
    <div className="rounded-lg border bg-background/50 px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={`tnum text-lg font-semibold ${valueClass}`}>{value}</p>
    </div>
  );
}

function UserRow({
  userId,
  name,
  email,
  joined,
  sub,
  today,
}: {
  userId: string;
  name: string | null;
  email: string | null;
  joined: string;
  sub: Subscription | null;
  today: string;
}) {
  const update = useUpdateSubscription();
  const activateCycle = useActivateSubscriptionCycle();
  const [plan, setPlan] = useState(sub?.plan === "casa" ? "avancado" : (sub?.plan ?? "pessoal"));
  const [status, setStatus] = useState(sub?.status ?? "suspended");
  const [started, setStarted] = useState(sub?.started_at?.slice(0, 10) ?? "");
  const [expires, setExpires] = useState(sub?.expires_at?.slice(0, 10) ?? "");

  useEffect(() => {
    setPlan(sub?.plan === "casa" ? "avancado" : (sub?.plan ?? "pessoal"));
    setStatus(sub?.status ?? "suspended");
    setStarted(sub?.started_at?.slice(0, 10) ?? "");
    setExpires(sub?.expires_at?.slice(0, 10) ?? "");
  }, [sub?.updated_at, sub?.plan, sub?.status, sub?.started_at, sub?.expires_at]);

  const lifecycle = evaluateSubscriptionLifecycle(sub, today);
  const remaining = daysUntilExpiry(sub?.expires_at, today);
  const busy = update.isPending || activateCycle.isPending;

  async function save() {
    try {
      const normalizedCycle =
        plan === "avancado" && isBillingCycle(sub?.billing_cycle) ? sub.billing_cycle : null;
      await update.mutateAsync({
        user_id: userId,
        plan,
        status,
        started_at: started || null,
        expires_at: expires || null,
        billing_cycle: normalizedCycle,
      });
      toast.success("Acesso atualizado com sucesso.");
    } catch (err) {
      console.error("Erro ao actualizar acesso do utilizador:", err);
      toast.error(
        extractErrorDetail(
          err,
          "Não foi possível actualizar. Confirma a migração de acessos no Supabase e o papel admin da tua conta.",
        ),
      );
    }
  }

  async function activate(cycle: BillingCycle) {
    try {
      const result = await activateCycle.mutateAsync({
        user_id: userId,
        plan: "avancado",
        cycle,
        currentSub: sub,
      });
      setPlan(result.plan);
      setStatus("active");
      setStarted(result.started_at);
      setExpires(result.expires_at ?? "");
      toast.success(
        `Plano Avançado (${cycle}) ${result.action === "renewed" ? "renovado" : "ativado"}: início ${dateLabel(result.started_at)} · próximo pagamento ${result.expires_at ? dateLabel(result.expires_at) : "—"}.`,
      );
    } catch (err) {
      console.error("Erro ao ativar ciclo:", err);
      toast.error(extractErrorDetail(err, "Não foi possível ativar o ciclo de subscrição."));
    }
  }

  const lifecycleBadge = (() => {
    switch (lifecycle) {
      case "suspended":
        return <Badge variant="destructive">Suspenso</Badge>;
      case "expired":
        return <Badge variant="destructive">Expirado</Badge>;
      case "expiring_soon":
        return (
          <Badge
            variant="outline"
            className="border-amber-500/60 text-amber-600 dark:text-amber-400"
          >
            {remaining === 0 ? "Vence hoje" : `Vence em ${remaining}d`}
          </Badge>
        );
      case "active":
        return <Badge variant="secondary">Ativo</Badge>;
      case "free":
        return <Badge variant="outline">Free</Badge>;
      default:
        return <Badge variant="outline">A aguardar autorização</Badge>;
    }
  })();

  const cycleLabel = isBillingCycle(sub?.billing_cycle)
    ? sub.billing_cycle === "anual"
      ? "Anual"
      : "Mensal"
    : null;

  return (
    <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-medium">{name ?? "—"}</p>
          <Badge variant="secondary">
            {PLANS[sub?.plan === "avancado" || sub?.plan === "casa" ? "avancado" : "pessoal"].name}
          </Badge>
          {cycleLabel && <Badge variant="outline">{cycleLabel}</Badge>}
          {lifecycleBadge}
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {email} · registado {dateLabel(joined.slice(0, 10))}
          {sub?.started_at ? ` · início ${dateLabel(sub.started_at)}` : ""}
          {sub?.expires_at ? ` · próx. pagamento ${dateLabel(sub.expires_at)}` : ""}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={plan} onValueChange={setPlan}>
          <SelectTrigger className="w-[130px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PLAN_IDS.map((p) => (
              <SelectItem key={p} value={p}>
                {PLANS[p].name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[115px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Activo</SelectItem>
            <SelectItem value="suspended">Suspenso</SelectItem>
          </SelectContent>
        </Select>
        <Input
          type="date"
          className="w-[140px]"
          value={started}
          onChange={(e) => setStarted(e.target.value)}
          aria-label="Data de início"
          title="Data de início"
        />
        <Input
          type="date"
          className="w-[140px]"
          value={expires}
          onChange={(e) => setExpires(e.target.value)}
          aria-label="Expira / Próximo pagamento"
          title="Expira / Próximo pagamento"
        />
        <Button size="sm" variant="outline" onClick={() => void activate("mensal")} disabled={busy}>
          +1 mês
        </Button>
        <Button size="sm" variant="outline" onClick={() => void activate("anual")} disabled={busy}>
          +1 ano
        </Button>
        <Button size="sm" onClick={() => void save()} disabled={busy}>
          Guardar
        </Button>
      </div>
    </div>
  );
}
