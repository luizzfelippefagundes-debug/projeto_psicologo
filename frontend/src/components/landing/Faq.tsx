"use client";

import { PERGUNTAS } from "@/content/faq";
import { registrar } from "@/lib/track";
import { useHidratado } from "@/lib/useHidratado";

export function Faq() {
  const hidratado = useHidratado();
  return (
    <section
      id="perguntas"
      data-hidratado={hidratado}
      aria-labelledby="titulo-faq"
      className="bg-apoio py-20 sm:py-28"
    >
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <h2 id="titulo-faq" className="text-3xl font-extrabold tracking-tight sm:text-5xl">
          Perguntas frequentes
        </h2>
        <div className="mt-8 space-y-3">
          {PERGUNTAS.map((p) => (
            <details
              key={p.id}
              onToggle={(e) => {
                if (e.currentTarget.open) registrar("faq_aberta", p.id);
              }}
              className="group rounded-2xl bg-white p-5 shadow-sm"
            >
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-medium marker:content-none">
                {p.pergunta}
                <span
                  aria-hidden="true"
                  className="ml-4 text-2xl leading-none text-acao transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 text-texto-suave">{p.resposta}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
