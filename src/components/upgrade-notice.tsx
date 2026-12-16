import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Lock, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCurrentUser } from "@/lib/data";
import { money } from "@/lib/format";
import { ESCALEPAY_CHECKOUT, PLANS, type PlanId } from "@/lib/plans";

export function PaymentDialog({ open, onOpenChange, plan = "avancado", annual = false }: { open: boolean; onOpenChange: (o: boolean) => void; plan?: PlanId; annual?: boolean; signup?: boolean }) {
  const { data: user, isLoading } = useCurrentUser();
  const [yearly, setYearly] = useState(annual);
  const p = PLANS[plan];
  const checkout = yearly ? ESCALEPAY_CHECKOUT.avancado.yearly : ESCALEPAY_CHECKOUT.avancado.monthly;
  const amount = yearly ? p.yearly : p.price;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Subscrever Melfy Avançado</DialogTitle>
          <DialogDescription>Escolha a modalidade. O pagamento será processado pela EscalePay.</DialogDescription>
        </DialogHeader>
        <Tabs value={yearly ? "yearly" : "monthly"} onValueChange={(v) => setYearly(v === "yearly")}>
          <TabsList className="grid w-full grid-cols-2"><TabsTrigger value="monthly">Mensal</TabsTrigger><TabsTrigger value="yearly">Anual · poupe</TabsTrigger></TabsList>
        </Tabs>
        <div className="rounded-xl bg-muted/50 p-4 text-center">
          <p className="text-sm text-muted-foreground">Avançado {yearly ? "anual" : "mensal"}</p>
          <p className="tnum mt-1 text-3xl font-bold">{money(amount)}<span className="text-sm font-normal text-muted-foreground"> / {yearly ? "ano" : "mês"}</span></p>
        </div>
        {isLoading ? <p className="text-sm text-muted-foreground">A verificar a sessão…</p> : user ? (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Conta Melfy: {user.email}</p>
            <Button asChild className="w-full"><a href={checkout} target="_blank" rel="noreferrer">Continuar para pagamento <ArrowUpRight className="size-4" /></a></Button>
            <p className="text-xs leading-relaxed text-muted-foreground">A confirmação do pagamento será processada pelo Melfy. Poderá regressar à aplicação para consultar o estado da subscrição.</p>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Crie a sua conta Melfy ou entre antes de efectuar o pagamento.</p>
            <Button asChild className="w-full"><Link to="/auth" search={{ mode: "signup", plan: "avancado" }}>Criar conta e continuar</Link></Button>
            <Button asChild variant="outline" className="w-full"><Link to="/auth" search={{ mode: "signin", plan: "avancado" }}>Já tenho conta</Link></Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function UpgradeButton({ children = "Fazer upgrade", ...rest }: { children?: ReactNode; size?: "sm" | "default"; className?: string; variant?: "default" | "outline" }) {
  const [open, setOpen] = useState(false);
  return <><Button {...rest} onClick={() => setOpen(true)}>{children}</Button><PaymentDialog open={open} onOpenChange={setOpen} /></>;
}

export function UpgradeNotice({ what }: { plan?: string; what: string }) {
  return <div className="rounded-xl border border-dashed bg-card p-8 text-center"><Lock className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 font-semibold">{what}</p><p className="mt-1 text-sm text-muted-foreground">Disponível no plano {PLANS.avancado.name}. Actualize para desbloquear.</p><UpgradeButton className="mt-4" /></div>;
}
