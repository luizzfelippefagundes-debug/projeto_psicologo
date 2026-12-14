"use client";

import { useAuth, useUser } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  cancelarSessaoPublica,
  getMeuPerfil,
  getMinhasSessoes,
  type PerfilPublico,
  type SessaoPublica,
} from "@/lib/apiPublico";
import { iniciais, formatDataHoraBrasilia } from "@/lib/format";
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileSignature,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Video,
  X,
} from "lucide-react";

export function PerfilPaciente({ slug }: { slug: string }) {
  const { getToken } = useAuth();
  const { user } = useUser();
  const [perfil, setPerfil] = useState<PerfilPublico | null>(null);
  const [sessoes, setSessoes] = useState<SessaoPublica[]>([]);
  const [carregado, setCarregado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmandoCancelamentoId, setConfirmandoCancelamentoId] = useState<number | null>(null);
  const [cancelandoId, setCancelandoId] = useState<number | null>(null);

  async function recarregar() {
    const token = await getToken();
    if (!token) {
      setErro("Sessão expirada. Recarregue a página e faça login de novo.");
      setCarregado(true);
      return;
    }
    try {
      const [dadosPerfil, dadosSessoes] = await Promise.all([
        getMeuPerfil(slug, token),
        getMinhasSessoes(slug, token),
      ]);
      setPerfil(dadosPerfil);
      setSessoes(dadosSessoes);
    } catch (e: unknown) {
      setErro(e instanceof Error ? e.message : "Erro ao carregar dados do perfil.");
    } finally {
      setCarregado(true);
    }
  }

  useEffect(() => {
    recarregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  async function cancelar(id: number) {
    setCancelandoId(id);
    try {
      const token = await getToken();
      if (!token) return;
      await cancelarSessaoPublica(id, slug, token);
      setConfirmandoCancelamentoId(null);
      await recarregar();
    } catch {
      setErro("Não foi possível cancelar a consulta agora.");
    } finally {
      setCancelandoId(null);
    }
  }

  const nome = perfil?.nome ?? user?.fullName ?? "Paciente";
  const email = perfil?.email ?? user?.primaryEmailAddress?.emailAddress ?? "";
  const telefone = perfil?.telefone ?? "";
  const agora = new Date();
  const proximasSessoes = sessoes.filter(
    (s) =>
      (s.status === "confirmada" || s.status === "agendada") &&
      new Date(s.data_hora) >= agora,
  );
  const sessoesPassadas = sessoes.filter(
    (s) => !proximasSessoes.some((p) => p.id === s.id),
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Cabeçalho do Perfil */}
      <section className="rounded-3xl border border-black/[0.06] bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.07] dark:bg-[#141B1F] sm:p-7">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-700 to-emerald-600 text-xl font-bold text-white shadow-sm">
              {iniciais(nome)}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                  {nome}
                </h1>
                <span className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  Ativo
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-slate-500 dark:text-slate-400">
                {telefone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                    {telefone}
                  </span>
                )}
                {email && (
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                    {email}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <Link
              href={`/agendar/${slug}/contratos`}
              className="inline-flex min-h-[44px] select-none touch-manipulation items-center justify-center gap-1.5 rounded-full border border-black/[0.08] bg-slate-50 px-4 py-2.5 text-[12.5px] font-semibold text-slate-700 transition active:scale-[0.98] hover:bg-slate-100 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-200"
            >
              <FileSignature className="h-3.5 w-3.5" />
              Contratos
              <ChevronRight className="hidden h-3.5 w-3.5 opacity-60 sm:inline" />
            </Link>
            <Link
              href={`/agendar/${slug}/novo`}
              className="inline-flex min-h-[44px] select-none touch-manipulation items-center justify-center gap-1.5 rounded-full bg-teal-700 px-5 py-2.5 text-[12.5px] font-bold text-white shadow-sm transition active:scale-[0.98] hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
            >
              <CalendarClock className="h-4 w-4" />
              Nova sessão
            </Link>
          </div>
        </div>

        {/* Mini contadores */}
        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-black/[0.06] pt-5 dark:border-white/[0.07]">
          <div className="rounded-2xl bg-slate-50/70 px-4 py-3 dark:bg-white/[0.03]">
            <p className="text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
              Próximas consultas
            </p>
            <p className="mt-0.5 text-xl font-bold text-slate-900 dark:text-white">
              {proximasSessoes.length}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50/70 px-4 py-3 dark:bg-white/[0.03]">
            <p className="text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
              Histórico total
            </p>
            <p className="mt-0.5 text-xl font-bold text-slate-900 dark:text-white">
              {sessoes.length}
            </p>
          </div>
        </div>
      </section>

      {erro && (
        <div className="rounded-2xl bg-rose-500/10 px-4 py-3 text-[13px] font-semibold text-rose-600 dark:text-rose-400">
          {erro}
        </div>
      )}

      {!carregado ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
          {/* Próximas consultas */}
          <section className="rounded-3xl border border-black/[0.06] bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.07] dark:bg-[#141B1F] sm:p-6 lg:col-span-6">
            <h2 className="mb-4 flex items-center gap-2 text-[15.5px] font-bold text-slate-900 dark:text-white">
              <Calendar className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              Próximas consultas
            </h2>

            {proximasSessoes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-black/[0.1] bg-slate-50/60 py-10 px-5 text-center dark:border-white/[0.1] dark:bg-white/[0.02]">
                <CalendarClock className="mx-auto mb-2 h-7 w-7 text-slate-400" />
                <p className="text-[14px] font-bold text-slate-700 dark:text-slate-200">
                  Sem consultas agendadas
                </p>
                <Link
                  href={`/agendar/${slug}/novo`}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-teal-700 px-4 py-2 text-[12.5px] font-bold text-white transition hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
                >
                  Escolher horário
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {proximasSessoes.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-black/[0.06] bg-slate-50/60 p-4 dark:border-white/[0.07] dark:bg-white/[0.025]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[14.5px] font-bold text-slate-900 dark:text-white">
                          {formatDataHoraBrasilia(s.data_hora)}
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                          {s.modalidade === "teleconsulta" ? (
                            <Video className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                          ) : (
                            <MapPin className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                          )}
                          {s.local_nome} ·{" "}
                          {s.modalidade === "teleconsulta" ? "Online" : "Presencial"}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        {s.status === "confirmada" ? "Confirmada" : "Agendada"}
                      </span>
                    </div>

                    <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2 border-t border-black/[0.05] pt-3 dark:border-white/[0.06]">
                      {confirmandoCancelamentoId === s.id ? (
                        <>
                          <span className="mr-auto text-[12px] font-medium text-rose-600 dark:text-rose-400">
                            Confirmar cancelamento?
                          </span>
                          <button
                            type="button"
                            onClick={() => setConfirmandoCancelamentoId(null)}
                            className="cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-semibold text-slate-500 hover:bg-slate-200/60 dark:text-slate-400"
                          >
                            Voltar
                          </button>
                          <button
                            type="button"
                            disabled={cancelandoId === s.id}
                            onClick={() => cancelar(s.id)}
                            className="cursor-pointer rounded-full bg-rose-600 px-3.5 py-1.5 text-[12px] font-bold text-white transition hover:bg-rose-700 disabled:opacity-50"
                          >
                            {cancelandoId === s.id ? "Cancelando..." : "Sim, cancelar"}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmandoCancelamentoId(s.id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-semibold text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
                        >
                          <X className="h-3.5 w-3.5" />
                          Cancelar sessão
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Histórico de sessões */}
          <section className="rounded-3xl border border-black/[0.06] bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.07] dark:bg-[#141B1F] sm:p-6 lg:col-span-6">
            <h2 className="mb-4 flex items-center gap-2 text-[15.5px] font-bold text-slate-900 dark:text-white">
              <Clock className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              Histórico de atendimentos
            </h2>

            {sessoesPassadas.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-black/[0.1] bg-slate-50/60 py-10 px-5 text-center dark:border-white/[0.1] dark:bg-white/[0.02]">
                <Clock className="mx-auto mb-2 h-7 w-7 text-slate-400" />
                <p className="text-[14px] font-bold text-slate-700 dark:text-slate-200">
                  Nenhum atendimento anterior
                </p>
                <p className="mt-1 text-[12.5px] text-slate-500 dark:text-slate-400">
                  Suas sessões concluídas aparecerão aqui.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {sessoesPassadas.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-black/[0.05] bg-slate-50/55 px-4 py-3.5 dark:border-white/[0.06] dark:bg-white/[0.02]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-bold text-slate-800 dark:text-slate-200">
                        {formatDataHoraBrasilia(s.data_hora)}
                      </p>
                      <p className="truncate text-[12px] text-slate-500 dark:text-slate-400">
                        {s.local_nome} ·{" "}
                        {s.modalidade === "teleconsulta" ? "Online" : "Presencial"}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        s.status === "cancelada"
                          ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                          : "bg-slate-200/70 text-slate-600 dark:bg-white/10 dark:text-slate-300"
                      }`}
                    >
                      {s.status === "cancelada"
                        ? "Cancelada"
                        : s.status === "concluida"
                          ? "Concluída"
                          : "Realizada"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
