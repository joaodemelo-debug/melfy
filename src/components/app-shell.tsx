import { useEffect, useState, type ReactNode } from "react";
import { Link, useChildMatches, useNavigate, useRouterState } from "@tanstack/react-router";
import { ActivationScreen } from "@/components/activation-screen";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  ChevronsLeft,
  ChevronsRight,
  House,
  Landmark,
  LogOut,
  Menu,
  Plus,
  Tags,
  Crown,
  Eye,
  EyeOff,
  Shield,
  Settings,
  Target,
  Moon,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { MovementsProvider, useMovements } from "@/components/movements";
import { cn } from "@/lib/utils";
import { setPrivacy, usePrivacy } from "@/lib/privacy";
import { useIsAdmin, usePlan, useCurrentUser } from "@/lib/data";
import { readSavedTheme, setThemeChoice, type ThemeChoice } from "@/lib/theme";
import { MelfyBrand } from "@/components/melfy-brand";
import { UserAvatar } from "@/components/user-avatar";
import { PWAInstallHeaderButton } from "@/components/pwa-install-button";
import { formatAuthAccessError } from "@/lib/auth-errors";

const NAV_GROUPS = [
  {
    label: "Painel",
    items: [
      { to: "/inicio", label: "Início", icon: House },
      { to: "/movimentacoes", label: "Movimentações", icon: ArrowLeftRight },
      { to: "/orcamento", label: "Orçamento", icon: Target },
      { to: "/relatorios", label: "Relatórios", icon: BarChart3 },
    ],
  },
  {
    label: "Gestão",
    items: [
      { to: "/contas", label: "Contas e Cartões", icon: Landmark },
      { to: "/categorias", label: "Categorias", icon: Tags },
      { to: "/casa", label: "Despesas Fixas", icon: House },
    ],
  },
  {
    label: "Conta",
    items: [
      { to: "/planos", label: "Planos", icon: Crown },
      { to: "/configuracoes", label: "Configurações", icon: Settings },
    ],
  },
] as const;

const COLLAPSE_KEY = "melfy-sidebar-collapsed";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <MovementsProvider>
      <Shell>{children}</Shell>
    </MovementsProvider>
  );
}

const EXEMPT_ROUTE_IDS = new Set([
  "/_authenticated/configuracoes",
  "/_authenticated/configuracoes/$section",
  "/_authenticated/planos",
  "/_authenticated/admin",
]);

function Shell({ children }: { children: ReactNode }) {
  const resolvedPathname = useRouterState({
    select: (s) => s.resolvedLocation?.pathname ?? s.location.pathname,
  });
  const childMatchIsExempt = useChildMatches({
    select: (matches) =>
      matches.length > 0 && matches.every((match) => EXEMPT_ROUTE_IDS.has(match.routeId)),
  });
  const navigate = useNavigate();
  const { hasAccess, isAdmin, isLoading, isError, error, retryAccess } = usePlan();
  const isExemptPath =
    resolvedPathname.startsWith("/configuracoes") ||
    resolvedPathname.startsWith("/planos") ||
    resolvedPathname.startsWith("/admin");
  const accessExempt = childMatchIsExempt && isExemptPath;
  const contentAllowed = hasAccess || isAdmin || accessExempt;
  const showAccessError = isError && !hasAccess && !isAdmin && !accessExempt;
  return (
    <div className="app-shell-root melfy-shell">
      <header className="melfy-topbar">
        <div className="melfy-topbar-inner">
          <Link to="/inicio" className="melfy-top-logo shrink-0">
            <MelfyBrand className="text-xl [&_svg]:size-6" />
          </Link>
          <div className="melfy-top-pill">
            {isAdmin && (
              <Link
                to="/admin"
                aria-label="Administração"
                title="Administração"
                className="melfy-top-pill-btn"
              >
                <Shield className="size-4" />
              </Link>
            )}
            <Link
              to="/configuracoes"
              aria-label="Abrir definições"
              title="Definições"
              className="melfy-top-pill-btn"
            >
              <Settings className="size-4" />
            </Link>
            <PWAInstallHeaderButton />
            <PrivacyToggle />
            <ThemeToggle />
            <Link
              to="/configuracoes/$section"
              params={{ section: "perfil" }}
              aria-label="Perfil e foto"
              title="Perfil e foto"
              className="melfy-top-pill-btn !px-1"
            >
              <UserAvatar className="size-7 border border-[var(--border-hairline)]" />
            </Link>
          </div>
        </div>
      </header>
      <main className="app-main melfy-container">
        {isLoading ? (
          <div className="melfy-glass-card p-8 text-center text-sm text-muted-foreground">
            A verificar os acessos da sua conta…
          </div>
        ) : showAccessError ? (
          <section className="melfy-glass-card mx-auto mt-6 max-w-xl space-y-4 p-6 text-center sm:p-8">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] text-primary">
              <Shield className="size-7" />
            </div>
            <h1 className="text-xl font-bold text-foreground">
              Não foi possível verificar o seu acesso
            </h1>
            <p className="mx-auto max-w-md text-sm leading-6 text-muted-foreground">
              {formatAuthAccessError(error)}
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <Button onClick={() => void retryAccess()}>Tentar novamente</Button>
              <Button
                variant="outline"
                onClick={async () => {
                  await supabase.auth.signOut();
                  navigate({ to: "/auth", search: { mode: "signin", plan: undefined } });
                }}
              >
                Iniciar sessão de novo
              </Button>
            </div>
          </section>
        ) : contentAllowed ? (
          children
        ) : (
          <ActivationScreen />
        )}
      </main>
      <MobileNav />
    </div>
  );
}

