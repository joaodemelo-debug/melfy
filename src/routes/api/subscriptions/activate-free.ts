import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/subscriptions/activate-free")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authHeader = request.headers.get("authorization");
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
          return Response.json(
            { error: "Sessão expirada. Inicie sessão novamente." },
            { status: 401 },
          );
        }

        const token = authHeader.slice("Bearer ".length).trim();
        if (!token) {
          return Response.json(
            { error: "Sessão expirada. Inicie sessão novamente." },
            { status: 401 },
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { formatAuthAccessError, isJwtIssuedInFutureError, runWithJwtClockRetry } =
          await import("@/lib/auth-errors");
        const { data: userData, error: userError } = await runWithJwtClockRetry(() =>
          supabaseAdmin.auth.getUser(token),
        );
        if (userError || !userData.user) {
          return Response.json(
            {
              error: isJwtIssuedInFutureError(userError)
                ? formatAuthAccessError(userError)
                : "Não foi possível validar a sua sessão.",
            },
            { status: 401 },
          );
        }

        const userId = userData.user.id;
        const { data: currentSub, error: readError } = await supabaseAdmin
          .from("subscriptions")
          .select("*")
          .eq("user_id", userId)
          .maybeSingle();

        if (readError) {
          return Response.json(
            { error: "Não foi possível verificar a sua subscrição." },
            { status: 500 },
          );
        }

        const today = new Date().toISOString().slice(0, 10);
        if (
          currentSub &&
          currentSub.status === "suspended" &&
          currentSub.expires_at &&
          currentSub.expires_at.slice(0, 10) >= today
        ) {
          return Response.json(
            { error: "A sua subscrição está temporariamente suspensa pelo administrador." },
            { status: 403 },
          );
        }

        const { data: updated, error: upsertError } = await supabaseAdmin
          .from("subscriptions")
          .upsert(
            {
              user_id: userId,
              plan: "pessoal",
              status: "active",
              expires_at: null,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id" },
          )
          .select("*")
          .single();

        if (upsertError) {
          return Response.json(
            { error: upsertError.message || "Não foi possível ativar o plano gratuito." },
            { status: 500 },
          );
        }

        return Response.json({ ok: true, subscription: updated });
      },
    },
  },
});
