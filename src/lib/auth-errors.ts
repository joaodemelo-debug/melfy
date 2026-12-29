export interface JwtClockDiagnostic {
  iatUnix: number | null;
  expUnix: number | null;
  clientUnix: number;
  serverUnix: number | null;
  /** Positive means token iat is ahead of the reference clock (DB server when known, else device). */
  skewSeconds: number | null;
}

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
    return "O servidor de autenticação e o serviço de base de dados estão com um desfasamento de relógio (PGRST303 / JWT issued at future). O seu plano NÃO foi cancelado e isto não significa que exista um problema no seu dispositivo. O Melfy vai tentar novamente automaticamente. Se continuar, o administrador do projecto deve reiniciar o projecto no Supabase / Lovable Cloud (Settings → General → Restart project) ou actualizar o PostgREST para 14.18+.";
  }
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === "string" && msg.trim()) return msg;
  }
  return "Não foi possível verificar o acesso à sua conta neste momento.";
}

function decodeBase64Url(segment: string): string | null {
  try {
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
    if (typeof atob === "function") return atob(padded);
    return null;
  } catch {
    return null;
  }
}

/**
 * Read-only diagnostic decode of JWT `iat`/`exp` timestamps.
 * Never used for authorization — only to wait out brief post-login clock skew
 * and display diagnostic details to the user/admin.
 */
export function readJwtClockDiagnostic(
  accessToken: string | null | undefined,
  serverUnix: number | null = null,
  nowMs: number = Date.now(),
): JwtClockDiagnostic {
  const clientUnix = Math.floor(nowMs / 1000);
  if (!accessToken) {
    return { iatUnix: null, expUnix: null, clientUnix, serverUnix, skewSeconds: null };
  }
  const parts = accessToken.split(".");
  if (parts.length !== 3 || !parts[1]) {
    return { iatUnix: null, expUnix: null, clientUnix, serverUnix, skewSeconds: null };
  }
  const decoded = decodeBase64Url(parts[1]);
  if (!decoded) {
    return { iatUnix: null, expUnix: null, clientUnix, serverUnix, skewSeconds: null };
  }
  try {
    const payload = JSON.parse(decoded) as { iat?: unknown; exp?: unknown };
    const iatUnix =
      typeof payload.iat === "number" && Number.isFinite(payload.iat) ? payload.iat : null;
    const expUnix =
      typeof payload.exp === "number" && Number.isFinite(payload.exp) ? payload.exp : null;
    const refUnix = serverUnix ?? clientUnix;
    const skewSeconds = iatUnix !== null ? Math.round(iatUnix - refUnix) : null;
    return { iatUnix, expUnix, clientUnix, serverUnix, skewSeconds };
  } catch {
    return { iatUnix: null, expUnix: null, clientUnix, serverUnix, skewSeconds: null };
  }
}

export function formatClockTimeUtc(unixSeconds: number | null): string {
  if (unixSeconds === null || !Number.isFinite(unixSeconds)) return "indisponível";
  return new Date(unixSeconds * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export function formatSkewLabel(skewSeconds: number | null): string {
  if (skewSeconds === null) return "indisponível";
  if (skewSeconds === 0) return "0 s";
  const sign = skewSeconds > 0 ? "+" : "-";
  const abs = Math.abs(skewSeconds);
  if (abs < 120) return `${sign}${abs} s`;
  const mins = Math.round(abs / 60);
  if (mins < 120) return `${sign}${mins} min`;
  const hours = (abs / 3600).toFixed(1);
  return `${sign}${hours} h`;
}

/**
 * Best-effort check of the Supabase HTTP `Date` header so post-login sync and diagnostics
 * compare the token `iat` directly against the backend clock rather than only the device clock.
 */
export async function fetchSupabaseServerUnix(): Promise<number | null> {
  if (typeof window === "undefined") return null;
  const baseUrl = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
  const apiKey = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined;
  if (!baseUrl || !apiKey) return null;
  try {
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/rest/v1/`, {
      method: "GET",
      headers: { apikey: apiKey },
    });
    const dateHeader = res.headers.get("date");
    if (!dateHeader) return null;
    const parsed = Date.parse(dateHeader);
    return Number.isFinite(parsed) ? Math.floor(parsed / 1000) : null;
  } catch {
    return null;
  }
}

/**
 * Calculates how many milliseconds to wait before firing PostgREST dashboard queries
 * right after login so a slightly-future JWT `iat` ages past the server clock.
 * Returns `0` when there is no skew, or when skew exceeds `maxWaitMs` (avoiding hanging logins).
 */
export function computePostLoginSyncWaitMs(
  diagnostic: JwtClockDiagnostic,
  maxWaitMs = 12_000,
): number {
  if (diagnostic.skewSeconds === null || diagnostic.skewSeconds <= 0) return 0;
  // Add a 1-second safety buffer so PostgREST sees `iat < now` strictly.
  const neededMs = (diagnostic.skewSeconds + 1) * 1000;
  if (neededMs > maxWaitMs) return 0;
  return neededMs;
}

/**
 * Runs immediately after login (in the authenticated route gate) before mounting the dashboard.
 * Overhead is minimal when clocks agree; when Auth is a few seconds ahead of PostgREST,
 * it waits calmly so all initial dashboard queries succeed on the very first attempt.
 */
export async function waitForPostLoginJwtSync(
  accessToken: string | null | undefined,
  maxWaitMs = 12_000,
): Promise<JwtClockDiagnostic | null> {
  if (!accessToken) return null;
  const quickDiag = readJwtClockDiagnostic(accessToken);
  if (quickDiag.iatUnix === null) return quickDiag;

  const serverUnix = await fetchSupabaseServerUnix();
  const diag = serverUnix !== null ? readJwtClockDiagnostic(accessToken, serverUnix) : quickDiag;
  const waitMs = computePostLoginSyncWaitMs(diag, maxWaitMs);
  if (waitMs > 0) {
    await new Promise<void>((resolve) => setTimeout(resolve, waitMs));
  }
  return diag;
}

/**
 * Retries a Supabase query/RPC with progressive backoff when PostgREST rejects a token
 * with `PGRST303` / `JWT issued at future` due to brief clock skew between Auth and PostgREST.
 * Intentionally does NOT mint a newer JWT because a newer `iat` makes server clock skew worse.
 */
export async function runWithJwtClockRetry<T extends { error: unknown }>(
  operation: () => PromiseLike<T>,
  delayMs = 2000,
): Promise<T> {
  // A transient Auth/PostgREST clock mismatch can last longer than a few seconds.
  // Retry for a bounded period (41s total) without refreshing the JWT: minting a
  // newer token while Auth's clock is ahead can make the mismatch worse.
  const delays = delayMs > 0
    ? [delayMs, delayMs * 2, delayMs * 4, delayMs * 6, delayMs * 7.5]
    : [0];
  let result = await operation();
  for (const wait of delays) {
    if (!result.error || !isJwtIssuedInFutureError(result.error)) {
      return result;
    }
    if (wait > 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, wait));
    }
    result = await operation();
  }
  return result;
}
