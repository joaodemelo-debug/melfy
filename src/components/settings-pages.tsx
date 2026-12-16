import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Database,
  Globe,
  LogOut,
  Monitor,
  Moon,
  Palette,
  UserRound,
  Bell,
  Crown,
  Sun,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { NotificationSettings } from "@/components/notification-settings";
import { MelfyConnectIOS } from "@/components/melfy-connect-ios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/page-header";
import { supabase } from "@/integrations/supabase/client";
import { useClearDemoData, useCurrentUser, usePlan } from "@/lib/data";
import { PLANS } from "@/lib/plans";
import { dateLabel } from "@/lib/format";
import { UpgradeNotice } from "@/components/upgrade-notice";
import { applyTheme, THEME_KEY, type ThemeChoice } from "@/lib/theme";

export type SettingsSection = "perfil" | "aparencia" | "plano" | "notificacoes" | "regiao" | "dados" | "sessao" | "connect";

const SETTINGS_ITEMS = [
  { section: "perfil", title: "Dados pessoais", description: "Nome, contacto e palavra-passe", icon: UserRound, to: "/configuracoes/perfil" },
  { section: "aparencia", title: "Aparência", description: "Tema claro, escuro ou automático", icon: Palette, to: "/configuracoes/aparencia" },
  { section: "plano", title: "Subscrição", description: "Plano atual e validade", icon: Crown, to: "/configuracoes/subscricao" },
  { section: "connect", title: "Melfy Connect", description: "Ligar o iPhone e sincronizar SMS M-Pesa", icon: Smartphone, to: "/configuracoes/connect" },
  { section: "notificacoes", title: "Notificações", description: "Alertas e lembretes", icon: Bell, to: "/configuracoes/notificacoes" },
  { section: "regiao", title: "Moeda e região", description: "Moeda e formato numérico", icon: Globe, to: "/configuracoes/regiao" },
  { section: "dados", title: "Dados de demonstração", description: "Gerir registos de exemplo", icon: Database, to: "/configuracoes/dados" },
  { section: "sessao", title: "Sessão", description: "Terminar sessão neste dispositivo", icon: LogOut, to: "/configuracoes/sessao" },
] as const;

const SECTION_TITLES: Record<SettingsSection, string> = {
  perfil: "Dados pessoais",
  aparencia: "Aparência",
  plano: "Subscrição",
  notificacoes: "Notificações",
  regiao: "Moeda e região",
  dados: "Dados de demonstração",
  sessao: "Sessão",
  connect: "Melfy Connect",
};

