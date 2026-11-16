"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import {
  Heart,
  Smile,
  Frown,
  Meh,
  SunMedium,
  Sparkles,
  Moon,
  ShieldCheck,
  Check,
  Loader2,
  Calendar,
  Send,
  Activity,
  ArrowLeft,
  ChevronRight,
} from "lucide-react";
import { getMeuPerfil, type PerfilPublico } from "@/lib/apiPublico";

type RegistroDiario = {
  id: number;
  data: string;
  humor: number;
  ansiedade: number;
  sono: number;
  notas: string | null;
};

const OPCOES_HUMOR = [
  { valor: 1, emoji: "😢", rotulo: "Muito mal", cor: "text-red-500" },
  { valor: 2, emoji: "🙁", rotulo: "Para baixo", cor: "text-amber-500" },
  { valor: 3, emoji: "😐", rotulo: "Neutro", cor: "text-slate-500" },
  { valor: 4, emoji: "🙂", rotulo: "Bem", cor: "text-teal-500" },
  { valor: 5, emoji: "😄", rotulo: "Radiante", cor: "text-emerald-500" },
];

const OPCOES_ANSIEDADE = [
  { valor: 1, rotulo: "1 · Tranquilo(a)", cor: "bg-emerald-500/10 text-emerald-500 border-emerald-500/30" },
  { valor: 2, rotulo: "2 · Leve", cor: "bg-teal-500/10 text-teal-500 border-teal-500/30" },
  { valor: 3, rotulo: "3 · Moderada", cor: "bg-amber-500/10 text-amber-500 border-amber-500/30" },
  { valor: 4, rotulo: "4 · Elevada", cor: "bg-orange-500/10 text-orange-500 border-orange-500/30" },
  { valor: 5, rotulo: "5 · Intensa / Crise", cor: "bg-red-500/10 text-red-500 border-red-500/30" },
];

const OPCOES_SONO = [
  { valor: 1, emoji: "🥱", rotulo: "1 · Insônia / Péssimo" },
  { valor: 2, emoji: "🌘", rotulo: "2 · Ruim / Agitado" },
  { valor: 3, emoji: "😴", rotulo: "3 · Regular" },
  { valor: 4, emoji: "💤", rotulo: "4 · Bom sono" },
  { valor: 5, emoji: "✨", rotulo: "5 · Revigorante" },
];

