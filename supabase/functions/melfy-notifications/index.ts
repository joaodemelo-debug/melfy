import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { pushSubject } from "../_shared/push-vapid.ts";
import { createSupabaseFetch } from "../_shared/supabase-key-fetch.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const publicKey = (Deno.env.get("VAPID_PUBLIC_KEY") || "").trim();
const privateKey = (Deno.env.get("VAPID_PRIVATE_KEY") || "").trim();
const rawSubject = (Deno.env.get("VAPID_SUBJECT") || "mailto:suporte@melfy.app").trim();
const subject =
  rawSubject.startsWith("mailto:") || rawSubject.startsWith("https://")
    ? rawSubject
    : `mailto:${rawSubject}`;

let vapidConfigured = false;
let vapidConfigError: string | null = null;
try {
  if (!publicKey || !privateKey) {
    vapidConfigError = "As chaves VAPID não estão configuradas no servidor.";
  } else {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    vapidConfigured = true;
  }
} catch (err) {
  vapidConfigError =
    err instanceof Error ? err.message : "Configuração VAPID inválida no servidor.";
}

const admin = createClient(supabaseUrl, serviceKey, {
  global: { fetch: createSupabaseFetch(serviceKey) },
  auth: { persistSession: false, autoRefreshToken: false },
});

type PushRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  device_type: string;
  user_id: string;
};

function extractPushReason(err: unknown): string | null {
  const rawBody = (err as { body?: unknown })?.body;
  if (typeof rawBody !== "string" || !rawBody.trim()) return null;
  try {
    const parsed = JSON.parse(rawBody) as { reason?: unknown; message?: unknown };
    if (typeof parsed.reason === "string" && parsed.reason) return parsed.reason;
    if (typeof parsed.message === "string" && parsed.message) return parsed.message;
  } catch {
    const compact = rawBody.trim().slice(0, 80);
    return compact || null;
  }
  return null;
}

