import { useState } from "react";
import { CheckCircle2, Download, Monitor, PlusSquare, Share, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePWAInstall } from "@/lib/pwa";

export function PWAInstallHeaderButton() {
  const { canPromptNative, isInstalled, promptInstall } = usePWAInstall();

  if (isInstalled || !canPromptNative) return null;

  return (
    <button
      type="button"
      aria-label="Instalar aplicação Melfy"
      title="Instalar no ecrã inicial"
      onClick={() => void promptInstall()}
      className="melfy-top-pill-btn cursor-pointer"
    >
      <Download className="size-4" />
    </button>
  );
}

export function PWAInstallCard() {
  const { canPromptNative, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  async function handleInstallClick() {
    if (canPromptNative) {
      const outcome = await promptInstall();
      if (outcome === "manual") setGuideOpen(true);
      return;
    }
    setGuideOpen(true);
  }

  return (
    <>
      <section className="melfy-glass-card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            <img
              src="/pwa-192x192.png"
              alt="Ícone da aplicação Melfy"
              width={52}
              height={52}
              className="size-13 shrink-0 rounded-[14px] shadow-md"
            />
            <div className="min-w-0">
              <h2 className="font-bold text-foreground">Instalar no telemóvel ou computador</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {isInstalled
                  ? "O Melfy já está instalado como aplicação neste dispositivo."
                  : "Adicione o ícone oficial do Melfy ao ecrã inicial para abrir em ecrã inteiro e mais depressa."}
              </p>
            </div>
          </div>

          {isInstalled ? (
            <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--accent-grass-soft)] px-3.5 py-1.5 text-xs font-semibold text-primary">
              <CheckCircle2 className="size-4" /> Instalado
            </span>
          ) : (
            <Button
              type="button"
              onClick={() => void handleInstallClick()}
              className="w-full shrink-0 rounded-full sm:w-auto"
            >
              <Download className="size-4" />
              {canPromptNative ? "Instalar aplicação" : "Adicionar ao ecrã"}
            </Button>
          )}
        </div>
      </section>

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Adicionar Melfy ao ecrã inicial</DialogTitle>
            <DialogDescription>
              Guarde o atalho oficial com o logótipo Melfy no seu telemóvel ou computador.
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] p-4">
            <img
              src="/pwa-192x192.png"
              alt="Pré-visualização do ícone Melfy"
              width={60}
              height={60}
              className="size-15 shrink-0 rounded-[16px] shadow-lg"
            />
            <div className="min-w-0">
              <p className="font-bold text-foreground">Melfy</p>
              <p className="text-xs text-muted-foreground">Gestão Financeira · Ecrã inteiro</p>
            </div>
          </div>

          {isIOS ? (
            <ol className="space-y-3 text-sm text-foreground">
              <li className="flex items-start gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--accent-grass-soft)] text-xs font-bold text-primary">
                  1
                </span>
                <span>
                  No Safari, toque no botão{" "}
                  <span className="inline-flex items-center gap-1 font-semibold">
                    Partilhar <Share className="size-3.5 text-primary" />
                  </span>{" "}
                  na barra inferior.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--accent-grass-soft)] text-xs font-bold text-primary">
                  2
                </span>
                <span>
                  Deslize e escolha{" "}
                  <span className="inline-flex items-center gap-1 font-semibold">
                    Adicionar ao ecrã principal <PlusSquare className="size-3.5 text-primary" />
                  </span>
                  .
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--accent-grass-soft)] text-xs font-bold text-primary">
                  3
                </span>
                <span>Confirme em &ldquo;Adicionar&rdquo; no canto superior direito.</span>
              </li>
            </ol>
          ) : (
            <div className="space-y-3 text-sm text-foreground">
              <div className="flex items-start gap-3 rounded-xl border border-[var(--border-hairline)] p-3">
                <Smartphone className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <p className="font-semibold">Android (Chrome / Edge)</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Toque no menu ⋮ do navegador e selecione &ldquo;Instalar aplicação&rdquo; ou
                    &ldquo;Adicionar ao ecrã inicial&rdquo;.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-[var(--border-hairline)] p-3">
                <Monitor className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <p className="font-semibold">Computador (Chrome / Edge)</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Clique no ícone de instalação na barra de endereço ou abra o menu do navegador e
                    escolha &ldquo;Instalar Melfy&rdquo;.
                  </p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
