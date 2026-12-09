import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/despesas")({
  staticData: { sitemap: false },
  beforeLoad: () => { throw redirect({ to: "/movimentacoes" }); },
  component: () => null,
});
