"use client";

import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

const RESUMO =
  "Rascunho gerado a partir da gravação (exemplo fictício). A paciente relatou cansaço ao longo da semana e dificuldade para desligar do trabalho à noite. Combinou-se observar o sono nos próximos dias e retomar o tema na próxima sessão. Conteúdo sujeito à revisão e ao ajuste do profissional.";

export function CenaSessao() {
  const ref = useRef<HTMLElement>(null);
  const visivel = useInView(ref, { once: true, amount: 0.4 });
  const reduzir = useReducedMotion();
  const [n, setN] = useState(0);
  const [rodada, setRodada] = useState(0);

  useEffect(() => {
    if (reduzir) {
      setN(RESUMO.length);
      return;
    }
    if (!visivel) return;
    setN(0);
    const t = setInterval(() => {
      setN((v) => {
        if (v >= RESUMO.length) {
          clearInterval(t);
          return v;
        }
        return Math.min(v + 3, RESUMO.length);
      });
    }, 25);
    return () => clearInterval(t);
  }, [visivel, reduzir, rodada]);

  return (
    <section ref={ref} aria-label="Resumo da sessão" className="rounded-2xl border border-texto/10 bg-fundo p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium">Resumo da sessão</p>
        <span className="rounded-full bg-apoio-forte px-3 py-1 text-sm font-medium">Módulo opcional</span>
      </div>
      <p className="mt-4 min-h-[9rem] text-sm leading-relaxed">
        <span className="sr-only">{RESUMO}</span>
        <span aria-hidden="true" data-testid="resumo-digitado">
          {RESUMO.slice(0, n)}
        </span>
      </p>
      <button
        type="button"
        onClick={() => setRodada((r) => r + 1)}
        className="mt-2 max-lg:min-h-11 min-h-11 rounded-full border border-texto/20 px-4 py-2 text-sm hover:border-acao"
      >
        Ver de novo
      </button>
    </section>
  );
}