export function PortalPacienteDiario({ slug }: { slug: string }) {
  const { getToken } = useAuth();
  const [perfil, setPerfil] = useState<PerfilPublico | null>(null);
  const [registros, setRegistros] = useState<RegistroDiario[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  // Form states
  const [humor, setHumor] = useState(3);
  const [ansiedade, setAnsiedade] = useState(2);
  const [sono, setSono] = useState(3);
  const [notas, setNotas] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [salvoComSucesso, setSalvoComSucesso] = useState(false);

  useEffect(() => {
    async function carregar() {
      try {
        const token = await getToken();
        if (!token) return;
        const p = await getMeuPerfil(slug, token);
        setPerfil(p);

        if (p?.token_diario) {
          const res = await fetch(`/api/publico/diario/${p.token_diario}`);
          if (res.ok) {
            const data = await res.json();
            setRegistros(data.registros_recentes || []);
          }
        }
      } catch (err: any) {
        setErro(err.message || "Erro ao carregar seu diário terapêutico.");
      } finally {
        setCarregando(false);
      }
    }
    carregar();
  }, [slug, getToken]);

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    if (!perfil?.token_diario) {
      alert("Aguarde a vinculação com seu prontuário clínico.");
      return;
    }
    setSalvando(true);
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

      setSalvoComSucesso(true);
      const hojeStr = new Date().toISOString().split("T")[0];
      setRegistros((prev) => [
        {
          id: Date.now(),
          data: hojeStr,
          humor,
          ansiedade,
          sono,
          notas: notas.trim() || null,
        },
        ...prev,
      ]);
      setNotas("");
    } catch {
      alert("Não foi possível salvar o registro de hoje. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  const total = registros.length;
  const mediaHumor = total ? (registros.reduce((acc, r) => acc + r.humor, 0) / total).toFixed(1) : "-";
  const mediaAnsiedade = total ? (registros.reduce((acc, r) => acc + r.ansiedade, 0) / total).toFixed(1) : "-";
  const mediaSono = total ? (registros.reduce((acc, r) => acc + r.sono, 0) / total).toFixed(1) : "-";

  if (carregando) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
        <span className="ml-2 text-sm text-muted">Carregando seu diário...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-accent-soft px-2.5 py-0.5 text-xs font-bold text-accent-dark">
              <Heart className="h-3.5 w-3.5 text-accent" />
              Diário de Humor & Sintomas
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-fg">
              Acompanhamento Diário
            </h1>
            <p className="text-xs sm:text-sm text-muted">
              Registre como você está se sentindo entre as sessões. Seus dados são confidenciais e sincronizados com sua psicóloga.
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

      {/* Grid de Métricas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_4px_14px_var(--color-shadow)]">
          <span className="text-xs font-bold text-muted flex items-center gap-1.5">
            <Smile className="h-4 w-4 text-emerald-500" />
            MÉDIA DE HUMOR
          </span>
          <p className="mt-2 text-2xl font-black text-fg">
            {mediaHumor} <span className="text-xs font-normal text-muted">/ 5.0</span>
          </p>
          <p className="mt-1 text-[11px] text-muted">{total} registro(s) salvos</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_4px_14px_var(--color-shadow)]">
          <span className="text-xs font-bold text-muted flex items-center gap-1.5">
            <Activity className="h-4 w-4 text-amber-500" />
            ANSIEDADE MÉDIA
          </span>
          <p className="mt-2 text-2xl font-black text-fg">
            {mediaAnsiedade} <span className="text-xs font-normal text-muted">/ 5.0</span>
          </p>
          <p className="mt-1 text-[11px] text-muted">Escala de 1 a 5</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_4px_14px_var(--color-shadow)]">
          <span className="text-xs font-bold text-muted flex items-center gap-1.5">
            <Moon className="h-4 w-4 text-indigo-400" />
            QUALIDADE DO SONO
          </span>
          <p className="mt-2 text-2xl font-black text-fg">
            {mediaSono} <span className="text-xs font-normal text-muted">/ 5.0</span>
          </p>
          <p className="mt-1 text-[11px] text-muted">Média de repouso</p>
        </div>
      </div>

      {/* Formulário de Registro + Histórico */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Formulário de Hoje (5 cols) */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] space-y-4">
            <h3 className="text-sm font-extrabold text-fg flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent" />
              Como você está hoje?
            </h3>

            {salvoComSucesso ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center space-y-3">
                <Check className="mx-auto h-8 w-8 text-emerald-500 stroke-[3]" />
                <p className="text-sm font-bold text-emerald-500">
                  Registro salvo com sucesso!
                </p>
                <p className="text-xs text-muted">
                  Parabéns por cuidar de você. Esse momento de autorreflexão faz toda a diferença no seu processo terapêutico.
                </p>
                <button
                  type="button"
                  onClick={() => setSalvoComSucesso(false)}
                  className="rounded-xl bg-card border border-border px-3 py-1.5 text-xs font-bold text-fg hover:bg-hover transition cursor-pointer"
                >
                  Adicionar outra nota
                </button>
              </div>
            ) : (
              <form onSubmit={handleSalvar} className="space-y-4">
                {/* 1. Humor */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-fg">1. Humor Geral</label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {OPCOES_HUMOR.map((op) => (
                      <button
                        key={op.valor}
                        type="button"
                        onClick={() => setHumor(op.valor)}
                        className={`flex flex-col items-center justify-center p-2 rounded-xl border transition cursor-pointer ${
                          humor === op.valor
                            ? "border-accent bg-accent-soft font-bold shadow-xs scale-105"
                            : "border-border bg-hover/30 text-muted hover:border-border/80 hover:text-fg"
                        }`}
                      >
                        <span className="text-lg">{op.emoji}</span>
                        <span className="mt-1 text-[9.5px] leading-tight text-center">{op.rotulo}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Ansiedade */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-bold text-fg">2. Nível de Ansiedade</label>
                    <span className="font-semibold text-muted text-[11px]">
                      {OPCOES_ANSIEDADE[ansiedade - 1].rotulo}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={ansiedade}
                    onChange={(e) => setAnsiedade(Number(e.target.value))}
                    className="w-full accent-accent cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-muted">
                    <span>1 (Tranquilo)</span>
                    <span>3 (Moderada)</span>
                    <span>5 (Crise)</span>
                  </div>
                </div>

                {/* 3. Sono */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-bold text-fg">3. Qualidade do Sono</label>
                    <span className="font-semibold text-muted text-[11px]">
                      {OPCOES_SONO[sono - 1].rotulo}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={sono}
                    onChange={(e) => setSono(Number(e.target.value))}
                    className="w-full accent-accent cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-muted">
                    <span>1 (Insônia)</span>
                    <span>3 (Regular)</span>
                    <span>5 (Revigorante)</span>
                  </div>
                </div>

                {/* 4. Notas */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-fg">
                    4. Pensamentos ou algo que marcou seu dia (opcional)
                  </label>
                  <textarea
                    rows={3}
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                    placeholder="Ex: Tive um dia corrido no trabalho, mas fiz uma caminhada e me senti mais calmo à noite..."
                    className="w-full rounded-xl border border-border bg-hover/20 p-3 text-xs text-fg placeholder:text-muted focus:border-accent outline-none transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={salvando}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-accent py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 active:scale-98 transition disabled:opacity-50 cursor-pointer"
                >
                  {salvando ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Salvar Registro de Hoje
                </button>
              </form>
            )}

            <div className="pt-2 border-t border-border flex items-center gap-2 text-[11px] text-muted">
              <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
              <span>Sigilo profissional garantido (Resolução CFP & LGPD).</span>
            </div>
          </div>
        </div>

        {/* Histórico Recente (7 cols) */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] space-y-4">
            <h3 className="text-sm font-extrabold text-fg flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-accent" />
                Histórico de Registros ({registros.length})
              </span>
            </h3>

            {registros.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <Heart className="mx-auto h-8 w-8 text-muted/50" />
                <p className="text-sm font-bold text-fg">Nenhum registro no diário ainda</p>
                <p className="text-xs text-muted max-w-sm mx-auto">
                  Preencha o formulário ao lado para começar seu acompanhamento diário com sua psicóloga.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {registros.map((r) => {
                  const opHumor = OPCOES_HUMOR.find((o) => o.valor === r.humor) || OPCOES_HUMOR[2];
                  const opAns = OPCOES_ANSIEDADE.find((o) => o.valor === r.ansiedade) || OPCOES_ANSIEDADE[1];
                  const opSono = OPCOES_SONO.find((o) => o.valor === r.sono) || OPCOES_SONO[2];

                  return (
                    <div
                      key={r.id}
                      className="rounded-xl border border-border bg-hover/20 p-4 space-y-2.5 transition hover:border-border/80"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-fg">
                          {new Date(r.data + "T12:00:00").toLocaleDateString("pt-BR", {
                            weekday: "long",
                            day: "2-digit",
                            month: "short",
                          })}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="flex items-center gap-1 rounded-lg bg-card border border-border px-2 py-0.5 text-xs font-bold">
                            <span>{opHumor.emoji}</span>
                            <span className="text-[11px] text-muted">{opHumor.rotulo}</span>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-bold ${opAns.cor}`}>
                          Ansiedade: {r.ansiedade}/5
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-0.5 text-muted font-bold">
                          Sono: {opSono.emoji} {r.sono}/5
                        </span>
                      </div>

                      {r.notas && (
                        <p className="text-xs text-fg/90 bg-card rounded-lg p-2.5 border border-border/60 leading-relaxed italic">
                          &ldquo;{r.notas}&rdquo;
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
