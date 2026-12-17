import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Clock, ExternalLink, RefreshCw, ShieldAlert, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useActivateFreePlan, useCurrentUser, usePlan } from "@/lib/data";
import { dateLabel, money, todayISO } from "@/lib/format";
import { ESCALEPAY_CHECKOUT, PLANS } from "@/lib/plans";
import { METHOD_LABEL, useMyReceipts, type PaymentReceipt } from "@/lib/payments";
import { cn } from "@/lib/utils";

export function ActivationScreen() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { subscription } = usePlan();
  const { data: user } = useCurrentUser();
  const { data: receipts = [], isLoading } = useMyReceipts();
  const activateFree = useActivateFreePlan();
  const [yearly, setYearly] = useState(false);
  const [checking, setChecking] = useState(false);

  const pending = receipts.find((receipt) => receipt.status === "pending");
  const today = todayISO();
  const suspended = subscription?.status === "suspended";
  const expired = !!subscription?.expires_at && subscription.expires_at.slice(0, 10) < today;
  const adminSuspended = suspended && !!subscription?.expires_at && !expired;
  const canUseFreePlan = !adminSuspended;

  const title = pending
    ? "Pagamento em validação"
    : expired
      ? "A sua subscrição expirou"
      : adminSuspended
        ? "Subscrição suspensa"
        : "Ative a sua subscrição Melfy";

  const description = pending
    ? "Recebemos o seu pedido anterior e está em validação."
    : expired
      ? `O acesso terminou em ${dateLabel(subscription!.expires_at!)}. Renove com a EscalePay ou continue com o plano gratuito.`
      : adminSuspended
        ? "O acesso às funcionalidades do Melfy está temporariamente suspenso. Pode regularizar a subscrição através da EscalePay."
        : "Escolha como pretende continuar no Melfy: pague com a EscalePay ou ative o plano gratuito.";

  const checkoutUrl = yearly
    ? ESCALEPAY_CHECKOUT.avancado.yearly
    : ESCALEPAY_CHECKOUT.avancado.monthly;
  const amount = yearly ? PLANS.avancado.yearly : PLANS.avancado.price;

  async function refreshStatus() {
    setChecking(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ["my-subscription"] });
      toast.info("Estado da subscrição atualizado.");
    } finally {
      setChecking(false);
    }
  }

  async function handleUseFreePlan() {
    try {
      await activateFree.mutateAsync();
      toast.success("Plano gratuito ativado. Já pode continuar a usar o Melfy.");
      navigate({ to: "/inicio" });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Não foi possível ativar o plano gratuito.";
      toast.error(message);
    }
  }

  return (
    <section className="mx-auto mt-4 max-w-xl space-y-5 pb-8">
      <header className="text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] text-primary">
          {pending ? <Clock className="size-7" /> : <ShieldAlert className="size-7" />}
        </div>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-foreground">{title}</h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          {description}
        </p>
      </header>

      {isLoading ? (
        <div className="melfy-glass-card text-center text-sm text-muted-foreground">
          A verificar subscrição…
        </div>
      ) : pending ? (
        <PendingBanner receipt={pending} />
      ) : null}

      <div className="melfy-glass-card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-primary">
              Pagamento EscalePay
            </p>
            <h2 className="mt-0.5 text-lg font-extrabold text-foreground">
              Plano {PLANS.avancado.name}
            </h2>
          </div>

          <div className="melfy-segmented" role="tablist" aria-label="Modalidade de pagamento">
            <button
              type="button"
              role="tab"
              aria-selected={!yearly}
              data-active={!yearly ? "true" : undefined}
              onClick={() => setYearly(false)}
              className="melfy-segmented-btn cursor-pointer !min-h-8 !px-3.5 !text-xs"
            >
              Mensal
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={yearly}
              data-active={yearly ? "true" : undefined}
              onClick={() => setYearly(true)}
              className="melfy-segmented-btn cursor-pointer !min-h-8 !px-3.5 !text-xs"
            >
              Anual · 2 meses grátis
            </button>
          </div>
        </div>

        <div className="flex items-baseline justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] px-4 py-3.5">
          <div>
            <p className="text-xs text-muted-foreground">Avançado {yearly ? "anual" : "mensal"}</p>
            <p className="mt-0.5 text-xs font-medium text-foreground/80">
              {yearly ? "Poupança de 2 meses" : "Renovação mensal via EscalePay"}
            </p>
          </div>
          <p className="melfy-amount text-2xl font-extrabold text-foreground">
            {money(amount)}
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              /{yearly ? "ano" : "mês"}
            </span>
          </p>
        </div>

        <ul className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
          {PLANS.avancado.perks.slice(0, 4).map((perk) => (
            <li key={perk} className="flex items-start gap-2">
              <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
              <span>{perk}</span>
            </li>
          ))}
        </ul>

        {user?.email && (
          <p className="rounded-xl border border-[var(--border-hairline)] bg-black/20 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
            Use no checkout da EscalePay o mesmo email da sua conta Melfy:{" "}
            <strong className="text-foreground">{user.email}</strong>.
          </p>
        )}

        <div className="space-y-2.5">
          <a
            href={checkoutUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="melfy-sheet-cta flex items-center justify-center gap-2 text-center no-underline"
          >
            <span>
              {expired
                ? `Renovar ${yearly ? "anual" : "mensal"} na EscalePay`
                : `Pagar ${yearly ? "anual" : "mensal"} com EscalePay`}
            </span>
            <ExternalLink className="size-4" />
          </a>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              disabled={checking || activateFree.isPending}
              onClick={refreshStatus}
              className={cn("rounded-full", checking && "opacity-70")}
            >
              <RefreshCw className={cn("size-3.5", checking && "animate-spin")} />
              Já paguei · Verificar
            </Button>
            <Button asChild variant="outline" className="rounded-full">
              <Link to="/planos">Comparar planos</Link>
            </Button>
          </div>
        </div>
      </div>

      {canUseFreePlan && (
        <div className="melfy-glass-card space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                3.ª opção · Plano gratuito
              </p>
              <h2 className="mt-0.5 text-lg font-extrabold text-foreground">
                Usar plano gratuito ({PLANS.pessoal.name})
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Continue a usar o Melfy sem custos com até 2 contas financeiras, 3 despesas fixas e
                registos ilimitados.
              </p>
            </div>
            <span className="melfy-amount shrink-0 text-lg font-extrabold text-foreground">
              {money(0)}
            </span>
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={activateFree.isPending || checking}
            onClick={handleUseFreePlan}
            className="w-full rounded-full"
          >
            <Sparkles className="size-4 text-primary" />
            {activateFree.isPending ? "A ativar plano gratuito…" : "Usar plano gratuito"}
          </Button>
        </div>
      )}
    </section>
  );
}

function PendingBanner({ receipt }: { receipt: PaymentReceipt }) {
  return (
    <div className="melfy-glass-card space-y-3 border-primary/30 text-sm">
      <p className="font-semibold text-foreground">Pedido anterior em análise</p>
      <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] p-3.5 text-xs">
        <div>
          <dt className="text-muted-foreground">Plano</dt>
          <dd className="mt-0.5 font-semibold text-foreground">
            {PLANS[receipt.plan].name} · {receipt.billing_cycle === "anual" ? "Anual" : "Mensal"}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Valor</dt>
          <dd className="melfy-amount mt-0.5 font-semibold text-foreground">
            {money(receipt.amount)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Método</dt>
          <dd className="mt-0.5 font-semibold text-foreground">
            {METHOD_LABEL[receipt.payment_method]}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Número</dt>
          <dd className="melfy-amount mt-0.5 font-mono font-semibold text-foreground">
            {receipt.payment_phone}
          </dd>
        </div>
      </dl>
    </div>
  );
}
