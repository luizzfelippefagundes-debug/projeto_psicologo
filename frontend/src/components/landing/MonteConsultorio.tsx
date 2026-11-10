"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { MODULOS } from "@/content/modulos";
import { registrar } from "@/lib/track";
import { useHidratado } from "@/lib/useHidratado";
import { JanelaApp, type ItemMenu } from "./JanelaApp";

function rotulo(m: { nome: string; opcional?: boolean }): string {
  return m.opcional ? `${m.nome} (opcional)` : m.nome;
}

export function MonteConsultorio() {
  const hidratado = useHidratado();
  const [ligados, setLigados] = useState<Record<string, boolean>>(
    Object.fromEntries(MODULOS.map((m) => [m.id, m.ligadoPorPadrao])),
  );

  function alternar(id: string) {
    const agora = !ligados[id];
    setLigados((l) => ({ ...l, [id]: agora }));
    if (agora) registrar("modulo_ligado", id);
  }

  const ativos = MODULOS.filter((m) => ligados[m.id]);

  return (
    <section
      id="modulos"
      data-hidratado={hidratado}
      aria-labelledby="titulo-modulos"
      className="bg-apoio py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 id="titulo-modulos" className="text-3xl font-extrabold tracking-tight sm:text-5xl">
          Monte o seu consultório
        </h2>
        <p className="mt-3 max-w-xl text-texto-suave">
          Cada psicólogo usa só o que quiser. Ligue e desligue os módulos e veja o painel se montar.
        </p>

        <div className="mt-10 grid gap-8 md:grid-cols-2">
          <ul className="space-y-3">
            {MODULOS.map((m) => {
              const nomeRotulo = rotulo(m);
              return (
                <li key={m.id} className="flex items-start justify-between gap-4 rounded-2xl border border-texto/10 bg-white p-4 shadow-sm">
                  <div>
                    <p className="font-semibold">{nomeRotulo}</p>
                    <p className="mt-1 text-sm text-texto-suave">{m.descricao}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!!ligados[m.id]}
                    aria-label={nomeRotulo}
                    onClick={() => alternar(m.id)}
                    className="relative -my-2 -mr-1 h-11 w-14 shrink-0"
                  >
                    <span
                      className={`absolute left-1 top-2 h-7 w-12 rounded-full transition-colors ${
                        ligados[m.id] ? "bg-acao" : "bg-texto/55"
                      }`}
                    />
                    <span
                      className={`absolute top-2.5 h-6 w-6 rounded-full bg-white transition-all ${
                        ligados[m.id] ? "left-[1.65rem]" : "left-1.5"
                      }`}
                    />
                  </button>
                </li>
              );
            })}
          </ul>

          <JanelaApp
            ativo={(ativos[0]?.id ?? "agenda") as ItemMenu}
            modulos={ativos.map((m) => m.id as ItemMenu)}
            titulo="Seu consultório"
          >
            <section aria-label="Seu painel" className="min-h-[260px]">
              {ativos.length === 0 ? (
                <p className="py-10 text-center text-texto-suave">
                  Ligue um módulo para montar o painel.
                </p>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  <AnimatePresence initial={false}>
                    {ativos.map((m) => (
                      <motion.li
                        key={m.id}
                        layout
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                        className="rounded-2xl border border-texto/10 bg-fundo p-4"
                      >
                        <p className="font-semibold">{m.bloco}</p>
                        <p className="mt-1 text-xs text-texto-suave">{rotulo(m)}</p>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </section>
          </JanelaApp>
        </div>
      </div>
    </section>
  );
}
