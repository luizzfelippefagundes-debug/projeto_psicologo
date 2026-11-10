"use client";

import { useState } from "react";

export function CenaFechamento() {
  const [pacientes, setPacientes] = useState(6);
  const mensagens = pacientes * 2 + 1;

  return (
    <section aria-label="Exemplo do dia" className="rounded-2xl border border-texto/10 bg-fundo p-5">
      <p className="text-sm text-texto-suave">Quantos pacientes num dia? (exemplo ilustrativo)</p>
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setPacientes((p) => Math.max(1, p - 1))}
          className="max-lg:min-h-11 min-h-11 rounded-full border border-texto/20 px-4 py-2 text-sm hover:border-acao"
        >
          Menos pacientes
        </button>
        <span className="min-w-8 text-center text-2xl">{pacientes}</span>
        <button
          type="button"
          onClick={() => setPacientes((p) => Math.min(12, p + 1))}
          className="max-lg:min-h-11 min-h-11 rounded-full border border-texto/20 px-4 py-2 text-sm hover:border-acao"
        >
          Mais pacientes
        </button>
      </div>
      <output aria-live="polite" className="mt-5 block text-lg">
        Neste exemplo saem <strong className="text-4xl font-extrabold text-acao">{mensagens} mensagens</strong>{" "}
        sozinhas: um lembrete e uma confirmação por paciente, mais um parabéns de aniversário.
      </output>
    </section>
  );
}
