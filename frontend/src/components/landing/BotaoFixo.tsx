"use client";

import { useEffect, useState } from "react";

/** Botão fixo "Lista de espera"; some quando o formulário ou o rodapé já estão na tela. */
export function BotaoFixo() {
  const [visivel, setVisivel] = useState(true);

  useEffect(() => {
    const candidatos: (Element | null)[] = [
      document.getElementById("lista-de-espera"),
      document.querySelector("footer"),
    ];
    const alvos = candidatos.filter((a): a is Element => !!a);
    if (alvos.length === 0) return;
    const naTela = new Set<Element>();
    const obs = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (e.isIntersecting) naTela.add(e.target);
          else naTela.delete(e.target);
        }
        setVisivel(naTela.size === 0);
      },
      { threshold: [0, 0.2] },
    );
    alvos.forEach((a) => obs.observe(a));
    return () => obs.disconnect();
  }, []);

  if (!visivel) return null;
  return (
    <a
      href="#lista-de-espera"
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 inline-flex min-h-11 items-center rounded-full bg-acao px-5 text-sm font-medium text-white shadow-lg hover:bg-acao-forte"
    >
      Lista de espera
    </a>
  );
}
