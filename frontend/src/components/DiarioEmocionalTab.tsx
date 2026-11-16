"use client";

import { useEffect, useState } from "react";
import {
  Heart,
  Smile,
  Frown,
  Meh,
  Copy,
  Check,
  MessageCircle,
  Share2,
  Calendar,
  Sparkles,
  TrendingUp,
  AlertCircle,
  Loader2,
  Moon,
  Activity,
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

const OPCOES_HUMOR: Record<number, { emoji: string; rotulo: string; cor: string }> = {
  1: { emoji: "😢", rotulo: "Muito mal", cor: "bg-red-50 text-red-700 border-red-200" },
  2: { emoji: "🙁", rotulo: "Para baixo", cor: "bg-amber-50 text-amber-700 border-amber-200" },
  3: { emoji: "😐", rotulo: "Neutro", cor: "bg-slate-50 text-slate-700 border-slate-200" },
  4: { emoji: "🙂", rotulo: "Bem", cor: "bg-teal-50 text-teal-700 border-teal-200" },
  5: { emoji: "😄", rotulo: "Radiante", cor: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

const OPCOES_ANSIEDADE: Record<number, { rotulo: string; cor: string }> = {
  1: { rotulo: "1 (Tranquilo)", cor: "bg-emerald-100 text-emerald-800" },
  2: { rotulo: "2 (Leve)", cor: "bg-teal-100 text-teal-800" },
  3: { rotulo: "3 (Moderada)", cor: "bg-amber-100 text-amber-800" },
  4: { rotulo: "4 (Elevada)", cor: "bg-orange-100 text-orange-800" },
  5: { rotulo: "5 (Crise)", cor: "bg-red-100 text-red-800" },
};

const OPCOES_SONO: Record<number, { emoji: string; rotulo: string }> = {
  1: { emoji: "🥱", rotulo: "Péssimo" },
  2: { emoji: "🌘", rotulo: "Ruim" },
  3: { emoji: "😴", rotulo: "Regular" },
  4: { emoji: "💤", rotulo: "Bom" },
  5: { emoji: "✨", rotulo: "Excelente" },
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
      `Olá, ${pacienteNome}! Tudo bem?\n\nPara acompanhar melhor seus sentimentos e rotina de autocuidado entre as sessões, preparei este link pessoal para o seu Diário Terapêutico:\n👉 ${linkDiario}\n\nVocê pode acessar rapidamente pelo celular e anotar seu humor e como foi seu dia quando desejar!`
    );
    const telLimpo = pacienteTelefone ? pacienteTelefone.replace(/\D/g, "") : "";
    const url = telLimpo ? `https://wa.me/55${telLimpo}?text=${msg}` : `https://wa.me/?text=${msg}`;
    window.open(url, "_blank");
  }

  if (carregando) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
        <span className="ml-2 text-sm text-slate-500">Carregando Diário Terapêutico...</span>
      </div>
    );
  }

  if (erro) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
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
      {/* Banner / Compartilhamento de Link */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-3xl border border-teal-200 bg-gradient-to-r from-teal-50/70 via-emerald-50/40 to-white p-5 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
              <Heart className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-black text-slate-900">
              Diário de Humor & Sintomas do Paciente
            </h3>
          </div>
          <p className="text-xs text-slate-600 max-w-xl">
            O paciente registra diariamente pelo celular seu nível de humor, ansiedade e sono. Os dados são sincronizados automaticamente aqui para sua análise clínica.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={copiarLink}
            className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50 active:scale-95 transition cursor-pointer"
          >
            {copiado ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-slate-500" />}
            {copiado ? "Link Copiado!" : "Copiar Link"}
          </button>
          <button
            type="button"
            onClick={enviarWhatsApp}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-95 transition cursor-pointer"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Enviar via WhatsApp
          </button>
        </div>
      </div>

      {/* Cards de Métricas dos Últimos 30 dias */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 text-2xl">
            😊
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Média de Humor
            </p>
            <p className="text-lg font-black text-slate-900">
              {mediaHumor} <span className="text-xs font-normal text-slate-400">/ 5.0</span>
            </p>
            <p className="text-[10px] text-slate-500">Últimos {total} registros</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 text-xl font-bold">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Nível de Ansiedade Médio
            </p>
            <p className="text-lg font-black text-slate-900">
              {mediaAnsiedade} <span className="text-xs font-normal text-slate-400">/ 5.0</span>
            </p>
            <p className="text-[10px] text-slate-500">Escala de 1 a 5</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Moon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Qualidade do Sono
            </p>
            <p className="text-lg font-black text-slate-900">
              {mediaSono} <span className="text-xs font-normal text-slate-400">/ 5.0</span>
            </p>
            <p className="text-[10px] text-slate-500">Escala de 1 a 5</p>
          </div>
        </div>
      </div>

      {/* Histórico Detalhado */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">
          Registros Clínicos do Paciente ({total})
        </h4>

        {registros.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Heart className="mx-auto h-8 w-8 text-slate-300" />
            <p className="text-sm font-bold text-slate-600">Nenhum registro ainda</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Envie o link do diário para o paciente no WhatsApp. Assim que ele fizer o primeiro registro diário, os gráficos e anotações aparecerão aqui.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {registros.map((r) => {
              const h = OPCOES_HUMOR[r.humor] || { emoji: "😐", rotulo: "Neutro", cor: "" };
              const a = OPCOES_ANSIEDADE[r.ansiedade] || { rotulo: `${r.ansiedade}/5`, cor: "" };
              const s = OPCOES_SONO[r.sono] || { emoji: "😴", rotulo: `${r.sono}/5` };

              return (
                <div
                  key={r.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 hover:border-slate-200 transition space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {r.data}
                    </span>

                    <div className="flex items-center gap-2 text-xs">
                      <span className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold border ${h.cor}`}>
                        <span>{h.emoji}</span>
                        <span>{h.rotulo}</span>
                      </span>

                      <span className={`inline-flex items-center rounded-lg px-2 py-1 text-[11px] font-bold ${a.cor}`}>
                        Ansiedade: {a.rotulo}
                      </span>

                      <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-1 text-[11px] font-bold text-indigo-800 border border-indigo-100">
                        <span>{s.emoji}</span>
                        <span>{s.rotulo}</span>
                      </span>
                    </div>
                  </div>

                  {r.notas && (
                    <div className="rounded-xl bg-white p-3 text-xs text-slate-700 border border-slate-200/80 italic leading-relaxed">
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
