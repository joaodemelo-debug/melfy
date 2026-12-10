import { parseMpesaSms } from "./mpesa-parser.ts";

Deno.test("reconhece compra M-Pesa e extrai taxa, referência, data e saldo", () => {
  const parsed = parseMpesaSms("Compraste 350,00 MT em Loja ABC. Taxa: 0,00 MT. Referência: ABC12345. 10/12/2026 14:30. Saldo: 1.250,00 MT.");
  if (!parsed) throw new Error("Mensagem não reconhecida");
  if (parsed.operation !== "purchase" || parsed.amount !== 350 || parsed.reference !== "ABC12345") throw new Error("Dados principais incorretos");
  if (parsed.fee !== null || parsed.balance !== 1250 || parsed.occurredAt !== "2026-12-10T14:30:00.000Z") throw new Error("Metadados incorretos");
});

Deno.test("reconhece recebimento sem inventar remetente", () => {
  const parsed = parseMpesaSms("Recebeste 2.500,00 MT. Referência: REC12345. 09/12/2026 08:15. Saldo: 3.000,00 MT.");
  if (!parsed || parsed.operation !== "received" || parsed.amount !== 2500 || parsed.counterparty !== null) throw new Error("Recebimento incorreto");
});

Deno.test("reconhece transferência enviada e telefone", () => {
  const parsed = parseMpesaSms("Transferiste 1.000,00 MT para 841234567. Taxa: 10,00 MT. Ref: TRF12345. 08/12/2026 10:00. Saldo: 500,00 MT.");
  if (!parsed || parsed.operation !== "sent" || parsed.amount !== 1000 || parsed.fee !== 10 || parsed.phone !== "841234567") throw new Error("Transferência incorreta");
});

Deno.test("reconhece levantamento e depósito como operações distintas", () => {
  const withdrawal = parseMpesaSms("Levantaste 500,00 MT no agente 12345. Taxa: 5,00 MT. Referência: LVT12345. 07/12/2026 11:00. Saldo: 100,00 MT.");
  const deposit = parseMpesaSms("Depositaste 700,00 MT no agente 98765. Referência: DEP12345. 07/12/2026 12:00. Saldo: 800,00 MT.");
  if (!withdrawal || withdrawal.operation !== "withdrawal" || withdrawal.amount !== 500) throw new Error("Levantamento incorreto");
  if (!deposit || deposit.operation !== "deposit" || deposit.amount !== 700) throw new Error("Depósito incorreto");
});

Deno.test("não reconhece mensagens sem operação financeira ou sem valor", () => {
  if (parseMpesaSms("Bem-vindo ao serviço M-Pesa.")) throw new Error("Mensagem genérica não deve ser reconhecida");
  if (parseMpesaSms("Recebeste uma transferência. Referência: ABC12345. 07/12/2026 12:00.")) throw new Error("Mensagem sem valor não deve ser reconhecida");
});