export function SettingsIndexPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Definições" subtitle="Escolha uma área para gerir." />
      <nav aria-label="Áreas de definições" className="divide-y overflow-hidden rounded-xl border bg-card px-4 sm:px-5">
        {SETTINGS_ITEMS.map((item) => (
          <Link key={item.section} to={item.to} className="grid min-h-20 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3 transition-colors hover:text-primary sm:gap-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground sm:size-11"><item.icon className="size-5" /></span>
            <span className="min-w-0"><span className="block break-words font-semibold">{item.title}</span><span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{item.description}</span></span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function SettingsDetailPage({ section }: { section: SettingsSection }) {
  const { data: user } = useCurrentUser();
  const { plan, subscription, isAdmin, can } = usePlan();
  const clearDemo = useClearDemoData();
  const navigate = useNavigate();
  const [theme, setTheme] = useState<ThemeChoice>("system");

  useEffect(() => {
    let saved: ThemeChoice = "system";
    try {
      const value = window.localStorage.getItem(THEME_KEY);
      if (value === "light" || value === "dark" || value === "system") saved = value;
    } catch {
      // Use the device preference when storage is unavailable.
    }
    setTheme(saved);
    applyTheme(saved);
  }, []);

  function changeTheme(value: ThemeChoice) {
    setTheme(value);
    applyTheme(value);
    try {
      window.localStorage.setItem(THEME_KEY, value);
    } catch {
      // The selected theme remains active for this session.
    }
  }

  const metadata = user?.user_metadata ?? {};
  const name = (metadata["display_name"] as string | undefined) ?? (metadata["full_name"] as string | undefined) ?? "";
  const phone = (metadata["phone"] as string | undefined) ?? "";
  const expired = !!subscription?.expires_at && subscription.expires_at.slice(0, 10) < new Date().toISOString().slice(0, 10);
  const subscriptionStatus = isAdmin
    ? "Administrador"
    : subscription?.status === "suspended"
      ? "Suspensa"
      : expired
        ? "Expirada"
        : subscription?.status === "active"
          ? "Ativa"
          : "A aguardar autorização";

  return (
    <div className="space-y-4 sm:space-y-5">
      <Link to="/configuracoes" className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
        <ArrowLeft className="size-4" /> Todas as definições
      </Link>
      <PageHeader title={SECTION_TITLES[section]} />

      {section === "perfil" && (
        <section className="rounded-xl border bg-card p-4 sm:p-6">
          <div className="mb-5 flex min-w-0 items-center gap-3">
            <div className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-lg font-bold text-accent-foreground ring-4 ring-accent sm:size-14">
              {(name || user?.email || "M").slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0"><h2 className="font-semibold">Dados pessoais</h2><p className="text-sm text-muted-foreground">O email é apenas de leitura.</p></div>
          </div>
          <AccountForm initialName={name} initialPhone={phone} email={user?.email ?? ""} />
        </section>
      )}

      {section === "aparencia" && (
        <section className="rounded-xl border bg-card p-4 sm:p-6">
          <div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"><Sun className="size-5" /></span><div><h2 className="font-semibold">Aparência</h2><p className="text-sm text-muted-foreground">Escolha como o Melfy aparece neste dispositivo.</p></div></div>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {([
              { id: "light", label: "Claro", icon: Sun, desc: "Fundo suave e luminoso" },
              { id: "dark", label: "Escuro", icon: Moon, desc: "Confortável em ambientes escuros" },
              { id: "system", label: "Sistema", icon: Monitor, desc: "Segue a preferência do dispositivo" },
            ] as const).map((item) => {
              const Icon = item.icon;
              const active = theme === item.id;
              return (
                <Button key={item.id} type="button" variant={active ? "secondary" : "outline"} aria-pressed={active} onClick={() => changeTheme(item.id)} className="h-auto min-h-20 justify-start gap-3 whitespace-normal p-3 text-left sm:min-h-24 sm:p-4">
                  <Icon className="size-5 shrink-0" />
                  <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 font-semibold">{item.label}{active && <Check className="size-4 text-primary" />}</span><span className="mt-1 block text-xs font-normal leading-relaxed text-muted-foreground">{item.desc}</span></span>
                </Button>
              );
            })}
          </div>
        </section>
      )}

      {section === "plano" && (
        <section className="rounded-xl border bg-card p-4 sm:p-6">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"><div className="min-w-0"><h2 className="font-semibold">A sua subscrição</h2><p className="mt-1 text-sm text-muted-foreground">Plano e estado atual da conta.</p></div><span className="w-fit rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">{subscriptionStatus}</span></div>
          <div className="mt-4 grid gap-4 rounded-lg bg-muted/60 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div className="min-w-0"><p className="text-sm text-muted-foreground">Plano atual</p><p className="mt-1 break-words text-xl font-bold">{isAdmin ? "Acesso total" : PLANS[plan].name}</p><p className="mt-1 text-sm text-muted-foreground">{subscription?.expires_at ? `Válido até ${dateLabel(subscription.expires_at)}` : isAdmin ? "Sem expiração" : "Aguardando confirmação de pagamento"}</p></div>
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => navigate({ to: "/planos" })}>Ver planos</Button>
          </div>
        </section>
      )}

      {section === "notificacoes" && <section className="rounded-xl border bg-card p-4 sm:p-6"><NotificationSettings /></section>}
      {section === "connect" && (can("connect") ? <MelfyConnectIOS /> : <UpgradeNotice what="Melfy Connect e sincronização automática de transacções" />)}

      {section === "regiao" && (
        <section className="rounded-xl border bg-card p-4 sm:p-6">
          <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"><Globe className="size-5" /></span><div><h2 className="font-semibold">Moeda e região</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">Metical moçambicano (MT) · Formatação numérica portuguesa.</p></div></div>
        </section>
      )}

      {section === "dados" && (
        <section className="rounded-xl border bg-card p-4 sm:p-6">
          <h2 className="font-semibold">Dados de demonstração</h2><p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">Os registos marcados como “demo” servem apenas de exemplo. Pode apagá-los quando quiser.</p>
          <Button variant="outline" className="mt-4 w-full sm:w-auto" disabled={clearDemo.isPending} onClick={async () => { try { await clearDemo.mutateAsync(); toast.success("Dados de demonstração apagados."); } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível apagar os dados."); } }}>{clearDemo.isPending ? "A apagar…" : "Apagar dados de demonstração"}</Button>
        </section>
      )}

      {section === "sessao" && (
        <section className="rounded-xl border bg-card p-4 sm:p-6">
          <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"><LogOut className="size-5" /></span><div><h2 className="font-semibold">Sessão</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">Termine a sessão neste dispositivo.</p></div></div>
          <Button variant="outline" className="mt-4 w-full sm:w-auto" onClick={async () => { await supabase.auth.signOut(); navigate({ to: "/auth", search: { mode: "signin", plan: undefined } }); }}>Terminar sessão</Button>
        </section>
      )}
    </div>
  );
}

function AccountForm({ initialName, initialPhone, email }: { initialName: string; initialPhone: string; email: string }) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(initialName);
    setPhone(initialPhone);
  }, [initialName, initialPhone]);

  async function save() {
    if (password && password.length < 6) {
      toast.error("A palavra-passe precisa de pelo menos 6 caracteres.");
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.updateUser({ data: { display_name: name.trim(), phone: phone.trim() }, ...(password ? { password } : {}) });
      if (error) throw error;
      if (data.user) {
        const { error: profileError } = await supabase.from("profiles").update({ display_name: name.trim() }).eq("id", data.user.id);
        if (profileError) throw profileError;
      }
      setPassword("");
      toast.success(password ? "Perfil e palavra-passe guardados." : "Perfil guardado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível guardar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="grid gap-4 sm:max-w-xl" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <div className="grid gap-2"><Label htmlFor="profile-name">Nome completo</Label><Input id="profile-name" placeholder="O seu nome" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} /></div>
      <div className="grid gap-2"><Label htmlFor="profile-email">Email</Label><Input id="profile-email" value={email} readOnly disabled className="opacity-75" /><p className="text-xs leading-relaxed text-muted-foreground">Por segurança, o email não pode ser alterado nesta área.</p></div>
      <div className="grid gap-2"><Label htmlFor="profile-phone">Número de celular</Label><Input id="profile-phone" type="tel" inputMode="tel" placeholder="+258 8X XXX XXXX" value={phone} maxLength={24} onChange={(event) => setPhone(event.target.value)} /></div>
      <div className="grid gap-2"><Label htmlFor="profile-password">Definir ou alterar palavra-passe (opcional)</Label><Input id="profile-password" type="password" placeholder="Mínimo de 6 caracteres" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" /><p className="text-xs leading-relaxed text-muted-foreground">Se entrou com Google, pode definir uma palavra-passe sem criar outra conta.</p></div>
      <Button type="submit" disabled={busy} className="w-full sm:w-fit">{busy ? "A guardar…" : "Guardar alterações"}</Button>
    </form>
  );
}