"use client";

import { Printer } from "lucide-react";

export function BotaoImprimir() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2 text-xs font-bold text-white shadow transition cursor-pointer"
    >
      <Printer className="size-4" />
      <span>Imprimir / Salvar PDF</span>
    </button>
  );
}
