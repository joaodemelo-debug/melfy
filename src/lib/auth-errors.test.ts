import { describe, expect, it } from "vitest";
import {
  computePostLoginSyncWaitMs,
  formatAuthAccessError,
  formatSkewLabel,
  isJwtIssuedInFutureError,
  readJwtClockDiagnostic,
  runWithJwtClockRetry,
} from "./auth-errors";

function makeFakeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}.sig`;
}

describe("JWT clock-skew detection, post-login sync, and retry", () => {
  it("detects PGRST303 and JWT issued at/in future errors", () => {
    expect(isJwtIssuedInFutureError({ code: "PGRST303", message: "JWT issued at future" })).toBe(
      true,
    );
    expect(isJwtIssuedInFutureError(new Error("JWT issued in future"))).toBe(true);
    expect(isJwtIssuedInFutureError("JWT issued at future")).toBe(true);
    expect(isJwtIssuedInFutureError({ code: "42501", message: "permission denied" })).toBe(false);
    expect(isJwtIssuedInFutureError(null)).toBe(false);
  });

  it("formats a reassuring Portuguese message pointing to PostgREST/server restart", () => {
    const msg = formatAuthAccessError({ code: "PGRST303", message: "JWT issued at future" });
    expect(msg).toMatch(/PGRST303/i);
    expect(msg).toMatch(/NÃO foi cancelado/i);
    expect(msg).toMatch(/Restart project/i);
    expect(msg).toMatch(/14\.18/);
  });

  it("computes post-login sync wait only for small positive skew", () => {
    const token = makeFakeJwt({ iat: 1_766_500_004, exp: 1_766_503_604 });
    const smallSkew = readJwtClockDiagnostic(token, 1_766_500_000, 1_766_500_000_000);
    expect(smallSkew.skewSeconds).toBe(4);
    expect(computePostLoginSyncWaitMs(smallSkew, 12_000)).toBe(5_000);

    const noSkew = readJwtClockDiagnostic(token, 1_766_500_010, 1_766_500_010_000);
    expect(noSkew.skewSeconds).toBe(-6);
    expect(computePostLoginSyncWaitMs(noSkew, 12_000)).toBe(0);

    const hugeSkew = readJwtClockDiagnostic(token, 1_766_499_800, 1_766_499_800_000);
    expect(hugeSkew.skewSeconds).toBe(204);
    expect(computePostLoginSyncWaitMs(hugeSkew, 12_000)).toBe(0);
    expect(formatSkewLabel(hugeSkew.skewSeconds)).toBe("+3 min");
  });

  it("retries and succeeds on transient clock skew", async () => {
    let calls = 0;
    const res = await runWithJwtClockRetry(async () => {
      calls += 1;
      if (calls === 1) {
        return { data: null, error: { code: "PGRST303", message: "JWT issued at future" } };
      }
      return { data: { status: "active" }, error: null };
    }, 0);

    expect(calls).toBe(2);
    expect(res.error).toBeNull();
    expect(res.data).toEqual({ status: "active" });
  });

  it("does not retry non-JWT errors", async () => {
    let calls = 0;
    const res = await runWithJwtClockRetry(async () => {
      calls += 1;
      return { data: null, error: { code: "42501", message: "permission denied" } };
    }, 0);

    expect(calls).toBe(1);
    expect(res.error).toEqual({ code: "42501", message: "permission denied" });
  });
});
