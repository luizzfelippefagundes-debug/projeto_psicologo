"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import {
  Heart,
  ShieldCheck,
  Check,
  Loader2,
  Calendar,
  Send,
  CloudRain,
  Cloud,
  Minus,
  Sun,
  Sparkles,
  Moon,
  Activity,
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
  {
    valor: 1,
    rotulo: "Difícil",
    Icon: CloudRain,
    ativo:
      "border-rose-400/70 bg-rose-50 text-rose-700 dark:border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-300",
    badge: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
  },
  {
    valor: 2,
    rotulo: "Sensível",
    Icon: Cloud,
    ativo:
      "border-amber-400/70 bg-amber-50 text-amber-700 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-300",
    badge: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
  },
  {
    valor: 3,
    rotulo: "Neutro",
    Icon: Minus,
    ativo:
      "border-slate-400/70 bg-slate-100 text-slate-800 dark:border-slate-400/40 dark:bg-slate-500/20 dark:text-slate-200",
    badge: "bg-slate-500/12 text-slate-700 dark:text-slate-300",
  },
  {
    valor: 4,
    rotulo: "Bem",
    Icon: Sun,
    ativo:
      "border-teal-500/70 bg-teal-50 text-teal-700 dark:border-teal-400/40 dark:bg-teal-500/15 dark:text-teal-300",
    badge: "bg-teal-500/12 text-teal-700 dark:text-teal-300",
  },
  {
    valor: 5,
    rotulo: "Ótimo",
    Icon: Sparkles,
    ativo:
      "border-emerald-500/70 bg-emerald-50 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-300",
    badge: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  },
];

const ROTULOS_ANSIEDADE = ["Tranquilo", "Leve", "Moderada", "Elevada", "Intensa"];
const ROTULOS_SONO = ["Péssimo", "Agitado", "Regular", "Bom", "Revigorante"];

function formatarDataCurta(iso: string): string {
  const [ano, mes, dia] = iso.slice(0, 10).split("-");
  if (!ano || !mes || !dia) return iso;
  const meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  return `${Number(dia)} ${meses[Number(mes) - 1] ?? mes}`;
}

