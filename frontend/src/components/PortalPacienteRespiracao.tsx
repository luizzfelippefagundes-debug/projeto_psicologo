"use client";

import { useEffect, useState, useRef } from "react";
import {
  Wind,
  Play,
  Pause,
  RotateCcw,
  PhoneCall,
  HeartHandshake,
  Eye,
  Hand,
  Ear,
  Flower2,
  Coffee,
} from "lucide-react";

type FaseRespiracao = "inspire" | "segure" | "expire";

const ATERRAMENTO = [
  { num: 5, titulo: "Coisas que você vê", desc: "Olhe ao redor e nomeie 5 detalhes do ambiente.", Icon: Eye },
  { num: 4, titulo: "Coisas que você toca", desc: "Sinta a textura da roupa, da cadeira ou do chão.", Icon: Hand },
  { num: 3, titulo: "Sons que você ouve", desc: "Perceba 3 ruídos suaves próximos ou distantes.", Icon: Ear },
  { num: 2, titulo: "Cheiros no ar", desc: "Note 2 aromas ao seu redor neste instante.", Icon: Flower2 },
  { num: 1, titulo: "Algo que você sente", desc: "Respire fundo e reconheça que você está seguro(a).", Icon: Coffee },
];

export function PortalPacienteRespiracao({ slug: _slug }: { slug: string }) {
  const [ativo, setAtivo] = useState(false);
  const [fase, setFase] = useState<FaseRespiracao>("inspire");
  const [segundosRestantes, setSegundosRestantes] = useState(4);
  const [ciclosCompletos, setCiclosCompletos] = useState(0);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!ativo) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setSegundosRestantes((prev) => {
        if (prev > 1) return prev - 1;

        if (fase === "inspire") {
          setFase("segure");
          return 7;
        }
        if (fase === "segure") {
          setFase("expire");
          return 8;
        }
        setCiclosCompletos((c) => c + 1);
        setFase("inspire");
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

  const estadoVisual = !ativo
    ? {
        titulo: "Vamos respirar juntos",
        descricao: "Toque em iniciar e acompanhe o ritmo suave do círculo.",
        escala: "scale-95",
        anel: "from-teal-500/20 via-emerald-400/15 to-teal-600/20",
        borda: "border-teal-500/35",
      }
    : fase === "inspire"
      ? {
          titulo: "Inspire pelo nariz",
          descricao: "Puxe o ar devagar, expandindo o abdômen.",
          escala: "scale-115",
          anel: "from-teal-400/35 via-emerald-300/25 to-teal-500/35",
          borda: "border-teal-400",
        }
      : fase === "segure"
        ? {
            titulo: "Segure suavemente",
            descricao: "Relaxe os ombros e mantenha o ar com calma.",
            escala: "scale-115",
            anel: "from-amber-300/30 via-teal-300/20 to-emerald-400/30",
            borda: "border-amber-400/80",
          }
        : {
            titulo: "Expire pela boca",
            descricao: "Solte o ar bem devagar, esvaziando toda a tensão.",
            escala: "scale-85",
            anel: "from-sky-400/25 via-teal-400/20 to-indigo-400/25",
            borda: "border-sky-400/70",
          };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Cabeçalho */}
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-700 dark:bg-teal-400/15 dark:text-teal-300 sm:text-[11.5px]">
          <Wind className="h-3.5 w-3.5" />
          Respiração Guiada 4-7-8
        </span>
        <h1 className="mt-2 text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:mt-2.5 sm:text-3xl">
          Um momento para desacelerar
        </h1>
        <p className="mx-auto mt-1 max-w-lg text-[13px] text-slate-500 dark:text-slate-400 sm:mt-1.5 sm:text-[13.5px]">
          Esta técnica acalma o sistema nervoso e reduz a sensação de aperto no peito em poucos ciclos.
        </p>
      </div>

      {/* Santuário de Respiração */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#0E3638] via-[#124345] to-[#0B292B] px-5 py-8 text-center text-white shadow-[0_14px_40px_rgba(14,54,56,0.22)] sm:px-6 sm:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal-400/10 blur-3xl sm:h-80 sm:w-80"
        />

        {/* Orb respiratório */}
        <div className="relative mx-auto flex h-52 w-52 items-center justify-center sm:h-64 sm:w-64">
          <div
            className={`absolute inset-0 rounded-full bg-gradient-to-br ${estadoVisual.anel} transition-transform duration-[3500ms] ease-in-out ${estadoVisual.escala}`}
          />
          <div
            className={`relative flex h-36 w-36 flex-col items-center justify-center rounded-full border-2 ${estadoVisual.borda} bg-[#0F3335]/80 backdrop-blur-md transition-transform duration-[3500ms] ease-in-out sm:h-44 sm:w-44 ${estadoVisual.escala}`}
          >
            <span
              className="text-4xl font-bold tracking-tight text-white sm:text-5xl"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {ativo ? segundosRestantes : "4·7·8"}
            </span>
            <span className="mt-1 text-[10.5px] font-semibold uppercase tracking-widest text-teal-200/80 sm:text-[11px]">
              {ativo ? "segundos" : "pronto"}
            </span>
          </div>
        </div>

        <div className="relative mt-5 space-y-1 sm:mt-6 sm:space-y-1.5">
          <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">{estadoVisual.titulo}</h2>
          <p className="mx-auto max-w-sm text-[13px] text-teal-100/80 sm:text-[13.5px]">{estadoVisual.descricao}</p>
        </div>

        {/* Controles */}
        <div className="relative mt-6 flex flex-col items-center justify-center gap-2.5 sm:mt-7 sm:flex-row sm:gap-3">
          <button
            type="button"
            onClick={() => setAtivo((v) => !v)}
            className="inline-flex min-h-[46px] w-full max-w-xs cursor-pointer select-none touch-manipulation items-center justify-center gap-2 rounded-full bg-white px-7 py-3 text-[14px] font-bold text-[#0E3638] shadow-md transition hover:bg-teal-50 active:scale-[0.98] sm:w-auto"
          >
            {ativo ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {ativo ? "Pausar" : "Iniciar respiração"}
          </button>

          {(ativo || ciclosCompletos > 0) && (
            <button
              type="button"
              onClick={reiniciar}
              className="inline-flex min-h-[44px] w-full max-w-xs cursor-pointer select-none touch-manipulation items-center justify-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-5 py-3 text-[13.5px] font-semibold text-white transition hover:bg-white/20 active:scale-[0.98] sm:w-auto"
            >
              <RotateCcw className="h-4 w-4" />
              Reiniciar
            </button>
          )}
        </div>

        {ciclosCompletos > 0 && (
          <p className="relative mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1 text-[12px] font-semibold text-emerald-200">
            {ciclosCompletos} {ciclosCompletos === 1 ? "ciclo concluído" : "ciclos concluídos"}
          </p>
        )}
      </section>

      {/* Aterramento 5-4-3-2-1 + Apoio CVV */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-black/[0.06] bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.07] dark:bg-[#141B1F] sm:p-6 lg:col-span-8">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/10 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
              <HeartHandshake className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                Técnica de Aterramento 5-4-3-2-1
              </h3>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                Traga sua atenção suavemente de volta para o presente
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {ATERRAMENTO.map((item) => (
              <div
                key={item.num}
                className="flex items-start gap-3 rounded-2xl border border-black/[0.05] bg-slate-50/70 p-3.5 dark:border-white/[0.06] dark:bg-white/[0.025]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700/10 text-[13px] font-bold text-teal-800 dark:bg-teal-400/15 dark:text-teal-300">
                  {item.num}
                </span>
                <div>
                  <p className="text-[13px] font-bold text-slate-900 dark:text-white">{item.titulo}</p>
                  <p className="mt-0.5 text-[12px] leading-snug text-slate-500 dark:text-slate-400">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <aside className="flex flex-col justify-between rounded-3xl border border-rose-500/15 bg-rose-50/60 p-6 dark:border-rose-400/15 dark:bg-rose-950/20 lg:col-span-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/12 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-300">
              <PhoneCall className="h-3 w-3" />
              Apoio 24 horas
            </span>
            <h3 className="mt-3 text-[16px] font-bold text-slate-900 dark:text-white">
              Precisa conversar agora?
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
              Se estiver passando por um momento de crise intensa, o CVV oferece escuta gratuita, sigilosa e 24h por telefone ou chat.
            </p>
          </div>
          <a
            href="tel:188"
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-rose-600 px-5 py-3 text-[13.5px] font-bold text-white shadow-sm transition hover:bg-rose-700"
          >
            <PhoneCall className="h-4 w-4" />
            Ligar para o CVV (188)
          </a>
        </aside>
      </div>
    </div>
  );
}
