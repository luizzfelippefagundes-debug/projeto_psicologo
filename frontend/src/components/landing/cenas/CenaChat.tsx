"use client";

import { useEffect, useRef, useState } from "react";
import { AgendaSemana } from "../AgendaSemana";
import { Balao } from "../Balao";
import {
  conversaInicial,
  MENSAGEM_INICIAL,
  responder,
  SUGESTOES_INICIAIS,
  type Conversa,
} from "@/lib/chat-script";
import { registrar } from "@/lib/track";

type Msg = { de: "paciente" | "bot"; texto: string };

export function CenaChat() {
  const [conversa, setConversa] = useState<Conversa>(conversaInicial());
  const [msgs, setMsgs] = useState<Msg[]>([{ de: "bot", texto: MENSAGEM_INICIAL }]);
  const [sugestoes, setSugestoes] = useState<string[]>([...SUGESTOES_INICIAIS]);
  const [texto, setTexto] = useState("");
  const logRef = useRef<HTMLDivElement>(null);

  // A conversa rola sozinha até a última mensagem.
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  function enviar(entrada: string) {
    const limpo = entrada.trim();
    if (!limpo) return;
    registrar("chat_usado", undefined, true);
    const r = responder(conversa, limpo);
    const recomecou = r.conversa.etapa === "inicio" && conversa.etapa === "fim";
    setMsgs((anteriores) => {
      const base = recomecou ? [] : [...anteriores, { de: "paciente" as const, texto: limpo }];
      return [...base, ...r.mensagens.map((t) => ({ de: "bot" as const, texto: t }))];
    });
    setConversa(r.conversa);
    setSugestoes(r.sugestoes);
    setTexto("");
  }

  const novo =
    conversa.etapa === "fim" && conversa.dia !== undefined && conversa.hora
      ? { dia: conversa.dia, hora: conversa.hora }
      : undefined;

  return (
    <div className="grid gap-4">
      <section
        aria-label="WhatsApp de exemplo"
        className="flex min-h-[260px] flex-col overflow-hidden rounded-2xl border border-texto/10 bg-fundo"
      >
        <p className="border-b border-texto/10 px-4 py-2 text-sm font-medium text-texto-suave">
          Conversa · paciente fictícia
        </p>
        <div
          ref={logRef}
          role="log"
          aria-live="polite"
          aria-label="Conversa de exemplo"
          className="flex max-h-[190px] min-h-[130px] flex-1 flex-col gap-2 overflow-y-auto p-3"
        >
          {msgs.map((m, i) => (
            <Balao key={i} de={m.de}>
              {m.texto}
            </Balao>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5 px-3 pb-2">
          {sugestoes.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => enviar(s)}
              className="max-lg:min-h-11 rounded-full border border-acao px-4 py-1 text-sm font-medium text-acao hover:bg-acao hover:text-white"
            >
              {s}
            </button>
          ))}
        </div>
        <form
          className="flex gap-2 border-t border-texto/10 p-2"
          onSubmit={(e) => {
            e.preventDefault();
            enviar(texto);
          }}
        >
          <input
            aria-label="Escreva uma mensagem"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Escreva uma mensagem"
            className="min-w-0 flex-1 max-lg:min-h-11 rounded-full border border-texto/15 bg-white px-4 py-2 text-base lg:px-3 lg:text-sm"
          />
          <button type="submit" className="max-lg:min-h-11 rounded-full bg-acao px-5 text-sm font-medium text-white lg:px-4">
            Enviar
          </button>
        </form>
      </section>
      <AgendaSemana contexto="cena do WhatsApp" novo={novo} />
    </div>
  );
}
