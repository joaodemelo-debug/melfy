import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Check } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePlan } from "@/lib/data";
import { dateLabel, money } from "@/lib/format";
import { ESCALEPAY_CHECKOUT, PLANS, PLAN_IDS } from "@/lib/plans";
import { UpgradeButton } from "@/components/upgrade-notice";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/planos")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Planos — Melfy" }, { name: "description", content: "Compare os planos Free e Avançado do Melfy." }] }),
  component: PlansPage,
});

function PlansPage() {
  const { plan, subscription, isAdmin } = usePlan();
  const [annual, setAnnual] = useState(false);
  return <div>
    <PageHeader title="Planos" subtitle={isAdmin ? "Conta de administrador — todas as funcionalidades activas" : `Plano actual: ${PLANS[plan].name}${subscription?.expires_at && plan !== "pessoal" ? ` · válido até ${dateLabel(subscription.expires_at)}` : ""}`} />
    <div className="mb-5 flex justify-center"><Tabs value={annual ? "annual" : "monthly"} onValueChange={v => setAnnual(v === "annual")}><TabsList><TabsTrigger value="monthly">Mensal</TabsTrigger><TabsTrigger value="annual">Anual · 2 meses grátis</TabsTrigger></TabsList></Tabs></div>
    <div className="grid gap-4 md:grid-cols-2">{PLAN_IDS.map(id => { const p = PLANS[id]; const current = id === plan; const advanced = id === "avancado"; return <section key={id} className={cn("flex flex-col rounded-2xl border bg-card p-6", current && "border-primary ring-1 ring-primary")}>
      <div className="flex items-center justify-between"><h2 className="font-semibold">{p.name}</h2>{current && <Badge>Actual</Badge>}</div>
      <p className="mt-1 text-sm text-muted-foreground">{p.tagline}</p>
      <p className="tnum mt-4 text-3xl font-bold">{money(annual && advanced ? p.yearly : p.price)}{(annual && advanced ? p.yearly : p.price) > 0 && <span className="text-sm font-normal text-muted-foreground"> /{annual && advanced ? "ano" : "mês"}</span>}</p>
      <ul className="mt-5 flex-1 space-y-2 text-sm">{p.perks.map(perk => <li key={perk} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-positive" />{perk}</li>)}</ul>
      {advanced && <Button asChild className="mt-5 w-full"><a href={annual ? ESCALEPAY_CHECKOUT.avancado.yearly : ESCALEPAY_CHECKOUT.avancado.monthly} target="_blank" rel="noreferrer">{current ? "Renovar / prolongar" : "Subscrever Avançado"}</a></Button>}
      {!advanced && !current && <p className="mt-5 text-sm text-muted-foreground">Plano gratuito incluído na criação da conta.</p>}
    </section>; })}</div>
    <p className="mt-6 text-sm text-muted-foreground">A EscalePay processa o pagamento. O Melfy controla a subscrição e só concede acesso Avançado depois de validar a confirmação do pagamento.</p>
    {plan === "pessoal" && <div className="mt-4"><UpgradeButton className="w-full">Ver opções de pagamento</UpgradeButton></div>}
  </div>;
}
