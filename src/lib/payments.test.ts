import { describe, expect, it } from "vitest";
import { subscriptionReceiptPath } from "./payments";

describe("caminho dos comprovativos de pagamento", () => {
  it("mantém o ficheiro dentro da pasta privada do utilizador", () => {
    expect(
      subscriptionReceiptPath("00000000-0000-4000-8000-000000000001", "comprovativo.pdf"),
    ).toBe("00000000-0000-4000-8000-000000000001/subscriptions/comprovativo.pdf");
  });
});