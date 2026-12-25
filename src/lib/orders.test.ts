import { describe, expect, it } from "vitest";
import {
  ORDER_STAGES,
  allowedNextStatuses,
  canTransitionOrder,
  canViewOrder,
  computeCompanyMetrics,
  computeStageDurations,
  formatDurationMs,
  formatStockVisibility,
  getCalendarDays,
  isOrderDelayed,
  shiftCalendarAnchor,
} from "./orders";

describe("commercial order workflow & RBAC", () => {
  it("defines all 9 operational stages in sequence", () => {
    expect(ORDER_STAGES).toHaveLength(9);
    expect(ORDER_STAGES[0]?.label).toBe("Iniciado");
    expect(ORDER_STAGES[1]?.label).toBe("Pendente de registo no Primavera");
    expect(ORDER_STAGES[2]?.label).toBe("Pendente de aprovação da direção");
    expect(ORDER_STAGES[8]?.label).toBe("Concluído");
  });

  it("enforces role visibility across admin, vendedor, and armazenista", () => {
    const sellerOrder = { seller_id: "seller-1", status: "iniciado" as const };
    const invoicedOrder = { seller_id: "seller-2", status: "faturado" as const };

    expect(canViewOrder("admin", "admin-1", sellerOrder)).toBe(true);
    expect(canViewOrder("vendedor", "seller-1", sellerOrder)).toBe(true);
    expect(canViewOrder("vendedor", "seller-1", invoicedOrder)).toBe(false);
    expect(canViewOrder("armazenista", "wh-1", sellerOrder)).toBe(false);
    expect(canViewOrder("armazenista", "wh-1", invoicedOrder)).toBe(true);
  });

  it("enforces allowed transitions per role", () => {
    expect(
      canTransitionOrder(
        "vendedor",
        "seller-1",
        { seller_id: "seller-1", status: "iniciado" },
        "pendente_primavera",
      ),
    ).toBe(true);
    expect(
      canTransitionOrder(
        "vendedor",
        "seller-1",
        { seller_id: "seller-1", status: "pendente_primavera" },
        "faturado",
      ),
    ).toBe(false);
    expect(
      allowedNextStatuses("armazenista", "wh-1", { seller_id: "s1", status: "faturado" }),
    ).toEqual(["recebido"]);
    expect(
      allowedNextStatuses("armazenista", "wh-1", { seller_id: "s1", status: "recebido" }),
    ).toEqual(["em_preparacao"]);
    expect(
      allowedNextStatuses("armazenista", "wh-1", { seller_id: "s1", status: "em_preparacao" }),
    ).toEqual(["pronto_entrega"]);
    expect(
      canTransitionOrder(
        "armazenista",
        "wh-1",
        { seller_id: "s1", status: "pronto_entrega" },
        "concluido",
      ),
    ).toBe(false);
    expect(
      canTransitionOrder("admin", "a1", { seller_id: "s1", status: "iniciado" }, "faturado"),
    ).toBe(true);
  });

  it("detects delayed orders only when not concluded", () => {
    expect(
      isOrderDelayed(
        { status: "em_preparacao", expected_delivery_date: "2026-12-20" },
        "2026-12-22",
      ),
    ).toBe(true);
    expect(
      isOrderDelayed({ status: "concluido", expected_delivery_date: "2026-12-20" }, "2026-12-22"),
    ).toBe(false);
    expect(
      isOrderDelayed({ status: "faturado", expected_delivery_date: "2026-12-22" }, "2026-12-22"),
    ).toBe(false);
  });
});

describe("timeline durations & stock visibility", () => {
  it("computes duration spent in each stage", () => {
    const start = Date.parse("2026-12-20T08:00:00.000Z");
    const step2 = Date.parse("2026-12-20T10:30:00.000Z");
    const now = Date.parse("2026-12-21T12:30:00.000Z");
    const durations = computeStageDurations(
      [
        { to_status: "iniciado", created_at: new Date(start).toISOString() },
        { to_status: "pendente_primavera", created_at: new Date(step2).toISOString() },
      ],
      now,
    );

    expect(formatDurationMs(durations.get("iniciado") ?? 0)).toBe("2h 30m");
    expect(formatDurationMs(durations.get("pendente_primavera") ?? 0)).toBe("1d 2h");
  });

  it("masks normal stock quantities for sellers", () => {
    expect(
      formatStockVisibility({
        role: "vendedor",
        availability: "disponivel",
        visibleQuantity: null,
      }).label,
    ).toBe("Disponível");
    expect(
      formatStockVisibility({
        role: "vendedor",
        availability: "baixo",
        visibleQuantity: 10,
      }).label,
    ).toBe("Restam apenas 10 unidades");
    expect(
      formatStockVisibility({
        role: "vendedor",
        availability: "indisponivel",
        visibleQuantity: 0,
      }).label,
    ).toBe("Indisponível");
    expect(
      formatStockVisibility({
        role: "admin",
        availability: "disponivel",
        visibleQuantity: 145,
      }).label,
    ).toBe("145 unidades");
  });
});

describe("company commercial metrics & calendar grid", () => {
  it("calculates visit outcomes and conversion rate", () => {
    const metrics = computeCompanyMetrics({
      visits: [
        { visit_date: "2026-12-02", outcome: "bem_sucedida" },
        { visit_date: "2026-12-05", outcome: "bem_sucedida" },
        { visit_date: "2026-12-08", outcome: "sem_sucesso" },
        { visit_date: "2026-12-10", outcome: "adiada" },
        { visit_date: "2026-12-12", outcome: "reagendada" },
        { visit_date: "2026-11-12", outcome: "bem_sucedida" },
      ],
      orders: [
        { created_at: "2026-12-03T10:00:00Z", from_visit_id: "v1", status: "concluido" },
        { created_at: "2026-12-06T10:00:00Z", from_visit_id: "v2", status: "faturado" },
        { created_at: "2026-12-07T10:00:00Z", from_visit_id: null, status: "iniciado" },
      ],
      from: "2026-12-01",
      to: "2026-12-31",
    });

    expect(metrics.totalRealizadas).toBe(3);
    expect(metrics.bemSucedidas).toBe(2);
    expect(metrics.semSucesso).toBe(1);
    expect(metrics.adiadas).toBe(1);
    expect(metrics.reagendadas).toBe(1);
    expect(metrics.encomendasResultantes).toBe(2);
    expect(metrics.taxaConversao).toBe(67);
  });

  it("generates day, week, and month grids accurately", () => {
    expect(getCalendarDays("2026-12-22", "day")).toHaveLength(1);
    expect(getCalendarDays("2026-12-22", "week")).toHaveLength(7);
    const monthGrid = getCalendarDays("2026-12-22", "month");
    expect(monthGrid.length % 7).toBe(0);
    expect(monthGrid.length).toBeGreaterThanOrEqual(28);
    expect(shiftCalendarAnchor("2026-12-22", "week", 1)).toBe("2026-12-29");
  });
});
