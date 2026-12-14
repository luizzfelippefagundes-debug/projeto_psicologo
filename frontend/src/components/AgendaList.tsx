"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ClipboardCheck, Lock, LockOpen, Mic, Pencil, Plus, UserX, X } from "lucide-react";
import { Modal } from "@/components/Modal";
import { Select } from "@/components/Select";
import type { PlaudGravacaoDetalhe, PlaudGravacaoDisponivel, TipoAtendimento } from "@/lib/api";
import { textoSimples } from "@/components/MarkdownTexto";
import { TranscricaoChat } from "@/components/TranscricaoChat";
import {
  formatDataHoraBrasilia,
  formatDiaMesCurto,
  formatDiaSemanaCurto,
  formatHoraBrasilia,
  type Bloqueio,
  type Local,
  type Paciente,
  type RegraHorario,
  type SessaoPeriodo,
} from "@/lib/format";

const API_URL = "/api"; // passa pelo rewrite do Next.js — cookie de sessão nasce no domínio do site
const HORA_INICIO_PADRAO = 7;
const HORA_FIM_PADRAO = 20; // 07:00 .. 20:00 quando não há nada fora dessa janela

const CORES_LOCAL = [
  "#7C3AED", // roxo (accent padrão)
  "#0ea5e9", // azul
  "#f59e0b", // âmbar
  "#10b981", // verde
  "#ec4899", // rosa
  "#f97316", // laranja
  "#06b6d4", // ciano
];

function corDoLocal(localId: number, locais: Local[]): string {
  const idx = locais.findIndex((l) => l.id === localId);
  return CORES_LOCAL[(idx < 0 ? 0 : idx) % CORES_LOCAL.length];
}

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

// A grade sempre cobre pelo menos 07:00–20:00, mas se tiver sessão ou bloqueio
// (inclusive vindo do Google Calendar) fora desse intervalo, estica pra incluir —
// senão um compromisso bem cedo ou tarde some da tela mesmo já estando sincronizado
// (bug real: um evento do Google às 06:00 sincronizava certinho no banco, mas nunca
// aparecia porque a grade só começava às 07:00).
function calcularSlots(
  sessoes: SessaoPeriodo[],
  bloqueios: Bloqueio[],
  diaISO: string,
  regras: RegraHorario[] = []
): string[] {
  const slotsSet = new Set<string>();
  const diaSemana = new Date(`${diaISO}T12:00:00-03:00`).getDay();
  const regrasDoDia = regras.filter((r) => r.ativo && r.dia_semana === diaSemana);

  if (regrasDoDia.length > 0) {
    // Segue exatamente os horários configurados pelo profissional, em blocos de 1h
    for (const regra of regrasDoDia) {
      const [hi, mi] = regra.hora_inicio.split(":").map(Number);
      const [hf, mf] = regra.hora_fim.split(":").map(Number);
      let cursor = hi * 60 + mi;
      const fimMin = hf * 60 + mf;
      while (cursor + 60 <= fimMin) {
        const h = Math.floor(cursor / 60);
        const m = cursor % 60;
        slotsSet.add(`${pad2(h)}:${pad2(m)}`);
        cursor += 60;
      }
    }
  } else if (regras.length === 0) {
    // Sem nenhuma regra configurada ainda: grade padrão de 1h (07:00 às 20:00)
    for (let h = HORA_INICIO_PADRAO; h <= HORA_FIM_PADRAO; h += 1) {
      slotsSet.add(`${pad2(h)}:00`);
    }
  }

  // Garante que sessões ou bloqueios já marcados apareçam mesmo se fora da regra padrão
  for (const sessao of sessoes) {
    const { minutos } = partesBrasilia(sessao.data_hora);
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    slotsSet.add(`${pad2(h)}:${pad2(m)}`);
  }
  for (const bloqueio of bloqueios) {
    const ini = partesBrasilia(bloqueio.data_inicio);
    if (ini.dataISO >= diaISO) {
      const h = Math.floor(ini.minutos / 60);
      const m = ini.minutos % 60;
      slotsSet.add(`${pad2(h)}:${pad2(m)}`);
    }
  }

  return Array.from(slotsSet).sort();
}

type RecorrenciaTipo = "unica" | "semanal" | "quinzenal" | "mensal";

type FormState = {
  pacienteId: string;
  localId: string;
  data: string;
  hora: string;
  duracao: string;
  modalidade: "presencial" | "teleconsulta";
  observacoes: string;
  recorrencia: RecorrenciaTipo;
  recorrenciaQuantidade: string;
  tipoAtendimentoId: string;
};

function sessaoParaFormState(sessao: SessaoPeriodo): FormState {
  const dt = new Date(sessao.data_hora);
  const dataISO = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(dt);
  const hora = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Sao_Paulo",
  }).format(dt);
  return {
    pacienteId: String(sessao.paciente_id),
    localId: String(sessao.local_id),
    data: dataISO,
    hora,
    duracao: String(sessao.duracao_minutos),
    modalidade: sessao.modalidade,
    observacoes: sessao.observacoes ?? "",
    recorrencia: "unica",
    recorrenciaQuantidade: "1",
    tipoAtendimentoId: sessao.tipo_atendimento_id ? String(sessao.tipo_atendimento_id) : "",
  };
}

function formStateVazio(dataPadrao: string, localId: string, horaPadrao: string): FormState {
  return {
    pacienteId: "",
    localId,
    data: dataPadrao,
    hora: horaPadrao,
    duracao: "60",
    modalidade: "presencial",
    observacoes: "",
    recorrencia: "unica",
    recorrenciaQuantidade: "8",
    tipoAtendimentoId: "",
  };
}

function InfoRow({ label, valor }: { label: string; valor: string }) {
  return (
    <div>
      <p className="text-[12px] font-bold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-[14.5px] font-semibold">{valor}</p>
    </div>
  );
}

function partesBrasilia(iso: string): { dataISO: string; minutos: number } {
  const dataISO = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date(iso)
  );
  const [h, m] = formatHoraBrasilia(iso).split(":").map(Number);
  return { dataISO, minutos: h * 60 + m };
}

