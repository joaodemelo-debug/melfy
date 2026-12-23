import { describe, expect, it } from "vitest";
import {
  formatAuthAccessError,
  isJwtIssuedInFutureError,
  runWithJwtClockRetry,
} from "./auth-errors";

describe("JWT clock-skew detection and retry", () => {
  it("detects PGRST303 and JWT issued at/in future errors", () => {
    expect(isJwtIssuedInFutureError({ code: "PGRST303", message: "JWT issued at future" })).toBe(
      true,
    );
    expect(isJwtIssuedInFutureError(new Error("JWT issued in future"))).toBe(true);
    expect(isJwtIssuedInFutureError("JWT issued at future")).toBe(true);
    expect(isJwtIssuedInFutureError({ code: "42501", message: "permission denied" })).toBe(false);
    expect(isJwtIssuedInFutureError(null)).toBe(false);
  });

  it("formats a reassuring Portuguese message clarifying the plan was not cancelled", () => {
    const msg = formatAuthAccessError({ code: "PGRST303", message: "JWT issued at future" });
    expect(msg).toMatch(/JWT issued at future/i);
    expect(msg).toMatch(/NÃO foi cancelado/i);
  });

  it("retries once and succeeds on transient clock skew", async () => {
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