function Brand({ collapsed }: { collapsed: boolean }) {
  if (collapsed) {
    return (
      <div className="flex items-center justify-center py-7">
        <Link to="/inicio" aria-label="Melfy">
          <svg className="size-8 text-primary" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path
              d="M4 25V12L11 6L16 15L21 6L28 12V25"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </Link>
      </div>
    );
  }
  return (
    <div className="relative z-10 flex shrink-0 items-center gap-3 bg-sidebar px-5 py-7 [isolation:isolate]">
      <div className="min-w-0 leading-tight">
        <Link to="/inicio" className="block whitespace-nowrap">
          <MelfyBrand />
        </Link>
        <p className="mt-2 text-xs text-muted-foreground">O seu dinheiro, com clareza.</p>
      </div>
    </div>
  );
}

function NavList({
  collapsed,
  mobile = false,
  onNavigate,
}: {
  collapsed: boolean;
  mobile?: boolean;
  onNavigate: () => void;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: isAdmin } = useIsAdmin();
  const { hasAccess, isAdmin: planAdmin } = usePlan();
  const available =
    hasAccess || isAdmin || planAdmin
      ? NAV_GROUPS
      : NAV_GROUPS.map((group) => ({
          ...group,
          items: group.items.filter(
            (item) => item.to === "/planos" || item.to === "/configuracoes",
          ),
        }));
  const visible = available
    .map((group) => ({
      ...group,
      items: mobile
        ? group.label === "Painel"
          ? group.items.filter((item) => item.to === "/relatorios")
          : group.label === "Gestão"
            ? group.items.filter((item) => item.to !== "/contas")
            : group.items
        : group.items,
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 pb-4 pt-3">
      {visible.map((group) => (
        <section key={group.label} className="space-y-1">
          {!collapsed && (
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              {group.label}
            </p>
          )}
          <nav className="grid gap-1">
            {group.items.map((item) => {
              const active = pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                    active
                      ? "bg-accent font-semibold text-accent-foreground"
                      : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                    collapsed && "justify-center px-0",
                  )}
                >
                  <item.icon className="size-[18px] shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </section>
      ))}
      {isAdmin && (
        <Link
          to="/admin"
          onClick={onNavigate}
          aria-current={pathname.startsWith("/admin") ? "page" : undefined}
          title={collapsed ? "Administração" : undefined}
          className={cn(
            "flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium",
            pathname.startsWith("/admin")
              ? "bg-accent text-accent-foreground"
              : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
            collapsed && "justify-center px-0",
          )}
        >
          <Shield className="size-[18px]" />
          {!collapsed && "Administração"}
        </Link>
      )}
    </div>
  );
}

function MobileNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { openTransaction } = useMovements();
  const { hasAccess, isAdmin, isLoading } = usePlan();
  if (isLoading || (!hasAccess && !isAdmin)) return null;

  const homeActive = pathname.startsWith("/inicio");
  const accountsActive = pathname.startsWith("/contas");

  return (
    <nav aria-label="Navegação principal" className="melfy-dynamic-island">
      <Link
        to="/inicio"
        aria-current={homeActive ? "page" : undefined}
        data-active={homeActive ? "true" : undefined}
        className="melfy-island-tab"
      >
        <House className="size-[18px]" />
        <span>Início</span>
      </Link>
      <button
        type="button"
        aria-label="Nova movimentação"
        title="Nova movimentação"
        onClick={() => openTransaction("expense")}
        className="melfy-island-center-btn cursor-pointer"
      >
        <Plus className="size-6" />
        <span className="sr-only">Adicionar movimentação</span>
      </button>
      <Link
        to="/contas"
        aria-current={accountsActive ? "page" : undefined}
        data-active={accountsActive ? "true" : undefined}
        className="melfy-island-tab"
      >
        <Landmark className="size-[18px]" />
        <span>Contas</span>
      </Link>
    </nav>
  );
}

function Footer({ collapsed }: { collapsed: boolean }) {
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const hidden = usePrivacy();

  const metadata = user?.user_metadata ?? {};
  const name = ((metadata["display_name"] as string | undefined) ??
    (metadata["full_name"] as string | undefined) ??
    user?.email?.split("@")[0] ??
    "") as string;
  const email = user?.email ?? "";
  const initial = (name || email || "?").trim().charAt(0).toUpperCase();

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/auth", search: { mode: "signin", plan: undefined } });
  }

  return (
    <div
      className={cn(
        "border-t border-sidebar-border p-3",
        collapsed && "flex flex-col items-center gap-2",
      )}
    >
      {!collapsed ? (
        <>
          <div className="flex items-center gap-3 rounded-2xl border border-sidebar-border bg-background/60 p-2.5">
            <UserAvatar
              className="size-9"
              fallbackClassName="bg-accent text-sm text-accent-foreground"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold">{name || "Utilizador"}</p>
              <p className="truncate text-[10px] text-muted-foreground">{email}</p>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-1">
            <PrivacyToggle wide={false} />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Terminar sessão"
              title="Terminar sessão"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={signOut}
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </>
      ) : (
        <>
          <span title={name || email}>
            <UserAvatar
              className="size-9"
              fallbackClassName="bg-accent text-sm text-accent-foreground"
            />
          </span>
          <PrivacyToggle />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Terminar sessão"
            title="Terminar sessão"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={signOut}
          >
            <LogOut className="size-4" />
          </Button>
        </>
      )}
      {!collapsed && hidden && (
        <p className="pt-1 text-center text-[10px] text-muted-foreground">Saldos ocultos</p>
      )}
    </div>
  );
}

export function ThemeToggle() {
  const [theme, setThemeState] = useState<ThemeChoice>("dark");

  useEffect(() => {
    setThemeState(readSavedTheme());
  }, []);

  function toggle() {
    const next: ThemeChoice = theme === "dark" ? "light" : "dark";
    setThemeState(next);
    setThemeChoice(next);
  }

  return (
    <button
      type="button"
      aria-label={theme === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro"}
      title={theme === "dark" ? "Tema claro" : "Tema escuro"}
      onClick={toggle}
      className="melfy-top-pill-btn cursor-pointer"
    >
      {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}

function PrivacyToggle({ wide = false }: { wide?: boolean }) {
  const hidden = usePrivacy();
  if (wide) {
    return (
      <Button
        variant="ghost"
        size="default"
        aria-label={hidden ? "Mostrar saldos" : "Ocultar saldos"}
        title={hidden ? "Mostrar saldos" : "Ocultar saldos"}
        className="w-full justify-start gap-3 text-muted-foreground"
        onClick={() => setPrivacy(!hidden)}
      >
        {hidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
        {hidden ? "Mostrar saldos" : "Ocultar saldos"}
      </Button>
    );
  }
  return (
    <button
      type="button"
      aria-label={hidden ? "Mostrar saldos" : "Ocultar saldos"}
      title={hidden ? "Mostrar saldos" : "Ocultar saldos"}
      className="melfy-top-pill-btn cursor-pointer"
      onClick={() => setPrivacy(!hidden)}
    >
      {hidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
    </button>
  );
}

export function QuickAdd({
  compact = false,
  floating = false,
}: {
  compact?: boolean;
  floating?: boolean;
}) {
  const { openTransaction } = useMovements();
  const { hasAccess, isAdmin, isLoading } = usePlan();
  if (isLoading || (!hasAccess && !isAdmin)) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label="Nova movimentação"
          className={
            floating
              ? "melfy-fab size-14 rounded-full shadow-xl"
              : compact
                ? "gap-1.5"
                : "w-full gap-2"
          }
          size={floating ? "icon" : compact ? "sm" : "default"}
        >
          <Plus className={floating ? "size-6" : "size-4"} />
          {floating ? (
            <span className="sr-only">Nova movimentação</span>
          ) : compact ? (
            "Novo"
          ) : (
            "Nova movimentação"
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={compact || floating ? "end" : "start"}
        side={floating ? "top" : "bottom"}
        className="w-52"
      >
        <DropdownMenuItem onSelect={() => openTransaction("expense")}>
          <ArrowDownLeft className="size-4" /> Nova despesa
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openTransaction("income")}>
          <ArrowUpRight className="size-4" /> Nova receita
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openTransaction("transfer")}>
          <ArrowLeftRight className="size-4" /> Nova transferência
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AccessBlocked() {
  const navigate = useNavigate();
  const { subscription } = usePlan();
  const suspended = subscription?.status === "suspended";
  const expired =
    !!subscription?.expires_at &&
    subscription.expires_at.slice(0, 10) < new Date().toISOString().slice(0, 10);
  const title = suspended
    ? "Acesso suspenso"
    : expired
      ? "O prazo de acesso terminou"
      : "A sua conta aguarda autorização";
  const description = suspended
    ? "O administrador suspendeu temporariamente o acesso às funcionalidades do Melfy."
    : expired
      ? "O período autorizado terminou. Contacte o administrador para renovar o acesso."
      : "A sua conta foi criada, mas as funcionalidades só ficam disponíveis depois de o administrador conceder acesso.";
  return (
    <section className="mx-auto mt-8 max-w-xl rounded-2xl border bg-card p-6 text-center sm:p-9">
      <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted">
        <Shield className="size-7" />
      </div>
      <h1 className="mt-4 text-xl font-bold">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">{description}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button onClick={() => navigate({ to: "/configuracoes" })} variant="outline">
          Ver estado da conta
        </Button>
        <Button onClick={() => navigate({ to: "/planos" })}>Ver planos</Button>
      </div>
    </section>
  );
}