type Posicao =
  | { tipo: "sessao-inicio"; sessao: SessaoPeriodo }
  | { tipo: "sessao-continuacao" }
  | { tipo: "bloqueio-inicio"; bloqueio: Bloqueio }
  | { tipo: "bloqueio-continuacao" }
  | { tipo: "livre" };

// Pra cada horário do dia, diz se ele é o início de uma sessão/bloqueio, se cai dentro
// de um que começou antes (continuação), ou se está livre. Sessão tem prioridade sobre
// bloqueio (não deveriam se sobrepor na prática, mas se sobrepuserem a sessão é o que
// realmente importa mostrar).
function posicaoDoSlot(
  sessoes: SessaoPeriodo[],
  bloqueios: Bloqueio[],
  horaLabel: string,
  diaISO: string,
  slots: string[]
): Posicao {
  const [hs, ms] = horaLabel.split(":").map(Number);
  const slotMinutos = hs * 60 + ms;

  for (const sessao of sessoes) {
    const { minutos: inicioMinutos } = partesBrasilia(sessao.data_hora);
    const fimMinutos = inicioMinutos + sessao.duracao_minutos;
    if (slotMinutos === inicioMinutos) return { tipo: "sessao-inicio", sessao };
    if (slotMinutos > inicioMinutos && slotMinutos < fimMinutos) {
      return { tipo: "sessao-continuacao" };
    }
  }

  for (const bloqueio of bloqueios) {
    const ini = partesBrasilia(bloqueio.data_inicio);
    const fim = partesBrasilia(bloqueio.data_fim);
    const inicioMinutos = ini.dataISO < diaISO ? 0 : ini.minutos;
    const fimMinutos = fim.dataISO > diaISO ? 24 * 60 : fim.minutos;
    if (slotMinutos >= inicioMinutos && slotMinutos < fimMinutos) {
      // Bloqueio multi-dia iniciado antes de hoje: o primeiro slot da grade é o "inicio"
      const ehInicio = ini.dataISO < diaISO ? horaLabel === slots[0] : slotMinutos === inicioMinutos;
      return ehInicio ? { tipo: "bloqueio-inicio", bloqueio } : { tipo: "bloqueio-continuacao" };
    }
  }

  return { tipo: "livre" };
}

