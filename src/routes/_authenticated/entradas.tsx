import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/entradas")({
  beforeLoad: () => { throw redirect({ to: "/movimentacoes" }); },
  component: () => null,
});
