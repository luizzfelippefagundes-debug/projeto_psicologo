"use client";

import { useEffect, useState } from "react";
import { Download, Smartphone, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const STORAGE_DISMISSED = "pwa_notificacao_dispensada";

export function NotificacaoPwa() {
  const [promptInstall, setPromptInstall] = useState<BeforeInstallPromptEvent | null>(null);
  const [jaInstalado, setJaInstalado] = useState(false);
  const [dispensado, setDispensado] = useState(true);
  const [modalIosAberto, setModalIosAberto] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    // 1. Checa se já está rodando instalado como PWA
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true;

    if (standalone) {
      setJaInstalado(true);
      return;
    }

    // 2. Checa se o usuário já dispensou nesta sessão
    const jaDispensou = sessionStorage.getItem(STORAGE_DISMISSED) === "true";
    if (jaDispensou) {
      setDispensado(true);
    } else {
      setDispensado(false);
    }

    // 3. Detecta iOS
    const ua = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(ua);
    setIsIos(isIosDevice);

    // 4. Captura evento nativo do Chrome/Android/Edge
    const handler = (e: Event) => {
      e.preventDefault();
      setPromptInstall(e as BeforeInstallPromptEvent);
      if (!jaDispensou) {
        setDispensado(false);
      }
    };

    window.addEventListener("beforeinstallprompt", handler);

    window.addEventListener("appinstalled", () => {
      setJaInstalado(true);
      setPromptInstall(null);
      setDispensado(true);
    });

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
    };
  }, []);

  function handleDispensar() {
    setDispensado(true);
    try {
      sessionStorage.setItem(STORAGE_DISMISSED, "true");
    } catch {}
  }

  async function handleInstalar() {
    if (promptInstall) {
      promptInstall.prompt();
      const choice = await promptInstall.userChoice;
      if (choice.outcome === "accepted") {
        setJaInstalado(true);
      }
      setPromptInstall(null);
      setDispensado(true);
    } else if (isIos) {
      setModalIosAberto(true);
    } else {
      alert(
        "Para instalar no seu dispositivo: toque no menu do navegador (3 pontinhos) e selecione 'Adicionar à tela inicial' ou 'Instalar aplicativo'."
      );
    }
  }

  if (jaInstalado || dispensado) {
    return (
      <>
        {modalIosAberto && (
          <ModalIos onClose={() => setModalIosAberto(false)} />
        )}
      </>
    );
  }

  return (
    <>
      {/* Notificação Flutuante / Toast PWA */}
      <aside
        aria-label="Notificação de instalação do aplicativo"
        className="fixed bottom-[calc(5.2rem+env(safe-area-inset-bottom))] left-3 right-3 z-40 mx-auto max-w-md animate-aparecer sm:bottom-6 sm:left-auto sm:right-6"
      >
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-accent/30 bg-card/95 p-3.5 shadow-[0_12px_32px_var(--color-shadow)] backdrop-blur-md sm:p-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-sm">
              <Download className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-bold text-fg sm:text-[14px]">
                Instalar aplicativo
              </p>
              <p className="truncate text-[11.5px] text-muted sm:text-[12px]">
                Adicione à tela inicial para acesso rápido
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleInstalar}
              className="rounded-xl bg-accent px-3 py-1.5 text-[12px] font-bold text-white shadow-sm transition hover:bg-accent-dark active:scale-95 cursor-pointer"
            >
              Instalar
            </button>
            <button
              type="button"
              onClick={handleDispensar}
              className="rounded-xl p-1.5 text-muted transition hover:bg-black/5 hover:text-fg dark:hover:bg-white/10 cursor-pointer"
              title="Dispensar notificação"
              aria-label="Dispensar notificação"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Modal instrutivo para iPhone / iPad */}
      {modalIosAberto && (
        <ModalIos onClose={() => setModalIosAberto(false)} />
      )}
    </>
  );
}

function ModalIos({ onClose }: { onClose: () => void }) {
  return (
    <div className="animar-fundo fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
      <div className="animar-folha rolagem-contida max-h-[85dvh] w-full max-w-sm space-y-4 overflow-y-auto rounded-t-2xl border border-border bg-card p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pb-6">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2 font-bold text-fg">
            <Smartphone className="size-5 text-accent" />
            <span>Instalar no iPhone / iPad</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted hover:text-fg"
          >
            <X className="size-4" />
          </button>
        </div>

        <ol className="space-y-3 text-xs text-muted leading-relaxed list-decimal pl-4">
          <li>
            No Safari, toque no botão de{" "}
            <strong className="text-fg">Compartilhar</strong> (ícone de quadrado
            com seta para cima na barra inferior).
          </li>
          <li>
            Role para baixo e selecione{" "}
            <strong className="text-fg">"Adicionar à Tela de Início"</strong>.
          </li>
          <li>
            Toque em <strong className="text-fg">"Adicionar"</strong> no canto
            superior direito.
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="min-h-12 w-full rounded-xl bg-accent text-[14px] font-bold text-white transition hover:opacity-95"
        >
          Entendido
        </button>
      </div>
    </div>
  );
}

// Mantemos o alias BotaoInstalarPwa por compatibilidade retroativa
export const BotaoInstalarPwa = NotificacaoPwa;