export function PortalPacienteDiario({ slug }: { slug: string }) {
  const { getToken } = useAuth();
  const [perfil, setPerfil] = useState<PerfilPublico | null>(null);
  const [registros, setRegistros] = useState<RegistroDiario[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [humor, setHumor] = useState(4);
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
      } catch (err: unknown) {
        setErro(err instanceof Error ? err.message : "Erro ao carregar seu diário.");
      } finally {
        setCarregando(false);
      }
    }
    carregar();
  }, [slug, getToken]);

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!perfil?.token_diario) {
      setErro("Seu cadastro ainda está sendo vinculado ao prontuário clínico.");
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
      if (!res.ok) throw new Error("Não foi possível salvar.");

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
      setSalvoComSucesso(true);
    } catch {
      setErro("Não foi possível salvar seu registro no momento.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/10 px-3 py-1 text-[11.5px] font-semibold text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
            <Heart className="h-3.5 w-3.5" />
            Diário Emocional
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Acompanhe como você se sente
          </h1>
          <p className="mt-1 text-[13.5px] text-slate-500 dark:text-slate-400">
            Pequenos registros diários ajudam a perceber padrões de humor, ansiedade e sono.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-black/[0.06] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-slate-600 dark:border-white/[0.07] dark:bg-[#141B1F] dark:text-slate-300">
          <ShieldCheck className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          Visível só para você e sua psicóloga
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Novo registro */}
        <section className="rounded-3xl border border-black/[0.06] bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.07] dark:bg-[#141B1F] sm:p-7 lg:col-span-6">
          <h2 className="mb-5 text-[16px] font-bold text-slate-900 dark:text-white">
            Novo registro
          </h2>

          {salvoComSucesso ? (
            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] p-6 text-center">
              <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                <Check className="h-5 w-5" strokeWidth={2.5} />
              </span>
              <p className="text-[15px] font-bold text-slate-900 dark:text-white">
                Registro adicionado ao seu diário
              </p>
              <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
                Ele já aparece na sua linha do tempo ao lado.
              </p>
              <button
                type="button"
                onClick={() => setSalvoComSucesso(false)}
                className="mt-4 cursor-pointer rounded-full bg-teal-700 px-5 py-2.5 text-[13px] font-bold text-white transition hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
              >
                Registrar novamente
              </button>
            </div>
          ) : (
            <form onSubmit={handleSalvar} className="space-y-5">
              <div>
                <label className="mb-2.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300">
                  Como está seu humor?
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
                            : "border-black/[0.07] bg-slate-50/70 text-slate-500 hover:border-slate-300 dark:border-white/[0.07] dark:bg-white/[0.03] dark:text-slate-400"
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

              {/* Ansiedade */}
              <div className="rounded-2xl border border-black/[0.06] bg-slate-50/60 p-4 dark:border-white/[0.06] dark:bg-white/[0.025]">
                <div className="mb-2.5 flex items-center justify-between text-[12.5px]">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                    <Activity className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                    Nível de ansiedade
                  </span>
                  <span className="font-bold text-teal-700 dark:text-teal-300">
                    {ROTULOS_ANSIEDADE[ansiedade - 1]}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setAnsiedade(n)}
                      className={`h-10 cursor-pointer rounded-xl text-[13px] font-bold transition-all ${
                        ansiedade === n
                          ? "bg-teal-700 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950"
                          : "bg-white text-slate-600 hover:bg-teal-50 dark:bg-[#1A2327] dark:text-slate-300"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sono */}
              <div className="rounded-2xl border border-black/[0.06] bg-slate-50/60 p-4 dark:border-white/[0.06] dark:bg-white/[0.025]">
                <div className="mb-2.5 flex items-center justify-between text-[12.5px]">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                    <Moon className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                    Qualidade do sono
                  </span>
                  <span className="font-bold text-teal-700 dark:text-teal-300">
                    {ROTULOS_SONO[sono - 1]}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSono(n)}
                      className={`h-10 cursor-pointer rounded-xl text-[13px] font-bold transition-all ${
                        sono === n
                          ? "bg-teal-700 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950"
                          : "bg-white text-slate-600 hover:bg-teal-50 dark:bg-[#1A2327] dark:text-slate-300"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300">
                  Anotações do dia (opcional)
                </label>
                <textarea
                  rows={3}
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  placeholder="O que aconteceu hoje que influenciou seu humor ou pensamentos?"
                  className="w-full resize-none rounded-2xl border border-black/[0.08] bg-slate-50/60 px-4 py-3 text-[16px] text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-teal-600 focus:bg-white dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-teal-400 sm:text-[13.5px]"
                />
              </div>

              {erro && (
                <p className="rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] font-semibold text-rose-600 dark:text-rose-400">
                  {erro}
                </p>
              )}

              <button
                type="submit"
                disabled={salvando}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-teal-700 px-5 py-3.5 text-[14px] font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950"
              >
                {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {salvando ? "Salvando..." : "Salvar no diário"}
              </button>
            </form>
          )}
        </section>

        {/* Histórico recente */}
        <section className="rounded-3xl border border-black/[0.06] bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.07] dark:bg-[#141B1F] sm:p-7 lg:col-span-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
              Linha do tempo
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11.5px] font-semibold text-slate-600 dark:bg-white/[0.06] dark:text-slate-300">
              {registros.length} {registros.length === 1 ? "registro" : "registros"}
            </span>
          </div>

          {carregando ? (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
            </div>
          ) : registros.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/[0.1] bg-slate-50/60 py-14 px-6 text-center dark:border-white/[0.1] dark:bg-white/[0.02]">
              <Calendar className="mb-2.5 h-7 w-7 text-slate-400" />
              <p className="text-[14.5px] font-bold text-slate-700 dark:text-slate-200">
                Seu diário ainda está em branco
              </p>
              <p className="mt-1 max-w-xs text-[12.5px] text-slate-500 dark:text-slate-400">
                Faça seu primeiro check-in ao lado para começar a acompanhar sua jornada emocional.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {registros.map((reg) => {
                const op = OPCOES_HUMOR.find((o) => o.valor === reg.humor) ?? OPCOES_HUMOR[2];
                return (
                  <article
                    key={reg.id}
                    className="rounded-2xl border border-black/[0.06] bg-slate-50/55 p-4 dark:border-white/[0.06] dark:bg-white/[0.025]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-xl ${op.badge}`}
                        >
                          <op.Icon className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-[14px] font-bold text-slate-900 dark:text-white">
                            {op.rotulo}
                          </p>
                          <p className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
                            {formatarDataCurta(reg.data)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-1.5 text-[11px] font-semibold">
                        <span className="rounded-full bg-white px-2.5 py-1 text-slate-600 shadow-2xs dark:bg-[#1B2428] dark:text-slate-300">
                          Ansiedade {reg.ansiedade}/5
                        </span>
                        <span className="rounded-full bg-white px-2.5 py-1 text-slate-600 shadow-2xs dark:bg-[#1B2428] dark:text-slate-300">
                          Sono {reg.sono}/5
                        </span>
                      </div>
                    </div>

                    {reg.notas && (
                      <p className="mt-3 rounded-xl bg-white/80 px-3.5 py-2.5 text-[13px] leading-relaxed text-slate-700 dark:bg-[#182125] dark:text-slate-300">
                        {reg.notas}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
