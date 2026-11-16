"use client";

import { useEffect, useState, use } from "react";
import {
  Heart,
  Calendar,
  Clock,
  MapPin,
  Check,
  CheckCircle2,
  AlertCircle,
  FileText,
  FileSignature,
  MessageCircle,
  Wind,
  Smile,
  ShieldCheck,
  Loader2,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Phone,
  ArrowRight,
  Send,
  Play,
  RotateCcw,
} from "lucide-react";
import { formatDataHoraBrasilia, formatDataBrasilia } from "@/lib/format";

type PortalDados = {
  paciente: {
    id: number;
    nome: string;
    telefone: string;
    email: string | null;
    cpf: string | null;
    token_diario: string;
  };
  profissional: {
    id: number;
    nome: string;
    crp: string | null;
    telefone: string | null;
    nome_secretaria: string | null;
    valor_consulta: number | null;
  } | null;
  proxima_sessao: {
    id: number;
    data_hora: string;
    status: string;
    tipo: string;
    valor: number | null;
    local_nome: string;
    local_endereco: string | null;
  } | null;
  sessoes: Array<{
    id: number;
    data_hora: string;
    status: string;
    tipo: string;
    valor: number | null;
    local_nome: string;
  }>;
  diario: Array<{
    id: number;
    data: string;
    humor: number;
    ansiedade: number;
    sono: number;
    notas: string | null;
  }>;
  contratos: Array<{
    id: number;
    titulo: string;
    assinado: boolean;
    assinado_em: string | null;
    token_assinatura: string;
    frequencia: string;
    valor_sessao: number | null;
  }>;
};

const OPCOES_HUMOR = [
  { valor: 1, emoji: "😢", rotulo: "Muito mal" },
  { valor: 2, emoji: "🙁", rotulo: "Para baixo" },
  { valor: 3, emoji: "😐", rotulo: "Neutro" },
  { valor: 4, emoji: "🙂", rotulo: "Bem" },
  { valor: 5, emoji: "😄", rotulo: "Radiante" },
];

