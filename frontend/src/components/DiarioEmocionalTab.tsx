"use client";

import { useEffect, useState } from "react";
import {
  Heart,
  Copy,
  Check,
  MessageCircle,
  Calendar,
  Sparkles,
  Activity,
  Moon,
  Smile,
  Loader2,
  ExternalLink,
  Info,
} from "lucide-react";

type RegistroDiario = {
  id: number;
  data: string;
  humor: number;
  ansiedade: number;
  sono: number;
  notas: string | null;
  criado_em: string;
};

const OPCOES_HUMOR: Record<number, { emoji: string; rotulo: string; classe: string }> = {
  1: { emoji: "😢", rotulo: "Muito mal", classe: "bg-red-500/15 text-red-500 border-red-500/30" },
  2: { emoji: "🙁", rotulo: "Para baixo", classe: "bg-amber-500/15 text-amber-500 border-amber-500/30" },
  3: { emoji: "😐", rotulo: "Neutro", classe: "bg-slate-500/15 text-muted border-border" },
  4: { emoji: "🙂", rotulo: "Bem", classe: "bg-teal-500/15 text-teal-500 border-teal-500/30" },
  5: { emoji: "😄", rotulo: "Radiante", classe: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30" },
};

const OPCOES_ANSIEDADE: Record<number, { rotulo: string; classe: string }> = {
  1: { rotulo: "1 (Tranquilo)", classe: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30" },
  2: { rotulo: "2 (Leve)", classe: "bg-teal-500/15 text-teal-500 border-teal-500/30" },
  3: { rotulo: "3 (Moderada)", classe: "bg-amber-500/15 text-amber-500 border-amber-500/30" },
  4: { rotulo: "4 (Elevada)", classe: "bg-orange-500/15 text-orange-500 border-orange-500/30" },
  5: { rotulo: "5 (Crise)", classe: "bg-red-500/15 text-red-500 border-red-500/30" },
};

const OPCOES_SONO: Record<number, { emoji: string; rotulo: string }> = {
  1: { emoji: "🥱", rotulo: "Péssimo" },
  2: { emoji: "🌘", rotulo: "Ruim" },
  3: { emoji: "😴", rotulo: "Regular" },
  4: { emoji: "💤", rotulo: "Bom" },
  5: { emoji: "✨", rotulo: "Revigorante" },
};

export function DiarioEmocionalTab({
  pacienteId,
  pacienteNome,
  pacienteTelefone,
}: {
  pacienteId: number;
  pacienteNome: string;
  pacienteTelefone?: string | null;
}) {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [tokenDiario, setTokenDiario] = useState<string | null>(null);
  const [registros, setRegistros] = useState<RegistroDiario[]>([]);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    async function carregar() {
      try {
        const res = await fetch(`/api/pacientes/${pacienteId}/diario`);
        if (!res.ok) {
          throw new Error("Erro ao carregar dados do diário emocional.");
        }
        const data = await res.json();
        setTokenDiario(data.token_diario);
        setRegistros(data.registros || []);
      } catch (err: any) {
        setErro(err.message || "Falha na requisição.");
      } finally {
        setCarregando(false);
      }
    }
    carregar();
  }, [pacienteId]);

  const linkDiario =
    typeof window !== "undefined" && tokenDiario
      ? `${window.location.origin}/diario/${tokenDiario}`
      : "";

  async function copiarLink() {
    if (!linkDiario) return;
    await navigator.clipboard.writeText(linkDiario);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  function enviarWhatsApp() {
    if (!linkDiario) return;
    const msg = encodeURIComponent(
      `Olá, ${pacienteNome}! Tudo bem?\n\nPara acompanhar melhor seus sentimentos e sua rotina de autocuidado entre as nossas sessões, preparei este link pessoal para o seu Diário Terapêutico:\n👉 ${linkDiario}\n\nVocê pode acessar rapidamente pelo celular sempre que quiser registrar como foi seu dia!`
    );
    const telLimpo = pacienteTelefone ? pacienteTelefone.replace(/\D/g, "") : "";
    const url = telLimpo ? `https://wa.me/55${telLimpo}?text=${msg}` : `https://wa.me/?text=${msg}`;
    window.open(url, "_blank");
  }

  if (carregando) {
    return (
      <div className="flex h-48 items-center justify-center rounded-2xl border border-border bg-card">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
        <span className="ml-2 text-sm text-muted">Carregando Diário Terapêutico...</span>
      </div>
    );
  }

  if (erro) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-500">
        {erro}
      </div>
    );
  }

  // Estatísticas médias
  const total = registros.length;
  const mediaHumor = total ? (registros.reduce((acc, r) => acc + r.humor, 0) / total).toFixed(1) : "-";
  const mediaAnsiedade = total ? (registros.reduce((acc, r) => acc + r.ansiedade, 0) / total).toFixed(1) : "-";
  const mediaSono = total ? (registros.reduce((acc, r) => acc + r.sono, 0) / total).toFixed(1) : "-";

  return (
    <div className="space-y-6">
      {/* Top Banner de Integração */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Heart className="h-5 w-5" strokeWidth={2.2} />
              </span>
              <h3 className="text-base font-extrabold text-fg">
                Diário Terapêutico & Registro de Humor
              </h3>
            </div>
            <p className="text-xs text-muted max-w-2xl leading-relaxed">
              Permite que <strong>{pacienteNome}</strong> registre pelo celular como está se sentindo no dia a dia.
              Os registros alimentam gráficos e notas clínicas em tempo real para enriquecer a discussão nas sessões.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={copiarLink}
              className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-fg shadow-sm hover:bg-hover active:scale-95 transition cursor-pointer"
            >
              {copiado ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4 text-muted" />}
              {copiado ? "Link Copiado!" : "Copiar Link"}
            </button>

            <button
              type="button"
              onClick={enviarWhatsApp}
              className="flex items-center gap-1.5 rounded-xl bg-[#25D366] px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105 active:scale-95 transition cursor-pointer"
            >
              <MessageCircle className="h-4 w-4" />
              Enviar pelo WhatsApp
            </button>

            {linkDiario && (
              <a
                href={linkDiario}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-muted hover:text-fg hover:bg-hover transition"
                title="Abrir como paciente"
              >
                <ExternalLink className="h-4 w-4" />
                Abrir Visualização
              </a>
            )}
          </div>
        </div>

        {/* Box Informativo de Explicação */}
        <div className="flex items-start gap-3 rounded-xl border border-border bg-hover/50 p-3.5 text-xs text-muted">
          <Info className="h-4 w-4 text-accent shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold text-fg">Como o paciente utiliza?</p>
            <p className="text-[11.5px] leading-relaxed">
              O paciente clica no link pelo WhatsApp e não precisa criar senha. Em menos de 1 minuto ele pontua de 1 a 5 o <strong>Humor</strong>, <strong>Ansiedade</strong> e <strong>Sono</strong>, além de poder descrever sentimentos ou eventos marcantes do dia.
            </p>
          </div>
        </div>
      </div>

      {/* Cards de Métricas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Humor */}
        <div
          className="rounded-2xl border border-border border-t-[3px] bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]"
          style={{ borderTopColor: "var(--chart-aqua, #14b8a6)" }}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted">Média de Humor</p>
            <Smile className="h-[18px] w-[18px] text-muted" strokeWidth={2} />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-fg">{mediaHumor}</span>
            <span className="text-xs text-muted">/ 5.0</span>
          </div>
          <p className="mt-1 text-[11px] text-muted">
            {total > 0 ? `${total} registro(s) nos últimos 30 dias` : "Nenhum registro ainda"}
          </p>
        </div>

        {/* Ansiedade */}
        <div
          className="rounded-2xl border border-border border-t-[3px] bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]"
          style={{ borderTopColor: "var(--chart-orange, #f59e0b)" }}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted">Ansiedade Média</p>
            <Activity className="h-[18px] w-[18px] text-muted" strokeWidth={2} />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-fg">{mediaAnsiedade}</span>
            <span className="text-xs text-muted">/ 5.0</span>
          </div>
          <p className="mt-1 text-[11px] text-muted">Escala de 1 (tranquilo) a 5 (crise)</p>
        </div>

        {/* Sono */}
        <div
          className="rounded-2xl border border-border border-t-[3px] bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]"
          style={{ borderTopColor: "var(--color-accent, #6366f1)" }}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted">Qualidade do Sono</p>
            <Moon className="h-[18px] w-[18px] text-muted" strokeWidth={2} />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-fg">{mediaSono}</span>
            <span className="text-xs text-muted">/ 5.0</span>
          </div>
          <p className="mt-1 text-[11px] text-muted">Escala de 1 (insônia) a 5 (ótimo)</p>
        </div>
      </div>

      {/* Histórico Clínico */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-muted">
            Registros Clínicos do Paciente ({total})
          </h4>
          {total > 0 && (
            <span className="text-[11px] text-muted">Mais recentes primeiro</span>
          )}
        </div>

        {registros.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <Heart className="h-6 w-6" strokeWidth={2} />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-fg">Nenhum registro no diário ainda</p>
              <p className="text-xs text-muted max-w-md mx-auto leading-relaxed">
                Envie o link seguro para o WhatsApp de <strong>{pacienteNome}</strong>. Assim que o paciente preencher o primeiro registro no celular, a evolução diária aparecerá aqui.
              </p>
            </div>
            <button
              type="button"
              onClick={enviarWhatsApp}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105 transition cursor-pointer"
            >
              <MessageCircle className="h-4 w-4" />
              Enviar Link Agora
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {registros.map((r) => {
              const h = OPCOES_HUMOR[r.humor] || { emoji: "😐", rotulo: "Neutro", classe: "border-border" };
              const a = OPCOES_ANSIEDADE[r.ansiedade] || { rotulo: `${r.ansiedade}/5`, classe: "border-border" };
              const s = OPCOES_SONO[r.sono] || { emoji: "😴", rotulo: `${r.sono}/5` };

              return (
                <div
                  key={r.id}
                  className="rounded-xl border border-border bg-hover/40 p-4 space-y-2 hover:border-border/80 transition"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-fg">
                      <Calendar className="h-3.5 w-3.5 text-muted" />
                      {r.data}
                    </span>

                    <div className="flex items-center gap-2 text-xs">
                      <span className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold border ${h.classe}`}>
                        <span>{h.emoji}</span>
                        <span>{h.rotulo}</span>
                      </span>

                      <span className={`inline-flex items-center rounded-lg px-2 py-1 text-[11px] font-bold border ${a.classe}`}>
                        Ansiedade: {a.rotulo}
                      </span>

                      <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-1 text-[11px] font-bold text-fg">
                        <span>{s.emoji}</span>
                        <span>Sono: {s.rotulo}</span>
                      </span>
                    </div>
                  </div>

                  {r.notas && (
                    <div className="rounded-xl bg-card p-3 text-xs text-fg border border-border italic leading-relaxed">
                      "{r.notas}"
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
