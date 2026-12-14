"use client";

import { useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Calendar } from "lucide-react";
import { Modal } from "@/components/Modal";
import {
  addMonthsISO,
  formatDiaMesCurto,
  formatDiaSemanaCurto,
  formatMesAno,
  getMonthGrid,
  getTodayISO,
} from "@/lib/format";

const DIAS_SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];

export function AgendarDataPicker({
  dataSelecionada,
  onSelect,
}: {
  dataSelecionada: string;
  onSelect: (dataISO: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [mesReferencia, setMesReferencia] = useState(() => dataSelecionada.slice(0, 8) + "01");
  const hojeISO = getTodayISO();
  const celulas = getMonthGrid(mesReferencia);

  function abrir() {
    setMesReferencia(dataSelecionada.slice(0, 8) + "01");
    setAberto(true);
  }

  function selecionar(diaISO: string) {
    onSelect(diaISO);
    setAberto(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        className="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border border-teal-600/20 bg-teal-50/70 px-4 py-3.5 text-left transition hover:border-teal-600/40 hover:bg-teal-50 dark:border-teal-400/20 dark:bg-teal-500/10 dark:hover:border-teal-400/35"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700/10 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
          <Calendar className="h-5 w-5" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-700/80 dark:text-teal-300/80">
            Data escolhida
          </p>
          <p className="text-[15px] font-bold text-slate-900 dark:text-white">
            {dataSelecionada === hojeISO
              ? `Hoje · ${formatDiaMesCurto(dataSelecionada)}`
              : `${formatDiaSemanaCurto(dataSelecionada)}, ${formatDiaMesCurto(dataSelecionada)}`}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-teal-800 shadow-xs dark:bg-[#1C2529] dark:text-teal-300">
          Alterar
          <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.5} />
        </span>
      </button>

      <Modal open={aberto} onClose={() => setAberto(false)} title="Escolher data">
        <div>
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              aria-label="Mês anterior"
              onClick={() => setMesReferencia((m) => addMonthsISO(m, -1))}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-slate-500 transition hover:bg-teal-500/10 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
            </button>
            <span className="text-[15px] font-bold capitalize text-slate-900 dark:text-white">
              {formatMesAno(mesReferencia)}
            </span>
            <button
              type="button"
              aria-label="Próximo mês"
              onClick={() => setMesReferencia((m) => addMonthsISO(m, 1))}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-slate-500 transition hover:bg-teal-500/10 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {DIAS_SEMANA.map((d, i) => (
              <div
                key={i}
                className="flex h-8 items-center justify-center text-[11.5px] font-bold text-slate-400"
              >
                {d}
              </div>
            ))}
            {celulas.map((diaISO, i) => {
              if (!diaISO) return <div key={i} />;
              const passado = diaISO < hojeISO;
              const ehHoje = diaISO === hojeISO;
              const ehSelecionado = diaISO === dataSelecionada;
              return (
                <button
                  key={diaISO}
                  type="button"
                  disabled={passado}
                  onClick={() => selecionar(diaISO)}
                  className={`flex h-10 cursor-pointer items-center justify-center rounded-full text-[13.5px] font-semibold transition-all disabled:cursor-not-allowed ${
                    ehSelecionado
                      ? "bg-teal-700 text-white shadow-sm dark:bg-teal-500 dark:text-slate-950"
                      : passado
                        ? "text-slate-300 dark:text-slate-700"
                        : ehHoje
                          ? "border border-teal-600/40 text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-500/15"
                          : "text-slate-800 hover:bg-teal-50 dark:text-slate-200 dark:hover:bg-white/10"
                  }`}
                >
                  {Number(diaISO.slice(8, 10))}
                </button>
              );
            })}
          </div>
        </div>
      </Modal>
    </>
  );
}
