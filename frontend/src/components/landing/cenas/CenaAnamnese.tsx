"use client";

import { useState } from "react";
import { AREAS_DEMO, RESPOSTAS_DEMO } from "@/lib/anamnese-demo";
import { RadarClinico } from "../RadarClinico";

export function CenaAnamnese() {
  const [aba, setAba] = useState<"respostas" | "mapa">("respostas");

  return (
    <section aria-label="Anamnese de exemplo" className="rounded-2xl border border-texto/10 bg-fundo p-5">
      <p className="text-sm text-texto-suave">Paciente fictícia · anamnese preenchida antes da consulta</p>
      <div role="group" aria-label="Visualização" className="mt-3 flex gap-2">
        {(
          [
            ["respostas", "Respostas"],
            ["mapa", "Mapeamento"],
          ] as const
        ).map(([id, rotulo]) => (
          <button
            key={id}
            type="button"
            aria-pressed={aba === id}
            onClick={() => setAba(id)}
            className={`max-lg:min-h-11 rounded-full px-4 py-2 text-sm ${
              aba === id ? "bg-acao text-white" : "border border-texto/15 hover:border-acao"
            }`}
          >
            {rotulo}
          </button>
        ))}
      </div>
      <div className="mt-5">
        {aba === "respostas" ? (
          <dl className="animate-aparecer space-y-3 text-sm">
            {RESPOSTAS_DEMO.map((r) => (
              <div key={r.p}>
                <dt className="font-medium">{r.p}</dt>
                <dd className="text-texto-suave">{r.r}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <div className="animate-aparecer">
            <RadarClinico areas={AREAS_DEMO} />
            <p className="mt-3 text-sm text-texto-suave">
              Dados fictícios, só para ilustrar. O mapeamento organiza as respostas; não é diagnóstico.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
