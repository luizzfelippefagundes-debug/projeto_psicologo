"use client";

import { registrar } from "@/lib/track";
import { useHidratado } from "@/lib/useHidratado";

export function ParaQuem() {
  const hidratado = useHidratado();
  return (
    <section
      id="para-quem"
      data-hidratado={hidratado}
      aria-labelledby="titulo-para-quem"
      className="bg-fundo py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <h2 id="titulo-para-quem" className="text-3xl font-extrabold tracking-tight sm:text-5xl">
        Para quem é
      </h2>
      <p className="mt-3 max-w-2xl text-lg text-texto-suave">
        Para o psicólogo autônomo que quer o consultório organizado num só lugar, sem montar um
        sistema por conta própria.
      </p>
      <div className="mt-8 flex flex-col gap-3 rounded-3xl border border-acao/30 bg-superficie p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <p>
          <strong>Em breve para clínicas.</strong> Se você tem uma equipe, queremos saber.
        </p>
        <a
          href="#lista-de-espera"
          onClick={() => registrar("clinica_interesse")}
          className="inline-flex min-h-11 w-fit items-center rounded-full border border-acao px-5 py-2 text-sm font-medium text-acao hover:bg-acao hover:text-white"
        >
          Quero ser avisado
        </a>
      </div>
      </div>
    </section>
  );
}
