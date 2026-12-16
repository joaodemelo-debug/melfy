import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

  let payload: Record<string, unknown>;
  try {
    const raw = await request.text();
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

  // Store the unmodified provider payload first. Field mapping and subscription
  // activation are intentionally deferred until EscalePay's real schema is confirmed.
  const { error } = await supabase.from("escalepay_webhook_events").insert({
    event_type: typeof payload.event === "string" ? payload.event :
      typeof payload.type === "string" ? payload.type : null,
    provider_event_id: typeof payload.id === "string" ? payload.id : null,
    payload,
  });

  if (error) {
    console.error("EscalePay webhook inbox insert failed:", error.message);
    return json({ error: "Não foi possível registar o evento." }, 500);
  }

  return json({ received: true, processed: false });
});
