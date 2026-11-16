"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  Wind,
  Play,
  Pause,
  RotateCcw,
  PhoneCall,
  ShieldAlert,
  ArrowLeft,
  Sparkles,
  HeartHandshake,
  CheckCircle2,
} from "lucide-react";

type FaseRespiracao = "inspire" | "segure" | "expire" | "pausa";

export function PortalPacienteRespiracao({ slug }: { slug: string }) {
  const [ativo, setAtivo] = useState(false);
  const [fase, setFase] = useState<FaseRespiracao>("inspire");
  const [segundosRestantes, setSegundosRestantes] = useState(4);
  const [ciclosCompletos, setCiclosCompletos] = useState(0);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!ativo) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setSegundosRestantes((prev) => {
        if (prev > 1) {
          return prev - 1;
        }

        // Troca de fase
        if (fase === "inspire") {
          setFase("segure");
          return 7;
        } else if (fase === "segure") {
          setFase("expire");
          return 8;
        } else if (fase === "expire") {
          setCiclosCompletos((c) => c + 1);
          setFase("inspire");
          return 4;
        }
        return 4;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [ativo, fase]);

  function reiniciar() {
    setAtivo(false);
    setFase("inspire");
    setSegundosRestantes(4);
    setCiclosCompletos(0);
  }

  const instrucaoFase = {
    inspire: {
      titulo: "Inspire pelo nariz",
      descricao: "Puxe o ar suave e profundamente expandindo o abdômen",
      corCirculo: "scale-125 border-teal-500 bg-teal-500/20 text-teal-600 shadow-[0_0_50px_rgba(20,184,166,0.3)]",
    },
    segure: {
      titulo: "Segure a respiração",
      descricao: "Mantenha o ar nos pulmões com calma e tranquilidade",
      corCirculo: "scale-125 border-amber-500 bg-amber-500/20 text-amber-600 shadow-[0_0_50px_rgba(245,158,11,0.3)]",
    },
    expire: {
      titulo: "Expire pela boca",
      descricao: "Solte todo o ar bem devagar, esvaziando o peito",
      corCirculo: "scale-90 border-indigo-500 bg-indigo-500/10 text-indigo-500 shadow-[0_0_30px_rgba(99,102,241,0.2)]",
    },
    pausa: {
      titulo: "Pronto para começar",
      descricao: "Aperte o botão abaixo para iniciar o exercício de respiração 4-7-8",
      corCirculo: "scale-100 border-border bg-hover/30 text-fg",
    },
  };

  const configAtual = ativo ? instrucaoFase[fase] : instrucaoFase.pausa;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500/15 px-2.5 py-0.5 text-xs font-bold text-teal-600 border border-teal-500/30">
              <Wind className="h-3.5 w-3.5" />
              SOS Ansiedade & Respiração 4-7-8
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-fg">
              Acalme sua Mente e Corpo
            </h1>
            <p className="text-xs sm:text-sm text-muted">
              A técnica de respiração 4-7-8 regula o sistema nervoso parassimpático e reduz crises de ansiedade em minutos.
            </p>
          </div>
          <Link
            href={`/agendar/${slug}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-fg hover:bg-hover transition w-fit"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao Início
          </Link>
        </div>
      </div>

      {/* Grid Principal: Exercício + Técnicas de Acolhimento */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Exercício Interativo (7 cols) */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-border bg-card p-8 shadow-[0_8px_24px_var(--color-shadow)] flex flex-col items-center justify-center text-center space-y-6 min-h-[460px]">
            {/* Círculo Animado de Respiração */}
            <div className="relative flex items-center justify-center">
              <div
                className={`w-48 h-48 sm:w-56 sm:h-56 rounded-full border-4 flex flex-col items-center justify-center transition-all duration-1000 ease-in-out ${configAtual.corCirculo}`}
              >
                {ativo ? (
                  <>
                    <span className="text-4xl sm:text-5xl font-black">
                      {segundosRestantes}s
                    </span>
                    <span className="mt-2 text-xs font-bold uppercase tracking-wider">
                      {configAtual.titulo}
                    </span>
                  </>
                ) : (
                  <>
                    <Wind className="h-10 w-10 text-teal-500 animate-pulse" />
                    <span className="mt-2 text-xs font-bold text-muted">Respiração 4-7-8</span>
                  </>
                )}
              </div>
            </div>

            {/* Instrução da Fase Atual */}
            <div className="max-w-sm space-y-1">
              <h3 className="text-base font-extrabold text-fg">{configAtual.titulo}</h3>
              <p className="text-xs text-muted leading-relaxed">
                {configAtual.descricao}
              </p>
            </div>

            {/* Controles de Ação */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setAtivo(!ativo)}
                className={`flex items-center gap-2 rounded-xl px-6 py-3 text-xs font-bold text-white shadow-md active:scale-95 transition cursor-pointer ${
                  ativo ? "bg-amber-600 hover:bg-amber-700" : "bg-teal-600 hover:bg-teal-700"
                }`}
              >
                {ativo ? (
                  <>
                    <Pause className="h-4 w-4" /> Pausar
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" /> Iniciar Respiração
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={reiniciar}
                className="flex items-center gap-1.5 rounded-xl border border-border bg-hover/30 px-4 py-3 text-xs font-bold text-muted hover:text-fg hover:bg-hover active:scale-95 transition cursor-pointer"
                title="Reiniciar exercício"
              >
                <RotateCcw className="h-4 w-4" />
                Reiniciar
              </button>
            </div>

            {/* Contador de Ciclos */}
            <div className="inline-flex items-center gap-2 rounded-xl bg-hover/40 px-3 py-1.5 text-xs text-muted">
              <CheckCircle2 className="h-3.5 w-3.5 text-teal-500" />
              <span>
                <strong>{ciclosCompletos}</strong> ciclo(s) completo(s) nesta sessão
              </span>
            </div>
          </div>
        </div>

        {/* Coluna da Direita: Técnicas de Acolhimento & SOS (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Técnica 5-4-3-2-1 Grounding */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] space-y-3">
            <h3 className="text-sm font-extrabold text-fg flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent" />
              Técnica de Aterramento (5-4-3-2-1)
            </h3>
            <p className="text-xs text-muted">
              Se você estiver sentindo muita ansiedade ou pensamentos acelerados, olhe ao seu redor e identifique:
            </p>

            <ul className="space-y-2 text-xs text-fg">
              <li className="flex items-start gap-2 rounded-lg bg-hover/20 p-2 border border-border/50">
                <span className="font-extrabold text-accent">👁️ 5</span>
                <span>Coisas que você pode <strong>ver</strong> ao seu redor.</span>
              </li>
              <li className="flex items-start gap-2 rounded-lg bg-hover/20 p-2 border border-border/50">
                <span className="font-extrabold text-accent">🖐️ 4</span>
                <span>Coisas que você pode <strong>tocar</strong> (sua roupa, a mesa, o chão).</span>
              </li>
              <li className="flex items-start gap-2 rounded-lg bg-hover/20 p-2 border border-border/50">
                <span className="font-extrabold text-accent">👂 3</span>
                <span>Sons que você pode <strong>ouvir</strong> neste momento.</span>
              </li>
              <li className="flex items-start gap-2 rounded-lg bg-hover/20 p-2 border border-border/50">
                <span className="font-extrabold text-accent">👃 2</span>
                <span>Aromas que você pode <strong>sentir o cheiro</strong>.</span>
              </li>
              <li className="flex items-start gap-2 rounded-lg bg-hover/20 p-2 border border-border/50">
                <span className="font-extrabold text-accent">👅 1</span>
                <span>Sabor que você pode <strong>degustar</strong> (um gole d&apos;água).</span>
              </li>
            </ul>
          </div>

          {/* Banner de Emergência CVV */}
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-amber-600" />
              <h3 className="text-sm font-extrabold text-amber-800 dark:text-amber-300">
                Apoio Emocional Imediato (CVV)
              </h3>
            </div>
            <p className="text-xs text-amber-900/80 dark:text-amber-200/80 leading-relaxed">
              Você não precisa passar por isso sozinho(a). Se estiver em crise extrema, entre em contato com o Centro de Valorização da Vida. O atendimento é gratuito, sigiloso e 24 horas por dia.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <a
                href="tel:188"
                className="flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow hover:bg-amber-700 transition"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                Ligar 188 (Gratuito)
              </a>
              <a
                href="https://cvv.org.br"
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-amber-600/40 px-3 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 transition"
              >
                Chat Online
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