export default function EspacoDoPacientePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [dados, setDados] = useState<PortalDados | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  // Aba ativa
  const [abaAtiva, setAbaAtiva] = useState<"hoje" | "sessoes" | "respiracao" | "documentos">("hoje");

  // Estado do Diário de hoje
  const [humor, setHumor] = useState(3);
  const [ansiedade, setAnsiedade] = useState(2);
  const [sono, setSono] = useState(3);
  const [notas, setNotas] = useState("");
  const [salvandoDiario, setSalvandoDiario] = useState(false);
  const [diarioSalvoHoje, setDiarioSalvoHoje] = useState(false);

  // Confirmação de sessão
  const [confirmandoSessaoId, setConfirmandoSessaoId] = useState<number | null>(null);

  // Exercício de respiração 4-7-8
  const [respirando, setRespirando] = useState(false);
  const [faseRespiracao, setFaseRespiracao] = useState<"inspire" | "segure" | "expire">("inspire");
  const [segundosRestantes, setSegundosRestantes] = useState(4);
  const [ciclosCompletos, setCiclosCompletos] = useState(0);

  async function carregarPortal() {
    try {
      const res = await fetch(`/api/publico/portal/${token}`);
      if (!res.ok) {
        throw new Error("Espaço do paciente não encontrado ou link expirado.");
      }
      const data: PortalDados = await res.json();
      setDados(data);

      // Salva no LocalStorage para o paciente poder reabrir no PC ou celular
      if (typeof window !== "undefined") {
        localStorage.setItem("espaco_paciente_token", token);
      }

      // Checa se já salvou diário hoje
      const hojeStr = new Date().toISOString().split("T")[0];
      const jaFezHoje = data.diario?.some((d) => d.data === hojeStr);
      if (jaFezHoje) {
        setDiarioSalvoHoje(true);
      }
    } catch (err: any) {
      setErro(err.message || "Erro ao carregar seu portal.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarPortal();
  }, [token]);

  // Controle da animação de respiração 4-7-8
  useEffect(() => {
    if (!respirando) return;

    const timer = setInterval(() => {
      setSegundosRestantes((s) => {
        if (s > 1) return s - 1;

        if (faseRespiracao === "inspire") {
          setFaseRespiracao("segure");
          return 7;
        } else if (faseRespiracao === "segure") {
          setFaseRespiracao("expire");
          return 8;
        } else {
          setFaseRespiracao("inspire");
          setCiclosCompletos((c) => c + 1);
          return 4;
        }
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [respirando, faseRespiracao]);

  async function handleSalvarDiario(e: React.FormEvent) {
    e.preventDefault();
    setSalvandoDiario(true);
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

      if (!res.ok) throw new Error("Erro ao salvar diário de hoje.");

      setDiarioSalvoHoje(true);
      await carregarPortal();
    } catch (err: any) {
      alert(err.message || "Falha ao registrar.");
    } finally {
      setSalvandoDiario(false);
    }
  }

  async function handleConfirmarPresenca(sessaoId: number) {
    setConfirmandoSessaoId(sessaoId);
    try {
      const res = await fetch(`/api/publico/portal/${token}/confirmar-sessao/${sessaoId}`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Não foi possível confirmar a sessão.");
      await carregarPortal();
    } catch (err: any) {
      alert(err.message || "Erro ao confirmar.");
    } finally {
      setConfirmandoSessaoId(null);
    }
  }

  function handlePedirRemarcacao(dataHoraStr: string) {
    if (!dados?.profissional) return;
    const msg = encodeURIComponent(
      `Olá! Aqui é ${dados.paciente.nome}. Gostaria de solicitar a remarcação da minha sessão do dia ${formatDataHoraBrasilia(dataHoraStr)}, por favor.`
    );
    const tel = (dados.profissional.telefone || "").replace(/\D/g, "");
    window.open(`https://wa.me/55${tel}?text=${msg}`, "_blank");
  }

  if (carregando) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900 text-white p-4">
        <div className="flex items-center gap-3 rounded-2xl bg-slate-800 p-6 shadow-xl border border-slate-700">
          <Loader2 className="h-6 w-6 animate-spin text-teal-400" />
          <span className="text-sm font-semibold">Carregando seu Espaço do Paciente...</span>
        </div>
      </div>
    );
  }

  if (erro || !dados) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900 text-white p-4">
        <div className="max-w-md rounded-3xl bg-slate-800 p-8 text-center shadow-2xl border border-red-500/30 space-y-3">
          <AlertCircle className="mx-auto h-10 w-10 text-red-400" />
          <h2 className="text-base font-bold text-red-400">{erro || "Acesso não encontrado"}</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Verifique o link enviado pelo WhatsApp da clínica ou peça um novo link à sua psicóloga.
          </p>
        </div>
      </div>
    );
  }

  const { paciente, profissional, proxima_sessao, sessoes, diario, contratos } = dados;
  const primeiroNome = paciente.nome.split(" ")[0];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-teal-500 selection:text-white">
      {/* Topo / Barra de Apresentação */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-teal-500 to-emerald-400 text-slate-950 shadow-md font-black text-base">
              {primeiroNome[0]}
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                Olá, {primeiroNome}!
              </h1>
              <p className="text-[11px] text-slate-400">
                {profissional ? `Consultório · Dra. ${profissional.nome}` : "Espaço de Cuidado Terapêutico"}
              </p>
            </div>
          </div>

          {profissional?.telefone && (
            <a
              href={`https://wa.me/55${profissional.telefone.replace(/\D/g, "")}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-emerald-500 hover:text-emerald-400 transition"
            >
              <MessageCircle className="h-4 w-4 text-emerald-400" />
              <span className="hidden sm:inline">Falar com Consultório</span>
              <span className="sm:hidden">WhatsApp</span>
            </a>
          )}
        </div>
      </header>

      {/* Navegação por Abas (PC e Mobile) */}
      <nav className="border-b border-slate-800 bg-slate-900/60 sticky top-16 z-30">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 flex items-center gap-1 sm:gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden py-2">
          <button
            type="button"
            onClick={() => setAbaAtiva("hoje")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              abaAtiva === "hoje"
                ? "bg-teal-500 text-slate-950 shadow-sm"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <Heart className="h-3.5 w-3.5" />
            Hoje & Diário
          </button>

          <button
            type="button"
            onClick={() => setAbaAtiva("sessoes")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              abaAtiva === "sessoes"
                ? "bg-teal-500 text-slate-950 shadow-sm"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Minhas Consultas
            {proxima_sessao && proxima_sessao.status !== "confirmada" && (
              <span className="flex h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setAbaAtiva("respiracao")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              abaAtiva === "respiracao"
                ? "bg-teal-500 text-slate-950 shadow-sm"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <Wind className="h-3.5 w-3.5" />
            SOS Ansiedade (4-7-8)
          </button>

          <button
            type="button"
            onClick={() => setAbaAtiva("documentos")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
              abaAtiva === "documentos"
                ? "bg-teal-500 text-slate-950 shadow-sm"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Contratos & Termos
          </button>
        </div>
      </nav>

      {/* Conteúdo Principal */}
      <main className="flex-1 mx-auto max-w-5xl w-full px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* ============================================================== */}
        {/* ABA: HOJE / AUTOCUIDADO */}
        {/* ============================================================== */}
        {abaAtiva === "hoje" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Coluna Principal: Diário do Dia */}
            <div className="lg:col-span-7 space-y-6">
              {/* Card de Boas-vindas e Frase Terapêutica */}
              <div className="rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800/80 p-6 shadow-xl relative overflow-hidden">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-500/20 text-teal-400 border border-teal-500/30">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-white">Como você está hoje?</h2>
                    <p className="text-xs text-slate-400">
                      Tirar 1 minuto para si mesmo é parte fundamental do seu processo.
                    </p>
                  </div>
                </div>

                {diarioSalvoHoje ? (
                  <div className="mt-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center space-y-2">
                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-slate-950 font-bold">
                      <Check className="h-6 w-6 stroke-[3]" />
                    </div>
                    <p className="text-sm font-extrabold text-emerald-300">
                      Registro de hoje salvo com sucesso!
                    </p>
                    <p className="text-xs text-emerald-400/80 max-w-sm mx-auto leading-relaxed">
                      Sua psicóloga já consegue acompanhar seus sentimentos no consultório. Se quiser registrar outro momento do dia, basta preencher abaixo.
                    </p>
                  </div>
                ) : null}

                {/* Formulário do Diário */}
                <form onSubmit={handleSalvarDiario} className="mt-5 space-y-5">
                  {/* 1. Humor */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
                      <span>1. Seu humor neste momento</span>
                      <span className="text-[11px] text-teal-400">
                        {OPCOES_HUMOR.find((o) => o.valor === humor)?.rotulo}
                      </span>
                    </label>
                    <div className="grid grid-cols-5 gap-2">
                      {OPCOES_HUMOR.map((op) => (
                        <button
                          key={op.valor}
                          type="button"
                          onClick={() => setHumor(op.valor)}
                          className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition cursor-pointer ${
                            humor === op.valor
                              ? "border-teal-400 bg-teal-500/20 text-white font-bold scale-105 shadow-md"
                              : "border-slate-800 bg-slate-950/40 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                          }`}
                        >
                          <span className="text-2xl">{op.emoji}</span>
                          <span className="mt-1 text-[10px] leading-tight text-center">{op.rotulo}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 2. Ansiedade & Sono em 2 colunas */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Ansiedade */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
                        <span>2. Nível de Ansiedade</span>
                        <span className="text-[11px] text-amber-400">{ansiedade}/5</span>
                      </label>
                      <input
                        type="range"
                        min={1}
                        max={5}
                        step={1}
                        value={ansiedade}
                        onChange={(e) => setAnsiedade(Number(e.target.value))}
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                      <div className="flex justify-between text-[10px] text-slate-500">
                        <span>1 (Sereno)</span>
                        <span>3 (Moderada)</span>
                        <span>5 (Crise)</span>
                      </div>
                    </div>

                    {/* Sono */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
                        <span>3. Qualidade do Sono</span>
                        <span className="text-[11px] text-indigo-400">{sono}/5</span>
                      </label>
                      <input
                        type="range"
                        min={1}
                        max={5}
                        step={1}
                        value={sono}
                        onChange={(e) => setSono(Number(e.target.value))}
                        className="w-full accent-indigo-400 cursor-pointer"
                      />
                      <div className="flex justify-between text-[10px] text-slate-500">
                        <span>1 (Péssimo)</span>
                        <span>3 (Regular)</span>
                        <span>5 (Ótimo)</span>
                      </div>
                    </div>
                  </div>

                  {/* 3. Pensamentos / O que aconteceu */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">
                      O que está passando pela sua mente hoje? (Opcional)
                    </label>
                    <textarea
                      rows={3}
                      value={notas}
                      onChange={(e) => setNotas(e.target.value)}
                      placeholder="Ex: Tive uma conversa difícil no trabalho, mas me senti bem depois..."
                      className="w-full rounded-2xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-teal-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={salvandoDiario}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl bg-teal-500 py-3.5 text-xs font-extrabold text-slate-950 shadow-lg hover:bg-teal-400 active:scale-95 transition disabled:opacity-50 cursor-pointer"
                  >
                    {salvandoDiario ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Salvando...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Salvar Registro de Hoje
                      </>
                    )}
                  </button>
                </form>
              </div>

              {/* Histórico Recente */}
              {diario.length > 0 && (
                <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-xl space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">
                    Seus Registros Recentes
                  </h3>
                  <div className="space-y-2">
                    {diario.slice(0, 5).map((r) => {
                      const h = OPCOES_HUMOR.find((o) => o.valor === r.humor);
                      return (
                        <div
                          key={r.id}
                          className="rounded-2xl border border-slate-800 bg-slate-950/50 p-3.5 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between text-slate-300 font-semibold">
                            <span>{formatDataBrasilia(r.data)}</span>
                            <div className="flex items-center gap-2 text-[11px]">
                              <span>{h?.emoji} {h?.rotulo}</span>
                              <span className="text-slate-600">·</span>
                              <span className="text-amber-400">Ansiedade: {r.ansiedade}/5</span>
                              <span className="text-slate-600">·</span>
                              <span className="text-indigo-400">Sono: {r.sono}/5</span>
                            </div>
                          </div>
                          {r.notas && (
                            <p className="text-slate-400 italic text-[11.5px] pt-1">
                              "{r.notas}"
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Coluna Lateral: Próxima Sessão e Ações Rápidas */}
            <div className="lg:col-span-5 space-y-6">
              {/* Card Próxima Consulta */}
              <div className="rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-950 p-6 shadow-xl space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-teal-400">
                    Sua Próxima Consulta
                  </span>
                  {proxima_sessao?.status === "confirmada" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-400 border border-emerald-500/30">
                      <CheckCircle2 className="h-3 w-3" />
                      Confirmada
                    </span>
                  ) : proxima_sessao ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-400 border border-amber-500/30">
                      <Clock className="h-3 w-3" />
                      Aguardando Confirmação
                    </span>
                  ) : null}
                </div>

                {proxima_sessao ? (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-2">
                      <div className="flex items-center gap-2.5 text-white font-extrabold text-sm">
                        <Calendar className="h-4 w-4 text-teal-400" />
                        {formatDataHoraBrasilia(proxima_sessao.data_hora)}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <MapPin className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                        <span>{proxima_sessao.local_nome}</span>
                      </div>
                      {proxima_sessao.local_endereco && (
                        <p className="text-[11px] text-slate-500 pl-5.5">
                          {proxima_sessao.local_endereco}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-2">
                      {proxima_sessao.status !== "confirmada" && (
                        <button
                          type="button"
                          onClick={() => handleConfirmarPresenca(proxima_sessao.id)}
                          disabled={confirmandoSessaoId === proxima_sessao.id}
                          className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 active:scale-95 transition cursor-pointer shadow-md disabled:opacity-50"
                        >
                          {confirmandoSessaoId === proxima_sessao.id ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Confirmando...
                            </>
                          ) : (
                            <>
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                              Confirmar Minha Presença
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handlePedirRemarcacao(proxima_sessao.data_hora)}
                        className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 transition cursor-pointer"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-slate-400" />
                        Solicitar Remarcação
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="py-6 text-center space-y-2">
                    <Calendar className="mx-auto h-8 w-8 text-slate-600" />
                    <p className="text-xs text-slate-400">Nenhuma consulta agendada para os próximos dias.</p>
                    {profissional?.telefone && (
                      <a
                        href={`https://wa.me/55${profissional.telefone.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl bg-teal-500/10 px-3 py-1.5 text-xs font-bold text-teal-400 border border-teal-500/30 hover:bg-teal-500/20 transition"
                      >
                        Agendar Horário
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Atalho Exercício de Respiração */}
              <div
                onClick={() => setAbaAtiva("respiracao")}
                className="rounded-3xl border border-slate-800 bg-gradient-to-r from-teal-950/40 via-slate-900 to-indigo-950/40 p-5 shadow-xl hover:border-teal-500/40 transition cursor-pointer space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-teal-500/20 text-teal-400">
                      <Wind className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-extrabold text-white">Sentindo ansiedade?</h4>
                      <p className="text-[11px] text-slate-400">Faça o exercício guiado 4-7-8</p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-500" />
                </div>
                <p className="text-[11.5px] text-slate-400 leading-relaxed">
                  Técnica comprovada de respiração diafragmática para acalmar os batimentos cardíacos e diminuir o estresse em 2 minutos.
                </p>
              </div>

              {/* Dados do Consultório */}
              <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-5 text-xs text-slate-400 space-y-2">
                <div className="flex items-center gap-2 text-slate-200 font-bold">
                  <ShieldCheck className="h-4 w-4 text-teal-400" />
                  <span>Sigilo & Ética Profissional</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Todos os registros feitos neste portal são confidenciais e protegidos pelo Código de Ética do Psicólogo e pela LGPD.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* ABA: MINHAS CONSULTAS */}
        {/* ============================================================== */}
        {abaAtiva === "sessoes" && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Calendar className="h-4 w-4 text-teal-400" />
                Histórico & Agendamentos
              </h3>

              {sessoes.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  Nenhuma sessão registrada no momento.
                </p>
              ) : (
                <div className="divide-y divide-slate-800 space-y-3">
                  {sessoes.map((s) => (
                    <div key={s.id} className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-white text-sm">
                            {formatDataHoraBrasilia(s.data_hora)}
                          </span>
                          <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                            s.status === "confirmada"
                              ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                              : s.status === "concluida"
                              ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                              : s.status === "cancelada"
                              ? "bg-red-500/20 text-red-400 border border-red-500/30"
                              : "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                          }`}>
                            {s.status.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-slate-500" />
                          {s.local_nome}
                        </p>
                      </div>

                      {s.status !== "confirmada" && s.status !== "concluida" && s.status !== "cancelada" && (
                        <button
                          type="button"
                          onClick={() => handleConfirmarPresenca(s.id)}
                          className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition"
                        >
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                          Confirmar Presença
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* ABA: SOS ANSIEDADE (RESPIRAÇÃO 4-7-8) */}
        {/* ============================================================== */}
        {abaAtiva === "respiracao" && (
          <div className="max-w-xl mx-auto space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-gradient-to-b from-slate-900 to-slate-950 p-8 shadow-2xl text-center space-y-6">
              <div>
                <h3 className="text-lg font-black text-white">Respiração Guiada 4-7-8</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
                  Inspire pelo nariz por 4s, segure o ar por 7s e solte lentamente pela boca por 8s.
                </p>
              </div>

              {/* Círculo Animado de Respiração */}
              <div className="relative mx-auto flex h-64 w-64 items-center justify-center">
                <div
                  className={`absolute rounded-full transition-all duration-1000 ease-in-out ${
                    respirando && faseRespiracao === "inspire"
                      ? "h-60 w-60 bg-teal-500/30 border-4 border-teal-400 shadow-[0_0_40px_rgba(20,184,166,0.4)]"
                      : respirando && faseRespiracao === "segure"
                      ? "h-60 w-60 bg-indigo-500/30 border-4 border-indigo-400 shadow-[0_0_40px_rgba(99,102,241,0.4)]"
                      : respirando && faseRespiracao === "expire"
                      ? "h-36 w-36 bg-emerald-500/20 border-2 border-emerald-400"
                      : "h-44 w-44 bg-slate-800 border-2 border-slate-700"
                  }`}
                />

                <div className="relative z-10 space-y-1">
                  <p className="text-xs font-extrabold uppercase tracking-widest text-slate-300">
                    {respirando
                      ? faseRespiracao === "inspire"
                        ? "Inspire pelo nariz"
                        : faseRespiracao === "segure"
                        ? "Segure o ar"
                        : "Expire suavemente"
                      : "Pronto(a)?"}
                  </p>
                  <p className="text-5xl font-black text-white">
                    {respirando ? segundosRestantes : "4-7-8"}
                  </p>
                  {respirando && (
                    <p className="text-[10px] text-slate-400">Ciclos: {ciclosCompletos}</p>
                  )}
                </div>
              </div>

              {/* Botões de Controle */}
              <div className="flex items-center justify-center gap-3">
                {!respirando ? (
                  <button
                    type="button"
                    onClick={() => {
                      setRespirando(true);
                      setFaseRespiracao("inspire");
                      setSegundosRestantes(4);
                    }}
                    className="flex items-center gap-2 rounded-2xl bg-teal-500 px-6 py-3 text-xs font-extrabold text-slate-950 shadow-lg hover:bg-teal-400 active:scale-95 transition cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-slate-950" />
                    Iniciar Exercício
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setRespirando(false);
                      setCiclosCompletos(0);
                    }}
                    className="flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-800 px-6 py-3 text-xs font-bold text-slate-200 hover:bg-slate-700 transition cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Pausar
                  </button>
                )}
              </div>

              {/* Canal de Apoio / Emergência */}
              <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-xs text-slate-400 space-y-1 text-left">
                <p className="font-bold text-slate-200">Precisa de acolhimento imediato?</p>
                <p className="text-[11px] leading-relaxed">
                  Centro de Valorização da Vida (CVV): Ligue <strong>188</strong> (ligação gratuita 24h em todo o Brasil).
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* ABA: MEUS DOCUMENTOS & CONTRATOS */}
        {/* ============================================================== */}
        {abaAtiva === "documentos" && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <FileSignature className="h-4 w-4 text-teal-400" />
                  Contrato Terapêutico & Termos
                </h3>
              </div>

              {contratos.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <FileText className="mx-auto h-8 w-8 text-slate-600" />
                  <p className="text-xs text-slate-400">Nenhum contrato pendente no momento.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {contratos.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-2xl border border-slate-800 bg-slate-950 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-white text-sm">{c.titulo}</h4>
                          {c.assinado ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-400 border border-emerald-500/30">
                              <CheckCircle2 className="h-3 w-3" />
                              Assinado
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-400 border border-amber-500/30">
                              <Clock className="h-3 w-3" />
                              Aguardando Assinatura
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Frequência: {c.frequencia}
                          {c.valor_sessao ? ` · R$ ${Number(c.valor_sessao).toFixed(2)}/sessão` : ""}
                        </p>
                      </div>

                      <a
                        href={`/contrato/${c.token_assinatura}`}
                        target="_blank"
                        rel="noreferrer"
                        className={`flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-bold transition ${
                          c.assinado
                            ? "border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                            : "bg-teal-500 text-slate-950 hover:bg-teal-400 shadow-md font-extrabold"
                        }`}
                      >
                        {c.assinado ? "Visualizar Cópia" : "Ler e Assinar no Celular"}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Rodapé Acolhedor */}
      <footer className="border-t border-slate-800/80 bg-slate-950 py-6 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-5xl px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© {new Date().getFullYear()} · Espaço de Acompanhamento Terapêutico</p>
          <div className="flex items-center gap-4 text-[11px] text-slate-400">
            <span>Privacidade & Sigilo</span>
            <span>·</span>
            <span>Padrão CFP / LGPD</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
