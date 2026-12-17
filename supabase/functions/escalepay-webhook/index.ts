import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { decideEscalePayOutcome, readEscalePayFacts } from "../_shared/escalepay.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function constantTimeEqual(a: string, b: string): boolean {
  const length = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < length; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);

  const expectedSecret = Deno.env.get("ESCALEPAY_WEBHOOK_SECRET");
  const receivedSecret = request.headers.get("X-Webhook-Secret") ?? "";
  if (!expectedSecret) {
    console.error("ESCALEPAY_WEBHOOK_SECRET não está configurado.");
    return json({ error: "Webhook não configurado." }, 503);
  }
  if (!receivedSecret || !constantTimeEqual(receivedSecret, expectedSecret)) {
    return json({ error: "Não autorizado." }, 401);
  }

  let raw: string;
  let payload: Record<string, unknown>;
  try {
    raw = await request.text();
    if (!raw || raw.length > 1024 * 1024) return json({ error: "Payload vazio ou demasiado grande." }, 413);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return json({ error: "O payload deve ser um objecto JSON." }, 400);
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return json({ error: "JSON inválido." }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return json({ error: "Configuração do servidor incompleta." }, 503);

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const facts = readEscalePayFacts(payload);
  // Without a provider reference, identical retries are still recognised by body hash.
  const providerRef = facts.providerRef ?? `sha256:${await sha256Hex(raw)}`;

  // 1. Always keep the unmodified provider payload.
  const { data: inserted, error: insertError } = await supabase
    .from("escalepay_webhook_events")
    .insert({ event_type: facts.eventType, provider_event_id: providerRef, payload })
    .select("id")
    .single();

  if (insertError || !inserted) {
    console.error("EscalePay webhook inbox insert failed:", insertError?.message);
    return json({ error: "Não foi possível registar o evento." }, 500);
  }

  const finish = async (status: "ignored" | "failed", note: string) => {
    const { error } = await supabase
      .from("escalepay_webhook_events")
      .update({ processing_status: status, processing_note: note.slice(0, 500) })
      .eq("id", inserted.id);
    if (error) console.error("EscalePay webhook status update failed:", error.message);
  };

  // 2. Decide from the payload alone whether this is a confirmed Avançado payment.
  const outcome = decideEscalePayOutcome(facts);
  if (outcome.action !== "activate") {
    await finish(outcome.action === "ignore" ? "ignored" : "failed", outcome.note);
    return json({ received: true, processed: false });
  }

  // 3. Match the buyer to a confirmed Melfy account and extend the subscription atomically.
  const { data: result, error: rpcError } = await supabase.rpc("process_escalepay_payment", {
    _event_id: inserted.id,
    _email: outcome.email,
    _billing_cycle: outcome.cycle,
    _provider_ref: providerRef,
    _note: outcome.note,
  });

  if (rpcError) {
    console.error("EscalePay subscription activation failed:", rpcError.message);
    await finish("failed", "Erro interno ao activar a subscrição. O fornecedor deve reenviar.");
    return json({ error: "Não foi possível processar o pagamento." }, 500);
  }

  const processed = (result as { result?: string } | null)?.result === "activated";
  return json({ received: true, processed });
});
