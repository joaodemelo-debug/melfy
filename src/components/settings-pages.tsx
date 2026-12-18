import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, Outlet, useChildMatches, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronRight,
  Database,
  Globe,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Trash2,
  UserRound,
  Bell,
  Crown,
  Sun,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { NotificationSettings } from "@/components/notification-settings";
import { MelfyConnectIOS } from "@/components/melfy-connect-ios";
import { UserAvatar } from "@/components/user-avatar";
import { PWAInstallCard } from "@/components/pwa-install-button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/page-header";
import { supabase } from "@/integrations/supabase/client";
import {
  useActivateFreePlan,
  useClearUserData,
  useCurrentUser,
  usePlan,
  useProfilePhotoUrl,
  useRemoveProfilePhoto,
  useUploadProfilePhoto,
} from "@/lib/data";
import { PLANS } from "@/lib/plans";
import { dateLabel, todayISO } from "@/lib/format";
import { UpgradeButton, UpgradeNotice } from "@/components/upgrade-notice";
import { readSavedTheme, setThemeChoice, type ThemeChoice } from "@/lib/theme";
import { cn } from "@/lib/utils";

export type SettingsSection =
  "perfil" | "aparencia" | "plano" | "notificacoes" | "regiao" | "dados" | "sessao" | "connect";

const SETTINGS_ITEMS = [
  {
    section: "perfil",
    title: "Dados pessoais",
    description: "Foto de perfil, nome, contacto e palavra-passe",
    icon: UserRound,
  },
  {
    section: "aparencia",
    title: "Aparência",
    description: "Tema escuro, claro ou automático",
    icon: Palette,
  },
  {
    section: "plano",
    title: "Subscrição",
    description: "Plano atual e validade",
    icon: Crown,
  },
  {
    section: "connect",
    title: "Melfy Connect",
    description: "Ligar o iPhone e sincronizar SMS M-Pesa",
    icon: Smartphone,
  },
  {
    section: "notificacoes",
    title: "Notificações",
    description: "Alertas e lembretes",
    icon: Bell,
  },
  {
    section: "regiao",
    title: "Moeda e região",
    description: "Moeda e formato numérico",
    icon: Globe,
  },
  {
    section: "dados",
    title: "Apagar dados",
    description: "Remover os seus registos e dados de exemplo",
    icon: Database,
  },
  {
    section: "sessao",
    title: "Sessão",
    description: "Terminar sessão neste dispositivo",
    icon: LogOut,
  },
] as const;

const SECTION_TITLES: Record<SettingsSection, string> = {
  perfil: "Dados pessoais",
  aparencia: "Aparência",
  plano: "Subscrição",
  notificacoes: "Notificações",
  regiao: "Moeda e região",
  dados: "Apagar dados",
  sessao: "Sessão",
  connect: "Melfy Connect",
};

export function SettingsIndexPage() {
  const hasChildMatch = useChildMatches({ select: (matches) => matches.length > 0 });

  // The detail route is a child of /configuracoes. Render its Outlet instead of
  // keeping the settings index mounted above every detail page.
  if (hasChildMatch) return <Outlet />;

  return (
    <div className="space-y-5">
      <PageHeader title="Definições" subtitle="Escolha uma área para gerir." />
      <nav
        aria-label="Áreas de definições"
        className="melfy-glass-card divide-y divide-[var(--border-hairline)] overflow-hidden !p-0"
      >
        {SETTINGS_ITEMS.map((item) => (
          <Link
            key={item.section}
            to="/configuracoes/$section"
            params={{ section: item.section }}
            className="grid min-h-[4.75rem] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-[rgba(74,222,128,0.06)] sm:gap-4 sm:px-5"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] text-primary">
              <item.icon className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block break-words font-semibold text-foreground">{item.title}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                {item.description}
              </span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        ))}
      </nav>
      <PWAInstallCard />
    </div>
  );
}

