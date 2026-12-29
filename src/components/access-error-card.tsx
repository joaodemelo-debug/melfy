import { useEffect, useState } from "react";
import { RefreshCw, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchSupabaseServerUnix,
  formatAuthAccessError,
  formatClockTimeUtc,
  formatSkewLabel,
  isJwtIssuedInFutureError,
  readJwtClockDiagnostic,
  type JwtClockDiagnostic,
} from "@/lib/auth-errors";

interface AccessErrorCardProps {
  title: string;
  error: unknown;
  onRetry: () => Promise<unknown> | void;
  onSignedOut?: () => void;
  showSignOut?: boolean;
}

export function AccessErrorCard({
  title,
  error,
  onRetry,
  onSignedOut,
  showSignOut = true,
}: AccessErrorCardProps) {
  const isClockSkew = isJwtIssuedInFutureError(error);
  const [retrying, setRetrying] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [diagnostic, setDiagnostic] = useState<JwtClockDiagnostic | null>(null);

  useEffect(() => {
    if (!isClockSkew) {
      setDiagnostic(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      const [{ data }, serverUnix] = await Promise.all([
        supabase.auth.getSession(),
        fetchSupabaseServerUnix(),
      ]);
      if (cancelled) return;
      const diag = readJwtClockDiagnostic(data.session?.access_token, serverUnix);
      setDiagnostic(diag);
    })();
    return () => {
      cancelled = true;
    };
  }, [isClockSkew, error]);

  async function handleRetry() {
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        await supabase.auth.signOut({ scope: "local" });
      }
    } catch {
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    } finally {
      setSigningOut(false);
      onSignedOut?.();
    }
  }

  return (
    <section className="melfy-glass-card mx-auto mt-6 max-w-xl space-y-4 p-6 text-center sm:p-8">
      <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] text-primary">
        <Shield className="size-7" />
      </div>
      <h1 className="text-xl font-bold text-foreground">{title}</h1>
      <p className="mx-auto max-w-md text-sm leading-6 text-muted-foreground">
        {formatAuthAccessError(error)}
      </p>
      {isClockSkew && diagnostic && diagnostic.iatUnix !== null && (
        <div className="mx-auto max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-control)] px-4 py-3 text-left text-xs text-muted-foreground">
          <div className="flex justify-between gap-3">
            <span>Token emitido (iat):</span>
            <span className="font-mono text-foreground">
              {formatClockTimeUtc(diagnostic.iatUnix)}
            </span>
          </div>
          <div className="mt-1 flex justify-between gap-3">
            <span>{diagnostic.serverUnix !== null ? "Relógio da API:" : "Relógio local:"}</span>
            <span className="font-mono text-foreground">
              {formatClockTimeUtc(diagnostic.serverUnix ?? diagnostic.clientUnix)}
            </span>
          </div>
          <div className="mt-1 flex justify-between gap-3 border-t border-[var(--border-hairline)] pt-1">
            <span>Diferença:</span>
            <span className="font-mono font-semibold text-foreground">
              {formatSkewLabel(diagnostic.skewSeconds)}
            </span>
          </div>
        </div>
      )}
      <div className="flex flex-wrap justify-center gap-2 pt-2">
        <Button onClick={() => void handleRetry()} disabled={retrying || signingOut}>
          <RefreshCw className={retrying ? "size-4 animate-spin" : "size-4"} />
          {retrying ? "A verificar…" : "Tentar novamente"}
        </Button>
        {showSignOut && (
          <Button
            variant="outline"
            onClick={() => void handleSignOut()}
            disabled={retrying || signingOut}
          >
            {signingOut ? "A sair…" : "Iniciar sessão de novo"}
          </Button>
        )}
      </div>
    </section>
  );
}
