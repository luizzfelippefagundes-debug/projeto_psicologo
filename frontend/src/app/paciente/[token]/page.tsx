"use client";

import { use, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CalendarCheck,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  FileSignature,
  Heart,
  Home,
  Loader2,
  MapPin,
  Moon,
  Pause,
  PhoneCall,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Sun,
  User,
  Video,
  Wind,
  XCircle,
} from "lucide-react";
import {
  addDaysISO,
  formatDataBrasilia,
  formatDataHoraBrasilia,
  formatDiaMesCurto,
  formatDiaSemanaCurto,
  formatHoraBrasilia,
  formatTelefoneExibicao,
  getTodayISO,
  iniciais,
  labelProcedimento,
} from "@/lib/format";

type LocalPortal = {
  id: number;
  nome: string;
  endereco: string | null;
};

type SessaoPortal = {
  id: number;
  data_hora: string;
  duracao_minutos?: number;
  status: string;
  modalidade?: string;
  valor: number | null;
  link_teleconsulta?: string | null;
  local_nome: string;
  local_endereco?: string | null;
};

type DiarioPortal = {
  id: number;
  data: string;
  humor: number;
  ansiedade: number;
  sono: number;
  notas: string | null;
};

type ContratoPortal = {
  id: number;
  titulo: string;
  assinado: boolean;
  assinado_em: string | null;
  token_assinatura: string;
  frequencia: string | null;
  valor_sessao: number | null;
};

type PortalDados = {
  paciente: {
    id: number;
    nome: string;
    telefone: string;
    email: string | null;
    cpf: string | null;
    token_diario: string;
    tipo_atendimento?: string | null;
    tipo_procedimento?: string | null;
  };
  profissional: {
    id: number;
    nome: string;
    slug?: string | null;
    crp: string | null;
    especialidade?: string | null;
    endereco_consultorio?: string | null;
    telefone: string | null;
    nome_secretaria: string | null;
    valor_consulta: number | null;
  } | null;
  locais?: LocalPortal[];
  proxima_sessao: SessaoPortal | null;
  sessoes: SessaoPortal[];
  diario: DiarioPortal[];
  contratos: ContratoPortal[];
};

type Secao = "inicio" | "agendar" | "diario" | "consultas" | "respiracao" | "contratos" | "perfil";

const OPCOES_HUMOR = [
  { valor: 1, rotulo: "Muito mal" },
  { valor: 2, rotulo: "Para baixo" },
  { valor: 3, rotulo: "Neutro" },
  { valor: 4, rotulo: "Bem" },
  { valor: 5, rotulo: "Ótimo" },
];

const PASSOS_ATERRAMENTO = [
  { numero: 5, sentido: "Ver", texto: "5 coisas que você consegue ver ao seu redor" },
  { numero: 4, sentido: "Tocar", texto: "4 coisas que você pode sentir pelo tato agora" },
  { numero: 3, sentido: "Ouvir", texto: "3 sons presentes no ambiente neste momento" },
  { numero: 2, sentido: "Cheirar", texto: "2 aromas ou cheiros que você percebe" },
  { numero: 1, sentido: "Degustar", texto: "1 sabor na boca ou um gole de água devagar" },
];

const STATUS_SESSAO: Record<string, { label: string; cor: string }> = {
  confirmada: { label: "Confirmada", cor: "emerald" },
  concluida: { label: "Concluída", cor: "indigo" },
  reservado: { label: "Aguardando confirmação", cor: "amber" },
  cancelada: { label: "Cancelada", cor: "red" },
  nao_compareceu: { label: "Não compareceu", cor: "red" },
};

