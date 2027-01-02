// Scheduled job: forwards the managed cron call to the subscription-agent
// Edge Function, which runs atomic start/expiration reconciliation in Postgres.
import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/jobs/subscription-agent")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;

        const base = process.env["SUPABASE_URL"];
        const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
        if (!base || !serviceKey) {
          return Response.json({ error: "Server configuration error" }, { status: 500 });
        }
        try {
          const upstream = await fetch(`${base}/functions/v1/subscription-agent`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-cron-secret": serviceKey },
            body: JSON.stringify({ action: "reconcile" }),
          });
          const text = await upstream.text();
          return new Response(text, {
            status: upstream.status,
            headers: { "Content-Type": "application/json" },
          });
        } catch (error) {
          console.error("subscription-agent forward failed", error);
          return Response.json(
            { error: "Falha ao contactar o agente de subscrições." },
            { status: 502 },
          );
        }
      },
    },
  },
});
