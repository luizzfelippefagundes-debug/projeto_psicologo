"use client";

import { useEffect, useState, use } from "react";
import {
  Heart,
  Smile,
  Frown,
  Meh,
  SunMedium,
  Sparkles,
  CloudSun,
  Moon,
  ShieldCheck,
  Check,
  Loader2,
  Calendar,
  Send,
} from "lucide-react";

type RegistroDiario = {
  id: number;
  data: string;
  humor: number;
  ansiedade: number;
  sono: number;
  notas: string | null;
};

const OPCOES_HUMOR = [
  { valor: 1, emoji: "😢", rotulo: "Muito mal", cor: "border-red-300 bg-red-50 text-red-700" },
  { valor: 2, emoji: "🙁", rotulo: "Para baixo", cor: "border-amber-300 bg-amber-50 text-amber-700" },
  { valor: 3, emoji: "😐", rotulo: "Neutro", cor: "border-slate-300 bg-slate-50 text-slate-700" },
  { valor: 4, emoji: "🙂", rotulo: "Bem", cor: "border-teal-300 bg-teal-50 text-teal-700" },
  { valor: 5, emoji: "😄", rotulo: "Radiante", cor: "border-emerald-300 bg-emerald-50 text-emerald-700" },
];

const OPCOES_ANSIEDADE = [
  { valor: 1, rotulo: "1 · Tranquilo(a)", cor: "bg-emerald-50 border-emerald-300 text-emerald-800" },
  { valor: 2, rotulo: "2 · Leve", cor: "bg-teal-50 border-teal-300 text-teal-800" },
  { valor: 3, rotulo: "3 · Moderada", cor: "bg-amber-50 border-amber-300 text-amber-800" },
  { valor: 4, rotulo: "4 · Elevada", cor: "bg-orange-50 border-orange-300 text-orange-800" },
  { valor: 5, rotulo: "5 · Intensa / Crise", cor: "bg-red-50 border-red-300 text-red-800" },
];

const OPCOES_SONO = [
  { valor: 1, emoji: "🥱", rotulo: "1 · Insônia / Péssimo" },
  { valor: 2, emoji: "🌘", rotulo: "2 · Ruim / Agitado" },
  { valor: 3, emoji: "😴", rotulo: "3 · Regular" },
  { valor: 4, emoji: "💤", rotulo: "4 · Bom sono" },
  { valor: 5, emoji: "✨", rotulo: "5 · Revigorante" },
];

