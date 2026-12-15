import { createFileRoute } from "@tanstack/react-router";
import { SettingsIndexPage } from "@/components/settings-pages";


export const Route = createFileRoute("/_authenticated/configuracoes")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Definições — Melfy" },
      { name: "description", content: "Aceda às suas definições pessoais, aparência e notificações do Melfy." },
      { property: "og:title", content: "Definições — Melfy" },
      { property: "og:description", content: "Aceda às suas definições pessoais, aparência e notificações do Melfy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsIndexPage,
});
