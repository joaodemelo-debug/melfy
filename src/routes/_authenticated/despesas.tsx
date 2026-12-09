import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/despesas")({
  beforeLoad: () => { throw redirect({ to: "/movimentacoes" }); },
  component: () => null,
});
