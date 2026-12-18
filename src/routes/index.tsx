import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  BellRing,
  ChevronDown,
  EyeOff,
  FileSpreadsheet,
  HandCoins,
  Landmark,
  Receipt,
  ShieldCheck,
  Smartphone,
  Target,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicShell } from "@/components/public-shell";
import { PublicPlans } from "@/components/public-plans";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Melfy — Assuma o controlo do seu dinheiro" },
      {
        name: "description",
        content:
          "Organize contas M-Pesa, e-Mola, bancos, despesas fixas e orçamento mensal em meticais. Simples, rápido e seguro.",
      },
      { property: "og:title", content: "Melfy — Assuma o controlo do seu dinheiro" },
      {
        property: "og:description",
        content: "Finanças pessoais em meticais num só painel. Comece grátis hoje.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

type PreviewTab = "overview" | "budget" | "connect";

const PREVIEW_TABS: readonly { id: PreviewTab; label: string }[] = [
  { id: "overview", label: "Visão Geral" },
  { id: "budget", label: "Orçamento" },
  { id: "connect", label: "Melfy Connect" },
];

const INSTITUTIONS = [
  { name: "M-Pesa", logo: "/banks/mpesa.svg" },
  { name: "e-Mola", logo: "/banks/emola.svg" },
  { name: "mKesh", logo: "/banks/mkesh.svg" },
  { name: "Millennium bim", logo: "/banks/millennium-bim.svg" },
  { name: "BCI", logo: "/banks/bci.svg" },
  { name: "Standard Bank", logo: "/banks/standard-bank.svg" },
  { name: "FNB", logo: "/banks/fnb.svg" },
  { name: "Absa", logo: "/banks/absa.svg" },
  { name: "Moza Banco", logo: "/banks/moza-banco.svg" },
  { name: "Nedbank", logo: "/banks/nedbank.svg" },
  { name: "Access Bank", logo: "/banks/access-bank.svg" },
  { name: "Carteira Física", logo: "/banks/dinheiro-carteira.svg" },
] as const;

const PILLARS = [
  {
    num: "01",
    title: "Controlo completo do dia a dia",
    subtitle: "Contas, carteiras e movimentações em tempo real",
    text: "Registe receitas e despesas em segundos, acompanhe saldos reais por carteira (M-Pesa, e-Mola, bancos ou dinheiro vivo) e transfira valores entre contas sem distorcer os seus gastos do mês.",
    highlights: [
      "Pilha interativa de cartões por conta",
      "Transferências internas automáticas",
      "Histórico filtrável por período e categoria",
    ],
    icon: Wallet,
    wide: true,
  },
  {
    num: "02",
    title: "Planeie o mês antes dele começar",
    subtitle: "Orçamentos e despesas fixas",
    text: "Defina tetos mensais por categoria, compare o previsto com o realizado e receba alertas antes do vencimento das contas da casa.",
    highlights: [
      "Limites por categoria com progresso visual",
      "Lembretes de água, energia, renda e internet",
    ],
    icon: Target,
    wide: false,
  },
  {
    num: "03",
    title: "Empréstimos e valores a receber",
    subtitle: "Tudo separado do orçamento diário",
    text: "Controle o dinheiro emprestado a familiares ou colegas e registe pagamentos parciais sem misturar com as suas receitas pessoais.",
    highlights: ["Saldo em aberto por pessoa", "Registo claro de devoluções parciais"],
    icon: HandCoins,
    wide: false,
  },
  {
    num: "04",
    title: "Melfy Connect, comprovativos e privacidade",
    subtitle: "Sincronização na nuvem e segurança num toque",
    text: "No iPhone, encaminhe SMS do M-Pesa automaticamente através de Atalhos, anexe fotografias privadas dos seus talões e oculte todos os valores em locais públicos com um único toque.",
    highlights: [
      "Sincronização iOS via Melfy Connect",
      "Comprovativos privados encriptados e exportação mensal",
      "Instalação como app (PWA) no telemóvel e computador",
    ],
    icon: Smartphone,
    wide: true,
  },
] as const;

const WORKFLOW_STEPS = [
  {
    num: "01.",
    title: "Ligue as suas carteiras sem senhas",
    text: "Crie os seus cartões de M-Pesa, e-Mola, banco ou carteira física em segundos — nunca pedimos PIN nem acesso bancário.",
    icon: Landmark,
  },
  {
    num: "02.",
    title: "Registe em menos de 10 segundos",
    text: "Use o botão central para lançar uma despesa ou entrada, ou automatize mensagens M-Pesa no iPhone com o Melfy Connect.",
    icon: ArrowLeftRight,
  },
  {
    num: "03.",
    title: "Decida o mês com clareza",
    text: "Veja para onde vai cada metical, receba avisos de contas fixas e proteja os seus saldos no ecrã sempre que precisar.",
    icon: FileSpreadsheet,
  },
] as const;

const FAQ_ITEMS = [
  {
    q: "Preciso de ligar a minha senha do banco ou do M-Pesa?",
    a: "Não. O Melfy nunca pede senhas bancárias nem PIN móvel. Pode registar movimentos manualmente em segundos ou, no iPhone, automatizar leituras de SMS com o Melfy Connect.",
  },
  {
    q: "Qual é a diferença entre o plano Free e o Avançado?",
    a: "O plano Free (0 MZN) inclui registos ilimitados de entradas e despesas, até 2 contas financeiras, 3 despesas fixas e orçamento mensal geral. O plano Avançado (279 MZN/mês ou 2.799 MZN/ano) desbloqueia contas e despesas fixas ilimitadas, transferências entre contas, comprovativos em foto, orçamentos por categoria e Melfy Connect.",
  },
  {
    q: "Posso usar no telemóvel e no computador?",
    a: "Sim. O Melfy sincroniza os seus dados na nuvem entre dispositivos e pode ser instalado diretamente no ecrã inicial do telemóvel (iOS e Android) ou no navegador do computador.",
  },
  {
    q: "Os meus comprovativos e saldos ficam protegidos?",
    a: "Sim. As fotografias de comprovativos ficam guardadas em armazenamento privado da sua conta e a barra superior inclui um botão imediato para ocultar todos os valores no ecrã.",
  },
  {
    q: "O que acontece se o meu plano Avançado expirar?",
    a: "Os seus registos permanecem intactos. Pode renovar o plano Avançado pela EscalePay (mensal ou anual) ou optar pelo plano gratuito com um clique.",
  },
] as const;

function DeviceShowcase({
  tab,
  onTabChange,
}: {
  tab: PreviewTab;
  onTabChange: (t: PreviewTab) => void;
}) {
  return (
    <div className="flex flex-col justify-between rounded-[2rem] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 shadow-2xl sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <p className="text-xs font-semibold text-primary">Pré-visualização da app</p>
          <p className="text-sm font-bold text-foreground">Painel Melfy · Metical (MZN)</p>
        </div>
        <div role="tablist" aria-label="Vistas da aplicação" className="melfy-segmented !p-1">
          {PREVIEW_TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-active={active ? "true" : undefined}
                onClick={() => onTabChange(item.id)}
                className="melfy-segmented-btn cursor-pointer whitespace-nowrap !min-h-8 !px-3 !text-xs"
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === "overview" && (
        <div className="mt-5 space-y-4">
          <div
            className="rounded-3xl border border-emerald-300/20 p-5 text-white"
            style={{
              background: "linear-gradient(135deg, #22c55e 0%, #15803d 55%, #0c3d1e 100%)",
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-emerald-50/85">Saldo consolidado</p>
                <p className="melfy-amount mt-1 text-3xl font-extrabold tracking-tight">
                  48.250<span className="text-lg font-bold text-white/70">,00 MZN</span>
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-50/90">
                <EyeOff className="size-3.5" /> Modo discreto
              </span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/15 pt-3.5 text-xs">
              <div className="flex items-center gap-2">
                <ArrowUp className="size-4 text-emerald-100" />
                <div>
                  <p className="text-emerald-50/75">Entradas do mês</p>
                  <p className="melfy-amount font-bold text-white">+32.000,00 MZN</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <ArrowDown className="size-4 text-rose-200" />
                <div>
                  <p className="text-emerald-50/75">Despesas do mês</p>
                  <p className="melfy-amount font-bold text-white">-9.450,00 MZN</p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {[
              { label: "M-Pesa", balance: "12.400 MZN", sub: "Carteira móvel" },
              { label: "Millennium BIM", balance: "31.500 MZN", sub: "Conta banco" },
              { label: "Carteira Física", balance: "4.350 MZN", sub: "Dinheiro vivo" },
            ].map((acc) => (
              <div
                key={acc.label}
                className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] p-3"
              >
                <p className="truncate text-xs font-semibold text-foreground">{acc.label}</p>
                <p className="melfy-amount mt-1 text-sm font-extrabold text-foreground">
                  {acc.balance}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{acc.sub}</p>
              </div>
            ))}
          </div>

          <div className="divide-y divide-white/10 rounded-2xl border border-[var(--border-hairline)] bg-black/20 px-4">
            {[
              {
                title: "Supermercado",
                account: "M-Pesa · Hoje",
                value: "-1.850 MZN",
                income: false,
              },
              {
                title: "Salário Mensal",
                account: "Millennium BIM · 01",
                value: "+25.000 MZN",
                income: true,
              },
              {
                title: "Energia (EDM)",
                account: "Conta fixa · Paga",
                value: "-1.800 MZN",
                income: false,
              },
            ].map((tx) => (
              <div key={tx.title} className="flex items-center justify-between gap-3 py-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">{tx.title}</p>
                  <p className="text-muted-foreground">{tx.account}</p>
                </div>
                <span
                  className={cn(
                    "melfy-amount shrink-0 font-bold",
                    tx.income ? "text-[var(--status-income)]" : "text-[var(--status-expense)]",
                  )}
                >
                  {tx.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "budget" && (
        <div className="mt-5 space-y-4">
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] p-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-muted-foreground">
                Orçamento mensal geral
              </span>
              <span className="melfy-amount text-sm font-extrabold text-foreground">
                13.300 / 21.000 MZN
              </span>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#86efac] to-[#22c55e]"
                style={{ width: "63%" }}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Restam <strong className="melfy-amount text-foreground">7.700,00 MZN</strong> para os
              próximos 14 dias.
            </p>
          </div>

          <div className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-black/20 p-4">
            <p className="text-xs font-bold text-foreground">Limites por categoria</p>
            {[
              { name: "Alimentação", spent: "6.400 MZN", limit: "10.000 MZN", pct: 64 },
              { name: "Transporte", spent: "2.100 MZN", limit: "5.000 MZN", pct: 42 },
              { name: "Casa & Energia", spent: "4.800 MZN", limit: "6.000 MZN", pct: 80 },
            ].map((cat) => (
              <div key={cat.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">{cat.name}</span>
                  <span className="melfy-amount text-muted-foreground">
                    {cat.spent} · {cat.limit}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#86efac] to-[#22c55e]"
                    style={{ width: `${cat.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] p-4 text-xs">
            <div className="flex items-center gap-3">
              <BellRing className="size-4 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-foreground">Lembrete inteligente ativo</p>
                <p className="text-muted-foreground">Renda da casa vence dia 05 · 8.500 MZN</p>
              </div>
            </div>
            <span className="font-semibold text-primary">Em dia</span>
          </div>
        </div>
      )}

      {tab === "connect" && (
        <div className="mt-5 space-y-3.5">
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                  <Smartphone className="size-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-foreground">Melfy Connect · iPhone</p>
                  <p className="text-xs text-muted-foreground">
                    SMS M-Pesa processado automaticamente via Atalhos
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-primary">Ligado</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] bg-black/20 p-4 text-xs">
            <p className="font-semibold text-muted-foreground">Última mensagem sincronizada</p>
            <p className="mt-2 font-mono leading-relaxed text-foreground/90">
              “Confirmado. Pagaste 1.250,00 MZN em Shoprite Maputo. Taxa: 0,00 MZN. Saldo: 12.400,00
              MZN.”
            </p>
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5">
              <span className="text-muted-foreground">Conta: M-Pesa Principal</span>
              <span className="melfy-amount font-bold text-[var(--status-expense)]">
                -1.250,00 MZN
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] p-4 text-xs">
            <div className="flex items-center gap-3">
              <Receipt className="size-4 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-foreground">Comprovativos privados</p>
                <p className="text-muted-foreground">
                  Anexe talões em foto diretamente em cada operação
                </p>
              </div>
            </div>
            <ShieldCheck className="size-4 shrink-0 text-primary" />
          </div>
        </div>
      )}
    </div>
  );
}

function HomePage() {
  const [previewTab, setPreviewTab] = useState<PreviewTab>("overview");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <PublicShell>
      {/* 1. Hero Section: proposta direta no estilo X Finance + painel interativo do Melfy */}
      <section className="mx-auto max-w-6xl px-5 pb-14 pt-10 sm:px-8 md:pb-20 md:pt-16">
        <div className="grid items-stretch gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12">
          <div className="flex flex-col justify-between py-1">
            <div>
              <p className="text-xs font-semibold text-primary">
                Finanças pessoais em Moçambique · Metical (MZN)
              </p>

              <h1 className="mt-4 text-balance text-4xl font-extrabold leading-[1.06] tracking-tight text-foreground sm:text-5xl lg:text-[3.4rem]">
                Assuma o <span className="text-primary">controlo</span> do seu dinheiro.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
                Organize contas M-Pesa, e-Mola, bancos, despesas fixas e orçamento mensal num só
                lugar. Rápido no dia a dia, privado e sincronizado entre telemóvel e computador.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Button
                  asChild
                  size="lg"
                  className="h-12 whitespace-nowrap rounded-full bg-[#f4f7f1] px-7 text-sm font-bold text-[#071f11] shadow-lg transition-transform hover:scale-[1.01] hover:bg-white"
                >
                  <Link to="/auth" search={{ mode: "signup", plan: "pessoal" }}>
                    Começar gratuitamente <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="h-12 whitespace-nowrap rounded-full px-6 text-sm"
                >
                  <Link to="/precos">Explorar planos</Link>
                </Button>
              </div>

              <p className="mt-4 text-xs text-muted-foreground">
                Plano gratuito imediato · Sem pedir senhas bancárias · Funciona no navegador e como
                app instalável
              </p>
            </div>

            <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-border/60 pt-6">
              <div>
                <dt className="text-xs text-muted-foreground">Carteiras e bancos</dt>
                <dd className="melfy-amount mt-1 text-lg font-extrabold text-foreground sm:text-xl">
                  12+ em MZ
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Plano Free</dt>
                <dd className="melfy-amount mt-1 text-lg font-extrabold text-foreground sm:text-xl">
                  0 MZN/mês
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Plano Avançado</dt>
                <dd className="melfy-amount mt-1 text-lg font-extrabold text-foreground sm:text-xl">
                  279 MZN/mês
                </dd>
              </div>
            </dl>
          </div>

          <DeviceShowcase tab={previewTab} onTabChange={setPreviewTab} />
        </div>
      </section>

      {/* 2. Carteiras e Bancos Moçambicanos */}
      <section className="border-y border-border/70 bg-background/50 py-8">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold text-primary">Feito para Moçambique</p>
              <h2 className="mt-1 text-lg font-bold text-foreground sm:text-xl">
                Todas as suas contas e carteiras no mesmo saldo
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">
              Registo em Metical (MZN) · privacidade e dados encriptados
            </p>
          </div>
          <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {INSTITUTIONS.map((inst) => (
              <div
                key={inst.name}
                className="flex items-center gap-2.5 rounded-xl border border-border/60 bg-card/40 px-3 py-2.5"
              >
                <img
                  src={inst.logo}
                  alt={inst.name}
                  referrerPolicy="no-referrer"
                  className="size-6 shrink-0 rounded-md object-contain"
                />
                <span className="truncate text-xs font-semibold text-foreground">{inst.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Veja para onde vai cada metical: Bento Grid assimétrico no estilo X Finance */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 md:py-20">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-primary">Veja para onde vai cada metical</p>
            <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
              Tudo o que precisa para dominar o seu mês financeiro.
            </h2>
          </div>
          <Link
            to="/funcionalidades"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            Ver todas as funcionalidades <ArrowRight className="size-4" />
          </Link>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {PILLARS.map((pillar) => (
            <article
              key={pillar.num}
              className={cn(
                "melfy-glass-card flex flex-col justify-between",
                pillar.wide && "md:col-span-2",
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="melfy-amount text-xs font-bold text-primary">
                    {pillar.num}. {pillar.subtitle}
                  </span>
                  <pillar.icon className="size-5 shrink-0 text-primary/85" />
                </div>
                <h3 className="mt-3 text-xl font-bold text-foreground">{pillar.title}</h3>
                <p className="mt-2.5 text-sm leading-6 text-muted-foreground">{pillar.text}</p>
              </div>
              <ul className="mt-5 space-y-1.5 border-t border-border/50 pt-3.5 text-xs text-foreground/85">
                {pillar.highlights.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span aria-hidden="true" className="text-primary">
                      ·
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* 4. Como funciona em 3 passos simples */}
      <section className="border-t border-border/70 bg-background/40 px-5 py-16 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-xl">
            <p className="text-xs font-semibold text-primary">Simples desde o primeiro minuto</p>
            <h2 className="mt-2 text-balance text-2xl font-extrabold tracking-tight sm:text-3xl">
              Comece a organizar as suas contas em três passos
            </h2>
          </div>

          <div className="mt-10 grid gap-8 border-t border-border/60 pt-8 md:grid-cols-3">
            {WORKFLOW_STEPS.map((step) => (
              <div key={step.num} className="space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-bold text-primary">
                  <span className="melfy-amount">{step.num}</span>
                  <step.icon className="size-4" />
                </div>
                <h3 className="text-base font-bold text-foreground">{step.title}</h3>
                <p className="text-sm leading-6 text-muted-foreground">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Planos transparentes: Free vs Avançado */}
      <section className="border-y border-border/70 bg-background/50 px-5 py-16 sm:px-8 md:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="mb-10 text-center">
            <p className="text-xs font-semibold text-primary">Planos transparentes</p>
            <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
              Comece no plano Free ou evolua para o Avançado.
            </h2>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">
              Sem fidelização. Escolha o plano que melhor acompanha o seu momento financeiro.
            </p>
          </div>
          <PublicPlans />
        </div>
      </section>

      {/* 6. Perguntas Frequentes (Accordion interativo no estilo X Finance) */}
      <section className="mx-auto max-w-4xl px-5 py-16 sm:px-8">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold text-primary">Perguntas frequentes</p>
          <h2 className="mt-2 text-balance text-2xl font-extrabold tracking-tight sm:text-3xl">
            Dúvidas comuns antes de começar
          </h2>
        </div>

        <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-3xl border border-[var(--border-hairline)] bg-[var(--surface-glass)]">
          {FAQ_ITEMS.map((item, idx) => {
            const expanded = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpenFaq(expanded ? null : idx)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[rgba(74,222,128,0.05)] sm:px-6 sm:py-5"
                >
                  <span className="text-sm font-bold text-foreground sm:text-base">{item.q}</span>
                  <ChevronDown
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                      expanded && "rotate-180 text-primary",
                    )}
                  />
                </button>
                {expanded && (
                  <div className="px-5 pb-5 text-sm leading-6 text-muted-foreground sm:px-6">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. Chamada final */}
      <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
        <div className="melfy-glow-card flex flex-col items-start justify-between gap-6 rounded-3xl border p-8 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-balance text-2xl font-extrabold text-foreground">
              Pronto para ter clareza em cada metical?
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              Crie a sua conta gratuita em menos de 1 minuto ou entre para continuar a acompanhar o
              seu mês.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
            <Button
              asChild
              size="lg"
              className="whitespace-nowrap rounded-full bg-[#f4f7f1] px-7 font-bold text-[#071f11] hover:bg-white"
            >
              <Link to="/auth" search={{ mode: "signup", plan: "pessoal" }}>
                Criar conta grátis <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="whitespace-nowrap rounded-full px-6"
            >
              <Link to="/auth" search={{ mode: "signin", plan: undefined }}>
                Entrar
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