export function SettingsDetailPage({ section }: { section: SettingsSection }) {
  const { data: user } = useCurrentUser();
  const { plan, subscription, isAdmin, hasAccess, can } = usePlan();
  const activateFree = useActivateFreePlan();
  const clearData = useClearUserData();
  const uploadPhoto = useUploadProfilePhoto();
  const removePhoto = useRemoveProfilePhoto();
  const photoUrl = useProfilePhotoUrl(user);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeChoice>("dark");

  useEffect(() => {
    setTheme(readSavedTheme());
  }, []);

  function changeTheme(value: ThemeChoice) {
    setTheme(value);
    setThemeChoice(value);
  }

  const metadata = user?.user_metadata ?? {};
  const name =
    (metadata["display_name"] as string | undefined) ??
    (metadata["full_name"] as string | undefined) ??
    "";
  const phone = (metadata["phone"] as string | undefined) ?? "";
  const today = todayISO();
  const expired = !!subscription?.expires_at && subscription.expires_at.slice(0, 10) < today;
  const adminSuspended =
    subscription?.status === "suspended" && !!subscription?.expires_at && !expired;
  const isFreeRowActive =
    subscription?.plan === "pessoal" && subscription?.status === "active" && !expired;
  const canUseFreePlan = !adminSuspended && (!hasAccess || !isFreeRowActive);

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

  const subscriptionStatus = isAdmin
    ? "Administrador"
    : adminSuspended
      ? "Suspensa"
      : expired
        ? "Expirada"
        : subscription?.status === "active"
          ? "Ativa"
          : "A aguardar autorização";

  return (
    <div className="space-y-4 sm:space-y-5">
      <Link
        to="/configuracoes"
        className="melfy-top-pill-btn w-fit border border-[var(--border-hairline)] bg-[var(--surface-glass)] !px-3.5"
      >
        <ArrowLeft className="size-4" /> Todas as definições
      </Link>
      <PageHeader title={SECTION_TITLES[section]} />

      {section === "perfil" && (
        <section className="melfy-glass-card">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
            <div className="flex min-w-0 items-center gap-4">
              <div className="relative shrink-0">
                <UserAvatar
                  className="size-16 border border-[var(--border-hairline)] sm:size-18"
                  fallbackClassName="text-xl"
                />
                <button
                  type="button"
                  aria-label="Alterar foto de perfil"
                  disabled={uploadPhoto.isPending || removePhoto.isPending}
                  onClick={() => photoInputRef.current?.click()}
                  className="absolute -bottom-1 -right-1 grid size-7 cursor-pointer place-items-center rounded-full border border-[var(--border-hairline)] bg-primary text-primary-foreground shadow-md transition-transform hover:scale-105 disabled:opacity-50"
                >
                  <Camera className="size-3.5" />
                </button>
              </div>
              <div className="min-w-0">
                <h2 className="font-bold">Foto de perfil e dados pessoais</h2>
                <p className="text-sm text-muted-foreground">
                  Imagem JPG, PNG ou WebP até 5 MB. O email é apenas de leitura.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  try {
                    await uploadPhoto.mutateAsync(file);
                    toast.success("Foto de perfil atualizada.");
                  } catch (err) {
                    toast.error(
                      err instanceof Error ? err.message : "Não foi possível carregar a foto.",
                    );
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                disabled={uploadPhoto.isPending || removePhoto.isPending}
                onClick={() => photoInputRef.current?.click()}
              >
                <Camera className="size-3.5" />
                {uploadPhoto.isPending ? "A enviar…" : photoUrl ? "Alterar foto" : "Adicionar foto"}
              </Button>
              {photoUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="rounded-full text-destructive hover:bg-destructive/10 hover:text-destructive"
                  disabled={uploadPhoto.isPending || removePhoto.isPending}
                  onClick={async () => {
                    try {
                      await removePhoto.mutateAsync();
                      toast.success("Foto de perfil removida.");
                    } catch (err) {
                      toast.error(
                        err instanceof Error ? err.message : "Não foi possível remover a foto.",
                      );
                    }
                  }}
                >
                  <Trash2 className="size-3.5" />
                  Remover
                </Button>
              )}
            </div>
          </div>
          <AccountForm initialName={name} initialPhone={phone} email={user?.email ?? ""} />
        </section>
      )}

      {section === "aparencia" && (
        <section className="melfy-glass-card">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] text-primary">
              <Sun className="size-5" />
            </span>
            <div>
              <h2 className="font-bold">Aparência</h2>
              <p className="text-sm text-muted-foreground">
                Escolha como o Melfy aparece neste dispositivo.
              </p>
            </div>
          </div>
          <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
            {(
              [
                { id: "dark", label: "Escuro", icon: Moon, desc: "Verde-musgo laminado (padrão)" },
                { id: "light", label: "Claro", icon: Sun, desc: "Fundo suave e luminoso" },
                {
                  id: "system",
                  label: "Sistema",
                  icon: Monitor,
                  desc: "Segue a preferência do dispositivo",
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = theme === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => changeTheme(item.id)}
                  className={cn(
                    "flex min-h-22 cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors sm:min-h-24 sm:p-4",
                    active
                      ? "border-[var(--grass-core)] bg-[var(--accent-grass-soft)] text-foreground"
                      : "border-[var(--border-hairline)] bg-[var(--surface-control)] text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className={cn("mt-0.5 size-5 shrink-0", active && "text-primary")} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 font-bold text-foreground">
                      {item.label}
                      {active && <Check className="size-4 text-primary" />}
                    </span>
                    <span className="mt-1 block text-xs font-normal leading-relaxed text-muted-foreground">
                      {item.desc}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {section === "plano" && (
        <section className="melfy-glass-card">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
            <div className="min-w-0">
              <h2 className="font-bold">A sua subscrição</h2>
              <p className="mt-1 text-sm text-muted-foreground">Plano e estado atual da conta.</p>
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              {subscriptionStatus}
            </span>
          </div>
          <div className="mt-4 grid gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Plano atual</p>
              <p className="mt-1 break-words text-xl font-extrabold">
                {isAdmin ? "Acesso total" : PLANS[plan].name}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {subscription?.expires_at
                  ? expired
                    ? `Expirou em ${dateLabel(subscription.expires_at)}`
                    : `Válido até ${dateLabel(subscription.expires_at)}`
                  : isAdmin
                    ? "Sem expiração"
                    : subscription?.status === "active"
                      ? "Plano gratuito ativo"
                      : "Ative com a EscalePay ou use o plano gratuito"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {!isAdmin && (expired || subscription?.status !== "active") && (
                <UpgradeButton className="w-full rounded-full sm:w-auto">
                  {expired ? "Renovar via EscalePay" : "Pagar com EscalePay"}
                </UpgradeButton>
              )}
              {canUseFreePlan && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={activateFree.isPending}
                  onClick={handleUseFreePlan}
                  className="w-full rounded-full sm:w-auto"
                >
                  {activateFree.isPending ? "A ativar…" : "Usar plano gratuito"}
                </Button>
              )}
              <Button
                variant="outline"
                className="w-full rounded-full sm:w-auto"
                onClick={() => navigate({ to: "/planos" })}
              >
                Ver planos
              </Button>
            </div>
          </div>
        </section>
      )}

      {section === "notificacoes" && <NotificationSettings />}
      {section === "connect" &&
        (can("connect") ? (
          <MelfyConnectIOS />
        ) : (
          <UpgradeNotice what="Melfy Connect e sincronização automática de transacções" />
        ))}

      {section === "regiao" && (
        <section className="melfy-glass-card">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] text-primary">
              <Globe className="size-5" />
            </span>
            <div>
              <h2 className="font-bold">Moeda e região</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Metical moçambicano (MZN) · Formatação numérica portuguesa.
              </p>
            </div>
          </div>
        </section>
      )}

      {section === "dados" && (
        <section className="melfy-glass-card">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] text-destructive">
              <Database className="size-5" />
            </span>
            <div>
              <h2 className="font-bold">Apagar dados</h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Remove permanentemente os seus movimentos, contas adicionais, orçamentos, despesas
                fixas, empréstimos, metas, categorias personalizadas e registos de demonstração. As
                categorias nativas da aplicação, a carteira principal, a sua conta e a subscrição
                permanecem intactas.
              </p>
            </div>
          </div>
          <AlertDialog open={confirmClearOpen} onOpenChange={setConfirmClearOpen}>
            <AlertDialogTrigger asChild>
              <Button
                variant="destructive"
                className="mt-4 w-full rounded-full sm:w-auto"
                disabled={clearData.isPending}
              >
                {clearData.isPending ? "A apagar…" : "Apagar dados"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Apagar dados da conta?</AlertDialogTitle>
                <AlertDialogDescription>
                  Esta ação é irreversível e vai eliminar os registos inseridos por si e os dados de
                  demonstração (movimentos, contas adicionais, orçamentos, despesas fixas,
                  empréstimos, categorias criadas por si e comprovativos), mantendo as categorias
                  nativas e a carteira principal.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={clearData.isPending}>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  disabled={clearData.isPending}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={async (event) => {
                    event.preventDefault();
                    try {
                      await clearData.mutateAsync();
                      setConfirmClearOpen(false);
                      toast.success(
                        "Os seus dados foram apagados e os dados nativos foram mantidos.",
                      );
                    } catch (error) {
                      toast.error(
                        error instanceof Error
                          ? error.message
                          : "Não foi possível apagar os dados.",
                      );
                    }
                  }}
                >
                  {clearData.isPending ? "A apagar…" : "Sim, apagar dados"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>
      )}

      {section === "sessao" && (
        <section className="melfy-glass-card">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] text-primary">
              <LogOut className="size-5" />
            </span>
            <div>
              <h2 className="font-bold">Sessão</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Termine a sessão neste dispositivo.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            className="mt-4 w-full rounded-full sm:w-auto"
            onClick={async () => {
              await supabase.auth.signOut();
              navigate({ to: "/auth", search: { mode: "signin", plan: undefined } });
            }}
          >
            Terminar sessão
          </Button>
        </section>
      )}
    </div>
  );
}

function AccountForm({
  initialName,
  initialPhone,
  email,
}: {
  initialName: string;
  initialPhone: string;
  email: string;
}) {
  const qc = useQueryClient();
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
      const { data, error } = await supabase.auth.updateUser({
        data: { display_name: name.trim(), phone: phone.trim() },
        ...(password ? { password } : {}),
      });
      if (error) throw error;
      if (data.user) {
        const { error: profileError } = await supabase
          .from("profiles")
          .update({ display_name: name.trim() })
          .eq("id", data.user.id);
        if (profileError) throw profileError;
      }
      await qc.invalidateQueries({ queryKey: ["current-user"] });
      setPassword("");
      toast.success(password ? "Perfil e palavra-passe guardados." : "Perfil guardado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível guardar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="grid gap-4 sm:max-w-xl"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="profile-name">Nome completo</Label>
        <input
          id="profile-name"
          placeholder="O seu nome"
          value={name}
          maxLength={80}
          onChange={(event) => setName(event.target.value)}
          className="melfy-input"
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="profile-email">Email</Label>
        <input
          id="profile-email"
          value={email}
          readOnly
          disabled
          className="melfy-input opacity-70"
        />
        <p className="text-xs leading-relaxed text-muted-foreground">
          Por segurança, o email não pode ser alterado nesta área.
        </p>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="profile-phone">Número de celular</Label>
        <input
          id="profile-phone"
          type="tel"
          inputMode="tel"
          placeholder="+258 8X XXX XXXX"
          value={phone}
          maxLength={24}
          onChange={(event) => setPhone(event.target.value)}
          className="melfy-input"
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="profile-password">Definir ou alterar palavra-passe (opcional)</Label>
        <input
          id="profile-password"
          type="password"
          placeholder="Mínimo de 6 caracteres"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          className="melfy-input"
        />
        <p className="text-xs leading-relaxed text-muted-foreground">
          Se entrou com Google, pode definir uma palavra-passe sem criar outra conta.
        </p>
      </div>
      <button
        type="submit"
        disabled={busy}
        className="melfy-sheet-cta cursor-pointer sm:!w-fit sm:px-7"
      >
        {busy ? "A guardar…" : "Guardar alterações"}
      </button>
    </form>
  );
}
