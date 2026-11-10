"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { AgendaSemana } from "./AgendaSemana";
import { Balao } from "./Balao";
import { JanelaApp } from "./JanelaApp";

/** Passos: 0 vazio, 1 mensagem chega, 2 resposta e agenda preenche, 3 pausa. */
export function HeroDemo() {
  const reduzir = useReducedMotion();
  const [passo, setPasso] = useState(0);

  useEffect(() => {
    if (reduzir) {
      setPasso(2);
      return;
    }
    const t = setInterval(() => setPasso((p) => (p + 1) % 4), 1800);
    return () => clearInterval(t);
  }, [reduzir]);

  return (
    <JanelaApp ativo="agenda" titulo="Noroeste Clinic · Agenda da semana">
      <div className="grid gap-4 md:grid-cols-[1.5fr_1fr]">
        <AgendaSemana contexto="abertura" novo={passo >= 2 ? { dia: 1, hora: "09:00" } : undefined} />
        <section className="flex min-h-[220px] flex-col rounded-2xl border border-texto/10 bg-fundo">
          <p className="border-b border-texto/10 px-4 py-2 text-sm font-medium text-texto-suave">
            Conversa · paciente fictícia
          </p>
          <div
            role="log"
            aria-label="WhatsApp de abertura"
            className="flex flex-1 flex-col gap-2 p-3"
          >
            {passo >= 1 && <Balao de="paciente">Oi! Tem horário na terça?</Balao>}
            {passo >= 2 && <Balao de="bot">Tenho 09:00. Reservado pra você ✅</Balao>}
          </div>
        </section>
      </div>
    </JanelaApp>
  );
}
