"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import { registrar } from "@/lib/track";
import { useHidratado } from "@/lib/useHidratado";
import { CenaAgenda } from "./cenas/CenaAgenda";
import { CenaAnamnese } from "./cenas/CenaAnamnese";
import { CenaChat } from "./cenas/CenaChat";
import { CenaFechamento } from "./cenas/CenaFechamento";
import { CenaSessao } from "./cenas/CenaSessao";
import { JanelaApp, type ItemMenu } from "./JanelaApp";

type Cena = {
  id: string;
  hora: string;
  titulo: string;
  texto: string;
  opcional?: boolean;
  Demo: ComponentType;
  menu: ItemMenu;
};

const CENAS: Cena[] = [
  {
    id: "chat",
    menu: "whatsapp",
    hora: "07:30",
    titulo: "O paciente marca pelo WhatsApp, de madrugada.",
    texto:
      "Enquanto você dorme, a conversa acontece e o horário entra na agenda. Experimente: escreva uma mensagem ou toque numa sugestão.",
    Demo: CenaChat,
  },
  {
    id: "agenda",
    menu: "agenda",
    hora: "08:00",
    titulo: "A agenda amanhece organizada.",
    texto:
      "Remarcações e lista de espera ficam resolvidas no próprio sistema. Toque num dia da semana para ver.",
    Demo: CenaAgenda,
  },
  {
    id: "anamnese",
    menu: "anamnese",
    hora: "09:00",
    titulo: "A anamnese chega respondida antes da consulta.",
    texto:
      "O paciente preenche antes e você chega à sessão já com as respostas e o mapeamento à mão. Alterne entre os dois.",
    Demo: CenaAnamnese,
  },
  {
    id: "sessao",
    menu: "plaud",
    hora: "10:00",
    titulo: "A sessão gravada vira rascunho do prontuário.",
    texto:
      "Com o Plaud, a gravação vira um resumo que você revisa e ajusta. Sem ele, o prontuário continua funcionando normalmente.",
    opcional: true,
    Demo: CenaSessao,
  },
  {
    id: "fim",
    menu: "agenda",
    hora: "18:00",
    titulo: "No fim do dia, os lembretes saem sozinhos.",
    texto:
      "Lembretes e parabéns saem no horário certo. Veja um exemplo do que deixa de ser feito à mão.",
    Demo: CenaFechamento,
  },
];

export function DiaDeConsultorio() {
  const hidratado = useHidratado();
  const [ativa, setAtiva] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    // Cena do painel fixo = a que ocupa mais área da tela (determinístico, inclusive no fim da
    // página, onde a última cena nunca chega ao centro). A medição "cena_vista" usa o observador.
    function atualizar() {
      let melhor = 0;
      let maior = -1;
      refs.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const visivel = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
        if (visivel > maior) {
          maior = visivel;
          melhor = i;
        }
      });
      setAtiva(melhor);
    }
    let quadro = 0;
    function agendar() {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(atualizar);
    }

    const obs = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          const i = Number((e.target as HTMLElement).dataset.indice);
          registrar("cena_vista", CENAS[i].id, true);
        }
        agendar();
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && obs.observe(el));
    window.addEventListener("scroll", agendar, { passive: true });
    window.addEventListener("resize", agendar);
    agendar();
    return () => {
      obs.disconnect();
      cancelAnimationFrame(quadro);
      window.removeEventListener("scroll", agendar);
      window.removeEventListener("resize", agendar);
    };
  }, []);

  return (
    <section
      id="como-funciona"
      data-hidratado={hidratado}
      aria-labelledby="titulo-dia"
      className="bg-fundo py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <p className="text-sm font-semibold uppercase tracking-wider text-acao">Como funciona</p>
        <h2 id="titulo-dia" className="mt-2 text-3xl font-extrabold tracking-tight sm:text-5xl">
          Um dia de consultório
        </h2>
        <p className="mt-4 max-w-xl text-lg text-texto-suave">
          Acompanhe um dia comum e veja cada parte entrar na hora certa.
        </p>

        <div className="mt-12 grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <ol className="min-w-0">
            {CENAS.map((c, i) => {
              const Demo = c.Demo;
              return (
                <li key={c.id}>
                  <article
                    ref={(el) => {
                      refs.current[i] = el;
                    }}
                    data-indice={i}
                    data-ativa={i === ativa}
                    aria-labelledby={`cena-${c.id}`}
                    className="flex flex-col justify-center py-8 lg:min-h-[60vh]"
                  >
                    <p className="w-fit rounded-full bg-apoio px-3 py-1 text-sm font-bold text-acao">
                      {c.hora}
                    </p>
                    <h3
                      id={`cena-${c.id}`}
                      className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl"
                    >
                      {c.titulo}
                    </h3>
                    {c.opcional && (
                      <p className="mt-3 inline-block w-fit rounded-full bg-apoio-forte px-3 py-1 text-xs font-semibold">
                        Módulo opcional
                      </p>
                    )}
                    <p className="mt-3 max-w-md text-lg text-texto-suave">{c.texto}</p>
                    <div className="mt-6 lg:hidden">
                      <JanelaApp ativo={c.menu}>
                        <Demo />
                      </JanelaApp>
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>

          <div className="hidden lg:block">
            <div className="sticky top-24">
              <JanelaApp ativo={CENAS[ativa].menu} className="min-h-[560px]">
                {CENAS.map((c, i) => {
                  const Demo = c.Demo;
                  return (
                    <div key={c.id} className={i === ativa ? "animate-aparecer" : "hidden"}>
                      <Demo />
                    </div>
                  );
                })}
              </JanelaApp>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
