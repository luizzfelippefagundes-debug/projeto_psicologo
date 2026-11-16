"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth, useUser } from "@clerk/nextjs";
import {
  Calendar,
  CalendarClock,
  Clock,
  MapPin,
  Check,
  CheckCircle2,
  Heart,
  Wind,
  FileSignature,
  User,
  ArrowRight,
  Sparkles,
  MessageCircle,
  Loader2,
  ChevronRight,
  ShieldCheck,
  Send,
} from "lucide-react";
import {
  getMeuPerfil,
  getMinhasSessoes,
  type PerfilPublico,
  type SessaoPublica,
  type ProfissionalPublico,
} from "@/lib/apiPublico";
import { formatDataHoraBrasilia, formatDataBrasilia } from "@/lib/format";

const OPCOES_HUMOR = [
  { valor: 1, emoji: "😢", rotulo: "Muito mal" },
  { valor: 2, emoji: "🙁", rotulo: "Para baixo" },
  { valor: 3, emoji: "😐", rotulo: "Neutro" },
  { valor: 4, emoji: "🙂", rotulo: "Bem" },
  { valor: 5, emoji: "😄", rotulo: "Radiante" },
];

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

  // Estado do Diário de hoje
  const [humor, setHumor] = useState(3);
  const [ansiedade, setAnsiedade] = useState(2);
  const [sono, setSono] = useState(3);
  const [notas, setNotas] = useState("");
  const [salvandoDiario, setSalvandoDiario] = useState(false);
  const [diarioSalvoHoje, setDiarioSalvoHoje] = useState(false);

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

  // Acha próxima sessão
  const agora = new Date();
  const proximas = sessoes.filter(
    (s) => new Date(s.data_hora) >= agora && s.status !== "cancelada"
  );
  const proximaSessao = proximas[0] || null;

  async function handleSalvarDiario(e: React.FormEvent) {
    e.preventDefault();
    if (!perfil?.token_diario) {
      alert("Aguarde a vinculação com seu prontuário clínico.");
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
      alert("Não foi possível salvar seu diário no momento.");
    } finally {
      setSalvandoDiario(false);
    }
  }

  const base = `/agendar/${slug}`;

  return (
    <div className="space-y-6">
      {/* Banner Principal de Boas-Vindas */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-accent-soft px-2.5 py-0.5 text-xs font-bold text-accent-dark">
              <Sparkles className="h-3.5 w-3.5" />
              Espaço do Paciente
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-fg">
              Olá, {primeiroNome}!
            </h1>
            <p className="text-xs sm:text-sm text-muted">
              Acompanhamento contínuo · Consultório de {profissional.nome}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`${base}/novo`}
              className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 active:scale-95 transition"
            >
              <CalendarClock className="h-4 w-4" />
              Agendar Nova Sessão
            </Link>
          </div>
        </div>
      </div>

      {/* Grid Principal SaaS em 2 Colunas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Coluna da Esquerda: Próxima Sessão + Diário */}
        <div className="lg:col-span-7 space-y-6">
          {/* Card Próxima Consulta em Destaque */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted flex items-center gap-2">
                <Calendar className="h-4 w-4 text-accent" />
                Sua Próxima Consulta
              </h3>
              {proximaSessao?.status === "confirmada" ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-500 border border-emerald-500/30">
                  <CheckCircle2 className="h-3 w-3" />
                  Confirmada
                </span>
              ) : proximaSessao ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-500 border border-amber-500/30">
                  <Clock className="h-3 w-3" />
                  Agendada
                </span>
              ) : null}
            </div>

            {carregando ? (
              <div className="flex h-24 items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-accent" />
              </div>
            ) : proximaSessao ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-border bg-hover/40 p-4 space-y-2">
                  <p className="text-base font-extrabold text-fg flex items-center gap-2">
                    <Clock className="h-4 w-4 text-accent" />
                    {formatDataHoraBrasilia(proximaSessao.data_hora)}
                  </p>
                  <p className="text-xs text-muted flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-muted" />
                    {proximaSessao.local_nome} ({proximaSessao.modalidade})
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <Link
                    href={`${base}/perfil`}
                    className="flex-1 text-center rounded-xl border border-border bg-card py-2 text-xs font-semibold text-fg hover:bg-hover transition"
                  >
                    Ver Detalhes & Histórico
                  </Link>
                  <Link
                    href={`${base}/novo`}
                    className="flex-1 text-center rounded-xl bg-accent-soft py-2 text-xs font-bold text-accent-dark hover:bg-accent hover:text-white transition"
                  >
                    Remarcar Consulta
                  </Link>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center space-y-2">
                <CalendarClock className="mx-auto h-8 w-8 text-muted" />
                <p className="text-sm font-bold text-fg">Nenhuma consulta agendada</p>
                <p className="text-xs text-muted max-w-sm mx-auto">
                  Reserve seu próximo horário de atendimento diretamente pelo calendário online.
                </p>
                <Link
                  href={`${base}/novo`}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 transition"
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  Escolher Horário
                </Link>
              </div>
            )}
          </div>

          {/* Card Diário de Humor */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <Heart className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-fg">Diário Terapêutico de Hoje</h3>
                  <p className="text-[11px] text-muted">Como você está se sentindo agora?</p>
                </div>
              </div>

              <Link
                href={`${base}/diario`}
                className="text-xs font-bold text-accent hover:underline flex items-center gap-1"
              >
                Ver Histórico <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {diarioSalvoHoje ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center space-y-1">
                <p className="text-xs font-extrabold text-emerald-500 flex items-center justify-center gap-1.5">
                  <Check className="h-4 w-4 stroke-[3]" />
                  Seu registro de hoje foi enviado com sucesso!
                </p>
                <p className="text-[11px] text-muted">
                  Sua psicóloga acompanha seus registros para enriquecer sua próxima sessão.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSalvarDiario} className="space-y-4">
                {/* Humor Emojis */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-fg">1. Humor Geral</label>
                  <div className="grid grid-cols-5 gap-2">
                    {OPCOES_HUMOR.map((op) => (
                      <button
                        key={op.valor}
                        type="button"
                        onClick={() => setHumor(op.valor)}
                        className={`flex flex-col items-center justify-center p-2.5 rounded-xl border transition cursor-pointer ${
                          humor === op.valor
                            ? "border-accent bg-accent-soft font-bold shadow-xs scale-105"
                            : "border-border bg-hover/30 text-muted hover:border-border/80 hover:text-fg"
                        }`}
                      >
                        <span className="text-xl">{op.emoji}</span>
                        <span className="mt-1 text-[10px] leading-tight text-center">{op.rotulo}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Ansiedade & Sono */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-fg flex items-center justify-between">
                      <span>Ansiedade</span>
                      <span className="text-[11px] text-muted">{ansiedade}/5</span>
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      value={ansiedade}
                      onChange={(e) => setAnsiedade(Number(e.target.value))}
                      className="w-full accent-accent cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-fg flex items-center justify-between">
                      <span>Sono</span>
                      <span className="text-[11px] text-muted">{sono}/5</span>
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      value={sono}
                      onChange={(e) => setSono(Number(e.target.value))}
                      className="w-full accent-accent cursor-pointer"
                    />
                  </div>
                </div>

                {/* Notas */}
                <div className="space-y-1">
                  <textarea
                    rows={2}
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                    placeholder="Deseja anotar algo sobre seu dia? (opcional)"
                    className="w-full rounded-xl border border-border bg-card p-2.5 text-xs text-fg placeholder-muted outline-none focus:border-accent"
                  />
                </div>

                <button
                  type="submit"
                  disabled={salvandoDiario}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-accent py-2.5 text-xs font-bold text-white shadow-xs hover:opacity-95 transition cursor-pointer disabled:opacity-50"
                >
                  {salvandoDiario ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      Salvar Registro de Hoje
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Coluna da Direita: Atalhos & Acolhimento */}
        <div className="lg:col-span-5 space-y-4">
          {/* Card SOS Ansiedade */}
          <Link
            href={`${base}/respiracao`}
            className="block rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)] hover:border-accent transition group"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 group-hover:scale-105 transition">
                  <Wind className="h-5 w-5" strokeWidth={2.2} />
                </span>
                <div>
                  <h4 className="text-sm font-extrabold text-fg">SOS Ansiedade (4-7-8)</h4>
                  <p className="text-[11px] text-muted">Exercício de respiração guiada</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted group-hover:text-accent transition" />
            </div>
            <p className="mt-3 text-xs text-muted leading-relaxed">
              Técnica diafragmática para acalmar batimentos cardíacos e diminuir a tensão em 2 minutos.
            </p>
          </Link>

          {/* Card Contratos & Termos */}
          <Link
            href={`${base}/contratos`}
            className="block rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)] hover:border-accent transition group"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 group-hover:scale-105 transition">
                  <FileSignature className="h-5 w-5" strokeWidth={2.2} />
                </span>
                <div>
                  <h4 className="text-sm font-extrabold text-fg">Contratos & Termos</h4>
                  <p className="text-[11px] text-muted">Contrato terapêutico e LGPD</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted group-hover:text-accent transition" />
            </div>
            <p className="mt-3 text-xs text-muted leading-relaxed">
              Consulte seu contrato de prestação de serviços psicológicos e termos acordados.
            </p>
          </Link>

          {/* Card Perfil & Histórico */}
          <Link
            href={`${base}/perfil`}
            className="block rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)] hover:border-accent transition group"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent-dark group-hover:scale-105 transition">
                  <User className="h-5 w-5" strokeWidth={2.2} />
                </span>
                <div>
                  <h4 className="text-sm font-extrabold text-fg">Meu Perfil</h4>
                  <p className="text-[11px] text-muted">Dados e histórico de sessões</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted group-hover:text-accent transition" />
            </div>
            <p className="mt-3 text-xs text-muted leading-relaxed">
              Gerencie suas informações de contato e visualize o histórico de todas as consultas.
            </p>
          </Link>

          {/* Acolhimento e Sigilo */}
          <div className="rounded-2xl border border-border bg-hover/40 p-4 text-xs text-muted space-y-1.5">
            <div className="flex items-center gap-2 text-fg font-bold">
              <ShieldCheck className="h-4 w-4 text-accent" />
              <span>Privacidade & Sigilo Profissional</span>
            </div>
            <p className="text-[11.5px] leading-relaxed">
              Seus registros são estritamente sigilosos e protegidos pelo Código de Ética Profissional do Psicólogo.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
