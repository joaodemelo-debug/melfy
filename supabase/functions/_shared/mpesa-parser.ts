export type MpesaOperation = "purchase" | "received" | "sent" | "withdrawal" | "deposit";

export type ParsedMpesaMessage = {
  provider: "mpesa";
  operation: MpesaOperation;
  amount: number;
  fee: number | null;
  balance: number | null;
  reference: string | null;
  occurredAt: string | null;
  phone: string | null;
  counterparty: string | null;
  agent: string | null;
  description: string | null;
};

const OPERATION_PATTERNS: Array<[MpesaOperation, RegExp]> = [
  ["purchase", /\b(compraste|compra efetuada|pagamento efetuado|pagaste)\b/i],
  ["received", /\b(recebeste|recebeu|transfer[eê]ncia recebida|valor recebido)\b/i],
  ["sent", /\b(transferiste|enviaste|transfer[eê]ncia enviada)\b/i],
  ["withdrawal", /\b(levantaste|levantamento efetuado|levantamento)\b/i],
  ["deposit", /\b(depositaste|dep[oó]sito efetuado|dep[oó]sito)\b/i],
];

function parseAmount(value: string): number | null {
  let normalized = value.replace(/\s/g, "").replace(/[^\d,.-]/g, "");
  if (!normalized || !/\d/.test(normalized)) return null;
  const comma = normalized.lastIndexOf(",");
  const dot = normalized.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    const decimal = comma > dot ? "," : ".";
    normalized = normalized.replace(decimal === "," ? /\./g : /,/g, "").replace(decimal, ".");
  } else if (comma >= 0) {
    const decimals = normalized.length - comma - 1;
    normalized = decimals > 0 && decimals <= 2
      ? normalized.replace(/\./g, "").replace(",", ".")
      : normalized.replace(/,/g, "");
  } else if (dot >= 0) {
    const decimals = normalized.length - dot - 1;
    if (decimals === 3) normalized = normalized.replace(/\./g, "");
  }
  const amount = Number(normalized);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function labeledAmount(text: string, labels: string[]): number | null {
  for (const label of labels) {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = text.match(new RegExp(`(?:${escaped})\\s*[:=-]?\\s*(\\d[\\d\\s.,]*)\\s*(?:MT|MZN)?`, "i"));
    if (match) {
      const value = parseAmount(match[1]);
      if (value !== null) return value;
    }
  }
  return null;
}

function extractDate(text: string): string | null {
  const match = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  let year = Number(match[3]);
  if (year < 100) year += 2000;
  const hour = Number(match[4] ?? 0);
  const minute = Number(match[5] ?? 0);
  const second = Number(match[6] ?? 0);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59) return null;
  const pad = (value: number) => String(value).padStart(2, "0");
  // SMS timestamps are interpreted as Mozambique local time (UTC+02:00).
  return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:${pad(second)}+02:00`;
}

export function parseMpesaSms(raw: string): ParsedMpesaMessage | null {
  const text = raw.replace(/\r/g, " ").replace(/\s+/g, " ").trim();
  if (!text || text.length > 5000) return null;

  const detected = OPERATION_PATTERNS.find(([, pattern]) => pattern.test(text));
  if (!detected) return null;
  const [operation] = detected;

  const amount = labeledAmount(text, ["valor", "montante", "quantia"]) ??
    (() => {
      const keyword = OPERATION_PATTERNS.find(([op]) => op === operation)?.[1];
      const index = keyword ? text.search(keyword) : -1;
      const nearby = index >= 0 ? text.slice(index, index + 160) : text;
      const match = nearby.match(/(\d[\d\s.,]*)\s*(?:MT|MZN)\b/i);
      return match ? parseAmount(match[1]) : null;
    })();

  if (amount === null || amount <= 0) return null;

  const fee = labeledAmount(text, ["taxa", "comissão", "comissao"]);
  const balance = labeledAmount(text, ["novo saldo", "saldo"]);
  const refMatch = text.match(/(?:refer[eê]ncia|ref(?:er[eê]ncia)?|c[oó]digo da transa[cç][aã]o|transa[cç][aã]o)\s*[:#-]?\s*([A-Z0-9-]{5,})/i);
  const phoneMatch = text.match(/(?:\+?258\s*)?8[2-7]\d{7}\b/);
  const nameMatch = text.match(/(?:de|para|destinat[aá]rio|remetente)\s+([\p{L}][\p{L} .'-]{1,50}?)(?=\s+(?:no|em|valor|montante|refer[eê]ncia|ref|saldo|taxa)\b|[,.;]|$)/iu);
  const agentMatch = text.match(/(?:agente|agent)\s*[:=-]?\s*([\p{L}0-9 .'-]{2,60})/iu);
  const descriptionMatch = text.match(/(?:compra|pagamento)\s+(?:de|em)\s+(.+?)(?=\s+(?:valor|saldo|taxa|refer[eê]ncia|ref)\b|[,.;]|$)/i);

  return {
    provider: "mpesa",
    operation,
    amount,
    fee,
    balance,
    reference: refMatch?.[1]?.toUpperCase() ?? null,
    occurredAt: extractDate(text),
    phone: phoneMatch?.[0]?.replace(/\s/g, "") ?? null,
    counterparty: nameMatch?.[1]?.trim() ?? null,
    agent: agentMatch?.[1]?.trim() ?? null,
    description: descriptionMatch?.[1]?.trim() ?? null,
  };
}
