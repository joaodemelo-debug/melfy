import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useActivateFreePlan, usePlan } from "@/lib/data";
import { dateLabel, money, todayISO } from "@/lib/format";
import { PLANS, PLAN_IDS } from "@/lib/plans";
import { UpgradeButton } from "@/components/upgrade-notice";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/planos")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Planos — Melfy" },
      { name: "description", content: "Compare os planos Free e Avançado do Melfy." },
    ],
  }),
  component: PlansPage,
});

function PlansPage() {
  const { plan, subscription, isAdmin, hasAccess } = usePlan();
  const activateFree = useActivateFreePlan();
  const [annual, setAnnual] = useState(false);

  const today = todayISO();
  const expired = !!subscription?.expires_at && subscription.expires_at.slice(0, 10) < today;
  const adminSuspended =
    subscription?.status === "suspended" && !!subscription?.expires_at && !expired;
  const isFreeRowActive =
    subscription?.plan === "pessoal" && subscription?.status === "active" && !expired;
  const canActivateFree = !adminSuspended && (!hasAccess || !isFreeRowActive);

  async function handleUseFreePlan() {
    try {
      await activateFree.mutateAsync();
      toast.success(
        isAdmin
          ? "Subscrição definida para o plano gratuito (a conta mantém acesso de administrador)."
          : "Plano gratuito ativado. Já pode continuar a usar o Melfy.",
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Não foi possível ativar o plano gratuito.";
      toast.error(message);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Planos"
        subtitle={
          isAdmin
            ? "Conta de administrador — todas as funcionalidades activas"
            : !hasAccess && expired
              ? `Subscrição Avançado expirada em ${dateLabel(subscription!.expires_at!)}`
              : `Plano actual: ${PLANS[plan].name}${subscription?.expires_at && plan !== "pessoal" ? ` · válido até ${dateLabel(subscription.expires_at)}` : ""}`
        }
      />
      <div className="flex justify-center">
        <Tabs
          value={annual ? "annual" : "monthly"}
          onValueChange={(v) => setAnnual(v === "annual")}
        >
          <TabsList>
            <TabsTrigger value="monthly">Mensal</TabsTrigger>
            <TabsTrigger value="annual">Anual · 2 meses grátis</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {PLAN_IDS.map((id) => {
          const p = PLANS[id];
          const current = hasAccess && id === plan;
          const advanced = id === "avancado";
          return (
            <section
              key={id}
              className={cn(
                "melfy-glass-card flex flex-col",
                current && "border-primary ring-1 ring-primary",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold">{p.name}</h2>
                {current && <Badge>Actual</Badge>}
                {!current && advanced && expired && <Badge variant="outline">Expirado</Badge>}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{p.tagline}</p>
              <p className="melfy-amount mt-4 text-3xl font-extrabold">
                {money(annual && advanced ? p.yearly : p.price)}
                {(annual && advanced ? p.yearly : p.price) > 0 && (
                  <span className="text-sm font-normal text-muted-foreground">
                    {" "}
                    /{annual && advanced ? "ano" : "mês"}
                  </span>
                )}
              </p>
              <ul className="mt-5 flex-1 space-y-2 text-sm">
                {p.perks.map((perk) => (
                  <li key={perk} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
              {advanced && (
                <UpgradeButton annual={annual} className="mt-5 w-full rounded-full">
                  {current
                    ? "Renovar / prolongar"
                    : expired
                      ? "Renovar Avançado"
                      : "Subscrever Avançado"}
                </UpgradeButton>
              )}
              {!advanced && canActivateFree && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={activateFree.isPending}
                  onClick={handleUseFreePlan}
                  className="mt-5 w-full rounded-full"
                >
                  <Sparkles className="size-4 text-primary" />
                  {activateFree.isPending ? "A ativar plano gratuito…" : "Usar plano gratuito"}
                </Button>
              )}
              {!advanced && !current && !canActivateFree && (
                <p className="mt-5 text-sm text-muted-foreground">
                  Plano gratuito incluído na criação da conta.
                </p>
              )}
            </section>
          );
        })}
      </div>
      <p className="text-sm text-muted-foreground">
        A EscalePay processa o pagamento. O Melfy controla a subscrição e só concede acesso Avançado
        depois de validar a confirmação do pagamento.
      </p>
    </div>
  );
}