export default function EspacoDoPacientePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [dados, setDados] = useState<PortalDados | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [secao, setSecao] = useState<Secao>("inicio");
  const [modoEscuro, setModoEscuro] = useState(true);

  // Diário
  const [humor, setHumor] = useState(3);
  const [ansiedade, setAnsiedade] = useState(2);
  const [sono, setSono] = useState(3);
  const [notas, setNotas] = useState("");
  const [salvandoDiario, setSalvandoDiario] = useState(false);
  const [diarioSalvoMsg, setDiarioSalvoMsg] = useState(false);

  // Agendamento nativo
  const hojeISO = useMemo(() => getTodayISO(), []);
  const proximosDias = useMemo(
    () => Array.from({ length: 14 }, (_, i) => addDaysISO(hojeISO, i)),
    [hojeISO]
  );
  const [localSelecionado, setLocalSelecionado] = useState<number | null>(null);
  const [modalidadeAgendar, setModalidadeAgendar] = useState<"presencial" | "teleconsulta">("presencial");
  const [dataSelecionada, setDataSelecionada] = useState<string>(hojeISO);
  const [horariosDisponiveis, setHorariosDisponiveis] = useState<string[]>([]);
  const [carregandoHorarios, setCarregandoHorarios] = useState(false);
  const [horaSelecionada, setHoraSelecionada] = useState<string | null>(null);
  const [agendando, setAgendando] = useState(false);
  const [erroAgendar, setErroAgendar] = useState<string | null>(null);
  const [sucessoAgendar, setSucessoAgendar] = useState<string | null>(null);

  // Ações de sessão
  const [acaoSessaoId, setAcaoSessaoId] = useState<number | null>(null);

  // Respiração 4-7-8 + aterramento
  const [respirando, setRespirando] = useState(false);
  const [faseRespiracao, setFaseRespiracao] = useState<"inspire" | "segure" | "expire">("inspire");
  const [segundosRestantes, setSegundosRestantes] = useState(4);
  const [ciclosCompletos, setCiclosCompletos] = useState(0);
  const [aterramentoFeitos, setAterramentoFeitos] = useState<number[]>([]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const salvo = localStorage.getItem("portal_paciente_tema");
    if (salvo === "light") setModoEscuro(false);
  }, []);

  function alternarTema() {
    setModoEscuro((prev) => {
      const novo = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("portal_paciente_tema", novo ? "dark" : "light");
      }
      return novo;
    });
  }

  async function carregarPortal() {
    try {
      const res = await fetch(`/api/publico/portal/${token}`, { cache: "no-store" });
      if (!res.ok) {
        throw new Error("Espaço do paciente não encontrado ou link expirado.");
      }
      const data: PortalDados = await res.json();
      setDados(data);

      if (data.locais && data.locais.length > 0) {
        setLocalSelecionado((prev) => prev ?? data.locais![0].id);
      }

      if (typeof window !== "undefined") {
        localStorage.setItem("espaco_paciente_token", token);
      }
    } catch (err: any) {
      setErro(err.message || "Erro ao carregar seu espaço.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarPortal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Busca horários disponíveis quando está na seção Agendar
  useEffect(() => {
    if (secao !== "agendar" || !localSelecionado || !dataSelecionada) return;
    let cancelado = false;
    setCarregandoHorarios(true);
    setHoraSelecionada(null);
    setErroAgendar(null);

    fetch(
      `/api/publico/portal/${token}/horarios?local_id=${localSelecionado}&data=${dataSelecionada}`,
      { cache: "no-store" }
    )
      .then((res) => (res.ok ? res.json() : { horarios: [] }))
      .then((data) => {
        if (!cancelado) setHorariosDisponiveis(Array.isArray(data.horarios) ? data.horarios : []);
      })
      .catch(() => {
        if (!cancelado) setHorariosDisponiveis([]);
      })
      .finally(() => {
        if (!cancelado) setCarregandoHorarios(false);
      });

    return () => {
      cancelado = true;
    };
  }, [secao, localSelecionado, dataSelecionada, token]);

  // Temporizador da respiração 4-7-8
  useEffect(() => {
    if (!respirando) return;
    const timer = setInterval(() => {
      setSegundosRestantes((s) => {
        if (s > 1) return s - 1;
        if (faseRespiracao === "inspire") {
          setFaseRespiracao("segure");
          return 7;
        }
        if (faseRespiracao === "segure") {
          setFaseRespiracao("expire");
          return 8;
        }
        setFaseRespiracao("inspire");
        setCiclosCompletos((c) => c + 1);
        return 4;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [respirando, faseRespiracao]);

  async function handleSalvarDiario(e: React.FormEvent) {
    e.preventDefault();
    setSalvandoDiario(true);
    setDiarioSalvoMsg(false);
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
      if (!res.ok) throw new Error("Não foi possível salvar seu registro.");
      setNotas("");
      setDiarioSalvoMsg(true);
      await carregarPortal();
    } catch (err: any) {
      alert(err.message || "Falha ao salvar registro.");
    } finally {
      setSalvandoDiario(false);
    }
  }

  async function handleConfirmarAgendamento() {
    if (!localSelecionado || !dataSelecionada || !horaSelecionada) return;
    setAgendando(true);
    setErroAgendar(null);
    setSucessoAgendar(null);
    try {
      const dataHoraISO = `${dataSelecionada}T${horaSelecionada}:00-03:00`;
      const res = await fetch(`/api/publico/portal/${token}/agendar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          local_id: localSelecionado,
          data_hora: dataHoraISO,
          modalidade: modalidadeAgendar,
          duracao_minutos: 50,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || "Não foi possível agendar esse horário.");
      }
      setSucessoAgendar(
        `Consulta agendada para ${formatDataBrasilia(dataSelecionada)} às ${horaSelecionada}.`
      );
      setHoraSelecionada(null);
      await carregarPortal();
      // Atualiza horários daquela data para remover o slot recém-reservado
      setHorariosDisponiveis((prev) => prev.filter((h) => h !== horaSelecionada));
    } catch (err: any) {
      setErroAgendar(err.message || "Erro ao agendar.");
    } finally {
      setAgendando(false);
    }
  }

  async function handleConfirmarPresenca(sessaoId: number) {
    setAcaoSessaoId(sessaoId);
    try {
      const res = await fetch(`/api/publico/portal/${token}/confirmar-sessao/${sessaoId}`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Não foi possível confirmar presença.");
      await carregarPortal();
    } catch (err: any) {
      alert(err.message || "Erro ao confirmar.");
    } finally {
      setAcaoSessaoId(null);
    }
  }

  async function handleCancelarSessao(sessaoId: number, dataHora: string) {
    const ok = confirm(
      `Deseja cancelar a consulta do dia ${formatDataHoraBrasilia(dataHora)}?`
    );
    if (!ok) return;
    setAcaoSessaoId(sessaoId);
    try {
      const res = await fetch(`/api/publico/portal/${token}/cancelar-sessao/${sessaoId}`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Não foi possível cancelar a sessão.");
      await carregarPortal();
    } catch (err: any) {
      alert(err.message || "Erro ao cancelar.");
    } finally {
      setAcaoSessaoId(null);
    }
  }

  // Paleta fiel ao padrão visual limpo (escuro navy + claro suave)
  const t = modoEscuro
    ? {
        bg: "bg-[#0b1020] text-[#f5f6fa]",
        surface: "bg-[#131a2e] border-[#2a3555]",
        raised: "bg-[#1a2340] border-[#2a3555]",
        muted: "text-[#9aa1b8]",
        accentText: "text-[#6c78ff]",
        accentBg: "bg-[#5865f2] hover:bg-[#6c78ff] text-white",
        accentPill: "bg-[#232c52] text-[#7c88ff]",
        accentRing: "border-[#5865f2] text-[#6c78ff]",
        cardHover: "hover:border-[#2dd4cf]",
        input: "bg-[#0b1020] border-[#2a3555] text-[#f5f6fa] placeholder-[#6f7895] focus:border-[#5865f2]",
      }
    : {
        bg: "bg-[#f3f4fa] text-[#12131a]",
        surface: "bg-white border-[#e5e7f0]",
        raised: "bg-[#f6f7fb] border-[#e5e7f0]",
        muted: "text-[#6b7280]",
        accentText: "text-[#4650d6]",
        accentBg: "bg-[#4650d6] hover:bg-[#3a43b8] text-white",
        accentPill: "bg-[#eef0fd] text-[#4650d6]",
        accentRing: "border-[#4650d6] text-[#4650d6]",
        cardHover: "hover:border-[#0ea5a0]",
        input: "bg-[#f6f7fb] border-[#e5e7f0] text-[#12131a] placeholder-[#9ca3af] focus:border-[#4650d6]",
      };

  if (carregando) {
    return (
      <div className={`flex min-h-screen w-full flex-1 items-center justify-center p-4 ${t.bg}`}>
        <div className={`flex items-center gap-3 rounded-2xl border px-6 py-4 ${t.surface}`}>
          <Loader2 className={`h-5 w-5 animate-spin ${t.accentText}`} />
          <span className="text-sm font-medium">Carregando seu espaço...</span>
        </div>
      </div>
    );
  }

  if (erro || !dados) {
    return (
      <div className={`flex min-h-screen w-full flex-1 items-center justify-center p-4 ${t.bg}`}>
        <div className={`max-w-md space-y-3 rounded-2xl border p-8 text-center ${t.surface}`}>
          <AlertCircle className="mx-auto h-10 w-10 text-red-400" />
          <h2 className="text-base font-bold">{erro || "Acesso não encontrado"}</h2>
          <p className={`text-sm ${t.muted}`}>
            Verifique o link recebido pelo WhatsApp da clínica ou solicite um novo acesso à sua psicóloga.
          </p>
        </div>
      </div>
    );
  }

  const { paciente, profissional, proxima_sessao, sessoes, diario, contratos } = dados;
  const locais = dados.locais ?? [];
  const primeiroNome = paciente.nome.split(" ")[0];
  const nomeClinica = profissional ? `Dra. ${profissional.nome}` : "Consultório";
  const contratosPendentes = contratos.filter((c) => !c.assinado).length;
  const diarioFeitoHoje = diario.some((d) => d.data === hojeISO);

  const agoraMs = Date.now();
  const sessoesFuturas = sessoes
    .filter((s) => new Date(s.data_hora).getTime() >= agoraMs - 30 * 60 * 1000 && s.status !== "cancelada")
    .sort((a, b) => new Date(a.data_hora).getTime() - new Date(b.data_hora).getTime());
  const sessoesPassadas = sessoes.filter(
    (s) => !sessoesFuturas.some((f) => f.id === s.id)
  );

  const totalDiario = diario.length;
  const mediaHumor = totalDiario ? (diario.reduce((a, r) => a + r.humor, 0) / totalDiario).toFixed(1) : "—";
  const mediaAnsiedade = totalDiario ? (diario.reduce((a, r) => a + r.ansiedade, 0) / totalDiario).toFixed(1) : "—";
  const mediaSono = totalDiario ? (diario.reduce((a, r) => a + r.sono, 0) / totalDiario).toFixed(1) : "—";

  const NAV_ITEMS: { id: Secao; label: string; icon: typeof Home }[] = [
    { id: "inicio", label: "Início", icon: Home },
    { id: "agendar", label: "Agendar", icon: CalendarPlus },
    { id: "diario", label: "Diário", icon: Heart },
    { id: "consultas", label: "Consultas", icon: Calendar },
    { id: "respiracao", label: "Respiração", icon: Wind },
    { id: "perfil", label: "Perfil", icon: User },
  ];

  const HOME_CARDS: {
    id: Secao;
    label: string;
    descricao: string;
    icon: typeof Home;
    badge?: string;
    badgeCor?: string;
  }[] = [
    {
      id: "agendar",
      label: "Agendar horário",
      descricao: "Escolha a unidade, a data e o melhor horário disponível.",
      icon: CalendarPlus,
    },
    {
      id: "diario",
      label: "Diário emocional",
      descricao: "Registre seu humor, ansiedade e qualidade do sono.",
      icon: Heart,
      badge: diarioFeitoHoje ? "Registrado hoje" : undefined,
      badgeCor: "bg-emerald-500/15 text-emerald-400",
    },
    {
      id: "consultas",
      label: "Minhas consultas",
      descricao: "Veja próximas sessões, confirme presença ou remarque.",
      icon: Calendar,
      badge: sessoesFuturas.length > 0 ? `${sessoesFuturas.length} agendada${sessoesFuturas.length > 1 ? "s" : ""}` : undefined,
      badgeCor: "bg-[#5865f2]/20 text-[#818cf8]",
    },
    {
      id: "respiracao",
      label: "Respiração guiada",
      descricao: "Exercício 4-7-8 e aterramento para momentos de ansiedade.",
      icon: Wind,
    },
    {
      id: "contratos",
      label: "Contratos e termos",
      descricao: "Consulte e assine seus documentos terapêuticos.",
      icon: FileSignature,
      badge: contratosPendentes > 0 ? `${contratosPendentes} pendente${contratosPendentes > 1 ? "s" : ""}` : undefined,
      badgeCor: "bg-amber-500/20 text-amber-400",
    },
    {
      id: "perfil",
      label: "Meu perfil",
      descricao: "Dados cadastrais, sigilo profissional e informações do consultório.",
      icon: User,
    },
  ];

  return (
    <div className={`flex min-h-screen w-full flex-1 flex-col transition-colors ${t.bg}`}>
      {/* Header fixo full-width (padrão Jota Pê Barbearia) */}
      <header className={`sticky top-0 z-20 w-full border-b ${t.surface}`}>
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setSecao("inicio")}
            className="flex cursor-pointer items-center gap-2.5 text-left"
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${t.accentRing}`}
            >
              {iniciais(profissional?.nome || "NC")}
            </span>
            <span className="text-sm font-bold tracking-tight">{nomeClinica}</span>
          </button>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Navegação principal">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const ativo = secao === id || (id === "perfil" && secao === "contratos");
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSecao(id)}
                  className={`flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
                    ativo ? t.accentPill : `${t.muted} hover:opacity-100`
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={alternarTema}
              aria-label="Alternar tema"
              title={modoEscuro ? "Mudar para modo claro" : "Mudar para modo escuro"}
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors ${t.raised} ${t.muted}`}
            >
              {modoEscuro ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setSecao("perfil")}
              title={paciente.nome}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#5865f2] text-xs font-bold text-white"
            >
              {iniciais(paciente.nome)}
            </button>
          </div>
        </div>
      </header>

      {/* Conteúdo centralizado */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-28 sm:px-6 lg:py-10 lg:pb-12">
        {/* ================================================================ */}
        {/* INÍCIO (HUB PRINCIPAL LIMPO)                                     */}
        {/* ================================================================ */}
        {secao === "inicio" && (
          <div className="flex flex-col gap-6 lg:gap-8">
            {/* Banner Hero principal */}
            <div className={`rounded-2xl border p-6 lg:p-10 ${t.surface}`}>
              <h1 className={`text-2xl font-bold tracking-tight lg:text-4xl ${t.accentText}`}>
                {nomeClinica}
              </h1>
              <p className={`mt-1.5 text-sm lg:text-base ${t.muted}`}>
                Olá, {primeiroNome}. Seu espaço seguro de cuidado e acompanhamento psicológico.
              </p>

              {/* Faixa discreta da próxima consulta quando existe */}
              {proxima_sessao && (
                <div
                  className={`mt-6 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${t.raised}`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${t.accentRing}`}
                    >
                      <CalendarCheck className="h-4 w-4" />
                    </span>
                    <div>
                      <p className={`text-[11px] font-bold uppercase tracking-wider ${t.muted}`}>
                        Próxima consulta
                      </p>
                      <p className="text-sm font-semibold">
                        {formatDataHoraBrasilia(proxima_sessao.data_hora)} · {proxima_sessao.local_nome}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {proxima_sessao.link_teleconsulta && (
                      <a
                        href={proxima_sessao.link_teleconsulta}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${t.accentBg}`}
                      >
                        <Video className="h-3.5 w-3.5" />
                        Entrar na sessão
                      </a>
                    )}
                    {proxima_sessao.status !== "confirmada" ? (
                      <button
                        type="button"
                        onClick={() => handleConfirmarPresenca(proxima_sessao.id)}
                        disabled={acaoSessaoId === proxima_sessao.id}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                      >
                        {acaoSessaoId === proxima_sessao.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        Confirmar presença
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Confirmada
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Grid 3 colunas de cartões (padrão Jota Pê Barbearia) */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              {HOME_CARDS.map(({ id, label, descricao, icon: Icon, badge, badgeCor }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSecao(id)}
                  className={`group flex h-full cursor-pointer items-center gap-3.5 rounded-2xl border px-4 py-4 text-left transition-all lg:flex-col lg:items-start lg:gap-4 lg:p-6 ${t.surface} ${t.cardHover}`}
                >
                  <div className="flex w-auto items-center justify-between lg:w-full">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-transform group-hover:scale-105 lg:h-12 lg:w-12 ${t.accentRing}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    {badge && (
                      <span
                        className={`hidden rounded-full px-2.5 py-0.5 text-[11px] font-semibold lg:inline-block ${badgeCor}`}
                      >
                        {badge}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="block text-sm font-semibold lg:text-base">{label}</span>
                      {badge && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold lg:hidden ${badgeCor}`}
                        >
                          {badge}
                        </span>
                      )}
                    </div>
                    <span className={`mt-0.5 block text-xs leading-relaxed lg:mt-1.5 ${t.muted}`}>
                      {descricao}
                    </span>
                  </div>

                  <ChevronRight className={`h-4 w-4 shrink-0 lg:hidden ${t.muted}`} aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* AGENDAR HORÁRIO (100% FUNCIONAL COM HORÁRIOS REAIS)              */}
        {/* ================================================================ */}
        {secao === "agendar" && (
          <div className="mx-auto flex max-w-3xl flex-col gap-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold lg:text-2xl">Agendar horário</h2>
                <p className={`mt-0.5 text-sm ${t.muted}`}>
                  Escolha a unidade, a modalidade e o horário disponível na agenda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSecao("inicio")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${t.surface} ${t.muted}`}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Início
              </button>
            </div>

            {sucessoAgendar && (
              <div className="flex flex-col gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-400" />
                  <div>
                    <p className="text-sm font-bold text-emerald-400">Agendamento confirmado</p>
                    <p className="text-xs opacity-90">{sucessoAgendar}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSucessoAgendar(null);
                    setSecao("consultas");
                  }}
                  className="cursor-pointer rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Ver minhas consultas
                </button>
              </div>
            )}

            <div className={`space-y-6 rounded-2xl border p-6 ${t.surface}`}>
              {/* 1. Unidade e Modalidade */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className={`mb-2 block text-xs font-semibold uppercase tracking-wider ${t.muted}`}>
                    1. Unidade / Consultório
                  </label>
                  {locais.length === 0 ? (
                    <p className={`text-sm ${t.muted}`}>Nenhum local configurado ainda.</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {locais.map((l) => {
                        const ativo = localSelecionado === l.id;
                        return (
                          <button
                            key={l.id}
                            type="button"
                            onClick={() => setLocalSelecionado(l.id)}
                            className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                              ativo ? `${t.accentPill} border-[#5865f2]` : `${t.raised} ${t.cardHover}`
                            }`}
                          >
                            <MapPin className="h-4 w-4 shrink-0" />
                            <div className="min-w-0">
                              <div className="truncate font-semibold">{l.nome}</div>
                              {l.endereco && (
                                <div className={`truncate text-xs ${t.muted}`}>{l.endereco}</div>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <label className={`mb-2 block text-xs font-semibold uppercase tracking-wider ${t.muted}`}>
                    2. Modalidade
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: "presencial", label: "Presencial", icon: MapPin },
                        { id: "teleconsulta", label: "Online", icon: Video },
                      ] as const
                    ).map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setModalidadeAgendar(id)}
                        className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border px-3 py-4 text-sm font-semibold transition ${
                          modalidadeAgendar === id
                            ? `${t.accentPill} border-[#5865f2]`
                            : `${t.raised} ${t.cardHover}`
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 3. Escolher Data */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label className={`text-xs font-semibold uppercase tracking-wider ${t.muted}`}>
                    3. Data
                  </label>
                  <input
                    type="date"
                    min={hojeISO}
                    value={dataSelecionada}
                    onChange={(e) => setDataSelecionada(e.target.value)}
                    className={`rounded-lg border px-2.5 py-1 text-xs outline-none ${t.input}`}
                  />
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {proximosDias.map((d) => {
                    const ativo = d === dataSelecionada;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDataSelecionada(d)}
                        className={`flex min-w-[66px] shrink-0 cursor-pointer flex-col items-center rounded-xl border px-3 py-2.5 text-center transition ${
                          ativo ? `${t.accentBg} border-transparent` : `${t.raised} ${t.cardHover}`
                        }`}
                      >
                        <span className={`text-[11px] font-medium ${ativo ? "text-white/80" : t.muted}`}>
                          {formatDiaSemanaCurto(d)}
                        </span>
                        <span className="mt-0.5 text-sm font-bold">{formatDiaMesCurto(d)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Horários disponíveis */}
              <div>
                <label className={`mb-2 block text-xs font-semibold uppercase tracking-wider ${t.muted}`}>
                  4. Horários disponíveis ({formatDataBrasilia(dataSelecionada)})
                </label>
                {carregandoHorarios ? (
                  <div className={`flex items-center gap-2 rounded-xl border p-6 text-sm ${t.raised} ${t.muted}`}>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Buscando horários disponíveis...
                  </div>
                ) : horariosDisponiveis.length === 0 ? (
                  <div className={`rounded-xl border p-6 text-center text-sm ${t.raised} ${t.muted}`}>
                    Não há horários livres nesta data para essa unidade. Tente escolher outro dia acima.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {horariosDisponiveis.map((h) => {
                      const ativo = horaSelecionada === h;
                      return (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setHoraSelecionada(h)}
                          className={`cursor-pointer rounded-xl border py-2.5 text-sm font-bold transition ${
                            ativo ? `${t.accentBg} border-transparent` : `${t.raised} ${t.cardHover}`
                          }`}
                        >
                          {h}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {erroAgendar && (
                <p className="rounded-xl bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-400">
                  {erroAgendar}
                </p>
              )}

              <div className="flex items-center justify-end border-t border-white/10 pt-4">
                <button
                  type="button"
                  disabled={!horaSelecionada || agendando}
                  onClick={handleConfirmarAgendamento}
                  className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto ${t.accentBg}`}
                >
                  {agendando ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Confirmando...
                    </>
                  ) : (
                    <>
                      <CalendarCheck className="h-4 w-4" />
                      Confirmar agendamento
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* DIÁRIO EMOCIONAL                                                 */}
        {/* ================================================================ */}
        {secao === "diario" && (
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold lg:text-2xl">Diário emocional</h2>
                <p className={`mt-0.5 text-sm ${t.muted}`}>
                  Seus registros ficam disponíveis apenas para você e sua psicóloga.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSecao("inicio")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${t.surface} ${t.muted}`}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Início
              </button>
            </div>

            {/* Resumo */}
            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              <div className={`rounded-2xl border p-4 sm:p-5 ${t.surface}`}>
                <p className={`text-[11px] font-semibold uppercase tracking-wider ${t.muted}`}>Humor médio</p>
                <p className="mt-1.5 text-2xl font-bold">
                  {mediaHumor} <span className={`text-xs font-normal ${t.muted}`}>/ 5</span>
                </p>
              </div>
              <div className={`rounded-2xl border p-4 sm:p-5 ${t.surface}`}>
                <p className={`text-[11px] font-semibold uppercase tracking-wider ${t.muted}`}>Ansiedade</p>
                <p className="mt-1.5 text-2xl font-bold">
                  {mediaAnsiedade} <span className={`text-xs font-normal ${t.muted}`}>/ 5</span>
                </p>
              </div>
              <div className={`rounded-2xl border p-4 sm:p-5 ${t.surface}`}>
                <p className={`text-[11px] font-semibold uppercase tracking-wider ${t.muted}`}>Sono</p>
                <p className="mt-1.5 text-2xl font-bold">
                  {mediaSono} <span className={`text-xs font-normal ${t.muted}`}>/ 5</span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleSalvarDiario}
                className={`space-y-5 rounded-2xl border p-6 lg:col-span-6 ${t.surface}`}
              >
                <h3 className="text-base font-bold">Como você está hoje?</h3>

                {diarioSalvoMsg && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    Registro salvo e sincronizado com o consultório.
                  </div>
                )}

                <div>
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                    <span>Humor geral</span>
                    <span className={t.accentText}>
                      {OPCOES_HUMOR.find((o) => o.valor === humor)?.rotulo}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {OPCOES_HUMOR.map((op) => {
                      const ativo = humor === op.valor;
                      return (
                        <button
                          key={op.valor}
                          type="button"
                          onClick={() => setHumor(op.valor)}
                          className={`flex cursor-pointer flex-col items-center rounded-xl border px-1.5 py-3 text-center transition ${
                            ativo ? `${t.accentBg} border-transparent` : `${t.raised} ${t.cardHover}`
                          }`}
                        >
                          <span className="text-base font-bold">{op.valor}</span>
                          <span className={`mt-0.5 text-[10px] leading-tight ${ativo ? "text-white/90" : t.muted}`}>
                            {op.rotulo}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                      <span>Ansiedade</span>
                      <span className={t.accentText}>{ansiedade}/5</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      value={ansiedade}
                      onChange={(e) => setAnsiedade(Number(e.target.value))}
                      className="w-full cursor-pointer accent-[#5865f2]"
                    />
                    <div className={`mt-1 flex justify-between text-[10px] ${t.muted}`}>
                      <span>Sereno</span>
                      <span>Moderada</span>
                      <span>Intensa</span>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                      <span>Qualidade do sono</span>
                      <span className={t.accentText}>{sono}/5</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      value={sono}
                      onChange={(e) => setSono(Number(e.target.value))}
                      className="w-full cursor-pointer accent-[#5865f2]"
                    />
                    <div className={`mt-1 flex justify-between text-[10px] ${t.muted}`}>
                      <span>Ruim</span>
                      <span>Regular</span>
                      <span>Ótimo</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold">
                    Anotações do dia (opcional)
                  </label>
                  <textarea
                    rows={3}
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                    placeholder="Escreva algo que queira lembrar ou compartilhar na próxima sessão..."
                    className={`w-full rounded-xl border p-3 text-sm outline-none ${t.input}`}
                  />
                </div>

                <button
                  type="submit"
                  disabled={salvandoDiario}
                  className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition disabled:opacity-50 ${t.accentBg}`}
                >
                  {salvandoDiario ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {salvandoDiario ? "Salvando..." : "Salvar registro"}
                </button>
              </form>

              <div className={`space-y-4 rounded-2xl border p-6 lg:col-span-6 ${t.surface}`}>
                <h3 className="text-base font-bold">Histórico recente ({diario.length})</h3>
                {diario.length === 0 ? (
                  <p className={`py-10 text-center text-sm ${t.muted}`}>
                    Nenhum registro salvo ainda. Preencha o formulário ao lado para iniciar.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {diario.slice(0, 10).map((r) => {
                      const h = OPCOES_HUMOR.find((o) => o.valor === r.humor);
                      return (
                        <div key={r.id} className={`rounded-xl border p-3.5 ${t.raised}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold">{formatDataBrasilia(r.data)}</span>
                            <div className={`flex items-center gap-2 ${t.muted}`}>
                              <span>Humor: {h?.rotulo ?? r.humor}</span>
                              <span>·</span>
                              <span>Ansiedade: {r.ansiedade}/5</span>
                              <span>·</span>
                              <span>Sono: {r.sono}/5</span>
                            </div>
                          </div>
                          {r.notas && (
                            <p className={`mt-2 text-xs leading-relaxed ${t.muted}`}>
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
        )}

        {/* ================================================================ */}
        {/* MINHAS CONSULTAS                                                 */}
        {/* ================================================================ */}
        {secao === "consultas" && (
          <div className="mx-auto flex max-w-3xl flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold lg:text-2xl">Minhas consultas</h2>
                <p className={`mt-0.5 text-sm ${t.muted}`}>
                  Acompanhe seus próximos horários e o histórico de sessões.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSecao("agendar")}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${t.accentBg}`}
              >
                <CalendarPlus className="h-4 w-4" />
                Agendar horário
              </button>
            </div>

            {/* Próximas */}
            <div className={`space-y-3 rounded-2xl border p-6 ${t.surface}`}>
              <h3 className={`text-xs font-bold uppercase tracking-wider ${t.muted}`}>
                Próximas consultas ({sessoesFuturas.length})
              </h3>
              {sessoesFuturas.length === 0 ? (
                <div className={`rounded-xl border p-8 text-center ${t.raised}`}>
                  <p className={`text-sm ${t.muted}`}>Nenhuma consulta agendada no momento.</p>
                  <button
                    type="button"
                    onClick={() => setSecao("agendar")}
                    className={`mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${t.accentBg}`}
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    Escolher horário agora
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {sessoesFuturas.map((s) => {
                    const st = STATUS_SESSAO[s.status] ?? { label: s.status, cor: "amber" };
                    return (
                      <div
                        key={s.id}
                        className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${t.raised}`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold">
                              {formatDataBrasilia(s.data_hora)} às {formatHoraBrasilia(s.data_hora)}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                st.cor === "emerald"
                                  ? "bg-emerald-500/15 text-emerald-400"
                                  : "bg-amber-500/15 text-amber-400"
                              }`}
                            >
                              {st.label}
                            </span>
                          </div>
                          <p className={`flex items-center gap-1.5 text-xs ${t.muted}`}>
                            {s.modalidade === "teleconsulta" ? (
                              <Video className="h-3.5 w-3.5" />
                            ) : (
                              <MapPin className="h-3.5 w-3.5" />
                            )}
                            {s.local_nome} · {s.modalidade === "teleconsulta" ? "Online" : "Presencial"}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {s.link_teleconsulta && (
                            <a
                              href={s.link_teleconsulta}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold ${t.accentBg}`}
                            >
                              <Video className="h-3.5 w-3.5" />
                              Entrar
                            </a>
                          )}
                          {s.status !== "confirmada" && (
                            <button
                              type="button"
                              onClick={() => handleConfirmarPresenca(s.id)}
                              disabled={acaoSessaoId === s.id}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Confirmar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCancelarSessao(s.id, s.data_hora)}
                            disabled={acaoSessaoId === s.id}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold text-red-400 transition hover:border-red-400/50 ${t.surface}`}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancelar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Histórico */}
            {sessoesPassadas.length > 0 && (
              <div className={`space-y-3 rounded-2xl border p-6 ${t.surface}`}>
                <h3 className={`text-xs font-bold uppercase tracking-wider ${t.muted}`}>
                  Histórico ({sessoesPassadas.length})
                </h3>
                <div className="space-y-2">
                  {sessoesPassadas.map((s) => {
                    const st = STATUS_SESSAO[s.status] ?? { label: s.status, cor: "indigo" };
                    return (
                      <div
                        key={s.id}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs ${t.raised}`}
                      >
                        <div>
                          <span className="font-semibold">
                            {formatDataBrasilia(s.data_hora)} às {formatHoraBrasilia(s.data_hora)}
                          </span>
                          <span className={`ml-2 ${t.muted}`}>· {s.local_nome}</span>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            st.cor === "red"
                              ? "bg-red-500/15 text-red-400"
                              : st.cor === "emerald"
                                ? "bg-emerald-500/15 text-emerald-400"
                                : "bg-[#5865f2]/15 text-[#818cf8]"
                          }`}
                        >
                          {st.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* RESPIRAÇÃO GUIADA 4-7-8 + ATERRAMENTO                            */}
        {/* ================================================================ */}
        {secao === "respiracao" && (
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold lg:text-2xl">Respiração guiada 4-7-8</h2>
                <p className={`mt-0.5 text-sm ${t.muted}`}>
                  Inspire por 4 segundos, segure por 7 e solte lentamente por 8 segundos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSecao("inicio")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${t.surface} ${t.muted}`}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Início
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div
                className={`flex flex-col items-center justify-center gap-6 rounded-2xl border p-8 text-center lg:col-span-7 ${t.surface}`}
              >
                <div className="relative flex h-56 w-56 items-center justify-center">
                  <div
                    className={`absolute rounded-full border-2 transition-all duration-1000 ease-in-out ${
                      respirando && faseRespiracao === "inspire"
                        ? "h-56 w-56 border-[#2dd4cf] bg-[#2dd4cf]/15"
                        : respirando && faseRespiracao === "segure"
                          ? "h-56 w-56 border-[#5865f2] bg-[#5865f2]/15"
                          : respirando && faseRespiracao === "expire"
                            ? "h-36 w-36 border-[#818cf8] bg-[#818cf8]/10"
                            : "h-44 w-44 border-[#2a3555] bg-[#1a2340]/40"
                    }`}
                  />
                  <div className="relative z-10">
                    <p className={`text-xs font-bold uppercase tracking-widest ${t.muted}`}>
                      {respirando
                        ? faseRespiracao === "inspire"
                          ? "Inspire"
                          : faseRespiracao === "segure"
                            ? "Segure"
                            : "Expire"
                        : "Pronto"}
                    </p>
                    <p className="mt-1 text-5xl font-bold">
                      {respirando ? `${segundosRestantes}s` : "4-7-8"}
                    </p>
                    {ciclosCompletos > 0 && (
                      <p className={`mt-1 text-xs ${t.muted}`}>
                        {ciclosCompletos} {ciclosCompletos === 1 ? "ciclo" : "ciclos"}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (!respirando) {
                        setFaseRespiracao("inspire");
                        setSegundosRestantes(4);
                      }
                      setRespirando((r) => !r);
                    }}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold transition ${t.accentBg}`}
                  >
                    {respirando ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {respirando ? "Pausar" : "Iniciar"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRespirando(false);
                      setFaseRespiracao("inspire");
                      setSegundosRestantes(4);
                      setCiclosCompletos(0);
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-3 text-sm font-semibold ${t.raised} ${t.muted}`}
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reiniciar
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-4 lg:col-span-5">
                <div className={`space-y-3 rounded-2xl border p-6 ${t.surface}`}>
                  <h3 className="text-sm font-bold">Aterramento 5-4-3-2-1</h3>
                  <p className={`text-xs ${t.muted}`}>
                    Toque em cada passo conforme for percebendo ao seu redor:
                  </p>
                  <div className="space-y-2">
                    {PASSOS_ATERRAMENTO.map((passo) => {
                      const marcado = aterramentoFeitos.includes(passo.numero);
                      return (
                        <button
                          key={passo.numero}
                          type="button"
                          onClick={() =>
                            setAterramentoFeitos((prev) =>
                              prev.includes(passo.numero)
                                ? prev.filter((n) => n !== passo.numero)
                                : [...prev, passo.numero]
                            )
                          }
                          className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3 text-left text-xs transition ${
                            marcado
                              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                              : `${t.raised} ${t.cardHover}`
                          }`}
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                              marcado ? "bg-emerald-500 text-white" : t.accentPill
                            }`}
                          >
                            {marcado ? <Check className="h-3.5 w-3.5" /> : passo.numero}
                          </span>
                          <span>{passo.texto}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className={`space-y-2 rounded-2xl border p-5 ${t.surface}`}>
                  <p className="text-sm font-bold">Apoio imediato 24h (CVV)</p>
                  <p className={`text-xs leading-relaxed ${t.muted}`}>
                    Atendimento gratuito e sigiloso em todo o Brasil pelo telefone 188 ou chat online.
                  </p>
                  <div className="flex gap-2 pt-1">
                    <a
                      href="tel:188"
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${t.accentBg}`}
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                      Ligar 188
                    </a>
                    <a
                      href="https://cvv.org.br"
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold ${t.raised}`}
                    >
                      Chat online
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* CONTRATOS & TERMOS                                               */}
        {/* ================================================================ */}
        {secao === "contratos" && (
          <div className="mx-auto flex max-w-3xl flex-col gap-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold lg:text-2xl">Contratos e termos</h2>
                <p className={`mt-0.5 text-sm ${t.muted}`}>
                  Documentos terapêuticos e termos de consentimento emitidos pelo consultório.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSecao("inicio")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${t.surface} ${t.muted}`}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Início
              </button>
            </div>

            <div className={`space-y-3 rounded-2xl border p-6 ${t.surface}`}>
              {contratos.length === 0 ? (
                <p className={`py-10 text-center text-sm ${t.muted}`}>
                  Nenhum contrato ou termo emitido até o momento.
                </p>
              ) : (
                contratos.map((c) => (
                  <div
                    key={c.id}
                    className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${t.raised}`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold">{c.titulo}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            c.assinado
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-amber-500/15 text-amber-400"
                          }`}
                        >
                          {c.assinado ? "Assinado" : "Aguardando assinatura"}
                        </span>
                      </div>
                      <p className={`mt-1 text-xs ${t.muted}`}>
                        {c.assinado && c.assinado_em
                          ? `Assinado em ${formatDataBrasilia(c.assinado_em)}`
                          : "Disponível para leitura e assinatura digital"}
                        {c.valor_sessao != null &&
                          ` · R$ ${Number(c.valor_sessao).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}/sessão`}
                      </p>
                    </div>
                    <a
                      href={`/contrato/${c.token_assinatura}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                        c.assinado ? `border ${t.surface}` : t.accentBg
                      }`}
                    >
                      {c.assinado ? "Visualizar" : "Ler e assinar"}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* MEU PERFIL                                                       */}
        {/* ================================================================ */}
        {secao === "perfil" && (
          <div className="mx-auto flex max-w-3xl flex-col gap-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold lg:text-2xl">Meu perfil</h2>
                <p className={`mt-0.5 text-sm ${t.muted}`}>
                  Seus dados cadastrais e informações do consultório.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSecao("inicio")}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${t.surface} ${t.muted}`}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Início
              </button>
            </div>

            <div className={`space-y-4 rounded-2xl border p-6 ${t.surface}`}>
              <div className="flex items-center gap-3.5">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#5865f2] text-base font-bold text-white">
                  {iniciais(paciente.nome)}
                </span>
                <div>
                  <h3 className="text-base font-bold">{paciente.nome}</h3>
                  <p className={`text-xs ${t.muted}`}>
                    {labelProcedimento(paciente.tipo_procedimento ?? null)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
                <div className={`rounded-xl border p-3.5 ${t.raised}`}>
                  <p className={`text-[11px] font-semibold uppercase tracking-wider ${t.muted}`}>Telefone</p>
                  <p className="mt-1 text-sm font-medium">{formatTelefoneExibicao(paciente.telefone)}</p>
                </div>
                <div className={`rounded-xl border p-3.5 ${t.raised}`}>
                  <p className={`text-[11px] font-semibold uppercase tracking-wider ${t.muted}`}>E-mail</p>
                  <p className="mt-1 text-sm font-medium">{paciente.email || "Não informado"}</p>
                </div>
                <div className={`rounded-xl border p-3.5 ${t.raised}`}>
                  <p className={`text-[11px] font-semibold uppercase tracking-wider ${t.muted}`}>Profissional</p>
                  <p className="mt-1 text-sm font-medium">
                    {nomeClinica}
                    {profissional?.crp ? ` · CRP ${profissional.crp}` : ""}
                  </p>
                </div>
                <div className={`rounded-xl border p-3.5 ${t.raised}`}>
                  <p className={`text-[11px] font-semibold uppercase tracking-wider ${t.muted}`}>Contratos</p>
                  <button
                    type="button"
                    onClick={() => setSecao("contratos")}
                    className={`mt-1 cursor-pointer text-sm font-semibold hover:underline ${t.accentText}`}
                  >
                    Ver documentos ({contratos.length})
                  </button>
                </div>
              </div>

              <div className={`flex items-start gap-2.5 rounded-xl border p-4 text-xs ${t.raised} ${t.muted}`}>
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  Todos os seus dados e registros neste espaço são protegidos pelo Código de Ética Profissional do Psicólogo e pela LGPD.
                </span>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Barra inferior fixa no celular (padrão Jota Pê Barbearia) */}
      <nav
        aria-label="Menu inferior"
        className={`fixed inset-x-0 bottom-0 z-20 border-t lg:hidden ${t.surface}`}
      >
        <div className="mx-auto grid max-w-md grid-cols-5 px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {(
            [
              { id: "inicio", label: "Início", icon: Home },
              { id: "agendar", label: "Agendar", icon: CalendarPlus },
              { id: "diario", label: "Diário", icon: Heart },
              { id: "consultas", label: "Consultas", icon: Calendar },
              { id: "perfil", label: "Perfil", icon: User },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const ativo = secao === id || (id === "perfil" && secao === "contratos");
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSecao(id)}
                className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors ${
                  ativo ? t.accentText : t.muted
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
