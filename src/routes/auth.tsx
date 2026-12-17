import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Wallet } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { MelfyBrand } from "@/components/melfy-brand";
import { PLANS } from "@/lib/plans";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { mode: "signin" | "signup"; plan: "pessoal" | "avancado" | undefined } => ({ mode: search["mode"] === "signup" ? "signup" : "signin", plan: search["plan"] === "pessoal" || search["plan"] === "avancado" ? search["plan"] : undefined }),
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Entrar ou criar conta — Melfy" },
      {
        name: "description",
        content: "Aceda à sua conta Melfy para gerir receitas, despesas e empréstimos.",
      },
      { property: "og:title", content: "Entrar ou criar conta — Melfy" },
      {
        property: "og:description",
        content: "Crie a sua conta ou entre no Melfy para organizar as suas finanças.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [mode, setMode] = useState<"signin" | "signup">(search.mode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: search.plan ? "/planos" : "/inicio" });
    });
  }, [navigate, search.plan]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      toast.error("Indique um email válido e uma palavra-passe com pelo menos 6 caracteres.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: name.trim() || email.split("@")[0], requested_plan: "pessoal" },
          },
        });
        if (error) throw error;
        if (!data.session) {
          setCheckEmail(true);
          return;
        }
        navigate({ to: search.plan ? "/planos" : "/inicio" });
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        navigate({ to: "/inicio" });
      }
    } catch (err) {
      const authError = err as { message?: string; code?: string; status?: number };
      const errorMessage = (authError.message || "").toLowerCase();
      const needsConfirmation =
        authError.code === "email_not_confirmed" ||
        errorMessage.includes("email not confirmed") ||
        errorMessage.includes("email_not_confirmed");

      if (mode === "signin" && needsConfirmation) {
        setCheckEmail(true);
        toast.error("Este email ainda não foi confirmado. Pode pedir um novo link abaixo.");
      } else if (mode === "signin" && (
        authError.code === "invalid_credentials" ||
        errorMessage.includes("invalid login credentials")
      )) {
        toast.error("Email ou palavra-passe incorretos. Confirme os dados ou recupere a palavra-passe.");
      } else if (authError.status === 429) {
        toast.error("Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.");
      } else {
        toast.error(authError.message || "Não foi possível continuar. Verifique a ligação e tente novamente.");
      }
    } finally {
      setLoading(false);
    }
  }


  async function handleResendConfirmation() {
    if (!email.trim()) {
      toast.error("Indique o email da conta.");
      return;
    }
    setResending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) throw error;
      toast.success("Pedido de confirmação enviado. Verifique também a pasta Spam/Lixo eletrónico.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível reenviar o email.");
    } finally {
      setResending(false);
    }
  }

  async function handleGoogle() {
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      toast.error("Não foi possível entrar com o Google.");
      return;
    }
    if (result.redirected) return;
    navigate({ to: "/inicio" });
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Link to="/"><MelfyBrand className="text-3xl" /></Link>
          <h1 className="mt-6 text-2xl font-bold">{mode === "signin" ? "Bem-vindo de volta." : "O seu próximo passo."}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Controle as suas entradas, despesas e empréstimos.
          </p>
        </div>
        {search.plan && mode === "signup" && <p className="mb-5 rounded-lg border bg-accent p-3 text-center text-sm">A sua conta começa no plano Free. Depois de criar a conta, poderá subscrever o Avançado através da EscalePay.</p>}

        {checkEmail ? (
          <div className="rounded-xl border bg-card p-6 text-center text-sm">
            <p className="font-medium">Confirme o seu email</p>
            <p className="mt-2 text-muted-foreground">
              A conta associada a <strong>{email}</strong> precisa de confirmação. Se a mensagem não
              chegou, verifique Spam/Lixo eletrónico ou solicite um novo link.
            </p>
            <Button className="mt-4 w-full" onClick={handleResendConfirmation} disabled={resending}>
              {resending ? "A enviar..." : "Reenviar email de confirmação"}
            </Button>
            <Button variant="outline" className="mt-2 w-full" onClick={() => setCheckEmail(false)}>
              Voltar ao login
            </Button>
          </div>
        ) : (
          <div className="rounded-xl border bg-card p-6 shadow-sm">
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <div className="space-y-1.5">
                  <Label htmlFor="name">Nome</Label>
                  <Input
                    id="name"
                    value={name}
                    maxLength={80}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="O seu nome"
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  maxLength={255}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nome@email.com"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Palavra-passe</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {mode === "signin" ? "Entrar" : "Criar conta"}
              </Button>
            </form>

            <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              ou
              <span className="h-px flex-1 bg-border" />
            </div>

            <Button variant="outline" className="w-full" onClick={handleGoogle}>
              Continuar com Google
            </Button>

            <p className="mt-5 text-center text-sm text-muted-foreground">
              {mode === "signin" ? "Ainda não tem conta?" : "Já tem conta?"}{" "}
              <Button variant="link"
                type="button"
                className="font-medium text-primary underline-offset-4 hover:underline"
                onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              >
                {mode === "signin" ? "Criar conta" : "Entrar"}
              </Button>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