export function AgendaList({
  diaISO,
  sessoes,
  bloqueios,
  locais,
  pacientes,
  regras = [],
  tiposAtendimento = [],
  tema,
}: {
  diaISO: string;
  sessoes: SessaoPeriodo[];
  bloqueios: Bloqueio[];
  locais: Local[];
  pacientes: Paciente[];
  regras?: RegraHorario[];
  tiposAtendimento?: TipoAtendimento[];
  tema?: "classico" | "landing";
}) {
  const router = useRouter();
  const slots = calcularSlots(sessoes, bloqueios, diaISO, regras);
  const [modalAberto, setModalAberto] = useState(false);
  const [previewAberto, setPreviewAberto] = useState(false);
  const [sessaoVisualizando, setSessaoVisualizando] = useState<SessaoPeriodo | null>(null);
  const [sessaoEditando, setSessaoEditando] = useState<SessaoPeriodo | null>(null);
  const [form, setForm] = useState<FormState>(
    formStateVazio(diaISO, String(locais[0]?.id ?? ""), "09:00")
  );
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [pendente, setPendente] = useState<{
    titulo: string;
    mensagem: string;
    executar: (notificar: boolean) => Promise<void>;
  } | null>(null);
  const [bloqueando, setBloqueando] = useState<{ hora: string } | null>(null);
  const [motivoBloqueio, setMotivoBloqueio] = useState("");
  const [duracaoBloqueio, setDuracaoBloqueio] = useState("60");
  const [gravacoesDisponiveis, setGravacoesDisponiveis] = useState<PlaudGravacaoDisponivel[]>([]);
  const [modalPlaudAberto, setModalPlaudAberto] = useState(false);
  const [vinculandoGravacao, setVinculandoGravacao] = useState(false);
  const [gravacaoVinculada, setGravacaoVinculada] = useState<PlaudGravacaoDetalhe | null>(null);
  const [transcricaoAberta, setTranscricaoAberta] = useState(false);
  const [confirmandoWhatsapp, setConfirmandoWhatsapp] = useState(false);
  const [confirmacaoWhatsappMsg, setConfirmacaoWhatsappMsg] = useState<string | null>(null);

  const [pacientesLista, setPacientesLista] = useState<Paciente[]>(pacientes);
  const [novoPacienteAberto, setNovoPacienteAberto] = useState(false);
  const [novoPacienteNome, setNovoPacienteNome] = useState("");
  const [novoPacienteTelefone, setNovoPacienteTelefone] = useState("");
  const [novoPacienteEmail, setNovoPacienteEmail] = useState("");
  const [novoPacienteLgpd, setNovoPacienteLgpd] = useState(true);
  const [salvandoPaciente, setSalvandoPaciente] = useState(false);
  const [erroNovoPaciente, setErroNovoPaciente] = useState<string | null>(null);

  useEffect(() => {
    setPacientesLista(pacientes);
  }, [pacientes]);

  // Atualiza sozinho a cada 30s — sem isso, um compromisso marcado no Google Calendar
  // (sincronizado no servidor a cada 1min) só aparecia aqui depois de recarregar a
  // página manualmente. Pausa enquanto algum modal estiver aberto pra não interromper
  // o que a profissional estiver preenchendo.
  useEffect(() => {
    if (modalAberto || previewAberto || bloqueando) return;
    const id = setInterval(() => router.refresh(), 30_000);
    return () => clearInterval(id);
  }, [modalAberto, previewAberto, bloqueando, router]);

  function abrirCriacao(horaInicial?: string) {
    setSessaoEditando(null);
    setForm(formStateVazio(diaISO, String(locais[0]?.id ?? ""), horaInicial ?? "09:00"));
    setErro(null);
    setNovoPacienteAberto(false);
    setErroNovoPaciente(null);
    setModalAberto(true);
  }

  function abrirEdicao(sessao: SessaoPeriodo) {
    setGravacaoVinculada(null);
    setTranscricaoAberta(false);
    setSessaoEditando(sessao);
    setForm(sessaoParaFormState(sessao));
    setErro(null);
    setNovoPacienteAberto(false);
    setErroNovoPaciente(null);
    setModalAberto(true);
  }

  async function criarPacienteRapido() {
    const nome = novoPacienteNome.trim();
    const telefone = novoPacienteTelefone.trim();
    const email = novoPacienteEmail.trim();
    if (!nome) {
      setErroNovoPaciente("Informe o nome do paciente.");
      return;
    }
    if (!telefone) {
      setErroNovoPaciente("Informe o telefone / WhatsApp do paciente.");
      return;
    }
    if (!novoPacienteLgpd) {
      setErroNovoPaciente("Confirme o consentimento LGPD para cadastrar.");
      return;
    }

    setSalvandoPaciente(true);
    setErroNovoPaciente(null);
    try {
      const res = await fetch(`${API_URL}/pacientes`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome,
          telefone,
          email: email || null,
          tipo_atendimento: "individual",
          tipo_procedimento: "consulta_psicologica",
          consentimento_lgpd: true,
          tags: [],
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErroNovoPaciente(data?.detail ?? "Não foi possível cadastrar o paciente.");
        return;
      }

      const criado = data as Paciente;
      setPacientesLista((prev) =>
        [...prev, criado].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      );
      setForm((prev) => ({ ...prev, pacienteId: String(criado.id) }));
      setNovoPacienteNome("");
      setNovoPacienteTelefone("");
      setNovoPacienteEmail("");
      setNovoPacienteAberto(false);
      router.refresh();
    } catch {
      setErroNovoPaciente("Falha de conexão ao cadastrar paciente.");
    } finally {
      setSalvandoPaciente(false);
    }
  }

  function abrirPreview(sessao: SessaoPeriodo) {
    setSessaoVisualizando(sessao);
    setPreviewAberto(true);
    setConfirmacaoWhatsappMsg(null);
  }

  async function confirmarPorWhatsapp(sessaoId: number) {
    setConfirmandoWhatsapp(true);
    setConfirmacaoWhatsappMsg(null);
    const res = await fetch(`${API_URL}/sessoes/${sessaoId}/confirmar-por-whatsapp`, {
      method: "POST",
      credentials: "include",
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setConfirmacaoWhatsappMsg(data.detail ?? "Não foi possível enviar agora, tenta de novo.");
      setConfirmandoWhatsapp(false);
      return;
    }
    setConfirmacaoWhatsappMsg("Confirmação enviada por WhatsApp.");
    setConfirmandoWhatsapp(false);
  }

  async function enviarLembreteAntiFalta(sessaoId: number) {
    setConfirmandoWhatsapp(true);
    setConfirmacaoWhatsappMsg(null);
    const res = await fetch(`${API_URL}/sessoes/${sessaoId}/lembrete-anti-falta`, {
      method: "POST",
      credentials: "include",
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setConfirmacaoWhatsappMsg(data.detail ?? "Não foi possível enviar o lembrete agora.");
      setConfirmandoWhatsapp(false);
      return;
    }
    setConfirmacaoWhatsappMsg("Lembrete anti-falta enviado por WhatsApp com sucesso.");
    setConfirmandoWhatsapp(false);
  }

  async function salvarSessao(notificar: boolean) {
    setErro(null);
    setSalvando(true);

    const dataHoraISO = `${form.data}T${form.hora}:00-03:00`;
    const payload = {
      paciente_id: Number(form.pacienteId),
      local_id: Number(form.localId),
      data_hora: dataHoraISO,
      duracao_minutos: Number(form.duracao),
      modalidade: form.modalidade,
      observacoes: form.observacoes || null,
      tipo_atendimento_id: form.tipoAtendimentoId ? Number(form.tipoAtendimentoId) : null,
      ...(sessaoEditando
        ? { notificar }
        : {
            recorrencia: form.recorrencia,
            recorrencia_quantidade: Number(form.recorrenciaQuantidade) || 1,
          }),
    };

    const url = sessaoEditando ? `${API_URL}/sessoes/${sessaoEditando.id}` : `${API_URL}/sessoes`;
    const method = sessaoEditando ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErro(data.detail ?? "Não deu pra salvar a sessão.");
      setSalvando(false);
      return;
    }

    setSalvando(false);
    setModalAberto(false);
    router.refresh();
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.pacienteId) {
      setErro("Selecione um paciente.");
      return;
    }

    if (sessaoEditando) {
      const original = sessaoParaFormState(sessaoEditando);
      const mudouHorario = original.data !== form.data || original.hora !== form.hora;
      if (mudouHorario) {
        setPendente({
          titulo: "Salvar alterações",
          mensagem: `A sessão de ${sessaoEditando.paciente_nome} vai mudar de horário. Notificar o paciente por email?`,
          executar: salvarSessao,
        });
        return;
      }
    }

    salvarSessao(false);
  }

  async function cancelarSessao(notificar: boolean) {
    if (!sessaoEditando) return;
    setSalvando(true);
    await fetch(`${API_URL}/sessoes/${sessaoEditando.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status: "cancelada", notificar }),
    });
    setSalvando(false);
    setModalAberto(false);
    router.refresh();
  }

  function handleCancelarClick() {
    if (!sessaoEditando) return;
    setPendente({
      titulo: "Cancelar sessão",
      mensagem: `Cancelar a sessão de ${sessaoEditando.paciente_nome}? Notificar o paciente por email?`,
      executar: cancelarSessao,
    });
  }

  function cancelarDireto(sessao: SessaoPeriodo, e: React.MouseEvent) {
    e.stopPropagation();
    setSessaoEditando(sessao);
    setPendente({
      titulo: "Cancelar sessão",
      mensagem: `Cancelar a sessão de ${sessao.paciente_nome}? Notificar o paciente por email?`,
      executar: cancelarSessao,
    });
  }

  async function marcarNaoCompareceu() {
    if (!sessaoEditando) return;
    setSalvando(true);
    await fetch(`${API_URL}/sessoes/${sessaoEditando.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status: "nao_compareceu" }),
    });
    setSalvando(false);
    setModalAberto(false);
    router.refresh();
  }

  // Ações diretas na linha da agenda (tema landing): sem abrir modal.
  async function mudarStatusDireto(sessao: SessaoPeriodo, status: "concluida" | "nao_compareceu" | "confirmada") {
    await fetch(`${API_URL}/sessoes/${sessao.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    router.refresh();
  }

  async function abrirBuscaPlaud() {
    const res = await fetch(`${API_URL}/plaud/gravacoes-disponiveis`, { credentials: "include" });
    if (res.ok) setGravacoesDisponiveis(await res.json());
    setModalPlaudAberto(true);
  }

  async function vincularPlaud(gravacaoId: number) {
    if (!sessaoEditando) return;
    setVinculandoGravacao(true);
    await fetch(`${API_URL}/plaud/gravacoes/${gravacaoId}/vincular`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ sessao_id: sessaoEditando.id }),
    });
    setVinculandoGravacao(false);
    setModalPlaudAberto(false);
    // Sem isso, sessaoEditando fica com o plaud_gravacao_id antigo até fechar e
    // reabrir o modal — router.refresh() atualiza a lista por trás, mas não essa
    // cópia local — e o link "Ver transcrição" simplesmente não aparecia depois de
    // vincular, sem nenhum aviso de que o vínculo funcionou.
    setSessaoEditando((atual) => (atual ? { ...atual, plaud_gravacao_id: gravacaoId } : atual));
    setGravacaoVinculada(null);
    setTranscricaoAberta(false);
    router.refresh();
  }

  async function carregarTranscricao() {
    if (!sessaoEditando?.plaud_gravacao_id || gravacaoVinculada) {
      setTranscricaoAberta((v) => !v);
      return;
    }
    const res = await fetch(`${API_URL}/plaud/gravacoes/${sessaoEditando.plaud_gravacao_id}`, {
      credentials: "include",
    });
    if (res.ok) setGravacaoVinculada(await res.json());
    setTranscricaoAberta(true);
  }

  function abrirBloqueio(horaLabel: string) {
    setBloqueando({ hora: horaLabel });
    setMotivoBloqueio("");
    setDuracaoBloqueio("60");
  }

  async function criarBloqueio(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!bloqueando) return;
    setSalvando(true);

    const inicio = new Date(`${diaISO}T${bloqueando.hora}:00-03:00`);
    const fim = new Date(inicio.getTime() + Number(duracaoBloqueio) * 60_000);

    await fetch(`${API_URL}/bloqueios`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        data_inicio: inicio.toISOString(),
        data_fim: fim.toISOString(),
        motivo: motivoBloqueio || null,
      }),
    });

    setSalvando(false);
    setBloqueando(null);
    router.refresh();
  }

  async function removerBloqueio(bloqueio: Bloqueio, e: React.MouseEvent) {
    e.stopPropagation();
    await fetch(`${API_URL}/bloqueios/${bloqueio.id}`, { method: "DELETE", credentials: "include" });
    router.refresh();
  }

  const locaisNoDia = locais.filter((l) =>
    sessoes.some((s) => s.local_id === l.id)
  );

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {locais.length > 1 &&
            locais.map((l) => (
              <span key={l.id} className="flex items-center gap-1.5 text-[12.5px] font-semibold text-muted">
                <span
                  className="inline-block h-3 w-3 rounded-full"
                  style={{ backgroundColor: corDoLocal(l.id, locais) }}
                />
                {l.nome}
              </span>
            ))}
        </div>
        <button
          type="button"
          onClick={() => abrirCriacao()}
          className="flex shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-[13.5px] font-bold text-white transition-colors hover:bg-accent-dark"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          Nova sessão
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_8px_24px_var(--color-shadow)]">
        {slots.map((horaLabel) => {
          const pos = posicaoDoSlot(sessoes, bloqueios, horaLabel, diaISO, slots);

          if (pos.tipo === "sessao-continuacao" || pos.tipo === "bloqueio-continuacao") {
            // determina a cor da sessão/bloqueio que está em andamento nesse slot
            let corContinuacao: string | undefined;
            if (pos.tipo === "sessao-continuacao") {
              const sessaoAtiva = sessoes.find((s) => {
                const { minutos: ini } = partesBrasilia(s.data_hora);
                const [hs, ms] = horaLabel.split(":").map(Number);
                const slotMin = hs * 60 + ms;
                return slotMin > ini && slotMin < ini + s.duracao_minutos;
              });
              if (sessaoAtiva) corContinuacao = corDoLocal(sessaoAtiva.local_id, locais);
            }
            return (
              <div
                key={horaLabel}
                className="flex items-center gap-2 border-b border-border py-2 pr-5 text-[12px] text-muted last:border-0"
                style={corContinuacao
                  ? { borderLeft: `4px solid ${corContinuacao}`, paddingLeft: "calc(1.25rem - 4px)" }
                  : { paddingLeft: "1.25rem" }}
              >
                <span className="w-12 shrink-0 font-semibold">{horaLabel}</span>
                <span>↳ continuação do horário anterior</span>
              </div>
            );
          }

          if (pos.tipo === "sessao-inicio") {
            const sessao = pos.sessao;
            const pillClasse =
              sessao.status === "confirmada"
                ? "bg-accent-soft text-accent-dark"
                : sessao.status === "concluida"
                  ? "bg-black/5 text-muted"
                  : "bg-red-500/10 text-red-600";
            const pillLabel =
              sessao.status === "confirmada"
                ? "Confirmada"
                : sessao.status === "concluida"
                  ? "Concluída"
                  : "Não compareceu";
            const cor = corDoLocal(sessao.local_id, locais);
            if (tema === "landing") {
              const statusCard =
                sessao.status === "confirmada"
                  ? { label: "Confirmado", classe: "border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400", ponto: "bg-emerald-500" }
                  : sessao.status === "concluida"
                    ? { label: "Atendido", classe: "border-accent/30 bg-accent-soft text-accent-dark", ponto: "bg-accent" }
                    : { label: "Não compareceu", classe: "border-red-500/30 bg-red-500/10 text-red-600", ponto: "bg-red-500" };
              const botaoIcone =
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border text-muted transition-colors";
              return (
                <div
                  key={horaLabel}
                  className="border-b border-border px-5 py-4 last:border-0"
                  style={{ borderLeft: `4px solid ${cor}`, paddingLeft: "calc(1.25rem - 4px)" }}
                >
                  <div className="flex items-center gap-2">
                    <span className="flex-1 font-mono text-[14px] font-semibold text-fg">{horaLabel}</span>
                    <span className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-bold ${statusCard.classe}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${statusCard.ponto}`} />
                      {statusCard.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => abrirEdicao(sessao)}
                      aria-label="Editar sessão"
                      title="Editar"
                      className={`${botaoIcone} hover:bg-accent-soft hover:text-fg`}
                    >
                      <Pencil className="h-4 w-4" strokeWidth={2} />
                    </button>
                    {sessao.status !== "nao_compareceu" ? (
                      <button
                        type="button"
                        onClick={() => mudarStatusDireto(sessao, "nao_compareceu")}
                        aria-label="Marcar como não compareceu"
                        title="Não compareceu"
                        className={`${botaoIcone} hover:bg-amber-500/10 hover:text-amber-600`}
                      >
                        <UserX className="h-4 w-4" strokeWidth={2} />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={(e) => cancelarDireto(sessao, e)}
                      aria-label="Tirar paciente do horário (cancelar sessão)"
                      title="Cancelar sessão"
                      className={`${botaoIcone} hover:bg-red-500/10 hover:text-red-600`}
                    >
                      <X className="h-4 w-4" strokeWidth={2.25} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => abrirPreview(sessao)}
                    className="mt-1.5 flex min-w-0 flex-wrap items-center gap-2 text-left"
                  >
                    <span className="truncate text-[14.5px] font-bold text-fg">{sessao.paciente_nome}</span>
                    <span className="text-[12.5px] text-muted">{sessao.local_nome}</span>
                    <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11.5px] font-bold text-accent-dark">
                      {sessao.modalidade === "teleconsulta" ? "Teleconsulta" : "Presencial"}
                    </span>
                  </button>
                  {sessao.status === "confirmada" ? (
                    <button
                      type="button"
                      onClick={() => mudarStatusDireto(sessao, "concluida")}
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-accent/40 py-2 text-[13.5px] font-semibold text-accent transition-colors hover:bg-accent-soft"
                    >
                      <ClipboardCheck className="h-4 w-4" strokeWidth={2} />
                      Registrar atendimento
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => mudarStatusDireto(sessao, "confirmada")}
                      className="mt-2 text-[12.5px] font-semibold text-muted hover:text-fg hover:underline"
                    >
                      Desfazer
                    </button>
                  )}
                </div>
              );
            }
            return (
              <div
                key={horaLabel}
                className="flex w-full items-center gap-3 border-b border-border py-3.5 pr-5 transition-colors last:border-0 hover:bg-accent-soft/40"
                style={{ borderLeft: `4px solid ${cor}`, paddingLeft: "calc(1.25rem - 4px)" }}
              >
                <button
                  type="button"
                  onClick={() => abrirPreview(sessao)}
                  className="flex min-w-0 flex-1 items-center gap-4 text-left"
                >
                  <span className="w-12 shrink-0 text-[13px] font-bold text-muted">{horaLabel}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14.5px] font-bold">{sessao.paciente_nome}</div>
                    <div className="truncate text-[12.5px] text-muted">
                      {sessao.local_nome} ·{" "}
                      {sessao.modalidade === "teleconsulta" ? "Teleconsulta" : "Presencial"}
                    </div>
                  </div>
                </button>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-bold ${pillClasse}`}>
                  {pillLabel}
                </span>
                {sessao.status === "confirmada" && (
                  <button
                    type="button"
                    onClick={(e) => cancelarDireto(sessao, e)}
                    aria-label="Cancelar sessão"
                    // 44px de alvo (cabe dentro da linha de 50px, não muda o visual):
                    // com 28px errar o toque e abrir a sessão por acidente era fácil.
                    className="-mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted active:bg-red-500/10 md:hover:bg-red-500/10 md:hover:text-red-600"
                  >
                    <X className="h-4 w-4" strokeWidth={2.5} />
                  </button>
                )}
              </div>
            );
          }

          if (pos.tipo === "bloqueio-inicio") {
            const bloqueio = pos.bloqueio;
            return (
              <div key={horaLabel} className="border-b border-border last:border-0">
                <div className="flex items-center gap-4 px-5 py-3.5">
                  <span className="w-12 shrink-0 text-[13px] font-bold text-muted">{horaLabel}</span>
                  <div className="min-w-0 flex-1 truncate text-[13.5px] text-muted">
                    {bloqueio.motivo || "Horário bloqueado"}
                  </div>
                  <span className="shrink-0 rounded-full bg-black/5 px-2.5 py-1 text-[11.5px] font-bold text-muted">
                    Ocupado
                  </span>
                  <button
                    type="button"
                    onClick={(e) => removerBloqueio(bloqueio, e)}
                    aria-label="Desbloquear horário"
                    className="-mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted active:bg-accent-soft md:hover:bg-accent-soft md:hover:text-fg"
                  >
                    <Lock className="h-4 w-4" strokeWidth={2.25} />
                  </button>
                </div>
                {bloqueio.provavel_paciente_nome && (
                  <div className="mx-5 mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-gold-soft px-3.5 py-2.5 text-[12.5px]">
                    <Mic className="h-3.5 w-3.5 shrink-0 text-gold" strokeWidth={2.25} />
                    <span className="text-gold">
                      Parece consulta com <strong>{bloqueio.provavel_paciente_nome}</strong>, que ainda não
                      está cadastrado.
                    </span>
                    <Link
                      href={`/pacientes?prefill_nome=${encodeURIComponent(bloqueio.provavel_paciente_nome)}`}
                      className="font-bold text-gold underline hover:no-underline"
                    >
                      Cadastrar paciente
                    </Link>
                  </div>
                )}
              </div>
            );
          }

          return (
            <div
              key={horaLabel}
              className="flex items-center gap-4 border-b border-border px-5 py-3.5 transition-colors last:border-0 hover:bg-accent-soft/40"
            >
              <button
                type="button"
                onClick={() => abrirCriacao(horaLabel)}
                className="flex min-w-0 flex-1 items-center gap-4 text-left text-muted"
              >
                <span className="w-12 shrink-0 text-[13px] font-bold">{horaLabel}</span>
                <span className="flex-1 text-[13.5px]">Livre</span>
              </button>
              <button
                type="button"
                onClick={() => abrirBloqueio(horaLabel)}
                aria-label="Bloquear horário"
                className="-mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted active:bg-accent-soft md:hover:bg-accent-soft md:hover:text-fg"
              >
                <LockOpen className="h-4 w-4" strokeWidth={2.25} />
              </button>
            </div>
          );
        })}
      </div>

      <Modal open={previewAberto} onClose={() => setPreviewAberto(false)} title="Detalhes da sessão">
        {sessaoVisualizando && (
          <div className="flex flex-col gap-4">
            <InfoRow label="Paciente" valor={sessaoVisualizando.paciente_nome} />
            <InfoRow label="Local" valor={sessaoVisualizando.local_nome} />
            <div className="grid grid-cols-2 gap-3">
              <InfoRow label="Hora" valor={formatHoraBrasilia(sessaoVisualizando.data_hora)} />
              <InfoRow label="Duração" valor={`${sessaoVisualizando.duracao_minutos} min`} />
            </div>
            <InfoRow
              label="Modalidade"
              valor={sessaoVisualizando.modalidade === "presencial" ? "Presencial" : "Teleconsulta"}
            />
            <InfoRow label="Anotações" valor={sessaoVisualizando.observacoes || "—"} />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => enviarLembreteAntiFalta(sessaoVisualizando.id)}
                  disabled={confirmandoWhatsapp}
                  className="rounded-xl bg-accent/10 border border-accent/30 px-3.5 py-2 text-[13px] font-bold text-accent transition-colors hover:bg-accent/20 disabled:opacity-60 cursor-pointer"
                  title="Envia lembrete 24h para o paciente responder 1 (Confirmo) ou 2 (Remarcar)"
                >
                  {confirmandoWhatsapp ? "Enviando..." : "📲 Lembrete Anti-Falta (WhatsApp)"}
                </button>

                <button
                  type="button"
                  onClick={() => confirmarPorWhatsapp(sessaoVisualizando.id)}
                  disabled={confirmandoWhatsapp}
                  className="rounded-xl border border-border px-3.5 py-2 text-[13px] font-semibold text-fg transition-colors hover:bg-accent-soft disabled:opacity-60 cursor-pointer"
                >
                  {confirmandoWhatsapp ? "Enviando..." : "Registrar Agendamento"}
                </button>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setPreviewAberto(false)}
                  className="rounded-xl border border-border px-5 py-2.5 text-[14.5px] font-bold text-fg transition-colors hover:bg-accent-soft"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewAberto(false);
                    abrirEdicao(sessaoVisualizando);
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-accent px-5 py-2.5 text-[14.5px] font-bold text-white transition-colors hover:bg-accent-dark"
                >
                  <Pencil className="h-3.5 w-3.5" strokeWidth={2.25} />
                  Editar
                </button>
              </div>
            </div>
            {confirmacaoWhatsappMsg && (
              <p className="text-[13px] font-semibold text-muted">{confirmacaoWhatsappMsg}</p>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={modalAberto}
        onClose={() => setModalAberto(false)}
        title={sessaoEditando ? "Editar sessão" : "Nova sessão"}
        size="md"
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Paciente com busca digitável */}
          <div className="flex flex-col">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="paciente" className="text-[12.5px] font-bold text-fg">
                Paciente
              </label>
              {!sessaoEditando && (
                <button
                  type="button"
                  onClick={() => {
                    setNovoPacienteAberto((v) => !v);
                    setErroNovoPaciente(null);
                  }}
                  className="cursor-pointer rounded-lg border border-border bg-sidebar px-2.5 py-1 text-[11.5px] font-semibold text-fg transition hover:bg-accent-soft"
                >
                  {novoPacienteAberto ? "Cancelar cadastro" : "+ Novo paciente"}
                </button>
              )}
            </div>
            <Select
              id="paciente"
              value={form.pacienteId}
              onChange={(value) => setForm({ ...form, pacienteId: value })}
              placeholder="Selecione ou digite o nome do paciente"
              searchable
              searchPlaceholder="Digite o nome do paciente..."
              options={pacientesLista.map((p) => ({ value: String(p.id), label: p.nome }))}
            />

            {!sessaoEditando && novoPacienteAberto && (
              <div className="mt-2.5 space-y-2.5 rounded-xl border border-border bg-background/70 p-3">
                <p className="text-xs font-bold text-foreground">Cadastro rápido de paciente</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Nome completo *"
                    value={novoPacienteNome}
                    onChange={(e) => setNovoPacienteNome(e.target.value)}
                    className="rounded-lg border border-border bg-card px-2.5 py-2 text-xs outline-none focus:border-accent sm:col-span-2"
                  />
                  <input
                    type="tel"
                    placeholder="WhatsApp / Telefone *"
                    value={novoPacienteTelefone}
                    onChange={(e) => setNovoPacienteTelefone(e.target.value)}
                    className="rounded-lg border border-border bg-card px-2.5 py-2 text-xs outline-none focus:border-accent"
                  />
                  <input
                    type="email"
                    placeholder="E-mail (opcional)"
                    value={novoPacienteEmail}
                    onChange={(e) => setNovoPacienteEmail(e.target.value)}
                    className="rounded-lg border border-border bg-card px-2.5 py-2 text-xs outline-none focus:border-accent"
                  />
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={novoPacienteLgpd}
                    onChange={(e) => setNovoPacienteLgpd(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#0b2545]"
                  />
                  <span>Paciente ciente e de acordo com LGPD</span>
                </label>
                {erroNovoPaciente && (
                  <p className="text-xs font-semibold text-rose-600">{erroNovoPaciente}</p>
                )}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={criarPacienteRapido}
                    disabled={salvandoPaciente}
                    className="rounded-lg bg-[#0b2545] px-3 py-1.5 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-60"
                  >
                    {salvandoPaciente ? "Cadastrando..." : "Cadastrar e selecionar"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Local + Tipo de atendimento lado a lado */}
          <div className={`grid gap-3 ${tiposAtendimento.length > 0 ? "sm:grid-cols-2" : "grid-cols-1"}`}>
            <div className="flex flex-col">
              <label htmlFor="local" className="mb-1.5 text-[12.5px] font-bold text-fg">
                Local
              </label>
              <Select
                id="local"
                value={form.localId}
                onChange={(value) => setForm({ ...form, localId: value })}
                options={locais.map((l) => ({ value: String(l.id), label: l.nome }))}
              />
            </div>

            {tiposAtendimento.length > 0 && (
              <div className="flex flex-col">
                <label htmlFor="tipo-atendimento" className="mb-1.5 text-[12.5px] font-bold text-fg">
                  Tipo de atendimento
                </label>
                <Select
                  id="tipo-atendimento"
                  value={form.tipoAtendimentoId}
                  onChange={(value) => {
                    const escolhido = tiposAtendimento.find((t) => String(t.id) === value);
                    setForm({
                      ...form,
                      tipoAtendimentoId: value,
                      duracao: escolhido ? String(escolhido.duracao_minutos) : form.duracao,
                    });
                  }}
                  options={[
                    { value: "", label: "Sem tipo definido" },
                    ...tiposAtendimento.map((t) => ({
                      value: String(t.id),
                      label: t.nome,
                      badge:
                        t.cobranca === "sessao" && t.valor > 0
                          ? `R$ ${t.valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} · ${t.duracao_minutos}m`
                          : `${t.duracao_minutos} min`,
                    })),
                  ]}
                />
              </div>
            )}
          </div>

          {/* Data, Hora e Duração em 3 colunas */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col">
              <label htmlFor="data" className="mb-1.5 text-[12.5px] font-bold text-fg">
                Data
              </label>
              <input
                id="data"
                type="date"
                required
                value={form.data}
                onChange={(e) => setForm({ ...form, data: e.target.value })}
                className="min-h-11 rounded-xl border border-border bg-sidebar px-3.5 py-2 text-[13.5px] font-medium text-fg outline-none transition focus:border-accent-dark focus:ring-2 focus:ring-accent/20"
              />
            </div>
            <div className="flex flex-col">
              <label htmlFor="hora" className="mb-1.5 text-[12.5px] font-bold text-fg">
                Hora
              </label>
              <input
                id="hora"
                type="time"
                required
                value={form.hora}
                onChange={(e) => setForm({ ...form, hora: e.target.value })}
                className="min-h-11 rounded-xl border border-border bg-sidebar px-3.5 py-2 text-[13.5px] font-medium text-fg outline-none transition focus:border-accent-dark focus:ring-2 focus:ring-accent/20"
              />
            </div>
            <div className="flex flex-col">
              <label htmlFor="duracao" className="mb-1.5 text-[12.5px] font-bold text-fg">
                Duração (min)
              </label>
              <input
                id="duracao"
                type="number"
                min={10}
                step={5}
                required
                value={form.duracao}
                onChange={(e) => setForm({ ...form, duracao: e.target.value })}
                className="min-h-11 rounded-xl border border-border bg-sidebar px-3.5 py-2 text-[13.5px] font-medium text-fg outline-none transition focus:border-accent-dark focus:ring-2 focus:ring-accent/20"
              />
            </div>
          </div>

          {/* Modalidade + Horário fixo / Repetição lado a lado */}
          <div className={`grid grid-cols-1 gap-3 ${!sessaoEditando ? "sm:grid-cols-2" : ""}`}>
            <div className="flex flex-col">
              <label htmlFor="modalidade" className="mb-1.5 text-[12.5px] font-bold text-fg">
                Modalidade
              </label>
              <Select
                id="modalidade"
                value={form.modalidade}
                onChange={(value) =>
                  setForm({ ...form, modalidade: value as "presencial" | "teleconsulta" })
                }
                options={[
                  { value: "presencial", label: "Presencial" },
                  { value: "teleconsulta", label: "Teleconsulta" },
                ]}
              />
            </div>

            {!sessaoEditando && (
              <div className="flex flex-col">
                <label htmlFor="recorrencia" className="mb-1.5 text-[12.5px] font-bold text-fg">
                  Horário fixo / Repetição
                </label>
                <Select
                  id="recorrencia"
                  value={form.recorrencia}
                  onChange={(value) => {
                    const rec = value as RecorrenciaTipo;
                    const qtdSugerida =
                      rec === "semanal" ? "8" : rec === "quinzenal" ? "6" : rec === "mensal" ? "6" : "1";
                    setForm({ ...form, recorrencia: rec, recorrenciaQuantidade: qtdSugerida });
                  }}
                  options={[
                    { value: "unica", label: "Sessão única" },
                    { value: "semanal", label: "Semanal (toda semana)" },
                    { value: "quinzenal", label: "Quinzenal (15 em 15 dias)" },
                    { value: "mensal", label: "Mensal (todo mês)" },
                  ]}
                />
              </div>
            )}
          </div>

          {!sessaoEditando && form.recorrencia !== "unica" && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-sidebar/70 px-4 py-2.5">
              <label htmlFor="recorrenciaQtd" className="text-[12.5px] font-semibold text-fg">
                Quantas sessões gerar na sequência?
              </label>
              <input
                id="recorrenciaQtd"
                type="number"
                min={2}
                max={24}
                value={form.recorrenciaQuantidade}
                onChange={(e) => setForm({ ...form, recorrenciaQuantidade: e.target.value })}
                className="h-9 w-24 rounded-lg border border-border bg-card px-3 text-center text-[13.5px] font-bold text-fg outline-none focus:border-accent-dark"
              />
            </div>
          )}

          <div className="flex flex-col">
            <label htmlFor="observacoes" className="mb-1.5 text-[12.5px] font-bold text-fg">
              Anotações
            </label>
            <textarea
              id="observacoes"
              rows={2}
              value={form.observacoes}
              onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
              placeholder="Observações sobre a sessão..."
              className="rounded-xl border border-border bg-sidebar px-3.5 py-2.5 text-[13.5px] text-fg placeholder:text-muted/70 outline-none transition focus:border-accent-dark focus:ring-2 focus:ring-accent/20"
            />
          </div>

          {sessaoEditando && (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={abrirBuscaPlaud}
                className="flex w-fit items-center gap-1.5 rounded-xl border border-border px-3.5 py-2 text-[13px] font-semibold text-muted hover:bg-accent-soft hover:text-fg"
              >
                <Mic className="h-3.5 w-3.5" strokeWidth={2} />
                Vincular gravação Plaud
              </button>

              {sessaoEditando.plaud_gravacao_id && (
                <div>
                  <button
                    type="button"
                    onClick={carregarTranscricao}
                    className="text-[13px] font-semibold text-accent-dark hover:underline"
                  >
                    {transcricaoAberta ? "Ocultar transcrição (Plaud)" : "Ver transcrição completa (Plaud)"}
                  </button>
                  {transcricaoAberta && gravacaoVinculada && (
                    <div className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-border p-3">
                      {gravacaoVinculada.transcricao ? (
                        <TranscricaoChat texto={gravacaoVinculada.transcricao} />
                      ) : (
                        <p className="text-[13px] text-muted">Sem transcrição disponível pra essa gravação.</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {erro && <p className="text-[13px] font-semibold text-red-600">{erro}</p>}

          <div className="flex items-center justify-between gap-4 pt-1">
            {sessaoEditando ? (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={marcarNaoCompareceu}
                  disabled={salvando}
                  className="text-[13.5px] font-semibold text-muted hover:underline disabled:opacity-60"
                >
                  Não compareceu
                </button>
                <button
                  type="button"
                  onClick={handleCancelarClick}
                  disabled={salvando}
                  className="flex items-center gap-1 text-[13.5px] font-semibold text-red-600 hover:underline disabled:opacity-60"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                  Cancelar sessão
                </button>
              </div>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={salvando}
              className="rounded-xl bg-accent px-5 py-2.5 text-[14.5px] font-bold text-white transition-colors hover:bg-accent-dark disabled:opacity-60"
            >
              {salvando ? "Salvando..." : sessaoEditando ? "Salvar alterações" : "Criar sessão"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!bloqueando} onClose={() => setBloqueando(null)} title="Bloquear horário">
        {bloqueando && (
          <form onSubmit={criarBloqueio} className="flex flex-col gap-4">
            <p className="text-[13.5px] text-muted">
              {formatDiaSemanaCurto(diaISO)}, {formatDiaMesCurto(diaISO)} às {bloqueando.hora}
            </p>
            <div className="flex flex-col">
              <label htmlFor="duracao-bloqueio" className="mb-1.5 text-sm font-semibold">
                Duração (min)
              </label>
              <input
                id="duracao-bloqueio"
                type="number"
                min={10}
                step={5}
                required
                value={duracaoBloqueio}
                onChange={(e) => setDuracaoBloqueio(e.target.value)}
                className="rounded-xl border-[1.5px] border-border bg-[var(--color-accent-soft)] px-3 py-2.5 text-[14.5px] outline-none focus:border-accent"
              />
            </div>
            <div className="flex flex-col">
              <label htmlFor="motivo-bloqueio" className="mb-1.5 text-sm font-semibold">
                Motivo (opcional)
              </label>
              <input
                id="motivo-bloqueio"
                type="text"
                value={motivoBloqueio}
                onChange={(e) => setMotivoBloqueio(e.target.value)}
                placeholder="Ex: compromisso pessoal"
                className="rounded-xl border-[1.5px] border-border bg-[var(--color-accent-soft)] px-3 py-2.5 text-[14.5px] outline-none focus:border-accent"
              />
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={salvando}
                className="flex items-center gap-1.5 rounded-xl bg-accent px-5 py-2.5 text-[14.5px] font-bold text-white transition-colors hover:bg-accent-dark disabled:opacity-60"
              >
                <Lock className="h-3.5 w-3.5" strokeWidth={2.25} />
                {salvando ? "Bloqueando..." : "Bloquear horário"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!pendente} onClose={() => setPendente(null)} title={pendente?.titulo ?? ""}>
        {pendente && (
          <div className="flex flex-col gap-4">
            <p className="text-[14.5px]">{pendente.mensagem}</p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setPendente(null)}
                className="rounded-xl border border-border px-4 py-2.5 text-[13.5px] font-bold text-fg transition-colors hover:bg-accent-soft"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const acao = pendente.executar;
                  setPendente(null);
                  acao(false);
                }}
                className="rounded-xl border border-border px-4 py-2.5 text-[13.5px] font-bold text-fg transition-colors hover:bg-accent-soft"
              >
                Salvar sem notificar
              </button>
              <button
                type="button"
                onClick={() => {
                  const acao = pendente.executar;
                  setPendente(null);
                  acao(true);
                }}
                className="rounded-xl bg-accent px-4 py-2.5 text-[13.5px] font-bold text-white transition-colors hover:bg-accent-dark"
              >
                Salvar e notificar
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={modalPlaudAberto} onClose={() => setModalPlaudAberto(false)} title="Vincular gravação Plaud">
        {gravacoesDisponiveis.length === 0 ? (
          <p className="text-[13.5px] text-muted">
            Nenhuma gravação disponível ainda. Configure o Zap no Zapier (Configurações → Plaud) e grave
            uma consulta pela Plaud pra ela aparecer aqui.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {gravacoesDisponiveis.map((g) => (
              <li key={g.id}>
                <button
                  type="button"
                  onClick={() => vincularPlaud(g.id)}
                  disabled={vinculandoGravacao}
                  className="w-full rounded-xl border border-border p-3 text-left text-[13.5px] hover:bg-accent-soft disabled:opacity-60"
                >
                  <div className="truncate font-bold">
                    {g.titulo || (g.gravado_em ? formatDataHoraBrasilia(g.gravado_em) : formatDataHoraBrasilia(g.recebido_em))}
                  </div>
                  {g.titulo && (
                    <div className="text-[12px] text-muted">
                      {g.gravado_em ? formatDataHoraBrasilia(g.gravado_em) : formatDataHoraBrasilia(g.recebido_em)}
                    </div>
                  )}
                  <div className="mt-1 truncate text-muted">
                    {g.resumo ? textoSimples(g.resumo) : "Sem resumo disponível."}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </>
  );
}
