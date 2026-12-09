import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/entradas")({
  staticData: { sitemap: false },
  beforeLoad: () => { throw redirect({ to: "/movimentacoes" }); },
  component: () => null,
});
