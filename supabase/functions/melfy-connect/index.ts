import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { parseMpesaSms } from "../_shared/mpesa-parser.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function encryptMessage(plainText: string): Promise<string> {
  const encodedKey = Deno.env.get("MELFY_CONNECT_ENCRYPTION_KEY");
  if (!encodedKey) throw new Error("MELFY_CONNECT_ENCRYPTION_KEY não configurada.");
  const keyBytes = decodeBase64(encodedKey);
  if (keyBytes.length !== 32) throw new Error("MELFY_CONNECT_ENCRYPTION_KEY deve conter 32 bytes em Base64.");
  const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plainText));
  return "v1." + toBase64Url(iv) + "." + toBase64Url(new Uint8Array(ciphertext));
}

function getBearer(request: Request): string | null {
  const value = request.headers.get("Authorization") ?? "";
  return value.startsWith("Bearer ") ? value.slice(7).trim() : null;
}

function normalizeDate(iso: string): string {
  return iso.slice(0, 10);
}

function transactionDescription(parsed: NonNullable<ReturnType<typeof parseMpesaSms>>): string {
  if (parsed.operation === "purchase") return parsed.description ? "Compra: " + parsed.description : "Compra M-Pesa";
  if (parsed.operation === "received") return parsed.counterparty ? "Recebido de " + parsed.counterparty : "Valor recebido via M-Pesa";
  if (parsed.operation === "sent") return parsed.counterparty ? "Transferência para " + parsed.counterparty : "Transferência enviada via M-Pesa";
  if (parsed.operation === "withdrawal") return parsed.agent ? "Levantamento — " + parsed.agent : "Levantamento M-Pesa";
  return parsed.agent ? "Depósito — " + parsed.agent : "Depósito M-Pesa";
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !serviceRoleKey || !anonKey) return json({ error: "Configuração do servidor incompleta." }, 500);

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const authClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return json({ error: "JSON inválido." }, 400);
  }

  if (body.action === "revoke") {
    const jwt = getBearer(request);
    const deviceId = typeof body.device_id === "string" ? body.device_id : "";
    if (!jwt || !deviceId) return json({ error: "Sessão e dispositivo são obrigatórios." }, 400);
    const { data: authData, error: authError } = await authClient.auth.getUser(jwt);
    if (authError || !authData.user) return json({ error: "Sessão inválida ou expirada." }, 401);
    const { error } = await admin.from("melfy_connect_devices")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", deviceId)
      .eq("user_id", authData.user.id);
    if (error) return json({ error: "Não foi possível desassociar o dispositivo." }, 500);
    return json({ revoked: true });
  }

  if (body.action === "register") {
    const jwt = getBearer(request);
    if (!jwt) return json({ error: "Sessão Melfy necessária para associar o dispositivo." }, 401);
    const { data: authData, error: authError } = await authClient.auth.getUser(jwt);
    if (authError || !authData.user) return json({ error: "Sessão inválida ou expirada." }, 401);

    const deviceName = typeof body.device_name === "string" ? body.device_name.trim().slice(0, 80) : "";
    const platform = body.platform;
    if (!deviceName || !["android", "ios", "other"].includes(String(platform))) {
      return json({ error: "Nome e plataforma do dispositivo são obrigatórios." }, 400);
    }

    const secret = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
    const tokenHash = await sha256(secret);
    const { data: device, error } = await admin.from("melfy_connect_devices").insert({
      user_id: authData.user.id,
      device_name: deviceName,
      platform,
      token_hash: tokenHash,
    }).select("id, device_name, platform, created_at").single();
    if (error) return json({ error: "Não foi possível associar o dispositivo." }, 500);

    // The raw token is returned once only. The database stores its SHA-256 hash.
    return json({ device, device_token: secret });
  }

  const deviceToken = getBearer(request);
  if (!deviceToken || deviceToken.length < 32) return json({ error: "Token do dispositivo inválido." }, 401);
  const tokenHash = await sha256(deviceToken);
  const { data: device, error: deviceError } = await admin
    .from("melfy_connect_devices")
    .select("id, user_id, revoked_at")
    .eq("token_hash", tokenHash)
    .is("revoked_at", null)
    .maybeSingle();
  if (deviceError || !device) return json({ error: "Dispositivo não associado ou revogado." }, 401);

  if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 50) {
    return json({ error: "Envie entre 1 e 50 mensagens por sincronização." }, 400);
  }

  const { data: sync, error: syncError } = await admin.from("melfy_connect_syncs")
    .insert({ user_id: device.user_id, device_id: device.id, received_count: body.messages.length })
    .select("id").single();
  if (syncError || !sync) return json({ error: "Não foi possível iniciar a sincronização." }, 500);

  const { data: accounts, error: accountsError } = await admin.from("accounts")
    .select("id, name, type, institution")
    .eq("user_id", device.user_id);
  if (accountsError) return json({ error: "Não foi possível consultar as contas." }, 500);

  const mpesaAccounts = (accounts ?? []).filter((a) =>
    String(a.institution ?? "").toLowerCase().includes("mpesa") ||
    String(a.type ?? "").toLowerCase() === "mpesa" ||
    String(a.name ?? "").toLowerCase().includes("mpesa") ||
    String(a.name ?? "").toLowerCase().includes("m-pesa")
  );
  const cashAccounts = (accounts ?? []).filter((a) =>
    String(a.type ?? "").toLowerCase() === "dinheiro" ||
    String(a.institution ?? "").toLowerCase() === "cash"
  );
  let processed = 0;
  let ignored = 0;
  let failed = 0;
  let pending = 0;

  for (const item of body.messages) {
    const raw = typeof item?.body === "string" ? item.body.trim() : "";
    const sender = typeof item?.sender === "string" ? item.sender.trim() : "";
    if (!raw || raw.length > 5000 || (sender && !/m.?pesa/i.test(sender))) {
      ignored++;
      continue;
    }

    const messageHash = await sha256(raw.replace(/\s+/g, " ").trim());
    const parsed = parseMpesaSms(raw);
    const reference = parsed?.reference ?? null;
    const { data: existingHash } = await admin.from("melfy_connect_messages").select("id")
      .eq("user_id", device.user_id).eq("provider", "mpesa").eq("message_hash", messageHash).maybeSingle();
    const { data: existingReference } = reference
      ? await admin.from("melfy_connect_messages").select("id").eq("user_id", device.user_id)
          .eq("provider", "mpesa").eq("reference", reference).maybeSingle()
      : { data: null };
    if (existingHash || existingReference) {
      ignored++;
      continue;
    }

    let encrypted: string;
    try {
      encrypted = await encryptMessage(raw);
    } catch (error) {
      failed++;
      console.error("Melfy Connect encryption error:", error);
      continue;
    }

    const occurredAt = parsed?.occurredAt ?? null;
    const ready = !!parsed && !!parsed.reference && !!occurredAt &&
      (parsed.operation === "withdrawal" || parsed.operation === "deposit"
        ? mpesaAccounts.length === 1 && cashAccounts.length === 1
        : mpesaAccounts.length === 1);

    const { data: messageRow, error: messageError } = await admin.from("melfy_connect_messages").insert({
      user_id: device.user_id,
      device_id: device.id,
      sync_id: sync.id,
      provider: "mpesa",
      message_hash: messageHash,
      reference,
      encrypted_raw_message: encrypted,
      parsed_payload: parsed,
      status: ready ? "pending" : "pending",
      occurred_at: occurredAt,
      error_message: !parsed ? "Mensagem não reconhecida ou valor ausente." :
        !parsed.reference ? "Referência da transação não identificada." :
        !occurredAt ? "Data e hora originais não identificadas." :
        mpesaAccounts.length !== 1 ? "É necessário existir exatamente uma conta M-Pesa associada." :
        (parsed.operation === "withdrawal" || parsed.operation === "deposit") && cashAccounts.length !== 1
          ? "É necessário existir exatamente uma conta Dinheiro para registar esta transferência." : null,
    }).select("id").single();

    if (messageError || !messageRow) {
      failed++;
      continue;
    }

    if (!ready || !parsed || !occurredAt) {
      pending++;
      continue;
    }

    const mpesaAccountId = mpesaAccounts[0].id;
    const cashAccountId = cashAccounts[0]?.id ?? null;
    const group = crypto.randomUUID();
    const description = transactionDescription(parsed);
    const txDate = normalizeDate(occurredAt);
    const common = {
      user_id: device.user_id,
      tx_date: txDate,
      confirmed: true,
      is_demo: false,
      method: "M-Pesa",
      source_provider: "mpesa",
      source_reference: parsed.reference,
      source_fee: parsed.fee,
      source_balance: parsed.balance,
      source_message_id: messageRow.id,
      sync_status: "synced",
    };
    const rows: Record<string, unknown>[] = [];

    if (parsed.operation === "purchase") {
      rows.push({ ...common, type: "expense", amount: parsed.amount, account_id: mpesaAccountId, description });
    } else if (parsed.operation === "received") {
      rows.push({ ...common, type: "income", amount: parsed.amount, account_id: mpesaAccountId, description });
    } else if (parsed.operation === "sent") {
      rows.push({ ...common, type: "transfer_out", amount: parsed.amount, account_id: mpesaAccountId, description, transfer_group: group });
    } else if (parsed.operation === "withdrawal") {
      rows.push(
        { ...common, type: "transfer_out", amount: parsed.amount, account_id: mpesaAccountId, description, transfer_group: group },
        { ...common, type: "transfer_in", amount: parsed.amount, account_id: cashAccountId, description, transfer_group: group },
      );
    } else {
      rows.push(
        { ...common, type: "transfer_out", amount: parsed.amount, account_id: cashAccountId, description, transfer_group: group },
        { ...common, type: "transfer_in", amount: parsed.amount, account_id: mpesaAccountId, description, transfer_group: group },
      );
    }

    if (parsed.fee !== null && parsed.fee > 0) {
      rows.push({
        ...common,
        type: "expense",
        amount: parsed.fee,
        account_id: mpesaAccountId,
        description: "Taxa M-Pesa — " + parsed.reference,
      });
    }

    const { data: inserted, error: txError } = await admin.from("transactions").insert(rows).select("id");
    if (txError || !inserted?.length) {
      failed++;
      await admin.from("melfy_connect_messages").update({
        status: "failed",
        error_message: "Falha ao gravar movimento: " + (txError?.message ?? "resposta vazia"),
      }).eq("id", messageRow.id);
      continue;
    }

    await admin.from("melfy_connect_messages").update({
      status: "processed",
      transaction_id: inserted[0].id,
      error_message: null,
    }).eq("id", messageRow.id);
    processed++;
  }

  await admin.from("melfy_connect_syncs").update({
    processed_count: processed,
    ignored_count: ignored,
    failed_count: failed,
    completed_at: new Date().toISOString(),
  }).eq("id", sync.id);
  await admin.from("melfy_connect_devices").update({ last_seen_at: new Date().toISOString() }).eq("id", device.id);

  return json({ sync_id: sync.id, received: body.messages.length, processed, pending, ignored, failed });
});
