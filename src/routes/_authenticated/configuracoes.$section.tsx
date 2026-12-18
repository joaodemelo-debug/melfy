import { createFileRoute, notFound } from "@tanstack/react-router";
import { SettingsDetailPage, type SettingsSection } from "@/components/settings-pages";

const SETTINGS_SECTIONS = new Set<SettingsSection>([
  "perfil",
  "aparencia",
  "plano",
  "notificacoes",
  "regiao",
  "dados",
  "sessao",
  "connect",
]);

export const Route = createFileRoute("/_authenticated/configuracoes/$section")({
  staticData: { sitemap: false },
  head: ({ params }) => {
    const titles: Record<SettingsSection, string> = {
      perfil: "Dados pessoais",
      aparencia: "Aparência",
      plano: "Subscrição",
      notificacoes: "Notificações",
      regiao: "Moeda e região",
      dados: "Apagar dados",
      sessao: "Sessão",
      connect: "Melfy Connect",
    };
    const section = params.section as SettingsSection;
    const title = SETTINGS_SECTIONS.has(section) ? titles[section] : "Definições";
    return {
      meta: [
        { title: `${title} — Melfy` },
        { name: "description", content: `Gerir ${title.toLocaleLowerCase()} da sua conta Melfy.` },
        { property: "og:title", content: `${title} — Melfy` },
        {
          property: "og:description",
          content: `Gerir ${title.toLocaleLowerCase()} da sua conta Melfy.`,
        },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  beforeLoad: ({ params }) => {
    if (!SETTINGS_SECTIONS.has(params.section as SettingsSection)) throw notFound();
  },
  component: SettingsSectionRoute,
});

function SettingsSectionRoute() {
  const { section } = Route.useParams();
  return <SettingsDetailPage section={section as SettingsSection} />;
}
