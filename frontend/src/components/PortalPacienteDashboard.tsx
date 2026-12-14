"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth, useUser } from "@clerk/nextjs";
import {
  CalendarClock,
  Clock,
  MapPin,
  Check,
  CheckCircle2,
  Heart,
  Wind,
  FileSignature,
  User,
  Sparkles,
  Loader2,
  ChevronRight,
  ShieldCheck,
  Send,
  CloudRain,
  Cloud,
  Minus,
  Sun,
  Video,
  ArrowUpRight,
} from "lucide-react";
import {
  getMeuPerfil,
  getMinhasSessoes,
  type PerfilPublico,
  type SessaoPublica,
  type ProfissionalPublico,
} from "@/lib/apiPublico";
import { formatDataHoraBrasilia } from "@/lib/format";

const OPCOES_HUMOR = [
  {
    valor: 1,
    rotulo: "Difícil",
    Icon: CloudRain,
    ativo: "border-rose-400/70 bg-rose-50 text-rose-700 dark:border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-300",
  },
  {
    valor: 2,
    rotulo: "Sensível",
    Icon: Cloud,
    ativo: "border-amber-400/70 bg-amber-50 text-amber-700 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-300",
  },
  {
    valor: 3,
    rotulo: "Neutro",
    Icon: Minus,
    ativo: "border-slate-400/70 bg-slate-100 text-slate-800 dark:border-slate-400/40 dark:bg-slate-500/20 dark:text-slate-200",
  },
  {
    valor: 4,
    rotulo: "Bem",
    Icon: Sun,
    ativo: "border-teal-500/70 bg-teal-50 text-teal-700 dark:border-teal-400/40 dark:bg-teal-500/15 dark:text-teal-300",
  },
  {
    valor: 5,
    rotulo: "Ótimo",
    Icon: Sparkles,
    ativo: "border-emerald-500/70 bg-emerald-50 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
];

const ROTULOS_ANSIEDADE = ["Tranquilo", "Leve", "Moderada", "Elevada", "Intensa"];
const ROTULOS_SONO = ["Péssimo", "Agitado", "Regular", "Bom", "Revigorante"];

function saudacaoDoDia(): string {
  const hora = new Date().getHours();
  if (hora < 12) return "Bom dia";
  if (hora < 18) return "Boa tarde";
  return "Boa noite";
}

export function PortalPacienteDashboard({
  slug,
  profissional,
}: {
  slug: string;
  profissional: ProfissionalPublico;
}) {
  const { getToken } = useAuth();
  const { user } = useUser();
  const [perfil, setPerfil] = useState<PerfilPublico | null>(null);
  const [sessoes, setSessoes] = useState<SessaoPublica[]>([]);
  const [carregando, setCarregando] = useState(true);

  const [humor, setHumor] = useState(4);
  const [ansiedade, setAnsiedade] = useState(2);
  const [sono, setSono] = useState(3);
  const [notas, setNotas] = useState("");
  const [salvandoDiario, setSalvandoDiario] = useState(false);
  const [diarioSalvoHoje, setDiarioSalvoHoje] = useState(false);
  const [erroDiario, setErroDiario] = useState<string | null>(null);

  useEffect(() => {
    async function carregar() {
      try {
        const token = await getToken();
        if (!token) return;

        const [p, s] = await Promise.all([
          getMeuPerfil(slug, token).catch(() => null),
          getMinhasSessoes(slug, token).catch(() => []),
        ]);
        setPerfil(p);
        setSessoes(s);
      } finally {
        setCarregando(false);
      }
    }
    carregar();
  }, [slug, getToken]);

  const nome = perfil?.nome || user?.fullName || "Paciente";
  const primeiroNome = nome.split(" ")[0];

  const agora = new Date();
  const proximas = sessoes.filter(
    (s) => new Date(s.data_hora) >= agora && s.status !== "cancelada",
  );
  const proximaSessao = proximas[0] || null;

  async function handleSalvarDiario(e: React.FormEvent) {
    e.preventDefault();
    setErroDiario(null);
    if (!perfil?.token_diario) {
      setErroDiario("Seu cadastro ainda está sendo vinculado ao prontuário clínico.");
      return;
    }
    setSalvandoDiario(true);
    try {
      const res = await fetch(`/api/publico/diario/${perfil.token_diario}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          humor,
          ansiedade,
          sono,
          notas: notas.trim() || null,
        }),
      });
      if (!res.ok) throw new Error("Erro ao salvar.");
      setDiarioSalvoHoje(true);
      setNotas("");
    } catch {
      setErroDiario("Não foi possível salvar seu check-in agora. Tente novamente.");
    } finally {
      setSalvandoDiario(false);
    }
  }

  const base = `/agendar/${slug}`;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Hero Acolhedor + Próxima Consulta integrada */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F3D3E] via-[#134E4A] to-[#0D2E30] p-5 text-white shadow-[0_12px_36px_rgba(15,61,62,0.18)] sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-emerald-300/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-teal-300/10 blur-3xl"
        />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[11.5px] font-semibold text-teal-100 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
              Seu espaço de cuidado
            </span>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {saudacaoDoDia()}, {primeiroNome}
            </h1>
            <p className="text-[13.5px] text-teal-100/80 sm:text-[14.5px]">
              Acompanhamento contínuo com <strong className="font-semibold text-white">{profissional.nome}</strong>
            </p>
          </div>

          {/* Cartão translúcido da próxima sessão dentro do Hero */}
          <div className="w-full rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md sm:p-5 lg:max-w-md">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-100/80">
                Próxima consulta
              </span>
              {proximaSessao?.status === "confirmada" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                  <CheckCircle2 className="h-3 w-3" />
                  Confirmada
                </span>
              ) : proximaSessao ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-300/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-100">
                  <Clock className="h-3 w-3" />
                  Agendada
                </span>
              ) : null}
            </div>

            {carregando ? (
              <div className="flex h-16 items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-teal-200" />
              </div>
            ) : proximaSessao ? (
              <div className="space-y-3.5">
                <div>
                  <p className="text-[16px] font-bold tracking-tight text-white">
                    {formatDataHoraBrasilia(proximaSessao.data_hora)}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-teal-100/85">
                    {proximaSessao.modalidade === "teleconsulta" ? (
                      <Video className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    ) : (
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    )}
                    <span>
                      {proximaSessao.local_nome} ·{" "}
                      {proximaSessao.modalidade === "teleconsulta" ? "Online" : "Presencial"}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`${base}/novo`}
                    className="flex-1 rounded-full bg-white px-4 py-2 text-center text-[12.5px] font-bold text-[#0F3D3E] transition hover:bg-teal-50"
                  >
                    Remarcar
                  </Link>
                  <Link
                    href={`${base}/perfil`}
                    className="flex-1 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-center text-[12.5px] font-semibold text-white transition hover:bg-white/20"
                  >
                    Ver detalhes
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[14.5px] font-semibold text-white">
                    Nenhum horário marcado
                  </p>
                  <p className="text-[12px] text-teal-100/75">
                    Escolha o melhor dia direto na agenda online.
                  </p>
                </div>
                <Link
                  href={`${base}/novo`}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-[12.5px] font-bold text-[#0F3D3E] shadow-sm transition hover:bg-teal-50 active:scale-[0.98]"
                >
                  <CalendarClock className="h-4 w-4" />
                  Agendar
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bento Principal: Check-in Emocional + Ferramentas de Cuidado */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Esquerda: Check-in Emocional de Hoje */}
        <section className="rounded-3xl border border-black/[0.06] bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.07] dark:bg-[#141B1F] sm:p-7 lg:col-span-7">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-500/10 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                <Heart className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-[16px] font-bold tracking-tight text-slate-900 dark:text-white">
                  Como você está hoje?
                </h2>
                <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                  Check-in rápido para o seu diário terapêutico
                </p>
              </div>
            </div>

            <Link
              href={`${base}/diario`}
              className="inline-flex items-center gap-0.5 rounded-full px-3 py-1.5 text-[12px] font-semibold text-teal-700 transition hover:bg-teal-500/10 dark:text-teal-300"
            >
              Histórico
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {diarioSalvoHoje ? (
            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] p-6 text-center">
              <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                <Check className="h-5 w-5" strokeWidth={2.5} />
              </span>
              <p className="text-[15px] font-bold text-slate-900 dark:text-white">
                Registro salvo com carinho
              </p>
              <p className="mx-auto mt-1 max-w-sm text-[13px] text-slate-600 dark:text-slate-400">
                Seu check-in já está disponível para acompanhar sua evolução com {profissional.nome}.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setDiarioSalvoHoje(false)}
                  className="cursor-pointer rounded-full border border-black/[0.08] bg-white px-4 py-2 text-[12.5px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#1C2529] dark:text-slate-200"
                >
                  Fazer outro registro
                </button>
                <Link
                  href={`${base}/diario`}
                  className="rounded-full bg-teal-700 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-teal-800"
                >
                  Ver meu diário
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSalvarDiario} className="space-y-5">
              {/* Humor */}
              <div>
                <label className="mb-2.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300">
                  Humor geral
                </label>
                <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                  {OPCOES_HUMOR.map((op) => {
                    const selecionado = humor === op.valor;
                    return (
                      <button
                        key={op.valor}
                        type="button"
                        onClick={() => setHumor(op.valor)}
                        className={`flex min-h-[58px] cursor-pointer select-none touch-manipulation flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-2.5 transition-all active:scale-[0.96] sm:gap-1.5 sm:py-3 ${
                          selecionado
                            ? `${op.ativo} shadow-xs`
                            : "border-black/[0.07] bg-slate-50/70 text-slate-500 hover:border-slate-300 hover:text-slate-800 dark:border-white/[0.07] dark:bg-white/[0.03] dark:text-slate-400 dark:hover:border-white/20"
                        }`}
                      >
                        <op.Icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={selecionado ? 2.2 : 1.8} />
                        <span className="max-w-full truncate text-[10px] font-semibold leading-none tracking-tight sm:text-[11px]">
                          {op.rotulo}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ansiedade e Sono em seletores segmentados limpos */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-black/[0.06] bg-slate-50/60 p-3.5 dark:border-white/[0.06] dark:bg-white/[0.025]">
                  <div className="mb-2.5 flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Ansiedade</span>
                    <span className="font-bold text-teal-700 dark:text-teal-300">
                      {ROTULOS_ANSIEDADE[ansiedade - 1]}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setAnsiedade(n)}
                        className={`h-9 cursor-pointer rounded-xl text-[12.5px] font-bold transition-all ${
                          ansiedade === n
                            ? "bg-teal-700 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950"
                            : "bg-white text-slate-600 hover:bg-teal-50 dark:bg-[#1A2327] dark:text-slate-300 dark:hover:bg-white/10"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-black/[0.06] bg-slate-50/60 p-3.5 dark:border-white/[0.06] dark:bg-white/[0.025]">
                  <div className="mb-2.5 flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Sono</span>
                    <span className="font-bold text-teal-700 dark:text-teal-300">
                      {ROTULOS_SONO[sono - 1]}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setSono(n)}
                        className={`h-9 cursor-pointer rounded-xl text-[12.5px] font-bold transition-all ${
                          sono === n
                            ? "bg-teal-700 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950"
                            : "bg-white text-slate-600 hover:bg-teal-50 dark:bg-[#1A2327] dark:text-slate-300 dark:hover:bg-white/10"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Anotação opcional */}
              <div>
                <textarea
                  rows={2}
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  placeholder="Quer anotar algum pensamento, gatilho ou conquista de hoje? (opcional)"
                  className="w-full resize-none rounded-2xl border border-black/[0.08] bg-slate-50/60 px-4 py-3 text-[16px] text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-teal-600 focus:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:bg-[#182125] sm:text-[13.5px]"
                />
              </div>

              {erroDiario && (
                <p className="text-[12.5px] font-medium text-rose-600 dark:text-rose-400">
                  {erroDiario}
                </p>
              )}

              <button
                type="submit"
                disabled={salvandoDiario}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-teal-700 px-5 py-3 text-[13.5px] font-bold text-white shadow-sm transition hover:bg-teal-800 active:scale-[0.99] disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                {salvandoDiario ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {salvandoDiario ? "Salvando check-in..." : "Salvar check-in de hoje"}
              </button>
            </form>
          )}
        </section>

        {/* Direita: Ferramentas de Cuidado */}
        <aside className="flex flex-col gap-4 lg:col-span-5">
          {/* SOS Respiração em destaque suave */}
          <Link
            href={`${base}/respiracao`}
            className="group relative overflow-hidden rounded-3xl border border-teal-600/15 bg-gradient-to-br from-teal-50 via-emerald-50/60 to-white p-5 transition-all hover:border-teal-600/30 hover:shadow-md dark:border-teal-400/15 dark:from-teal-950/50 dark:via-[#141F22] dark:to-[#141B1F]"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-600/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                <Wind className="h-5 w-5" />
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-700/10 px-2.5 py-1 text-[11px] font-bold text-teal-800 dark:bg-teal-400/15 dark:text-teal-300">
                2 min
                <ArrowUpRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            </div>
            <h3 className="mt-4 text-[15.5px] font-bold text-slate-900 dark:text-white">
              SOS Respiração 4-7-8
            </h3>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
              Pausa guiada para desacelerar batimentos e aliviar tensão em momentos de ansiedade.
            </p>
          </Link>

          {/* Contratos & Termos */}
          <Link
            href={`${base}/contratos`}
            className="group flex items-center gap-4 rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] transition-all hover:border-teal-600/25 dark:border-white/[0.07] dark:bg-[#141B1F] dark:hover:border-teal-400/25"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 transition-colors group-hover:bg-teal-500/10 group-hover:text-teal-700 dark:bg-white/[0.06] dark:text-slate-300 dark:group-hover:text-teal-300">
              <FileSignature className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-white">
                Contratos e Termos
              </h3>
              <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                Leia e assine seus documentos terapêuticos
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" />
          </Link>

          {/* Perfil & Histórico */}
          <Link
            href={`${base}/perfil`}
            className="group flex items-center gap-4 rounded-3xl border border-black/[0.06] bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] transition-all hover:border-teal-600/25 dark:border-white/[0.07] dark:bg-[#141B1F] dark:hover:border-teal-400/25"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 transition-colors group-hover:bg-teal-500/10 group-hover:text-teal-700 dark:bg-white/[0.06] dark:text-slate-300 dark:group-hover:text-teal-300">
              <User className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-white">
                Meu Perfil e Histórico
              </h3>
              <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                {sessoes.length > 0
                  ? `${sessoes.length} ${sessoes.length === 1 ? "consulta registrada" : "consultas registradas"}`
                  : "Seus dados e histórico de atendimentos"}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" />
          </Link>

          {/* Sigilo Profissional */}
          <div className="flex items-start gap-3 rounded-2xl border border-black/[0.05] bg-slate-900/[0.025] p-4 dark:border-white/[0.06] dark:bg-white/[0.025]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
            <p className="text-[12px] leading-relaxed text-slate-500 dark:text-slate-400">
              <strong className="font-semibold text-slate-700 dark:text-slate-300">
                Sigilo e privacidade:
              </strong>{" "}
              seus registros são protegidos pelo Código de Ética do Psicólogo e pela LGPD.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
