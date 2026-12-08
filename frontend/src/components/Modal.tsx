"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

export function Modal({
  open,
  onClose,
  title,
  children,
  size = "default",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  size?: "default" | "xl";
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      // No celular sobe do rodapé e ocupa a largura toda; do sm pra cima segue
      // centralizado como antes.
      className="fixed inset-0 z-[200] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        // 90dvh e não 90vh: no celular o vh conta a barra do navegador recolhida,
        // então o rodapé do modal (onde fica o botão de salvar) caía fora da tela.
        className={`rolagem-contida max-h-[88dvh] w-full ${
          size === "xl" ? "max-w-5xl" : "max-w-lg"
        } overflow-y-auto rounded-t-2xl border border-border bg-card p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-[0_10px_30px_var(--color-shadow)] sm:max-h-[90dvh] sm:rounded-2xl sm:pb-6`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* O cabeçalho gruda no topo: em formulário longo no celular você perde de
            vista o título e o X depois de rolar um pouco. */}
        <div className="sticky -top-6 z-10 -mx-6 mb-5 flex items-center justify-between gap-3 bg-card px-6 pb-3 pt-1">
          <h2 className="text-[17px] font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted active:bg-accent-soft md:hover:bg-accent-soft md:hover:text-fg"
          >
            <X className="h-4 w-4" strokeWidth={2.25} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
