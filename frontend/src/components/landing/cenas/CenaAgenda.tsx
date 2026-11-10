"use client";

import { useState } from "react";
import { AGENDA_BASE, DIAS } from "@/lib/agenda-demo";

export function CenaAgenda() {
  const [dia, setDia] = useState(1);
  const consultas = AGENDA_BASE.filter((a) => a.dia === dia);

  return (
    <div className="rounded-2xl border border-texto/10 bg-fundo p-5">
      <div role="group" aria-label="Dia da semana" className="flex flex-wrap gap-2">
        {DIAS.map((d, i) => (
          <button
            key={d}
            type="button"
            aria-pressed={i === dia}
            aria-label={`Agenda de ${d.toLowerCase()}`}
            onClick={() => setDia(i)}
            className={`max-lg:min-h-11 rounded-full px-4 py-2 text-sm ${
              i === dia ? "bg-acao text-white" : "border border-texto/15 hover:border-acao"
            }`}
          >
            {d}
          </button>
        ))}
      </div>
      <ul aria-label={`Consultas de ${DIAS[dia]}`} className="mt-5 space-y-3">
        {consultas.map((c) => (
          <li key={c.hora} className="animate-aparecer rounded-xl bg-fundo p-3">
            <p className="font-medium">
              {c.hora} · {c.nome}
            </p>
            {c.nota && <p className="mt-1 text-sm text-texto-suave">{c.nota}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