export default function PaginaDiarioPublico({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [pacienteNome, setPacienteNome] = useState<string>("");
  const [registros, setRegistros] = useState<RegistroDiario[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  // Formulário
  const [humor, setHumor] = useState<number>(3);
  const [ansiedade, setAnsiedade] = useState<number>(2);
  const [sono, setSono] = useState<number>(3);
  const [notas, setNotas] = useState<string>("");
  const [salvando, setSalvando] = useState(false);
  const [salvoComSucesso, setSalvoComSucesso] = useState(false);

  useEffect(() => {
    async function carregar() {
      try {
        const res = await fetch(`/api/publico/diario/${token}`);
        if (!res.ok) {
          throw new Error("Link do diário não encontrado ou inativo.");
        }
        const data = await res.json();
        setPacienteNome(data.paciente_nome);
        setRegistros(data.registros_recentes || []);
      } catch (err: any) {
        setErro(err.message || "Falha ao carregar diário emocional.");
      } finally {
        setCarregando(false);
      }
    }
    carregar();
  }, [token]);

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      const res = await fetch(`/api/publico/diario/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          humor,
          ansiedade,
          sono,
          notas: notas.trim() || null,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Erro ao salvar registro de hoje.");
      }

      setSalvoComSucesso(true);

      // Adiciona o novo registro na lista local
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
    } catch (err: any) {
      alert(err.message || "Erro ao salvar.");
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="flex items-center gap-3 rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
          <span className="text-sm font-semibold text-slate-700">Carregando seu Diário Emocional...</span>
        </div>
      </div>
    );
  }

  if (erro) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md rounded-2xl bg-white p-6 text-center shadow-sm border border-red-200">
          <p className="text-sm font-bold text-red-600">{erro}</p>
          <p className="mt-2 text-xs text-slate-500">
            Solicite um link atualizado à sua psicóloga pelo WhatsApp.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50/60 via-slate-50 to-slate-100 py-8 px-4 sm:px-6">
      <div className="mx-auto max-w-xl space-y-6">
        {/* Topo / Apresentação */}
        <div className="rounded-3xl border border-teal-100 bg-white p-6 shadow-sm text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-teal-400 via-emerald-400 to-indigo-400" />
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 shadow-inner">
            <Heart className="h-6 w-6 fill-teal-100 stroke-teal-600" />
          </div>
          <h1 className="mt-3 text-lg font-black text-slate-900 sm:text-xl">
            Diário Terapêutico
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Espaço de acolhimento e autocuidado compartilhado com sua psicóloga
          </p>
          <p className="mt-2 inline-block rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800 border border-teal-200">
            Olá, {pacienteNome}!
          </p>
        </div>

        {salvoComSucesso ? (
          <div className="rounded-3xl border border-emerald-200 bg-emerald-50/80 p-8 text-center shadow-sm space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-md">
              <Check className="h-8 w-8 stroke-[3]" />
            </div>
            <div>
              <h2 className="text-lg font-black text-emerald-950">Registro Salvo com Carinho!</h2>
              <p className="mt-1 text-xs leading-relaxed text-emerald-800 max-w-sm mx-auto">
                Seu registro de hoje foi enviado com segurança para o acompanhamento clínico. Na próxima sessão vocês poderão conversar sobre isso.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSalvoComSucesso(false)}
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-emerald-900 shadow-sm border border-emerald-200 hover:bg-emerald-100 cursor-pointer transition"
            >
              Fazer outro registro
            </button>
          </div>
        ) : (
          <form onSubmit={handleSalvar} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div>
              <h2 className="text-sm font-black text-slate-900">Como você está se sentindo hoje?</h2>
              <p className="text-xs text-slate-500">Leva menos de 1 minuto para preencher</p>
            </div>

            {/* 1. Humor Geral */}
            <div className="space-y-2.5">
              <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                <span>1. Humor Geral</span>
                <span className="text-[11px] font-normal text-slate-400">Como está o seu ânimo hoje?</span>
              </label>
              <div className="grid grid-cols-5 gap-2">
                {OPCOES_HUMOR.map((op) => {
                  const ativo = humor === op.valor;
                  return (
                    <button
                      key={op.valor}
                      type="button"
                      onClick={() => setHumor(op.valor)}
                      className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border-2 transition cursor-pointer ${
                        ativo
                          ? `${op.cor} ring-2 ring-teal-500 ring-offset-1 font-bold scale-105 shadow-sm`
                          : "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300 hover:bg-white"
                      }`}
                    >
                      <span className="text-2xl">{op.emoji}</span>
                      <span className="mt-1 text-[10px] leading-tight text-center">{op.rotulo}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Nível de Ansiedade */}
            <div className="space-y-2.5">
              <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                <span>2. Nível de Ansiedade</span>
                <span className="text-[11px] font-normal text-slate-400">1 (tranquilo) a 5 (crise)</span>
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {OPCOES_ANSIEDADE.map((op) => {
                  const ativo = ansiedade === op.valor;
                  return (
                    <button
                      key={op.valor}
                      type="button"
                      onClick={() => setAnsiedade(op.valor)}
                      className={`p-2 rounded-xl border text-center transition cursor-pointer text-xs ${
                        ativo
                          ? `${op.cor} ring-2 ring-teal-600 font-extrabold shadow-sm`
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-white"
                      }`}
                    >
                      {op.rotulo}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Qualidade do Sono */}
            <div className="space-y-2.5">
              <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                <span>3. Qualidade do Sono</span>
                <span className="text-[11px] font-normal text-slate-400">Como foi sua noite?</span>
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {OPCOES_SONO.map((op) => {
                  const ativo = sono === op.valor;
                  return (
                    <button
                      key={op.valor}
                      type="button"
                      onClick={() => setSono(op.valor)}
                      className={`flex flex-col items-center justify-center p-2 rounded-xl border text-center transition cursor-pointer text-[11px] ${
                        ativo
                          ? "border-indigo-400 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-500 font-bold shadow-sm"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-white"
                      }`}
                    >
                      <span className="text-base">{op.emoji}</span>
                      <span className="mt-1 leading-tight text-[10px]">{op.rotulo}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Notas / Pensamentos do Dia */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                <span>Pensamentos ou Acontecimentos do Dia (Opcional)</span>
              </label>
              <textarea
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                rows={3}
                placeholder="Ex: Tive um dia desafiador no trabalho, mas consegui praticar o exercício de respiração..."
                className="w-full rounded-2xl border border-slate-200 p-3 text-xs text-slate-800 placeholder-slate-400 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={salvando}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-teal-600 py-3.5 text-sm font-extrabold text-white shadow-md hover:bg-teal-700 active:scale-95 transition disabled:opacity-50 cursor-pointer"
            >
              {salvando ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Salvando seu registro...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Salvar Registro de Hoje
                </>
              )}
            </button>
          </form>
        )}

        {/* Histórico Recente do Paciente */}
        {registros.length > 0 && (
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">
              Seus Registros Recentes (Últimos 7 dias)
            </h3>
            <div className="divide-y divide-slate-100 space-y-2">
              {registros.map((r) => {
                const itemHumor = OPCOES_HUMOR.find((o) => o.valor === r.humor);
                const itemAnsiedade = OPCOES_ANSIEDADE.find((o) => o.valor === r.ansiedade);
                const itemSono = OPCOES_SONO.find((o) => o.valor === r.sono);
                return (
                  <div key={r.id} className="pt-2 text-xs space-y-1">
                    <div className="flex items-center justify-between text-slate-600 font-semibold">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        {r.data}
                      </span>
                      <div className="flex items-center gap-2">
                        <span title={`Humor: ${itemHumor?.rotulo}`}>
                          {itemHumor?.emoji} {itemHumor?.rotulo}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-amber-700 text-[11px]">
                          Ansiedade: {r.ansiedade}/5
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-indigo-700 text-[11px]">
                          Sono: {itemSono?.emoji}
                        </span>
                      </div>
                    </div>
                    {r.notas && (
                      <p className="text-slate-700 italic bg-slate-50 p-2.5 rounded-xl text-[11px] border border-slate-100">
                        "{r.notas}"
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="text-center text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-slate-400" />
          <span>Informações protegidas por sigilo profissional e LGPD</span>
        </div>
      </div>
    </div>
  );
}
