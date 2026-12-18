import { describe, expect, it } from "vitest";
import {
  NATIVE_CATEGORIES,
  findMissingNativeCategories,
  partitionAccountsForClear,
  partitionCategoriesForClear,
} from "./native-data";

describe("native-data clear partitioning", () => {
  it("preserves native categories, deletes custom categories, and restores missing native ones", () => {
    const existing = [
      { id: "c1", name: "Alimentação", kind: "expense" },
      { id: "c2", name: "Salário", kind: "income" },
      { id: "c3", name: "Ginásio VIP", kind: "expense" },
      { id: "c4", name: "Alimentação", kind: "expense" },
    ];

    const result = partitionCategoriesForClear(existing);

    expect(result.keepIds).toEqual(["c1", "c2"]);
    expect(result.deleteIds).toEqual(["c3", "c4"]);
    expect(result.missingSeeds).toHaveLength(NATIVE_CATEGORIES.length - 2);
    expect(result.missingSeeds.some((s) => s.name === "Alimentação" && s.kind === "expense")).toBe(
      false,
    );
    expect(result.missingSeeds.some((s) => s.name === "Transporte" && s.kind === "expense")).toBe(
      true,
    );
  });

  it("preserves Carteira principal and marks user-added accounts for deletion", () => {
    const existing = [
      { id: "a1", name: "M-Pesa" },
      { id: "a2", name: "Carteira principal" },
      { id: "a3", name: "Millennium BIM" },
    ];

    const result = partitionAccountsForClear(existing);

    expect(result.nativeAccount?.id).toBe("a2");
    expect(result.deleteIds).toEqual(["a1", "a3"]);
  });

  it("handles missing native account gracefully", () => {
    const result = partitionAccountsForClear([{ id: "a1", name: "M-Pesa" }]);
    expect(result.nativeAccount).toBeNull();
    expect(result.deleteIds).toEqual(["a1"]);
  });

  it("finds missing native categories without flagging custom user categories", () => {
    expect(findMissingNativeCategories([])).toHaveLength(NATIVE_CATEGORIES.length);

    const partial = [
      { name: "alimentação", kind: "expense" },
      { name: "Personalizada", kind: "expense" },
    ];
    const missing = findMissingNativeCategories(partial);
    expect(missing).toHaveLength(NATIVE_CATEGORIES.length - 1);
    expect(missing.some((c) => c.name === "Alimentação" && c.kind === "expense")).toBe(false);
    expect(missing.some((c) => c.name === "Salário" && c.kind === "income")).toBe(true);

    expect(findMissingNativeCategories(NATIVE_CATEGORIES)).toEqual([]);
  });
});
