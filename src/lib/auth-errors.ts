export function isJwtIssuedInFutureError(err: unknown): boolean {
  if (!err) return false;
  const record = typeof err === "object" ? (err as { code?: unknown; message?: unknown }) : null;
  const code = typeof record?.code === "string" ? record.code : "";
  const message =
    typeof err === "string" ? err : typeof record?.message === "string" ? record.message : "";
  const lower = message.toLowerCase();
  return (
    code === "PGRST303" ||
    lower.includes("jwt issued at future") ||
    lower.includes("jwt issued in future") ||
    lower.includes("issued at future") ||
    lower.includes("issued in future")
  );
}

export function formatAuthAccessError(err: unknown): string {
  if (isJwtIssuedInFutureError(err)) {
    return "Erro de sincronização de hora (JWT issued at future): a sessão foi emitida com hora adiantada em relação à base de dados. O seu plano NÃO foi cancelado. Aguarde alguns segundos e clique em «Tentar novamente» (ou ative a data e hora automáticas no dispositivo).";
  }
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === "string" && msg.trim()) return msg;
  }
  return "Não foi possível verificar o acesso à sua conta neste momento.";
}

/**
 * Retries a Supabase query/RPC once after a short delay when PostgREST rejects a token
 * with `PGRST303` / `JWT issued at future` due to brief clock skew between GoTrue and PostgREST.
 */
export async function runWithJwtClockRetry<T extends { error: unknown }>(
  operation: () => PromiseLike<T>,
  delayMs = 1500,
): Promise<T> {
  const first = await operation();
  if (!first.error || !isJwtIssuedInFutureError(first.error)) {
    return first;
  }
  if (delayMs > 0) {
    await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
  }
  return operation();
}
