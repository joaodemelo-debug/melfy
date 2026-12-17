import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MelfyBrand } from "@/components/melfy-brand";

export function PublicShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="public-site min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
          <Link to="/" aria-label="Melfy início" className="shrink-0 whitespace-nowrap">
            <MelfyBrand />
          </Link>
          <nav aria-label="Menu principal" className="hidden items-center gap-7 md:flex">
            <Link
              to="/"
              activeProps={{ className: "text-primary" }}
              className="shrink-0 whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline hover:underline-offset-4"
            >
              Início
            </Link>
            <Link
              to="/funcionalidades"
              activeProps={{ className: "text-primary" }}
              className="shrink-0 whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline hover:underline-offset-4"
            >
              Funcionalidades
            </Link>
            <Link
              to="/precos"
              activeProps={{ className: "text-primary" }}
              className="shrink-0 whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline hover:underline-offset-4"
            >
              Planos
            </Link>
            <Link
              to="/auth"
              search={{ mode: "signin", plan: undefined }}
              activeProps={{ className: "text-primary" }}
              className="shrink-0 whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline hover:underline-offset-4"
            >
              Entrar
            </Link>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              asChild
              className="hidden shrink-0 whitespace-nowrap rounded-full bg-[#f4f7f1] px-5 text-sm font-bold text-[#071f11] hover:bg-white sm:inline-flex"
            >
              <Link to="/auth" search={{ mode: "signup", plan: "pessoal" }}>
                Começar grátis <ArrowUpRight className="size-4" />
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label={open ? "Fechar menu" : "Abrir menu"}
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </Button>
          </div>
        </div>
        {open && (
          <nav aria-label="Menu móvel" className="grid gap-2 border-t px-5 py-4 md:hidden">
            {[
              { to: "/", label: "Início" },
              { to: "/funcionalidades", label: "Funcionalidades" },
              { to: "/precos", label: "Planos" },
            ].map((i) => (
              <Button key={i.to} variant="ghost" asChild className="justify-start">
                <Link to={i.to} onClick={() => setOpen(false)}>
                  {i.label}
                </Link>
              </Button>
            ))}
            <Button
              asChild
              className="mt-1 rounded-full bg-[#f4f7f1] font-bold text-[#071f11] hover:bg-white"
            >
              <Link
                to="/auth"
                search={{ mode: "signin", plan: undefined }}
                onClick={() => setOpen(false)}
              >
                Entrar na minha conta
              </Link>
            </Button>
          </nav>
        )}
      </header>
      <main>{children}</main>
      <footer className="border-t border-border/70 bg-background/60">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-5 py-10 sm:flex-row sm:items-center sm:px-8">
          <div>
            <Link to="/" className="inline-block">
              <MelfyBrand />
            </Link>
            <p className="mt-3 text-sm text-muted-foreground">
              Controlo financeiro pessoal em meticais para Moçambique.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
            <Link to="/funcionalidades" className="hover:text-foreground">
              Funcionalidades
            </Link>
            <Link to="/precos" className="hover:text-foreground">
              Planos
            </Link>
            <Link
              to="/auth"
              search={{ mode: "signin", plan: undefined }}
              className="hover:text-foreground"
            >
              Entrar
            </Link>
            <span>© {new Date().getFullYear()} Melfy</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
