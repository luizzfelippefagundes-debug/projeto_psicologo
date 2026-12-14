"use client";

import { useAuth, useUser } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  Check,
  Clock,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { agendarPublico, getHorariosPublico, type ProfissionalPublico } from "@/lib/apiPublico";
import { Select } from "@/components/Select";
import { AgendarDataPicker } from "@/components/AgendarDataPicker";
import { formatDiaMesCurto, formatDiaSemanaCurto, getTodayISO } from "@/lib/format";

const PASSOS = [
  { num: 1, label: "Atendimento", curto: "Serviço" },
  { num: 2, label: "Data e horário", curto: "Horário" },
  { num: 3, label: "Confirmar", curto: "Confirmar" },
];

const INPUT_CLASSE =
  "w-full min-h-[46px] rounded-2xl border border-black/[0.08] bg-slate-50/70 px-4 py-3 text-[16px] text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-teal-600 focus:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:bg-[#182125] sm:text-[14px]";

export function AgendamentoWizard({
  slug,
  profissional,
}: {
  slug: string;
  profissional: ProfissionalPublico;
}) {
  const router = useRouter();
  const { getToken } = useAuth();
  const { user } = useUser();

  const [passo, setPasso] = useState(1);
  const [localId, setLocalId] = useState(String(profissional.locais[0]?.id ?? ""));
  const tiposAtendimento = profissional.tipos_atendimento ?? [];
  const [tipoId, setTipoId] = useState(
    tiposAtendimento.length === 1 ? String(tiposAtendimento[0].id) : "",
  );
  const tipoEscolhido = tiposAtendimento.find((t) => String(t.id) === tipoId) ?? null;
  const [data, setData] = useState(getTodayISO);
  const [horarios, setHorarios] = useState<string[]>([]);
  const [carregandoHorarios, setCarregandoHorarios] = useState(false);
  const [horarioEscolhido, setHorarioEscolhido] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [dataNascimento, setDataNascimento] = useState("");
  const [lgpd, setLgpd] = useState(false);
  const [estimulacao, setEstimulacao] = useState<"sim" | "nao" | "">("");
  const [erro, setErro] = useState<string | null>(null);
  const [confirmado, setConfirmado] = useState(false);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    if (user?.fullName) setNome(user.fullName);
  }, [user]);

  useEffect(() => {
    setHorarioEscolhido(null);
  }, [localId, data, tipoId]);

  useEffect(() => {
    if (passo !== 2 || !localId || !data) return;
    setCarregandoHorarios(true);
    getToken().then((token) => {
      if (!token) return;
      getHorariosPublico(slug, Number(localId), data, token, tipoEscolhido?.duracao_minutos)
        .then((r) => setHorarios(r.horarios))
        .catch(() => setHorarios([]))
        .finally(() => setCarregandoHorarios(false));
    });
  }, [passo, slug, localId, data, getToken, tipoEscolhido?.duracao_minutos]);

  async function confirmar() {
    if (!horarioEscolhido) return;
    setErro(null);
    setCarregando(true);
    const token = await getToken();
    if (!token) {
      setErro("Sessão expirada. Recarregue a página e faça login de novo.");
      setCarregando(false);
      return;
    }
    try {
      await agendarPublico(token, {
        slug,
        local_id: Number(localId),
        data_hora: `${data}T${horarioEscolhido}:00-03:00`,
        tipo_atendimento_id: tipoId ? Number(tipoId) : null,
        nome: nome || undefined,
        telefone: telefone || undefined,
        data_nascimento: dataNascimento || undefined,
        consentimento_lgpd: lgpd,
        procedimento_estimulacao: estimulacao === "sim",
      });
      setConfirmado(true);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu pra agendar.");
    } finally {
      setCarregando(false);
    }
  }

  const localNome = profissional.locais.find((l) => String(l.id) === localId)?.nome ?? "";

  if (confirmado) {
    return (
      <div className="mx-auto max-w-lg">
        <div className="rounded-3xl border border-black/[0.06] bg-white p-8 text-center shadow-[0_4px_20px_rgba(15,23,42,0.04)] dark:border-white/[0.07] dark:bg-[#141B1F]">
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
            <CalendarCheck2 className="h-7 w-7" />
          </span>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Consulta agendada!
          </h1>
          <p className="mt-1.5 text-[13.5px] text-slate-500 dark:text-slate-400">
            Seu horário com <strong className="text-slate-800 dark:text-slate-200">{profissional.nome}</strong> está reservado.
          </p>

          <div className="mt-6 space-y-2 rounded-2xl border border-black/[0.06] bg-slate-50/70 p-4 text-left text-[13.5px] dark:border-white/[0.06] dark:bg-white/[0.03]">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Data e hora</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {formatDiaSemanaCurto(data)}, {formatDiaMesCurto(data)} às {horarioEscolhido}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Local</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{localNome}</span>
            </div>
            {tipoEscolhido && (
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Atendimento</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{tipoEscolhido.nome}</span>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Link
              href={`/agendar/${slug}`}
              className="flex-1 rounded-full border border-black/[0.08] bg-white px-5 py-3 text-[13.5px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#1C2529] dark:text-slate-200"
            >
              Voltar ao Início
            </Link>
            <button
              type="button"
              onClick={() => router.push(`/agendar/${slug}/perfil`)}
              className="flex-1 cursor-pointer rounded-full bg-teal-700 px-5 py-3 text-[13.5px] font-bold text-white transition hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
            >
              Ver minhas consultas
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      {/* Cabeçalho sereno */}
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/10 px-3 py-1 text-[11.5px] font-semibold text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
          <Sparkles className="h-3.5 w-3.5" />
          Agendamento online
        </span>
        <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Agendar sua sessão
        </h1>
        <p className="mt-1 text-[13.5px] text-slate-500 dark:text-slate-400">
          Com {profissional.nome} · escolha o melhor momento para você
        </p>
      </div>

      {/* Indicador de passos */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-black/[0.06] bg-white p-1.5 dark:border-white/[0.07] dark:bg-[#141B1F] sm:gap-2">
        {PASSOS.map((p) => {
          const concluido = passo > p.num;
          const ativo = passo === p.num;
          return (
            <div
              key={p.num}
              className={`flex select-none items-center justify-center gap-1.5 rounded-xl px-1.5 py-2 text-[11.5px] font-semibold transition-all sm:gap-2 sm:px-2 sm:text-[12px] ${
                ativo
                  ? "bg-teal-700 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950"
                  : concluido
                    ? "bg-teal-500/10 text-teal-700 dark:text-teal-300"
                    : "text-slate-400 dark:text-slate-500"
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                  ativo
                    ? "bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950"
                    : concluido
                      ? "bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-950"
                      : "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400"
                }`}
              >
                {concluido ? <Check className="h-3 w-3" strokeWidth={3} /> : p.num}
              </span>
              <span className="sm:hidden">{p.curto}</span>
              <span className="hidden truncate sm:inline">{p.label}</span>
            </div>
          );
        })}
      </div>

      {/* Card principal do passo */}
      <div className="rounded-3xl border border-black/[0.06] bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.07] dark:bg-[#141B1F] sm:p-7">
        {passo === 1 && (
          <div className="space-y-6">
            {/* Local de atendimento */}
            <div>
              <label className="mb-2.5 flex items-center gap-1.5 text-[13px] font-bold text-slate-800 dark:text-slate-200">
                <MapPin className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                Onde você prefere ser atendido(a)?
              </label>
              {profissional.locais.length <= 4 ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {profissional.locais.map((l) => {
                    const ativo = localId === String(l.id);
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setLocalId(String(l.id))}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-2xl border px-4 py-3.5 text-left transition-all ${
                          ativo
                            ? "border-teal-600 bg-teal-50/80 text-teal-900 shadow-xs dark:border-teal-400 dark:bg-teal-500/15 dark:text-white"
                            : "border-black/[0.08] bg-slate-50/60 text-slate-700 hover:border-teal-600/35 dark:border-white/[0.08] dark:bg-white/[0.025] dark:text-slate-300"
                        }`}
                      >
                        <span className="text-[14px] font-semibold">{l.nome}</span>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            ativo
                              ? "border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950"
                              : "border-slate-300 dark:border-slate-600"
                          }`}
                        >
                          {ativo && <Check className="h-3 w-3" strokeWidth={3} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <Select
                  value={localId}
                  onChange={setLocalId}
                  options={profissional.locais.map((l) => ({ value: String(l.id), label: l.nome }))}
                />
              )}
            </div>

            {/* Tipos de atendimento */}
            {tiposAtendimento.length > 0 && (
              <div>
                <label className="mb-2.5 flex items-center gap-1.5 text-[13px] font-bold text-slate-800 dark:text-slate-200">
                  <Clock className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                  Tipo de atendimento
                </label>
                <div className="space-y-2.5">
                  {tiposAtendimento.map((t) => {
                    const ativo = tipoId === String(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTipoId(String(t.id))}
                        className={`flex w-full cursor-pointer items-start justify-between gap-3 rounded-2xl border p-4 text-left transition-all ${
                          ativo
                            ? "border-teal-600 bg-teal-50/80 shadow-xs dark:border-teal-400 dark:bg-teal-500/15"
                            : "border-black/[0.08] bg-slate-50/60 hover:border-teal-600/35 dark:border-white/[0.08] dark:bg-white/[0.025]"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14.5px] font-bold text-slate-900 dark:text-white">
                              {t.nome}
                            </span>
                            <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                              {t.duracao_minutos} min
                            </span>
                          </div>
                          {t.descricao && (
                            <p className="mt-1 text-[12.5px] text-slate-500 dark:text-slate-400">
                              {t.descricao}
                            </p>
                          )}
                          {t.valor > 0 && (
                            <p className="mt-1.5 text-[13px] font-bold text-teal-700 dark:text-teal-300">
                              R$ {t.valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                              {t.cobranca === "fechado" ? " · processo completo" : ""}
                            </p>
                          )}
                        </div>
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            ativo
                              ? "border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950"
                              : "border-slate-300 dark:border-slate-600"
                          }`}
                        >
                          {ativo && <Check className="h-3 w-3" strokeWidth={3} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setPasso(2)}
              disabled={!localId || (tiposAtendimento.length > 0 && !tipoId)}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-teal-700 px-5 py-3.5 text-[14px] font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              Escolher data e horário
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {passo === 2 && (
          <div className="space-y-5">
            <AgendarDataPicker dataSelecionada={data} onSelect={setData} />

            <div>
              <p className="mb-3 text-[13px] font-bold text-slate-800 dark:text-slate-200">
                Horários disponíveis
              </p>

              {carregandoHorarios ? (
                <div className="flex items-center justify-center gap-2 py-10 text-[13.5px] text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                  Buscando horários livres...
                </div>
              ) : horarios.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-black/[0.1] bg-slate-50/70 p-6 text-center dark:border-white/[0.1] dark:bg-white/[0.02]">
                  <Clock className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                  <p className="text-[14px] font-semibold text-slate-700 dark:text-slate-200">
                    Nenhum horário livre nesta data
                  </p>
                  <p className="mt-1 text-[12.5px] text-slate-500 dark:text-slate-400">
                    Clique em &ldquo;Alterar&rdquo; acima para testar outro dia.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {horarios.map((h) => {
                    const ativo = horarioEscolhido === h;
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setHorarioEscolhido(h)}
                        className={`cursor-pointer rounded-2xl border py-3 text-[13.5px] font-bold transition-all active:scale-[0.97] ${
                          ativo
                            ? "border-teal-700 bg-teal-700 text-white shadow-sm dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950"
                            : "border-black/[0.08] bg-slate-50/70 text-slate-800 hover:border-teal-600/40 hover:bg-teal-50/60 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-slate-200 dark:hover:border-teal-400/40"
                        }`}
                      >
                        {h}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPasso(1)}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-5 py-3 text-[13.5px] font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#1C2529] dark:text-slate-300"
              >
                <ArrowLeft className="h-4 w-4" />
                Voltar
              </button>
              <button
                type="button"
                onClick={() => setPasso(3)}
                disabled={!horarioEscolhido}
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-teal-700 px-5 py-3 text-[14px] font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950"
              >
                Continuar
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {passo === 3 && horarioEscolhido && (
          <div className="space-y-5">
            {/* Resumo limpo */}
            <div className="rounded-2xl border border-teal-600/15 bg-teal-50/60 p-4 dark:border-teal-400/15 dark:bg-teal-500/10">
              <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                Resumo da consulta
              </p>
              <div className="space-y-2 text-[13.5px]">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-400">Profissional</span>
                  <span className="font-bold text-slate-900 dark:text-white">{profissional.nome}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-400">Local</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{localNome}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-400">Data e horário</span>
                  <span className="font-bold text-teal-800 dark:text-teal-300">
                    {formatDiaSemanaCurto(data)}, {formatDiaMesCurto(data)} às {horarioEscolhido}
                  </span>
                </div>
                {tipoEscolhido && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">Atendimento</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {tipoEscolhido.nome}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Dados do paciente */}
            <div className="space-y-3.5">
              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300">
                  Nome completo
                </label>
                <input
                  type="text"
                  placeholder="Seu nome completo"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className={INPUT_CLASSE}
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300">
                    WhatsApp
                  </label>
                  <input
                    type="tel"
                    placeholder="(00) 90000-0000"
                    value={telefone}
                    onChange={(e) => setTelefone(e.target.value)}
                    className={INPUT_CLASSE}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300">
                    Data de nascimento
                  </label>
                  <input
                    type="date"
                    value={dataNascimento}
                    onChange={(e) => setDataNascimento(e.target.value)}
                    className={INPUT_CLASSE}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300">
                  Tipo de procedimento
                </label>
                <Select
                  value={estimulacao}
                  onChange={(v) => setEstimulacao(v as "sim" | "nao")}
                  placeholder="É consulta de estimulação/tDCS?"
                  options={[
                    { value: "nao", label: "Não, é consulta regular" },
                    { value: "sim", label: "Sim, é estimulação/tDCS" },
                  ]}
                />
              </div>
            </div>

            {/* Consentimento LGPD */}
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-black/[0.06] bg-slate-50/70 p-3.5 text-[13px] text-slate-700 dark:border-white/[0.07] dark:bg-white/[0.025] dark:text-slate-300">
              <input
                type="checkbox"
                checked={lgpd}
                onChange={(e) => setLgpd(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-teal-700"
              />
              <span className="leading-relaxed">
                Concordo com o tratamento dos meus dados de saúde para fins de atendimento clínico, conforme a LGPD.
              </span>
            </label>

            {erro && (
              <p className="rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-[13px] font-semibold text-rose-600 dark:text-rose-400">
                {erro}
              </p>
            )}

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setPasso(2)}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-5 py-3 text-[13.5px] font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#1C2529] dark:text-slate-300"
              >
                <ArrowLeft className="h-4 w-4" />
                Voltar
              </button>
              <button
                type="button"
                onClick={confirmar}
                disabled={carregando || !nome || !telefone || !lgpd}
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-teal-700 px-5 py-3.5 text-[14px] font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950"
              >
                {carregando ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                {carregando ? "Confirmando..." : "Confirmar agendamento"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
