"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  ExternalLink,
  MapPin,
  Video,
} from "lucide-react";
import {
  addMonthsISO,
  formatDataBrasilia,
  formatHoraBrasilia,
  formatMesAno,
  getMonthGrid,
  getTodayISO,
  type SessaoHistorico,
} from "@/lib/format";

const DIAS_SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];

const STATUS_LABEL: Record<string, string> = {
  confirmada: "Confirmada",
  concluida: "Concluída",
  cancelada: "Cancelada",
  reservado: "Reservado",
  nao_compareceu: "Não compareceu",
};

function dataISOBrasilia(isoDateTime: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date(isoDateTime));
}

export function CalendarioPaciente({
  sessoes,
  onDarBaixa,
}: {
  sessoes: SessaoHistorico[];
  onDarBaixa?: (sessao: SessaoHistorico) => void;
}) {
  const hojeISO = getTodayISO();

  const sessoesPorDia = useMemo(() => {
    const mapa = new Map<string, SessaoHistorico[]>();
    for (const s of sessoes) {
      const dia = dataISOBrasilia(s.data_hora);
      const lista = mapa.get(dia) ?? [];
      lista.push(s);
      mapa.set(dia, lista);
    }
    for (const [, lista] of mapa) {
      lista.sort((a, b) => new Date(a.data_hora).getTime() - new Date(b.data_hora).getTime());
    }
    return mapa;
  }, [sessoes]);

  const proximasSessoes = useMemo(() => {
    const agoraMs = Date.now();
    return sessoes
      .filter((s) => s.status !== "cancelada" && new Date(s.data_hora).getTime() >= agoraMs - 60 * 60 * 1000)
      .sort((a, b) => new Date(a.data_hora).getTime() - new Date(b.data_hora).getTime());
  }, [sessoes]);

  const mesInicial = useMemo(() => {
    if (proximasSessoes.length > 0) {
      return dataISOBrasilia(proximasSessoes[0].data_hora).slice(0, 8) + "01";
    }
    if (sessoes.length > 0) {
      return dataISOBrasilia(sessoes[0].data_hora).slice(0, 8) + "01";
    }
    return hojeISO.slice(0, 8) + "01";
  }, [proximasSessoes, sessoes, hojeISO]);

  const [mesReferencia, setMesReferencia] = useState(mesInicial);
  const [diaSelecionado, setDiaSelecionado] = useState<string | null>(() =>
    proximasSessoes.length > 0 ? dataISOBrasilia(proximasSessoes[0].data_hora) : null
  );

  const celulas = getMonthGrid(mesReferencia);
  const sessoesDoDia = diaSelecionado ? sessoesPorDia.get(diaSelecionado) ?? [] : [];

  const qtdNoMes = useMemo(() => {
    const prefixo = mesReferencia.slice(0, 7);
    let total = 0;
    for (const [dia, lista] of sessoesPorDia.entries()) {
      if (dia.startsWith(prefixo)) {
        total += lista.filter((s) => s.status !== "cancelada").length;
      }
    }
    return total;
  }, [mesReferencia, sessoesPorDia]);

  function corStatusDia(lista: SessaoHistorico[]) {
    if (lista.some((s) => s.status === "confirmada")) return "accent";
    if (lista.some((s) => s.status === "concluida")) return "emerald";
    if (lista.some((s) => s.status === "reservado")) return "amber";
    return "red";
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)] sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent-dark">
            <CalendarDays className="h-4.5 w-4.5" strokeWidth={2} />
          </span>
          <div>
            <h2 className="text-[15.5px] font-bold text-fg">Calendário de Sessões</h2>
            <p className="text-[12px] text-muted">
              {qtdNoMes === 0
                ? "Nenhuma sessão ativa neste mês"
                : `${qtdNoMes} ${qtdNoMes === 1 ? "sessão marcada" : "sessões marcadas"} neste mês`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setMesReferencia(hojeISO.slice(0, 8) + "01");
              setDiaSelecionado(hojeISO);
            }}
            className="mr-1 rounded-lg border border-border px-2.5 py-1 text-[11.5px] font-bold text-muted transition-colors hover:bg-accent-soft hover:text-fg"
          >
            Hoje
          </button>
          <button
            type="button"
            aria-label="Mês anterior"
            onClick={() => setMesReferencia((m) => addMonthsISO(m, -1))}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-accent-soft hover:text-fg"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
          </button>
          <span className="min-w-[128px] text-center text-[13.5px] font-bold capitalize text-fg">
            {formatMesAno(mesReferencia)}
          </span>
          <button
            type="button"
            aria-label="Próximo mês"
            onClick={() => setMesReferencia((m) => addMonthsISO(m, 1))}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-accent-soft hover:text-fg"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,320px)_1fr]">
        {/* Grade mensal */}
        <div>
          <div className="grid grid-cols-7 gap-1">
            {DIAS_SEMANA.map((d, i) => (
              <div
                key={i}
                className="flex h-8 items-center justify-center text-[11.5px] font-bold text-muted"
              >
                {d}
              </div>
            ))}
            {celulas.map((diaISO, i) => {
              if (!diaISO) return <div key={i} />;
              const lista = sessoesPorDia.get(diaISO);
              const temSessao = Boolean(lista && lista.length > 0);
              const ehHoje = diaISO === hojeISO;
              const selecionado = diaISO === diaSelecionado;
              const cor = lista ? corStatusDia(lista) : null;

              const estiloDia = selecionado
                ? "bg-accent text-white ring-2 ring-accent/30"
                : temSessao
                  ? cor === "emerald"
                    ? "bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 font-bold"
                    : cor === "amber"
                      ? "bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 font-bold"
                      : cor === "red"
                        ? "bg-red-500/10 text-red-400 hover:bg-red-500/20 font-semibold"
                        : "bg-accent-soft text-accent-dark hover:bg-accent/20 font-bold"
                  : ehHoje
                    ? "border border-accent text-accent font-bold hover:bg-accent-soft"
                    : "text-fg hover:bg-accent-soft/60";

              const corPonto = selecionado
                ? "bg-white"
                : cor === "emerald"
                  ? "bg-emerald-500"
                  : cor === "amber"
                    ? "bg-amber-500"
                    : cor === "red"
                      ? "bg-red-400"
                      : "bg-accent";

              return (
                <button
                  key={diaISO}
                  type="button"
                  onClick={() => setDiaSelecionado(diaISO)}
                  className={`relative flex h-10 items-center justify-center rounded-xl text-[13px] font-semibold transition-all ${estiloDia}`}
                >
                  {Number(diaISO.slice(8, 10))}
                  {temSessao && (
                    <span className={`absolute bottom-1.5 h-1.5 w-1.5 rounded-full ${corPonto}`} />
                  )}
                </button>
              );
            })}
          </div>

          {/* Legenda */}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border pt-3 text-[11px] text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-accent" />
              Agendada
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Concluída
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Reservada
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-red-400" />
              Cancelada/Falta
            </span>
          </div>
        </div>

        {/* Detalhes do dia selecionado + Próximas datas */}
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-sidebar/40 p-4">
          {diaSelecionado ? (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted">
                    Dia selecionado
                  </p>
                  <p className="text-[14.5px] font-bold text-fg">
                    {formatDataBrasilia(diaSelecionado)}
                  </p>
                </div>
                <Link
                  href={`/agenda?data=${diaSelecionado}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11.5px] font-bold text-fg transition-colors hover:border-accent hover:text-accent"
                >
                  <span>Abrir na Agenda</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>

              {sessoesDoDia.length === 0 ? (
                <p className="py-4 text-center text-[13px] text-muted">
                  Nenhuma sessão marcada para {formatDataBrasilia(diaSelecionado)}.
                </p>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {sessoesDoDia.map((s) => {
                    const pago = s.status_pagamento === "pago";
                    const podeDarBaixa =
                      !pago && s.status !== "cancelada" && s.status !== "nao_compareceu";
                    return (
                      <li
                        key={s.id}
                        className="rounded-xl border border-border bg-card p-3.5 shadow-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[14px] font-bold text-fg">
                            <Clock className="h-3.5 w-3.5 text-accent" />
                            {formatHoraBrasilia(s.data_hora)} · {s.duracao_minutos} min
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              s.status === "confirmada"
                                ? "bg-accent-soft text-accent-dark"
                                : s.status === "concluida"
                                  ? "bg-emerald-500/15 text-emerald-500"
                                  : s.status === "reservado"
                                    ? "bg-amber-500/15 text-amber-500"
                                    : "bg-red-500/10 text-red-500"
                            }`}
                          >
                            {STATUS_LABEL[s.status] ?? s.status}
                          </span>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
                          <span className="inline-flex items-center gap-1">
                            {s.modalidade === "teleconsulta" ? (
                              <Video className="h-3.5 w-3.5" />
                            ) : (
                              <MapPin className="h-3.5 w-3.5" />
                            )}
                            {s.modalidade === "teleconsulta" ? "Teleconsulta" : "Presencial"} · {s.local_nome}
                          </span>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                          {pago ? (
                            <span className="inline-flex items-center gap-1 text-[12px] font-bold text-emerald-500">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Pago
                              {s.valor_cobrado != null && (
                                <>
                                  {" "}· R${" "}
                                  {Number(s.valor_cobrado).toLocaleString("pt-BR", {
                                    minimumFractionDigits: 2,
                                  })}
                                </>
                              )}
                              {Number(s.desconto_valor ?? 0) > 0 && (
                                <span className="ml-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10.5px] text-amber-500">
                                  -R$ {Number(s.desconto_valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="text-[12px] font-semibold text-amber-500">
                              Pagamento pendente
                            </span>
                          )}

                          {podeDarBaixa && onDarBaixa && (
                            <button
                              type="button"
                              onClick={() => onDarBaixa(s)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11.5px] font-bold text-white transition-opacity hover:opacity-90"
                            >
                              <DollarSign className="h-3.5 w-3.5" />
                              Dar baixa / Desconto
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          ) : (
            <p className="py-2 text-[13px] text-muted">
              Clique em uma data destacada no calendário para ver os detalhes da sessão.
            </p>
          )}

          {/* Lista rápida de próximas datas marcadas */}
          {proximasSessoes.length > 0 && (
            <div className="mt-auto border-t border-border pt-3">
              <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-muted">
                Próximas datas marcadas ({proximasSessoes.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {proximasSessoes.slice(0, 8).map((s) => {
                  const dia = dataISOBrasilia(s.data_hora);
                  const ativo = dia === diaSelecionado;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setMesReferencia(dia.slice(0, 8) + "01");
                        setDiaSelecionado(dia);
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                        ativo
                          ? "border-accent bg-accent text-white"
                          : "border-border bg-card text-fg hover:border-accent"
                      }`}
                    >
                      {formatDataBrasilia(s.data_hora).slice(0, 5)} · {formatHoraBrasilia(s.data_hora)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
