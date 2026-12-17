import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PaymentDialog } from "@/components/upgrade-notice";
import { useCurrentUser } from "@/lib/data";
import { PLANS, PLAN_IDS, type PlanId } from "@/lib/plans";
import { money } from "@/lib/format";
import { cn } from "@/lib/utils";

export function PublicPlans() {
  const [annual, setAnnual] = useState(false);
  const [selected, setSelected] = useState<PlanId | null>(null);
  const { data: user } = useCurrentUser();
  return (
    <>
      <div className="mb-9 flex justify-center">
        <Tabs
          value={annual ? "annual" : "monthly"}
          onValueChange={(v) => setAnnual(v === "annual")}
        >
          <TabsList className="h-12">
            <TabsTrigger value="monthly" className="px-5">
              Mensal
            </TabsTrigger>
            <TabsTrigger value="annual" className="px-5">
              Anual · 2 meses grátis
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
        {PLAN_IDS.map((id) => {
          const p = PLANS[id];
          const advanced = id === "avancado";
          return (
            <article
              key={id}
              className={cn(
                "melfy-glass-card flex flex-col p-6 sm:p-8",
                advanced && "border-primary/70 ring-1 ring-primary/50",
              )}
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-xl font-bold text-foreground">{p.name}</h3>
                <span className="text-xs font-semibold text-primary">
                  {advanced ? "Experiência completa" : "Sem custos"}
                </span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{p.tagline}</p>
              <div className="my-7">
                <span className="melfy-amount text-4xl font-extrabold text-foreground">
                  {money(annual && advanced ? p.yearly : p.price)}
                </span>
                <span className="ml-2 text-sm text-muted-foreground">
                  /{annual && advanced ? "ano" : "mês"}
                </span>
              </div>
              {advanced ? (
                <Button
                  variant="default"
                  className="w-full rounded-full"
                  onClick={() => setSelected(id)}
                >
                  Subscrever Avançado <ArrowRight />
                </Button>
              ) : (
                <Button asChild variant="outline" className="w-full rounded-full">
                  <Link to="/auth" search={{ mode: "signup", plan: "pessoal" }}>
                    Começar gratuitamente <ArrowRight />
                  </Link>
                </Button>
              )}
              <ul className="mt-7 flex-1 space-y-3">
                {p.perks.map((perk) => (
                  <li key={perk} className="flex gap-3 text-sm text-foreground/90">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
              {!user && advanced && (
                <Button asChild variant="link" className="mt-3">
                  <Link to="/auth" search={{ mode: "signup", plan: "avancado" }}>
                    Criar conta primeiro
                  </Link>
                </Button>
              )}
            </article>
          );
        })}
      </div>
      <p className="mt-7 text-center text-sm text-muted-foreground">
        Os pagamentos do plano Avançado são processados pela EscalePay. A activação depende da
        confirmação válida do pagamento.
      </p>
      <PaymentDialog
        open={selected !== null}
        onOpenChange={(o) => !o && setSelected(null)}
        plan={selected ?? "avancado"}
        annual={annual}
      />
    </>
  );
}
