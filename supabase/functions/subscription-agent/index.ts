import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

function constantTimeEqual(a: string, b: string): boolean {
  const length = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < length; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const admin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  if (!supabaseUrl || !serviceKey) {
    return json({ error: "Configuração do servidor incompleta." }, 503);
  }

  try {
    const cronProvided = req.headers.get("x-cron-secret") ?? "";
    const cronEnvSecret = Deno.env.get("MELFY_CRON_SECRET") ?? "";
    let authorized =
      (!!cronEnvSecret && !!cronProvided && constantTimeEqual(cronProvided, cronEnvSecret)) ||
      (!!serviceKey && !!cronProvided && constantTimeEqual(cronProvided, serviceKey));

    if (!authorized && cronProvided) {
      const { data: cronSecretRow } = await admin
        .schema("vault")
        .from("decrypted_secrets")
        .select("decrypted_secret")
        .eq("name", "melfy_cron_secret")
        .maybeSingle();
      const vaultSecret =
        typeof cronSecretRow?.decrypted_secret === "string" ? cronSecretRow.decrypted_secret : "";
      authorized = !!vaultSecret && constantTimeEqual(cronProvided, vaultSecret);
    }

    if (!authorized) return json({ error: "Não autorizado." }, 401);

    const { data, error } = await admin.rpc("run_subscription_agent", {
      _source: "agent_cron",
    });

    if (error) {
      console.error("subscription-agent RPC failed:", error.message);
      return json({ error: "Falha ao executar o agente de subscrições." }, 500);
    }

    return json(data ?? { ok: true });
  } catch (error) {
    console.error("subscription-agent error:", error);
    return json({ error: "Erro interno no agente de subscrições." }, 500);
  }
});
