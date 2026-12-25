import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/app-shell";
import { runWithJwtClockRetry, waitForPostLoginJwtSync } from "@/lib/auth-errors";

export const Route = createFileRoute("/_authenticated")({
  staticData: { sitemap: "exclude-subtree" },
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await runWithJwtClockRetry(() => supabase.auth.getUser());
    if (error || !data.user) {
      throw redirect({ to: "/auth", search: { mode: "signin", plan: undefined } });
    }
    const { data: sessionData } = await supabase.auth.getSession();
    await waitForPostLoginJwtSync(sessionData.session?.access_token);
    return { user: data.user };
  },
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
});