async function deliver(
  userId: string,
  payload: Record<string, unknown>,
  key: string,
  options?: { urgency?: "very-low" | "low" | "normal" | "high"; ttl?: number; targetEndpoint?: string },
) {
  if (!vapidConfigured) {
    return {
      sent: 0,
      failed: 0,
      removed: 0,
      totalDevices: 0,
      errorStatuses: [] as number[],
      reasons: [] as string[],
      error: vapidConfigError || "As chaves VAPID não estão configuradas no servidor.",
    };
  }

  const { data: inserted, error: dedupeError } = await admin
    .from("notification_deliveries")
    .insert({ user_id: userId, notification_key: key })
    .select("id")
    .maybeSingle();
  if (dedupeError?.code === "23505") return { skipped: true, sent: 0 };
  if (dedupeError) throw dedupeError;
  let query = admin.from("push_subscriptions").select("*").eq("user_id", userId);
  if (options?.targetEndpoint) {
    query = query.eq("endpoint", options.targetEndpoint);
  }
  const { data: devices, error } = await query;
  if (error) throw error;
  const rows = (devices || []) as PushRow[];
  let sent = 0;
  let failed = 0;
  let removed = 0;
  const errorStatuses: number[] = [];
  const reasons: string[] = [];

  // Apple Web Push (APNs) requires explicit TTL, urgency, and aes128gcm contentEncoding.
  const pushOptions = {
    TTL: options?.ttl ?? 86400,
    urgency: options?.urgency ?? "high",
    contentEncoding: "aes128gcm" as const,
  };

  for (const row of rows) {
    try {
      await webpush.sendNotification(
        { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
        JSON.stringify(payload),
        {
          ...pushOptions,
          vapidDetails: {
            subject: pushSubject(row.endpoint, subject),
            publicKey,
            privateKey,
          },
        },
      );
      sent++;
    } catch (err) {
      failed++;
      const status = (err as { statusCode?: number }).statusCode;
      if (typeof status === "number") errorStatuses.push(status);
      const reason = extractPushReason(err);
      if (reason) reasons.push(reason);
      if (status === 404 || status === 410) {
        await admin.from("push_subscriptions").delete().eq("id", row.id);
        removed++;
      }
      console.error("Push delivery failed", {
        status,
        reason,
        deviceType: row.device_type,
        isApple: row.endpoint.includes("apple.com"),
      });
    }
  }
  if (!sent && inserted?.id) {
    await admin
      .from("notification_deliveries")
      .delete()
      .eq("user_id", userId)
      .eq("notification_key", key);
  }
  return { sent, failed, removed, totalDevices: rows.length, errorStatuses, reasons };
}
function localParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Maputo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  return Object.fromEntries(parts.map(p => [p.type, p.value]));
}
function dateOffset(iso: string, offset: number) {
  const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + offset); return d.toISOString().slice(0,10);
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === "test") {
      const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
      if (!token) return json({ error: "Sessão necessária." }, 401);
      const {
        data: { user },
        error,
      } = await admin.auth.getUser(token);
      if (error || !user) return json({ error: "Sessão inválida." }, 401);

      if (!vapidConfigured) {
        return json(
          { error: vapidConfigError || "As chaves VAPID não estão configuradas no servidor." },
          500,
        );
      }

      if (typeof body.publicKey === "string" && body.publicKey.trim() && body.publicKey.trim() !== publicKey) {
        return json(
          {
            sent: 0,
            failed: 0,
            removed: 0,
            totalDevices: 0,
            errorStatuses: [],
            reasons: ["VapidKeyMismatch"],
            error:
              "A chave pública VAPID do servidor é diferente da chave da app. Alinhe as chaves VAPID e volte a ativar as notificações.",
          },
          400,
        );
      }

      const targetEndpoint =
        typeof body.endpoint === "string" && body.endpoint.trim()
          ? body.endpoint.trim()
          : undefined;
      const result = await deliver(
        user.id,
        {
          title: "Melfy — teste de notificações",
          body: "Está tudo pronto! As notificações deste dispositivo estão a funcionar. ✨",
          url: "/inicio",
          tag: "melfy-test",
        },
        `test:${crypto.randomUUID()}`,
        { urgency: "high", ttl: 300, targetEndpoint },
      );
      return json(result);
    }
    // Accepts MELFY_CRON_SECRET from the environment or the melfy_cron_secret
    // entry stored in the project Vault, so scheduled calls stay authenticated
    // without the secret ever leaving the server side.
    const cronProvided = req.headers.get("x-cron-secret");
    const cronEnvSecret = Deno.env.get("MELFY_CRON_SECRET");
    const serviceSecret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    let cronAuthorized =
      (!!cronEnvSecret && !!cronProvided && cronProvided === cronEnvSecret) ||
      (!!serviceSecret && !!cronProvided && cronProvided === serviceSecret);
    if (!cronAuthorized && cronProvided) {
      const { data: cronSecretRow } = await admin.schema("vault").from("decrypted_secrets")
        .select("decrypted_secret").eq("name", "melfy_cron_secret").maybeSingle();
      cronAuthorized = !!cronSecretRow?.decrypted_secret && cronProvided === cronSecretRow.decrypted_secret;
    }
    if (!cronAuthorized) return json({ error: "Não autorizado." }, 401);

    const now = new Date(); const p = localParts(now);
    const today = `${p.year}-${p.month}-${p.day}`; const tomorrow = dateOffset(today, 1);
    const currentTime = `${p.hour}:${p.minute}`;
    const { data: prefs, error: prefError } = await admin.from("notification_preferences").select("*");
    if (prefError) throw prefError;
    let processed = 0;
    for (const pref of prefs || []) {
      const { data: devices } = await admin.from("push_subscriptions").select("id").eq("user_id", pref.user_id).limit(1);
      if (!devices?.length) continue;
      if (pref.daily_reminders_enabled && (pref.daily_times || []).includes(currentTime)) {
        await deliver(pref.user_id, { title: "Hora de atualizar o Melfy ✍️", body: "Já registou as suas despesas e receitas de hoje? Leva menos de 1 minuto.", url: "/movimentacoes?new=1", tag: "daily-entry" }, `daily:${today}:${currentTime}`);
        processed++;
      }
      if (pref.fixed_bills_reminders) {
        const { data: bills, error } = await admin.from("household_bills").select("id,name,amount,due_day,last_paid_month").eq("user_id", pref.user_id).eq("active", true);
        if (error) throw error;
        for (const bill of bills || []) {
          if (bill.last_paid_month === `${p.year}-${p.month}-01`) continue;
          const due = new Date(Date.UTC(Number(p.year), Number(p.month)-1, Math.min(Number(bill.due_day), new Date(Date.UTC(Number(p.year), Number(p.month), 0)).getUTCDate()))).toISOString().slice(0,10);
          const when = due === today ? "today" : due === tomorrow ? "tomorrow" : null;
          if (!when) continue;
          const isToday = when === "today";
          const msg = isToday ? `Vencimento hoje! Não se esqueça de pagar ${bill.name} (${Number(bill.amount).toLocaleString("pt-PT")} MZN).` : `Atenção: A sua conta de ${bill.name} no valor de ${Number(bill.amount).toLocaleString("pt-PT")} MZN vence amanhã (dia ${bill.due_day}).`;
          await deliver(pref.user_id, { title: isToday ? "Conta fixa vence hoje" : "Conta fixa vence amanhã", body: msg, url: "/casa", tag: `bill-${bill.id}` }, `bill:${bill.id}:${due}:${when}`);
          processed++;
        }
      }
    }
    return json({ ok: true, processed, checkedAt: now.toISOString(), timezone: "Africa/Maputo" });
  } catch (error) {
    console.error(error);
    return json({ error: error instanceof Error ? error.message : "Erro interno." }, 500);
  }
});
