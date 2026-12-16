import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  EyeOff,
  FileText,
  HandCoins,
  Receipt,
  ShieldCheck,
  Smartphone,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicShell } from "@/components/public-shell";
import { PublicPlans } from "@/components/public-plans";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Melfy — O seu dinheiro, com mais clareza" },
      {
        name: "description",
        content:
          "Organize entradas, despesas, contas M-Pesa, e-Mola e bancos em meticais. Conheça os planos Melfy e adira.",
      },
      { property: "og:title", content: "Melfy — O seu dinheiro, com mais clareza" },
      {
        property: "og:description",
        content: "Finanças pessoais em meticais. Conheça o Melfy e escolha o seu plano.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

type OnboardingStep = {
  index: string;
  headlineTop: string;
  headlineAccent: string;
  description: string;
  meta: string;
  cardTitle: string;
  cardSubtitle: string;
};

const HERO_STEPS: readonly OnboardingStep[] = [
  {
    index: "01",
    headlineTop: "O Seu Dinheiro,",
    headlineAccent: "Dias Melhores.",
    description:
      "Poupe, controle gastos e acompanhe o seu património em meticais — M-Pesa, e-Mola, mKesh, bancos e dinheiro vivo num só lugar.",
    meta: "Metical (MT) · Multi-carteiras · Privacidade total",
    cardTitle: "Todas as carteiras num só saldo",
    cardSubtitle: "Deslize entre a visão consolidada e cada conta individual.",
  },
  {
    index: "02",
    headlineTop: "Cada Metical,",
    headlineAccent: "No Lugar Certo.",
    description:
      "Defina limites mensais por categoria, receba alertas antes de ultrapassar o orçamento e não falhe o pagamento das despesas da casa.",
    meta: "Orçamento mensal · Despesas fixas · Metas de poupança",
    cardTitle: "Orçamento e metas sem surpresas",
    cardSubtitle: "Saiba quanto ainda pode gastar hoje antes do fim do mês.",
  },
  {
    index: "03",
    headlineTop: "Mais Clareza,",
    headlineAccent: "Zero Desculpas.",
    description:
      "Guarde fotografias dos comprovativos junto a cada movimento, controle valores emprestados a receber e oculte os saldos com um toque.",
    meta: "Talões privados · Empréstimos · Relatórios exportáveis",
    cardTitle: "Comprovativos e valores a receber",
    cardSubtitle: "Tudo registado com segurança e pronto para exportar.",
  },
] as const;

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

const CAPABILITIES = [
  {
    num: "01",
    title: "Multi-carteiras e transferências reais",
    text: "Ligue M-Pesa, e-Mola, mKesh, contas bancárias e dinheiro vivo. Veja o saldo total consolidado ou filtre apenas a carteira que está a usar.",
    detail: "Inclui transferências internas sem distorcer receitas nem despesas.",
    icon: Wallet,
    wide: true,
  },
  {
    num: "02",
    title: "Orçamento mensal e contas da casa",
    text: "Acompanhe limites por categoria, saiba quanto falta até ao próximo salário e receba avisos de água, luz, renda ou internet.",
    detail: "Alertas visuais antes do orçamento esgotar.",
    icon: Smartphone,
    wide: false,
  },
  {
    num: "03",
    title: "Empréstimos e valores a receber",
    text: "Registe dinheiro emprestado, recebimentos parciais e adiantamentos numa área separada para não misturar com o seu gasto mensal.",
    detail: "Histórico claro de quanto já foi devolvido.",
    icon: HandCoins,
    wide: false,
  },
  {
    num: "04",
    title: "Privacidade, comprovativos e relatórios",
    text: "Anexe fotografias privadas de recibos, oculte todos os valores no ecrã em locais públicos e exporte relatórios limpos por mês.",
    detail: "Funciona como app instalável no telemóvel e no computador.",
    icon: FileText,
    wide: true,
  },
] as const;

const FAQ_ITEMS = [
  {
    q: "Preciso de ligar a minha senha do banco ou do M-Pesa?",
    a: "Não. O Melfy nunca pede senhas bancárias nem PIN móvel. Pode registar movimentos em segundos e, no iPhone, automatizar leituras de SMS com o Melfy Connect.",
  },
  {
    q: "Posso usar no telemóvel e no computador?",
    a: "Sim. O Melfy foi desenhado para telemóvel primeiro e funciona também no navegador do computador como aplicação instalável (Android, iOS e Desktop).",
  },
  {
    q: "Os meus comprovativos e saldos ficam protegidos?",
    a: "Sim. Os ficheiros de comprovativos são privados da sua conta e a barra superior inclui um botão imediato para ocultar valores quando estiver em público.",
  },
  {
    q: "Qual é a diferença entre o plano Pessoal e o Avançado?",
    a: "O plano Pessoal cobre receitas, despesas, orçamento mensal e empréstimos gratuitamente. O plano Avançado desbloqueia multi-carteiras, metas de poupança, comprovativos e exportação de relatórios.",
  },
] as const;

function ForestWalletIllustration() {
  return (
    <div className="relative mx-auto flex h-56 w-full max-w-[300px] items-center justify-center">
      {/* Sculptural emerald pedestal */}
      <div
        aria-hidden="true"
        className="absolute bottom-2 h-10 w-52 rounded-[100%] bg-black/55 blur-md"
      />
      <div
        aria-hidden="true"
        className="absolute bottom-3 h-7 w-44 rounded-[100%] border border-emerald-200/10 bg-gradient-to-b from-[#1a4931] to-[#0a2115] shadow-2xl"
      />

      {/* Custom stitched leather wallet + metallic Melfy card SVG */}
      <svg
        viewBox="0 0 280 220"
        className="relative z-10 h-full w-full drop-shadow-[0_24px_32px_rgba(0,0,0,0.58)]"
        role="img"
        aria-label="Carteira verde-esmeralda com cartão Melfy"
      >
        <defs>
          <linearGradient id="melfySageCard" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#94b99d" />
            <stop offset="52%" stopColor="#568265" />
            <stop offset="100%" stopColor="#2c513a" />
          </linearGradient>
          <linearGradient id="melfyCardShine" x1="0%" y1="0%" x2="100%" y2="40%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.42" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="melfyLeather" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1b4d33" />
            <stop offset="55%" stopColor="#0e301f" />
            <stop offset="100%" stopColor="#071b10" />
          </linearGradient>
          <linearGradient id="melfyLeatherEdge" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#2e6f4c" />
            <stop offset="100%" stopColor="#091f13" />
          </linearGradient>
          <linearGradient id="brassSnap" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f3d8a3" />
            <stop offset="100%" stopColor="#b0823d" />
          </linearGradient>
        </defs>

        {/* Secondary dark inner card */}
        <g transform="translate(86, 46) rotate(12)">
          <rect
            x="0"
            y="0"
            width="136"
            height="86"
            rx="12"
            fill="#0d291a"
            stroke="#59896a"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
        </g>

        {/* Primary metallic sage Melfy card peeking out */}
        <g transform="translate(92, 18) rotate(18)">
          <rect
            x="0"
            y="0"
            width="144"
            height="92"
            rx="13"
            fill="url(#melfySageCard)"
            stroke="#d8f3dc"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          <rect x="0" y="0" width="144" height="92" rx="13" fill="url(#melfyCardShine)" />
          {/* EMV chip */}
          <rect
            x="16"
            y="30"
            width="22"
            height="17"
            rx="4"
            fill="#d9b77c"
            stroke="#9a7538"
            strokeWidth="1"
          />
          <path d="M23 30V47 M31 30V47 M16 38H38" stroke="#9a7538" strokeWidth="0.9" />
          {/* Melfy wordmark on card */}
          <text
            x="16"
            y="20"
            fill="#f4fbf5"
            fontSize="11"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, sans-serif"
            letterSpacing="0.04em"
          >
            MELFY.
          </text>
          {/* Overlapping circles emblem */}
          <circle cx="113" cy="68" r="9.5" fill="#e2c893" fillOpacity="0.88" />
          <circle cx="124" cy="68" r="9.5" fill="#f5faf6" fillOpacity="0.86" />
        </g>

        {/* Wallet body back */}
        <g transform="translate(48, 68) rotate(-4)">
          <rect
            x="0"
            y="0"
            width="156"
            height="112"
            rx="22"
            fill="url(#melfyLeather)"
            stroke="url(#melfyLeatherEdge)"
            strokeWidth="2"
          />
          {/* Stitched inner pocket seam */}
          <rect
            x="8"
            y="10"
            width="140"
            height="92"
            rx="16"
            fill="none"
            stroke="#599872"
            strokeOpacity="0.45"
            strokeWidth="1.2"
            strokeDasharray="4 3.5"
          />
          {/* Front pocket curve */}
          <path
            d="M0 32 C46 38, 110 38, 156 28 L156 90 C156 102, 146 112, 134 112 L22 112 C10 112, 0 102, 0 90 Z"
            fill="#0b2819"
            stroke="#367a54"
            strokeOpacity="0.4"
            strokeWidth="1.2"
          />
          {/* Leather clasp strap */}
          <rect
            x="116"
            y="45"
            width="48"
            height="32"
            rx="14"
            fill="url(#melfyLeather)"
            stroke="#3e845d"
            strokeOpacity="0.55"
            strokeWidth="1.4"
          />
          <rect
            x="120"
            y="49"
            width="40"
            height="24"
            rx="10"
            fill="none"
            stroke="#6bb388"
            strokeOpacity="0.45"
            strokeWidth="1"
            strokeDasharray="3 2.5"
          />
          {/* Brass button snap */}
          <circle cx="136" cy="61" r="6.5" fill="url(#brassSnap)" />
          <circle cx="134.5" cy="59.5" r="2" fill="#fff7e2" fillOpacity="0.65" />
        </g>
      </svg>
    </div>
  );
}

function StepVisual({ stepIndex }: { stepIndex: number }) {
  if (stepIndex === 0) {
    return (
      <div className="space-y-4">
        <ForestWalletIllustration />
        <div className="rounded-2xl border border-emerald-200/15 bg-black/25 p-3.5 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-emerald-100/70">Saldo consolidado</p>
              <p className="tnum text-xl font-extrabold text-white">48.250,00 MT</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                <ArrowUp className="size-3.5" /> +32.000
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-rose-300">
                <ArrowDown className="size-3.5" /> -9.450
              </span>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5 text-xs">
            <div>
              <p className="text-emerald-100/60">M-Pesa</p>
              <p className="tnum font-bold text-white">12.400 MT</p>
            </div>
            <div>
              <p className="text-emerald-100/60">Banco</p>
              <p className="tnum font-bold text-white">31.500 MT</p>
            </div>
            <div>
              <p className="text-emerald-100/60">Carteira</p>
              <p className="tnum font-bold text-white">4.350 MT</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (stepIndex === 1) {
    const categories = [
      { name: "Alimentação", spent: "6.400 MT", limit: "10.000 MT", pct: 64 },
      { name: "Transporte", spent: "2.100 MT", limit: "5.000 MT", pct: 42 },
      { name: "Casa & Energia", spent: "4.800 MT", limit: "6.000 MT", pct: 80 },
    ];
    return (
      <div className="space-y-3 py-2">
        <div className="rounded-2xl border border-emerald-200/15 bg-black/25 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-semibold text-emerald-100/75">Orçamento do mês</p>
            <p className="tnum text-sm font-bold text-emerald-200">13.300 / 21.000 MT</p>
          </div>
          <div className="mt-3 space-y-3">
            {categories.map((cat) => (
              <div key={cat.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">{cat.name}</span>
                  <span className="tnum text-emerald-100/75">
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
        </div>
        <div className="rounded-2xl border border-emerald-200/15 bg-black/25 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-white">Meta · Fundo de Reserva</span>
            <span className="tnum font-bold text-emerald-300">74%</span>
          </div>
          <p className="tnum mt-1 text-lg font-extrabold text-white">18.500 / 25.000 MT</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 py-2">
      <div className="rounded-2xl border border-emerald-200/15 bg-black/25 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-emerald-400/15 text-emerald-200">
              <Receipt className="size-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-white">Comprovativo M-Pesa</p>
              <p className="text-xs text-emerald-100/70">Supermercado · guardado em anexo</p>
            </div>
          </div>
          <span className="tnum text-sm font-extrabold text-rose-300">-1.850 MT</span>
        </div>
      </div>
      <div className="rounded-2xl border border-emerald-200/15 bg-black/25 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-emerald-400/15 text-emerald-200">
              <HandCoins className="size-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-white">Valor a receber · João</p>
              <p className="text-xs text-emerald-100/70">1.500 MT devolvidos de 4.000 MT</p>
            </div>
          </div>
          <span className="tnum text-sm font-extrabold text-emerald-300">2.500 MT</span>
        </div>
      </div>
      <div className="rounded-2xl border border-emerald-200/15 bg-black/25 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-emerald-400/15 text-emerald-200">
              <EyeOff className="size-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-white">Modo discreto</p>
              <p className="text-xs text-emerald-100/70">
                Oculte os valores em público com 1 toque
              </p>
            </div>
          </div>
          <span className="tnum text-sm font-bold text-emerald-100/75">•••••</span>
        </div>
      </div>
    </div>
  );
}

function HomePage() {
  const [step, setStep] = useState(0);
  const current = HERO_STEPS[step] ?? HERO_STEPS[0]!;

  return (
    <PublicShell>
      {/* 1. Hero inspirado na tela verde-esmeralda com carteira & stepper interativo */}
      <section className="mx-auto max-w-6xl px-5 pb-14 pt-8 sm:px-8 md:pb-20 md:pt-14">
        <div className="grid items-stretch gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
          {/* Coluna esquerda: mensagem editorial + acção + factos concretos */}
          <div className="flex flex-col justify-between py-2">
            <div>
              <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-4">
                <div className="flex items-center gap-3">
                  <span className="tnum text-xs font-bold tracking-wider text-primary">
                    {current.index} / 03
                  </span>
                  <div className="flex items-center gap-1.5" role="tablist" aria-label="Passos">
                    {HERO_STEPS.map((item, idx) => (
                      <button
                        key={item.index}
                        type="button"
                        role="tab"
                        aria-selected={step === idx}
                        aria-label={`Ver passo ${item.index}`}
                        onClick={() => setStep(idx)}
                        className="h-1.5 rounded-full transition-all"
                        style={{
                          width: step === idx ? "2.25rem" : "1.15rem",
                          background:
                            step === idx ? "var(--grass-bright)" : "rgba(134, 239, 172, 0.22)",
                        }}
                      />
                    ))}
                  </div>
                </div>
                <Link
                  to="/precos"
                  className="shrink-0 whitespace-nowrap text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
                >
                  Saltar para planos
                </Link>
              </div>

              <h1 className="mt-7 text-balance text-4xl font-extrabold leading-[1.04] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                {current.headlineTop}
                <br />
                <span className="text-[#c5ebc0]">{current.headlineAccent}</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
                {current.description}
              </p>

              <p className="mt-4 text-xs font-medium tracking-wide text-muted-foreground">
                {current.meta}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Button
                  asChild
                  size="lg"
                  className="h-13 rounded-full bg-[#f4f7f1] px-8 text-base font-bold text-[#071f11] shadow-lg transition-transform hover:scale-[1.01] hover:bg-white"
                >
                  <Link to="/precos">
                    Começar agora <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Link
                  to="/auth"
                  search={{ mode: "signin", plan: undefined }}
                  className="inline-flex min-h-11 items-center gap-1.5 px-2 text-sm font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline"
                >
                  Já tenho conta · Entrar
                </Link>
              </div>
            </div>

            {/* Factos rápidos logo abaixo do CTA */}
            <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-border/60 pt-6">
              <div>
                <dt className="text-xs text-muted-foreground">Instituições</dt>
                <dd className="tnum mt-1 text-lg font-extrabold text-foreground sm:text-xl">
                  12+ em MZ
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Plano Avançado</dt>
                <dd className="tnum mt-1 text-lg font-extrabold text-foreground sm:text-xl">
                  150 MT/mês
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Comprovativos</dt>
                <dd className="mt-1 flex items-center gap-1.5 text-lg font-extrabold text-foreground sm:text-xl">
                  <ShieldCheck className="size-4 text-primary" />
                  Privados
                </dd>
              </div>
            </dl>
          </div>

          {/* Coluna direita: Cartão visual verde-esmeralda inspirado na referência */}
          <div
            className="relative flex flex-col justify-between overflow-hidden rounded-[2rem] border border-emerald-300/15 p-6 shadow-2xl sm:p-8"
            style={{
              background:
                "radial-gradient(ellipse 85% 60% at 50% 0%, rgba(74, 222, 128, 0.16) 0%, transparent 70%), linear-gradient(165deg, #163e28 0%, #0b2416 58%, #06150c 100%)",
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="tnum text-xs font-bold text-[#c5ebc0]">Passo {current.index} de 03</p>
                <h2 className="mt-1.5 text-xl font-extrabold tracking-tight text-white">
                  {current.cardTitle}
                </h2>
                <p className="mt-1 text-xs leading-5 text-emerald-100/75">{current.cardSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setStep((s) => (s + 1) % HERO_STEPS.length)}
                className="shrink-0 whitespace-nowrap rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
              >
                Seguinte →
              </button>
            </div>

            <div className="my-5">
              <StepVisual stepIndex={step} />
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1.5">
                {HERO_STEPS.map((item, idx) => (
                  <button
                    key={item.index}
                    type="button"
                    onClick={() => setStep(idx)}
                    aria-label={`Selecionar passo ${item.index}`}
                    className="h-2 rounded-full transition-all"
                    style={{
                      width: step === idx ? "1.75rem" : "0.5rem",
                      background: step === idx ? "#c5ebc0" : "rgba(255, 255, 255, 0.28)",
                    }}
                  />
                ))}
              </div>
              <Button
                asChild
                className="h-11 rounded-full bg-[#f4f7f1] px-6 text-sm font-bold text-[#071f11] hover:bg-white"
              >
                <Link to="/precos">
                  Explorar planos <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Instituições e carteiras moçambicanas suportadas */}
      <section className="border-y border-border/70 bg-background/50 py-8">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-primary">
                Feito para Moçambique
              </p>
              <h2 className="mt-1.5 text-lg font-bold text-foreground sm:text-xl">
                Carteiras móveis, bancos e dinheiro vivo no mesmo painel
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">
              Registo em Metical (MT) · sem pedir senhas bancárias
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
                  className="size-6 shrink-0 rounded-md object-contain"
                />
                <span className="truncate text-xs font-semibold text-foreground">{inst.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Bento grid assimétrico com as 4 capacidades principais */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 md:py-20">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">
              Como o Melfy trabalha consigo
            </p>
            <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
              Informação clara para decidir melhor todos os dias.
            </h2>
          </div>
          <Link
            to="/funcionalidades"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            Ver todas as funcionalidades <ArrowRight className="size-4" />
          </Link>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {CAPABILITIES.map((cap) => (
            <article
              key={cap.num}
              className={
                cap.wide
                  ? "melfy-glass-card flex flex-col justify-between md:col-span-2"
                  : "melfy-glass-card flex flex-col justify-between"
              }
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="tnum text-xs font-bold tracking-widest text-primary">
                    {cap.num}.
                  </span>
                  <cap.icon className="size-5 text-primary/85" />
                </div>
                <h3 className="mt-4 text-xl font-bold text-foreground">{cap.title}</h3>
                <p className="mt-2.5 text-sm leading-6 text-muted-foreground">{cap.text}</p>
              </div>
              <p className="mt-5 border-t border-border/50 pt-3 text-xs font-medium text-foreground/85">
                {cap.detail}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* 4. Planos e preços transparentes */}
      <section className="border-y border-border/70 bg-background/50 px-5 py-16 sm:px-8 md:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="mb-10 text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">
              Planos transparentes
            </p>
            <h2 className="mt-2 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
              Comece grátis ou desbloqueie tudo no Avançado.
            </h2>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">
              Sem surpresas. Escolha o nível ideal para organizar o seu mês.
            </p>
          </div>
          <PublicPlans />
        </div>
      </section>

      {/* 5. Perguntas frequentes antes do login */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <div className="mb-8 max-w-xl">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">
            Dúvidas rápidas
          </p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Tudo o que precisa saber antes de entrar
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {FAQ_ITEMS.map((item) => (
            <article key={item.q} className="melfy-glass-card">
              <h3 className="text-base font-bold text-foreground">{item.q}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.a}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 6. Chamada final */}
      <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
        <div className="melfy-glow-card flex flex-col items-start justify-between gap-6 rounded-3xl border p-8 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-extrabold text-foreground">
              O próximo passo começa com clareza.
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              Crie a sua conta em menos de 1 minuto ou entre para ver o seu saldo organizado.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
            <Button
              asChild
              size="lg"
              className="rounded-full bg-[#f4f7f1] px-7 font-bold text-[#071f11] hover:bg-white"
            >
              <Link to="/precos">
                Começar agora <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full px-6">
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
