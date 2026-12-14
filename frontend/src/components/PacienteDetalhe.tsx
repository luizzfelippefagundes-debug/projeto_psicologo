"use client";

import { useEffect, useRef, useState } from "react";
import { Select } from "@/components/Select";
import {
  Cake,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  DollarSign,
  Edit3,
  ExternalLink,
  Loader2,
  Mail,
  MessageCircle,
  Percent,
  Phone,
  Plus,
  Radio,
  Save,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Tag,
  Users,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { CAMPOS_ADULTO, CAMPOS_INFANTIL, type CampoAnamnese } from "@/lib/anamneseSchema";
import type { Laudo, PlaudGravacaoPaciente } from "@/lib/api";
import { PlaudHistoricoPaciente } from "@/components/PlaudHistoricoPaciente";
import { LaudosTab } from "@/components/LaudosTab";
import { ProntuarioEvolucaoTab } from "@/components/ProntuarioEvolucaoTab";
import { DocumentosTab } from "@/components/DocumentosTab";
import { RecibosTab } from "@/components/RecibosTab";
import { PacotesTab } from "@/components/PacotesTab";
import { ContratosTab } from "@/components/ContratosTab";
import { DiarioEmocionalTab } from "@/components/DiarioEmocionalTab";
import { ModalEditarPaciente } from "@/components/ModalEditarPaciente";
import { ModeloDeLaudoTab } from "@/components/ModeloDeLaudoTab";
import { CalendarioPaciente } from "@/components/CalendarioPaciente";
import { ModalBaixaPagamento, type SessaoParaBaixa } from "@/components/ModalBaixaPagamento";
import { Modal } from "@/components/Modal";
import type { EvolucaoProntuario, DocumentoPsicologico, Recibo, Profissional, PacoteSessao } from "@/lib/api";
import {
  formatDataHoraBrasilia,
  formatTelefoneExibicao,
  labelProcedimento,
  type AnamneseDetalhe,
  type Paciente,
  type SessaoHistorico,
} from "@/lib/format";

const API_URL = "/api";
const ANOTACOES_MAX = 3000;

const ABAS = [
  "Visão geral",
  "Prontuário CFP",
  "Diário de Humor",
  "Contratos & Termos",
  "Modelo de Laudo",
  "Pacotes de Sessões",
  "Recibos & Reembolso",
  "Documentos & Atestados",
  "Histórico de sessões",
  "Plaud",
  "Anamnese",
  "Laudos",
  "Anotações",
] as const;
type Aba = (typeof ABAS)[number];

const STATUS_SESSAO_LABEL: Record<string, string> = {
  confirmada: "Confirmada",
  concluida: "Concluída",
  cancelada: "Cancelada",
  reservado: "Reservado (bot)",
  nao_compareceu: "Não compareceu",
};

export function PacienteDetalhe({
  paciente,
  sessoes,
  anamnese,
  gravacoesPlaud,
  laudos,
  evolucoes,
  documentos,
  recibos = [],
  pacotes = [],
  profissional,
}: {
  paciente: Paciente;
  sessoes: SessaoHistorico[];
  anamnese: AnamneseDetalhe;
  gravacoesPlaud: PlaudGravacaoPaciente[];
  laudos: Laudo[];
  evolucoes: EvolucaoProntuario[];
  documentos: DocumentoPsicologico[];
  recibos?: Recibo[];
  pacotes?: PacoteSessao[];
  profissional?: Profissional | null;
}) {
  const [pacienteAtual, setPacienteAtual] = useState<Paciente>(paciente);
  const [sessoesLista, setSessoesLista] = useState<SessaoHistorico[]>(sessoes);
  const [modalEditarAberto, setModalEditarAberto] = useState(false);
  const [modalDescontoAberto, setModalDescontoAberto] = useState(false);
  const [modoDescontoPaciente, setModoDescontoPaciente] = useState<"percentual" | "valor">(
    paciente.valor_sessao_personalizado != null ? "valor" : "percentual"
  );
  const [descontoPctInput, setDescontoPctInput] = useState(
    String(paciente.desconto_padrao_percentual ?? 0)
  );
  const [valorPersonalizadoInput, setValorPersonalizadoInput] = useState(
    paciente.valor_sessao_personalizado != null ? String(paciente.valor_sessao_personalizado) : ""
  );
  const [salvandoDesconto, setSalvandoDesconto] = useState(false);
  const [alternandoStatus, setAlternandoStatus] = useState(false);
  const [sessaoParaBaixa, setSessaoParaBaixa] = useState<SessaoParaBaixa | null>(null);

  async function alternarStatusPaciente() {
    const novoStatus = pacienteAtual.status === "ativo" ? "inativo" : "ativo";
    setAlternandoStatus(true);
    try {
      const res = await fetch(`${API_URL}/pacientes/${pacienteAtual.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: novoStatus }),
      });
      if (res.ok) {
        const atualizado = await res.json();
        setPacienteAtual((prev) => ({ ...prev, status: atualizado.status ?? novoStatus }));
      }
    } finally {
      setAlternandoStatus(false);
    }
  }
  const [aba, setAba] = useState<Aba>("Visão geral");
  const [anotacoes, setAnotacoes] = useState(pacienteAtual.anotacoes ?? "");
  const [salvandoAnotacoes, setSalvandoAnotacoes] = useState(false);
  const [anotacoesSalvas, setAnotacoesSalvas] = useState(true);
  const [tags, setTags] = useState<string[]>(pacienteAtual.tags ?? []);
  const [tagInput, setTagInput] = useState("");
  const [adicionandoTag, setAdicionandoTag] = useState(false);
  const tagInputRef = useRef<HTMLInputElement>(null);

  async function salvarAnotacoes() {
    setSalvandoAnotacoes(true);
    await fetch(`${API_URL}/pacientes/${pacienteAtual.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ anotacoes: anotacoes || null }),
    });
    setSalvandoAnotacoes(false);
    setAnotacoesSalvas(true);
  }

  const [novaEvolucaoPlaud, setNovaEvolucaoPlaud] = useState<EvolucaoProntuario | null>(null);
  const [acaoPlaudIA, setAcaoPlaudIA] = useState<{ nonce: number; texto: string; titulo: string } | null>(null);
  const [salvandoPlaudCard, setSalvandoPlaudCard] = useState(false);
  const [plaudCardSalvo, setPlaudCardSalvo] = useState(false);

  async function salvarPlaudNoProntuario(gravacao: PlaudGravacaoPaciente) {
    const conteudo = (gravacao.resumo || gravacao.transcricao || gravacao.texto_curto || "").trim();
    if (!conteudo || salvandoPlaudCard) return;
    const titulo = gravacao.titulo || "Registro Plaud";
    setSalvandoPlaudCard(true);
    try {
      const res = await fetch(`${API_URL}/pacientes/${pacienteAtual.id}/evolucoes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paciente_id: pacienteAtual.id,
          sessao_id: gravacao.sessao_id ?? null,
          demanda: titulo,
          intervencao: "",
          evolucao: conteudo,
          encaminhamentos: null,
          notas_confidenciais: null,
        }),
      });
      if (!res.ok) throw new Error("Falha ao salvar");
      const { id } = await res.json();
      setNovaEvolucaoPlaud({
        id,
        sessao_id: gravacao.sessao_id ?? null,
        data_registro: new Date().toISOString().split("T")[0],
        demanda: titulo,
        intervencao: "",
        evolucao: conteudo,
        encaminhamentos: null,
        notas_confidenciais: null,
        criado_em: new Date().toISOString(),
      });
      setPlaudCardSalvo(true);
      setAba("Prontuário CFP");
      setTimeout(() => setPlaudCardSalvo(false), 2500);
    } catch {
      alert("Não foi possível salvar o resumo do Plaud no prontuário.");
    } finally {
      setSalvandoPlaudCard(false);
    }
  }

  function gerarCfpDoPlaud(gravacao: PlaudGravacaoPaciente) {
    const texto = (gravacao.resumo || gravacao.transcricao || gravacao.texto_curto || "").trim();
    setAba("Prontuário CFP");
    if (texto) {
      setAcaoPlaudIA({
        nonce: Date.now(),
        texto,
        titulo: gravacao.titulo || "Registro Plaud",
      });
    }
  }

  async function adicionarTag(tag: string) {
    const nova = tag.trim();
    if (!nova || tags.includes(nova)) return;
    const novas = [...tags, nova];
    setTags(novas);
    setTagInput("");
    await fetch(`${API_URL}/pacientes/${pacienteAtual.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ tags: novas }),
    });
  }

  async function removerTag(tag: string) {
    const novas = tags.filter((t) => t !== tag);
    setTags(novas);
    await fetch(`${API_URL}/pacientes/${pacienteAtual.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ tags: novas }),
    });
  }

  const valorConsultaPadrao = profissional?.valor_consulta ?? 200;

  // tipos de atendimento do profissional, para definir o padrão deste paciente
  const [tiposAtendimento, setTiposAtendimento] = useState<
    { id: number; nome: string; cobranca: string; valor: number; ativo: boolean }[]
  >([]);
  const [tipoPadraoInput, setTipoPadraoInput] = useState<string>("");

  useEffect(() => {
    let cancelado = false;
    fetch(`${API_URL}/tipos-atendimento`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((lista) => {
        if (!cancelado && Array.isArray(lista)) setTiposAtendimento(lista);
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, []);

  function abrirModalDesconto() {
    setTipoPadraoInput(
      pacienteAtual.tipo_atendimento_padrao_id ? String(pacienteAtual.tipo_atendimento_padrao_id) : ""
    );
    setModoDescontoPaciente(pacienteAtual.valor_sessao_personalizado != null ? "valor" : "percentual");
    setDescontoPctInput(String(pacienteAtual.desconto_padrao_percentual ?? 0));
    setValorPersonalizadoInput(
      pacienteAtual.valor_sessao_personalizado != null
        ? String(pacienteAtual.valor_sessao_personalizado)
        : String(valorConsultaPadrao)
    );
    setModalDescontoAberto(true);
  }

  async function salvarDescontoPaciente(e: React.FormEvent) {
    e.preventDefault();
    setSalvandoDesconto(true);
    try {
      const tipoPadrao = tipoPadraoInput ? Number(tipoPadraoInput) : null;
      const payload =
        modoDescontoPaciente === "valor"
          ? {
              tipo_atendimento_padrao_id: tipoPadrao,
              valor_sessao_personalizado: valorPersonalizadoInput.trim()
                ? Math.max(0, parseFloat(valorPersonalizadoInput.replace(",", ".")) || 0)
                : null,
              desconto_padrao_percentual: 0,
            }
          : {
              tipo_atendimento_padrao_id: tipoPadrao,
              desconto_padrao_percentual: Math.min(
                100,
                Math.max(0, parseFloat(descontoPctInput.replace(",", ".")) || 0)
              ),
              valor_sessao_personalizado: null,
            };

      const res = await fetch(`${API_URL}/pacientes/${pacienteAtual.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Falha ao salvar desconto");
      const atualizado = await res.json();
      setPacienteAtual((prev) => ({
        ...prev,
        desconto_padrao_percentual: atualizado.desconto_padrao_percentual ?? payload.desconto_padrao_percentual,
        valor_sessao_personalizado: atualizado.valor_sessao_personalizado ?? payload.valor_sessao_personalizado,
        tipo_atendimento_padrao_id: atualizado.tipo_atendimento_padrao_id ?? null,
      }));
      setModalDescontoAberto(false);
    } catch {
      alert("Não foi possível salvar o desconto deste paciente.");
    } finally {
      setSalvandoDesconto(false);
    }
  }

  function abrirBaixaSessao(s: SessaoHistorico) {
    setSessaoParaBaixa({
      id: s.id,
      data_hora: s.data_hora,
      paciente_nome: pacienteAtual.nome,
      valor_cobrado: s.valor_cobrado,
      desconto_percentual: s.desconto_percentual,
      desconto_valor: s.desconto_valor,
      desconto_motivo: s.desconto_motivo,
      paciente_desconto_percentual: pacienteAtual.desconto_padrao_percentual,
      paciente_valor_personalizado: pacienteAtual.valor_sessao_personalizado,
      tipo_atendimento_id: s.tipo_atendimento_id ?? pacienteAtual.tipo_atendimento_padrao_id ?? null,
      tipo_atendimento_nome: s.tipo_atendimento_nome,
      tipo_atendimento_cobranca: s.tipo_atendimento_cobranca,
      tipo_atendimento_valor: s.tipo_atendimento_valor,
    });
  }

  const temDescontoPaciente =
    (pacienteAtual.desconto_padrao_percentual ?? 0) > 0 ||
    pacienteAtual.valor_sessao_personalizado != null;

  const valorComDescontoPaciente =
    pacienteAtual.valor_sessao_personalizado != null
      ? Number(pacienteAtual.valor_sessao_personalizado)
      : Number(
          (
            valorConsultaPadrao *
            (1 - Number(pacienteAtual.desconto_padrao_percentual ?? 0) / 100)
          ).toFixed(2)
        );

  const telLimpo = formatTelefoneExibicao(pacienteAtual.telefone);
  const digitosTelefone = telLimpo === "Sem telefone" ? "" : pacienteAtual.telefone.replace(/\D/g, "");
  const linkWhatsapp = digitosTelefone
    ? `https://wa.me/${digitosTelefone.length <= 11 ? `55${digitosTelefone}` : digitosTelefone}`
    : null;
  const ativo = pacienteAtual.status === "ativo";
  const ultimaGravacaoPlaud = gravacoesPlaud && gravacoesPlaud.length > 0 ? gravacoesPlaud[0] : null;

  return (
    <div>
      <ModalEditarPaciente
        paciente={pacienteAtual}
        aberto={modalEditarAberto}
        onFechar={() => setModalEditarAberto(false)}
        onSalvo={(atualizado) => setPacienteAtual(atualizado)}
      />

      <ModalBaixaPagamento
        sessao={sessaoParaBaixa}
        valorConsultaPadrao={valorConsultaPadrao}
        onFechar={() => setSessaoParaBaixa(null)}
        onConfirmado={(resultado) => {
          setSessoesLista((prev) =>
            prev.map((s) =>
              s.id === resultado.sessaoId
                ? {
                    ...s,
                    status_pagamento: "pago",
                    valor_cobrado: resultado.valorCobrado,
                    forma_pagamento: resultado.formaPagamento,
                    data_pagamento: resultado.dataPagamento,
                    desconto_valor: resultado.descontoValor,
                    desconto_percentual: resultado.descontoPercentual,
                    desconto_motivo: resultado.descontoMotivo,
                  }
                : s
            )
          );
        }}
      />

      <Modal
        open={modalDescontoAberto}
        onClose={() => setModalDescontoAberto(false)}
        title="Desconto / Valor do Paciente"
      >
        <form onSubmit={salvarDescontoPaciente} className="flex flex-col gap-4">
          <p className="text-[13px] text-muted">
            Configure um desconto padrão ou valor diferenciado para <strong>{pacienteAtual.nome}</strong>.
            Ele será preenchido automaticamente ao dar baixa nos atendimentos.
          </p>

          {tiposAtendimento.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[12.5px] font-bold text-fg">
                Tipo de atendimento mais usado por este paciente
              </label>
              <Select
                value={tipoPadraoInput}
                onChange={setTipoPadraoInput}
                placeholder="Nenhum (escolho em cada sessão)"
                options={[
                  { value: "", label: "Nenhum (escolho em cada sessão)" },
                  ...tiposAtendimento.map((t) => ({
                    value: String(t.id),
                    label: t.nome,
                    badge:
                      t.cobranca === "sessao" && t.valor > 0
                        ? `R$ ${t.valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                        : t.cobranca === "fechado"
                          ? "Valor fechado"
                          : undefined,
                  })),
                ]}
              />
              <p className="text-[12px] text-muted">
                Serve de sugestão ao agendar. O paciente pode usar qualquer tipo.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-sidebar p-1">
            <button
              type="button"
              onClick={() => setModoDescontoPaciente("percentual")}
              className={`rounded-lg px-3 py-2 text-[12.5px] font-bold transition-colors ${
                modoDescontoPaciente === "percentual"
                  ? "bg-card text-fg shadow-sm"
                  : "text-muted hover:text-fg"
              }`}
            >
              Desconto em %
            </button>
            <button
              type="button"
              onClick={() => setModoDescontoPaciente("valor")}
              className={`rounded-lg px-3 py-2 text-[12.5px] font-bold transition-colors ${
                modoDescontoPaciente === "valor"
                  ? "bg-card text-fg shadow-sm"
                  : "text-muted hover:text-fg"
              }`}
            >
              Valor Fixo (R$)
            </button>
          </div>

          {modoDescontoPaciente === "percentual" ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-1.5">
                {[0, 5, 10, 15, 20, 25, 30, 50].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setDescontoPctInput(String(pct))}
                    className={`rounded-full px-3 py-1.5 text-[12px] font-bold transition-colors ${
                      Number(descontoPctInput) === pct
                        ? "bg-accent text-white"
                        : "border border-border bg-sidebar text-muted hover:border-accent hover:text-fg"
                    }`}
                  >
                    {pct === 0 ? "Sem desconto" : `${pct}%`}
                  </button>
                ))}
              </div>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                  <Percent className="h-4 w-4" />
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={descontoPctInput}
                  onChange={(e) => setDescontoPctInput(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-border bg-sidebar pl-9 pr-3 py-2 text-[14px] font-bold text-fg outline-none focus:border-accent"
                />
              </div>
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2.5 text-[13px]">
                Valor da sessão (tabela R$ {valorConsultaPadrao.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}):{" "}
                <strong className="text-emerald-500">
                  R${" "}
                  {(
                    valorConsultaPadrao *
                    (1 - Math.min(100, Math.max(0, parseFloat(descontoPctInput) || 0)) / 100)
                  ).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <label className="text-[12.5px] font-bold text-fg">
                Valor acordado por sessão (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={valorPersonalizadoInput}
                onChange={(e) => setValorPersonalizadoInput(e.target.value)}
                placeholder={valorConsultaPadrao.toFixed(2)}
                className="min-h-11 w-full rounded-xl border border-border bg-sidebar px-3.5 py-2 text-[14px] font-bold text-fg outline-none focus:border-accent"
              />
              <p className="text-[12px] text-muted">
                Valor padrão da clínica: R$ {valorConsultaPadrao.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <button
              type="button"
              onClick={() => setModalDescontoAberto(false)}
              className="rounded-xl border border-border px-4 py-2 text-[13px] font-semibold text-muted hover:text-fg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvandoDesconto}
              className="rounded-xl bg-accent px-5 py-2 text-[13px] font-bold text-white hover:bg-accent-dark disabled:opacity-60"
            >
              {salvandoDesconto ? "Salvando..." : "Salvar Desconto"}
            </button>
          </div>
        </form>
      </Modal>

      <div className="mb-6 overflow-hidden rounded-[24px] border border-border bg-card shadow-[0_10px_30px_var(--color-shadow)]">
        {/* Topo: Identidade + Ações */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 bg-sidebar/40 px-5 py-5 sm:px-7 sm:py-6">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/20 via-teal-500/10 to-transparent text-lg font-extrabold tracking-tight text-emerald-700 shadow-inner dark:text-emerald-400">
              {pacienteAtual.nome
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase() ?? "")
                .join("")}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="break-words text-xl font-extrabold tracking-tight text-fg sm:text-2xl">
                  {pacienteAtual.nome}
                </h1>
                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    ativo
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                      : "border-border bg-sidebar text-muted"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      ativo ? "bg-emerald-500" : "bg-muted"
                    }`}
                  />
                  {ativo ? "Ativo" : "Inativo"}
                </span>
              </div>
              <p className="mt-0.5 text-[12.5px] text-muted">
                Paciente desde {formatDataHoraBrasilia(pacienteAtual.criado_em)}
                {pacienteAtual.email ? ` • ${pacienteAtual.email}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={abrirModalDesconto}
              className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-[12px] font-semibold transition-all ${
                temDescontoPaciente
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-600 hover:text-white dark:text-emerald-400"
                  : "border-border bg-card text-fg hover:border-muted/60 hover:bg-sidebar"
              }`}
            >
              <Tag className="h-3.5 w-3.5" strokeWidth={2} />
              {temDescontoPaciente
                ? pacienteAtual.valor_sessao_personalizado != null
                  ? `R$ ${Number(pacienteAtual.valor_sessao_personalizado).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                  : `${Number(pacienteAtual.desconto_padrao_percentual)}% desc.`
                : "Desconto"}
            </button>
            <button
              type="button"
              onClick={() => setModalEditarAberto(true)}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-[12px] font-semibold text-fg transition-all hover:border-muted/60 hover:bg-sidebar"
            >
              <Edit3 className="h-3.5 w-3.5 text-muted" strokeWidth={2} />
              Editar
            </button>
            <button
              type="button"
              disabled={alternandoStatus}
              onClick={alternarStatusPaciente}
              className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-[12px] font-semibold transition-all disabled:opacity-50 ${
                pacienteAtual.status === "ativo"
                  ? "border-border bg-card text-muted hover:border-red-500/40 hover:bg-red-500/5 hover:text-red-500"
                  : "border-emerald-500/35 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-600 hover:text-white"
              }`}
            >
              {pacienteAtual.status === "ativo" ? (
                <>
                  <XCircle className="h-3.5 w-3.5" strokeWidth={2} />
                  Desativar
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                  Reativar
                </>
              )}
            </button>
            {linkWhatsapp && (
              <a
                href={linkWhatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-[12px] font-semibold text-fg transition-all hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400"
              >
                <MessageCircle className="h-3.5 w-3.5 text-emerald-500" strokeWidth={2} />
                WhatsApp
              </a>
            )}
            {pacienteAtual.token_diario && (
              <a
                href={`/paciente/${pacienteAtual.token_diario}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 text-[12px] font-semibold text-emerald-700 transition-all hover:bg-emerald-600 hover:text-white dark:text-emerald-400"
              >
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={2} />
                Espaço do Paciente
              </a>
            )}
          </div>
        </div>

        {/* Grade de informações */}
        <div className="px-5 py-5 sm:px-7">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <InfoTile Icon={Phone} label="Telefone" valor={telLimpo} />
            <InfoTile Icon={Mail} label="E-mail" valor={pacienteAtual.email ?? "—"} />
            <InfoTile Icon={Cake} label="Nascimento" valor={formatNascimento(pacienteAtual.data_nascimento)} />
            <InfoTile
              Icon={Users}
              label="Atendimento"
              valor={
                pacienteAtual.tipo_atendimento === "individual"
                  ? "Individual"
                  : pacienteAtual.tipo_atendimento === "casal"
                    ? "Casal"
                    : "Pais"
              }
            />
            <InfoTile Icon={Stethoscope} label="Procedimento" valor={labelProcedimento(pacienteAtual.tipo_procedimento)} />
            <InfoTile
              Icon={CalendarClock}
              label="Próxima sessão"
              valor={pacienteAtual.proxima_sessao ? formatDataHoraBrasilia(pacienteAtual.proxima_sessao) : "—"}
            />
          </div>

          {temDescontoPaciente && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-2.5 text-[12.5px]">
              <span className="font-medium text-fg">
                Condição especial ativa:{" "}
                <strong className="text-emerald-600 dark:text-emerald-400">
                  R$ {valorComDescontoPaciente.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} / sessão
                </strong>
                {pacienteAtual.desconto_padrao_percentual ? (
                  <span className="ml-1.5 text-muted">
                    ({Number(pacienteAtual.desconto_padrao_percentual)}% de desconto sobre R${" "}
                    {valorConsultaPadrao.toLocaleString("pt-BR", { minimumFractionDigits: 2 })})
                  </span>
                ) : null}
              </span>
              <button
                type="button"
                onClick={abrirModalDesconto}
                className="cursor-pointer text-[12px] font-bold text-emerald-600 hover:underline dark:text-emerald-400"
              >
                Alterar
              </button>
            </div>
          )}

          {/* Etiquetas / Palavras-chave */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              <Tag className="h-3 w-3" />
              Etiquetas:
            </span>
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-sidebar px-3 py-1 text-[12px] font-medium text-fg"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => removerTag(tag)}
                  aria-label={`Remover etiqueta ${tag}`}
                  className="cursor-pointer rounded-full text-muted transition-colors hover:text-fg"
                >
                  ×
                </button>
              </span>
            ))}
            {adicionandoTag ? (
              <input
                ref={tagInputRef}
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    adicionarTag(tagInput);
                    setAdicionandoTag(false);
                  } else if (e.key === "Escape") {
                    setTagInput("");
                    setAdicionandoTag(false);
                  }
                }}
                onBlur={() => {
                  if (tagInput.trim()) adicionarTag(tagInput);
                  setAdicionandoTag(false);
                  setTagInput("");
                }}
                placeholder="Ex: TDAH, ansiedade..."
                autoFocus
                className="w-40 rounded-full border border-accent-dark/60 bg-sidebar px-3 py-1 text-[12px] text-fg placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            ) : (
              <button
                type="button"
                onClick={() => setAdicionandoTag(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border/80 bg-sidebar/70 px-3 py-1 text-[12px] font-semibold text-muted transition-all hover:border-muted/60 hover:bg-accent-soft hover:text-fg"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
                Adicionar etiqueta
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mb-6 overflow-x-auto rounded-2xl border border-border bg-card p-1.5 shadow-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:overflow-visible">
        <div className="flex min-w-max gap-1 md:min-w-0 md:flex-wrap">
          {ABAS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAba(a)}
              className={`shrink-0 cursor-pointer whitespace-nowrap rounded-xl px-3.5 py-2 text-[12.5px] font-semibold transition-all ${
                aba === a
                  ? "bg-accent text-white shadow-sm"
                  : "text-muted hover:bg-sidebar hover:text-fg"
              }`}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      {aba === "Visão geral" && (
        <div className="flex flex-col gap-4">
          {ultimaGravacaoPlaud && (
            <CardUltimoResumoPlaud
              gravacao={ultimaGravacaoPlaud}
              salvandoProntuario={salvandoPlaudCard}
              salvoNoProntuario={plaudCardSalvo}
              onSalvarNoProntuario={() => salvarPlaudNoProntuario(ultimaGravacaoPlaud)}
              onGerarCfpIA={() => gerarCfpDoPlaud(ultimaGravacaoPlaud)}
              onIrParaModeloLaudo={() => setAba("Modelo de Laudo")}
            />
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              Icon={CalendarDays}
              label="Total de sessões"
              valor={sessoesLista.length}
              cor="var(--color-accent)"
            />
            <StatCard
              Icon={CheckCircle2}
              label="Sessões concluídas"
              valor={sessoesLista.filter((s) => s.status === "concluida").length}
              cor="var(--chart-aqua)"
            />
            <StatCard
              Icon={XCircle}
              label="Sessões canceladas"
              valor={sessoesLista.filter((s) => s.status === "cancelada").length}
              cor="var(--chart-orange)"
            />
          </div>

          <CalendarioPaciente
            sessoes={sessoesLista}
            onDarBaixa={abrirBaixaSessao}
          />

          <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-dark">
              <ShieldCheck className="h-5 w-5" strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted">Consentimento LGPD</p>
              <p className="mt-0.5 text-[14.5px] font-semibold">
                {pacienteAtual.consentimento_lgpd
                  ? `Concedido${
                      pacienteAtual.consentimento_lgpd_data
                        ? ` em ${formatDataHoraBrasilia(pacienteAtual.consentimento_lgpd_data)}`
                        : ""
                    }`
                  : "Não registrado"}
              </p>
            </div>
          </div>
        </div>
      )}

      {aba === "Prontuário CFP" && (
        <div className="space-y-6">
          {ultimaGravacaoPlaud && (
            <CardUltimoResumoPlaud
              gravacao={ultimaGravacaoPlaud}
              salvandoProntuario={salvandoPlaudCard}
              salvoNoProntuario={plaudCardSalvo}
              onSalvarNoProntuario={() => salvarPlaudNoProntuario(ultimaGravacaoPlaud)}
              onGerarCfpIA={() => gerarCfpDoPlaud(ultimaGravacaoPlaud)}
              onIrParaModeloLaudo={() => setAba("Modelo de Laudo")}
            />
          )}
          <ProntuarioEvolucaoTab
            pacienteId={pacienteAtual.id}
            evolucoesIniciais={evolucoes ?? []}
            novaEvolucaoExterna={novaEvolucaoPlaud}
            acaoPlaudIA={acaoPlaudIA}
          />
        </div>
      )}

      {aba === "Diário de Humor" && (
        <DiarioEmocionalTab
          pacienteId={pacienteAtual.id}
          pacienteNome={pacienteAtual.nome}
          pacienteTelefone={pacienteAtual.telefone}
        />
      )}

      {aba === "Contratos & Termos" && (
        <ContratosTab
          pacienteId={pacienteAtual.id}
          pacienteNome={pacienteAtual.nome}
          pacienteTelefone={pacienteAtual.telefone}
          valorConsultaPadrao={profissional?.valor_consulta}
        />
      )}

      {aba === "Modelo de Laudo" && (
        <ModeloDeLaudoTab
          pacienteId={pacienteAtual.id}
          pacienteNome={pacienteAtual.nome}
          gravacoesPlaud={gravacoesPlaud}
        />
      )}

      {aba === "Pacotes de Sessões" && (
        <PacotesTab paciente={paciente} pacotesIniciais={pacotes ?? []} sessoesDisponiveis={sessoes} />
      )}

      {aba === "Documentos & Atestados" && (
        <DocumentosTab
          pacienteId={pacienteAtual.id}
          pacienteNome={pacienteAtual.nome}
          documentosIniciais={documentos ?? []}
          laudosIniciais={laudos ?? []}
        />
      )}

      {aba === "Recibos & Reembolso" && (
        <RecibosTab paciente={paciente} sessoes={sessoes} recibosIniciais={recibos ?? []} profissional={profissional} />
      )}

      {aba === "Histórico de sessões" && (
        <div className="flex flex-col gap-4">
          <CalendarioPaciente
            sessoes={sessoesLista}
            onDarBaixa={abrirBaixaSessao}
          />
          <div className="rounded-2xl border border-border bg-card shadow-[0_8px_24px_var(--color-shadow)]">
            {sessoesLista.length === 0 ? (
              <p className="p-6 text-center text-[14px] text-muted">
                Nenhuma sessão registrada ainda.
              </p>
            ) : (
              <ul>
                {sessoesLista.map((s) => {
                  const pago = s.status_pagamento === "pago";
                  const podeDarBaixa =
                    !pago && s.status !== "cancelada" && s.status !== "nao_compareceu";
                  return (
                    <li
                      key={s.id}
                      className="border-b border-border px-4 py-3.5 last:border-0 sm:px-6 sm:py-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-[14px] font-bold">{formatDataHoraBrasilia(s.data_hora)}</p>
                          <p className="mt-0.5 text-[12.5px] text-muted">
                            {s.modalidade === "presencial" ? "Presencial" : "Teleconsulta"} · {s.local_nome} · {s.duracao_minutos} min
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {pago ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11.5px] font-bold text-emerald-500">
                              <CheckCircle2 className="h-3 w-3" />
                              Pago
                              {s.valor_cobrado != null && (
                                <> · R$ {Number(s.valor_cobrado).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</>
                              )}
                              {Number(s.desconto_valor ?? 0) > 0 && (
                                <> (-{Number(s.desconto_percentual ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%)</>
                              )}
                            </span>
                          ) : podeDarBaixa ? (
                            <button
                              type="button"
                              onClick={() => abrirBaixaSessao(s)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11.5px] font-bold text-white transition-opacity hover:opacity-90"
                            >
                              <DollarSign className="h-3 w-3" />
                              Dar baixa / Desconto
                            </button>
                          ) : null}
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                              s.status === "confirmada"
                                ? "bg-accent-soft text-accent-dark"
                                : s.status === "concluida"
                                  ? "bg-black/5 text-muted"
                                  : s.status === "reservado"
                                    ? "bg-gold-soft text-gold"
                                    : "bg-red-500/10 text-red-600"
                            }`}
                          >
                            {STATUS_SESSAO_LABEL[s.status]}
                          </span>
                        </div>
                      </div>
                      {s.observacoes && (
                        <p className="mt-1.5 text-[13px] text-fg">{s.observacoes}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {aba === "Plaud" && <PlaudHistoricoPaciente gravacoes={gravacoesPlaud} />}

      {aba === "Laudos" && (
        <LaudosTab pacienteId={paciente.id} laudosIniciais={laudos} />
      )}

      {aba === "Anotações" && (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)]">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="text-[16px] font-bold">Anotações</h2>
            <div className="flex items-center gap-3">
              <span className={`text-[12px] ${anotacoes.length > ANOTACOES_MAX ? "text-red-600 font-bold" : "text-muted"}`}>
                {anotacoes.length}/{ANOTACOES_MAX}
              </span>
              {!anotacoesSalvas && (
                <button
                  type="button"
                  onClick={salvarAnotacoes}
                  disabled={salvandoAnotacoes || anotacoes.length > ANOTACOES_MAX}
                  className="rounded-xl bg-accent px-4 py-2 text-[13px] font-bold text-white transition-colors hover:bg-accent-dark disabled:opacity-60"
                >
                  {salvandoAnotacoes ? "Salvando..." : "Salvar"}
                </button>
              )}
              {anotacoesSalvas && anotacoes === (paciente.anotacoes ?? "") && (
                <span className="text-[12.5px] text-muted">Salvo</span>
              )}
            </div>
          </div>
          <textarea
            value={anotacoes}
            onChange={(e) => {
              setAnotacoes(e.target.value);
              setAnotacoesSalvas(false);
            }}
            placeholder="Anotações clínicas, observações ou lembretes sobre esse paciente..."
            rows={12}
            maxLength={ANOTACOES_MAX + 100}
            className="w-full resize-y rounded-xl border-[1.5px] border-border bg-[var(--color-accent-soft)] px-4 py-3 text-[14px] leading-relaxed outline-none focus:border-accent placeholder:text-muted"
          />
          <p className="mt-2 text-[12px] text-muted">
            Visível somente pra você. Máximo de {ANOTACOES_MAX.toLocaleString("pt-BR")} caracteres.
          </p>
        </div>
      )}

      {aba === "Anamnese" && <AnamnesePainel anamnese={anamnese} />}
    </div>
  );
}

function respondido(valor: string | boolean | undefined | null): boolean {
  return valor !== undefined && valor !== null && valor !== "";
}

function AnamnesePainel({ anamnese }: { anamnese: AnamneseDetalhe }) {
  const [secaoAtiva, setSecaoAtiva] = useState(0);
  const [visao, setVisao] = useState<"respostas" | "mapa">("respostas");

  if (!anamnese || !anamnese.respondido_em) {
    return (
      <div className="rounded-3xl border border-border bg-card p-8 text-center shadow-[0_8px_24px_var(--color-shadow)]">
        <p className="text-[14.5px] text-muted">
          {!anamnese
            ? "Anamnese ainda não foi enviada pra esse paciente."
            : `Formulário enviado em ${formatDataHoraBrasilia(anamnese.enviado_em)}, aguardando resposta.`}
        </p>
      </div>
    );
  }

  const campos = anamnese.tipo_formulario === "infantil" ? CAMPOS_INFANTIL : CAMPOS_ADULTO;
  const respostas = anamnese.respostas ?? {};
  const secoes = Array.from(new Set(campos.map((c) => c.secao)))
    .map((nome) => {
      const doGrupo = campos.filter((c) => c.secao === nome);
      const comResposta = doGrupo.filter((c) => respondido(respostas[c.id]));
      return { nome, comResposta, total: doGrupo.length };
    })
    .filter((sec) => sec.comResposta.length > 0);

  if (secoes.length === 0) {
    return (
      <div className="rounded-3xl border border-border bg-card p-8 text-center shadow-[0_8px_24px_var(--color-shadow)]">
        <p className="text-[14.5px] text-muted">O formulário foi enviado, mas veio sem respostas.</p>
      </div>
    );
  }

  const eixos: Eixo[] = Array.from(new Set(campos.filter((c) => c.tipo === "booleano").map((c) => c.secao)))
    .map((secao) => {
      const bools = campos.filter(
        (c) => c.secao === secao && c.tipo === "booleano" && typeof respostas[c.id] === "boolean"
      );
      const sinalizados = bools.filter((c) => respostas[c.id] === true).map((c) => c.label);
      const nome = secao.replace(/^Histórico médico — /, "");
      return {
        nome: nome.charAt(0).toUpperCase() + nome.slice(1),
        total: bools.length,
        sinalizados,
        pct: bools.length ? Math.round((100 * sinalizados.length) / bools.length) : 0,
      };
    })
    .filter((e) => e.total >= 2);

  const atual = secoes[Math.min(secaoAtiva, secoes.length - 1)];
  const curtos = atual.comResposta.filter((c) => c.tipo === "booleano");
  const longos = atual.comResposta.filter((c) => c.tipo !== "booleano");

  return (
    <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-[0_8px_24px_var(--color-shadow)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-5 sm:px-8">
        <div>
          <h2 className="text-xl font-extrabold">Anamnese</h2>
          <p className="mt-0.5 text-[13.5px] text-muted">
            Formulário {anamnese.tipo_formulario === "infantil" ? "infantil" : "adulto"} respondido em{" "}
            {formatDataHoraBrasilia(anamnese.respondido_em)}
          </p>
        </div>
        <div className="flex gap-1 rounded-xl border border-border bg-accent-soft p-1">
          {(
            [
              ["respostas", "Respostas"],
              ["mapa", "Mapeamento"],
            ] as const
          ).map(([valor, rotulo]) => (
            <button
              key={valor}
              type="button"
              onClick={() => setVisao(valor)}
              className={`rounded-lg px-4 py-2 text-[11px] font-extrabold uppercase tracking-wider transition-colors ${
                visao === valor ? "bg-accent text-white shadow-sm" : "text-muted hover:text-fg"
              }`}
            >
              {rotulo}
            </button>
          ))}
        </div>
      </div>

      {visao === "mapa" ? (
        <MapeamentoClinico eixos={eixos} />
      ) : (

      <div className="grid lg:grid-cols-[300px_1fr]">
        <div className="flex gap-3 overflow-x-auto border-b border-border p-4 lg:flex-col lg:overflow-visible lg:border-b-0 lg:border-r lg:p-6">
          <p className="hidden text-[10.5px] font-extrabold uppercase tracking-wider text-muted lg:block">Seções</p>
          {secoes.map((sec, i) => {
            const ativa = sec === atual;
            return (
              <button
                key={sec.nome}
                type="button"
                onClick={() => setSecaoAtiva(i)}
                className={`w-60 shrink-0 rounded-2xl border-2 p-4 text-left transition-colors lg:w-auto ${
                  ativa ? "border-accent bg-accent-soft" : "border-transparent hover:bg-accent-soft/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10.5px] font-extrabold uppercase tracking-wider ${
                      ativa ? "text-gold" : "text-muted"
                    }`}
                  >
                    Seção {i + 1}
                  </span>
                  {ativa && <span className="h-2 w-2 rounded-full bg-gold" />}
                </div>
                <p className={`mt-1 text-[14.5px] font-extrabold leading-snug ${ativa ? "text-fg" : "text-muted"}`}>
                  {sec.nome}
                </p>
                <p className="mt-1 text-[12px] text-muted">
                  {sec.comResposta.length} {sec.comResposta.length === 1 ? "resposta" : "respostas"}
                </p>
              </button>
            );
          })}
        </div>

        <div className="p-6 sm:p-8">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-gold">Respostas do paciente</p>
          <h3 className="mt-1 text-2xl font-extrabold">{atual.nome}</h3>

          {curtos.length > 0 && (
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {curtos.map((campo) => {
                const sim = respostas[campo.id] === true;
                return (
                  <div
                    key={campo.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-accent-soft/50 px-4 py-3.5"
                  >
                    <p className="text-[13.5px] font-bold">{campo.label}</p>
                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-wider ${
                        sim ? "bg-gold-soft text-gold" : "bg-card text-muted ring-1 ring-border"
                      }`}
                    >
                      {sim ? "Sim" : "Não"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {longos.length > 0 && (
            <div className="mt-4 grid grid-cols-1 gap-3">
              {longos.map((campo) => (
                <div key={campo.id} className="rounded-2xl border border-border bg-accent-soft/50 px-5 py-4">
                  <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-muted">{campo.label}</p>
                  <p className="mt-1.5 whitespace-pre-wrap text-[14.5px] leading-relaxed">
                    {formatValorCampo(campo, respostas[campo.id] as string | boolean)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}

type Eixo = { nome: string; total: number; sinalizados: string[]; pct: number };

function MapeamentoClinico({ eixos }: { eixos: Eixo[] }) {
  if (eixos.length === 0) {
    return (
      <p className="p-8 text-center text-[14px] text-muted">
        Esse formulário não tem perguntas de sim/não suficientes pra montar o mapeamento.
      </p>
    );
  }

  const totalSim = eixos.reduce((acc, e) => acc + e.sinalizados.length, 0);
  const totalItens = eixos.reduce((acc, e) => acc + e.total, 0);
  const pctGeral = totalItens ? Math.round((100 * totalSim) / totalItens) : 0;

  return (
    <div className="grid lg:grid-cols-[1fr_360px]">
      <div className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-gold">Mapeamento clínico</p>
            <h3 className="mt-1 text-2xl font-extrabold">Itens marcados como “Sim”</h3>
          </div>
          <div className="text-right">
            <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-muted">Sinalizados</p>
            <p className="text-5xl font-extrabold leading-none text-gold">{pctGeral}%</p>
            <p className="mt-1 text-[12px] text-muted">
              {totalSim} de {totalItens} itens
            </p>
          </div>
        </div>

        {eixos.length >= 3 ? (
          <RadarClinico eixos={eixos} />
        ) : (
          <p className="mt-8 text-[13.5px] text-muted">
            São poucas áreas pra desenhar o radar — veja o detalhamento ao lado.
          </p>
        )}

        <p className="mt-2 text-center text-[11.5px] text-muted">
          Proporção de respostas “Sim” em cada área do formulário. É um resumo das respostas do paciente,
          não um diagnóstico.
        </p>
      </div>

      <div className="flex flex-col gap-3 border-t border-border p-6 lg:border-l lg:border-t-0">
        {eixos.map((eixo) => (
          <div key={eixo.nome} className="rounded-2xl border border-border bg-accent-soft/50 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wider">{eixo.nome}</p>
              <p className={`text-[12.5px] font-extrabold ${eixo.pct > 0 ? "text-gold" : "text-muted"}`}>{eixo.pct}%</p>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
              <div className="h-full rounded-full bg-gold" style={{ width: `${eixo.pct}%` }} />
            </div>
            {eixo.sinalizados.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {eixo.sinalizados.map((item) => (
                  <span
                    key={item}
                    className="rounded-full bg-gold-soft px-2.5 py-1 text-[11px] font-bold leading-none text-gold"
                  >
                    {item}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-[12px] text-muted">Nenhum item sinalizado.</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function RadarClinico({ eixos }: { eixos: Eixo[] }) {
  const largura = 640;
  const altura = 420;
  const cx = largura / 2;
  const cy = altura / 2;
  const raio = 128;
  const n = eixos.length;
  const angulo = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / n;
  const ponto = (i: number, fracao: number) =>
    [cx + raio * fracao * Math.cos(angulo(i)), cy + raio * fracao * Math.sin(angulo(i))] as const;
  const poligono = (fracao: (i: number) => number) =>
    eixos.map((_, i) => ponto(i, fracao(i)).join(",")).join(" ");
  // Dica ao passar o mouse (só aparece no tema landing — ver .radar-dica no globals.css).
  const [hover, setHover] = useState<number | null>(null);

  return (
    <svg
      viewBox={`0 0 ${largura} ${altura}`}
      role="img"
      aria-label="Radar do mapeamento clínico por área"
      className="radar-clinico mx-auto mt-4 h-auto w-full max-w-[640px] overflow-visible"
    >
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={poligono(() => f)} fill="none" stroke="var(--color-border)" strokeWidth={1} />
      ))}
      {eixos.map((_, i) => {
        const [x, y] = ponto(i, 1);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--color-border)" strokeWidth={1} />;
      })}
      <polygon
        points={poligono((i) => eixos[i].pct / 100)}
        fill="var(--color-gold)"
        fillOpacity={0.28}
        stroke="var(--color-gold)"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {eixos.map((eixo, i) => {
        const [x, y] = ponto(i, eixo.pct / 100);
        const [lx, ly] = ponto(i, 1.18);
        const cos = Math.cos(angulo(i));
        return (
          <g key={eixo.nome} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            {hover === i && (
              <line
                className="radar-dica"
                x1={cx}
                y1={cy}
                x2={ponto(i, 1)[0]}
                y2={ponto(i, 1)[1]}
                stroke="var(--color-gold)"
                strokeWidth={1.5}
                strokeDasharray="4 4"
              />
            )}
            {hover === i && <circle className="radar-dica" cx={x} cy={y} r={10} fill="var(--color-gold)" fillOpacity={0.25} />}
            <circle cx={x} cy={y} r={4} fill="var(--color-gold)" />
            {/* área invisível maior pra facilitar acertar o ponto com o mouse */}
            <circle cx={x} cy={y} r={18} fill="transparent" className="cursor-pointer" />
            <text
              x={lx}
              y={ly}
              textAnchor={cos > 0.3 ? "start" : cos < -0.3 ? "end" : "middle"}
              dominantBaseline="middle"
              fontSize={14}
              fontWeight={800}
              letterSpacing="0.06em"
              fill="var(--color-fg)"
            >
              <tspan x={lx} dy="-0.35em">
                {eixo.nome.toUpperCase()}
              </tspan>
              <tspan x={lx} dy="1.5em" fontSize={13} fill={eixo.pct > 0 ? "var(--color-gold)" : "var(--color-muted)"}>
                {eixo.pct}%
              </tspan>
            </text>
          </g>
        );
      })}
      {hover !== null && <DicaRadar eixo={eixos[hover]} ponto={ponto(hover, eixos[hover].pct / 100)} largura={largura} />}
    </svg>
  );
}

function DicaRadar({ eixo, ponto, largura }: { eixo: Eixo; ponto: readonly [number, number]; largura: number }) {
  const linhas = [
    `${eixo.sinalizados.length} de ${eixo.total} ${eixo.total === 1 ? "item" : "itens"} marcados como “Sim”`,
    ...(eixo.sinalizados.length ? [eixo.sinalizados.join(", ")] : ["Nenhum item sinalizado"]),
  ];
  const w = Math.min(320, Math.max(190, ...linhas.map((l) => l.length * 6.6 + 28), eixo.nome.length * 9 + 80));
  const h = 30 + linhas.length * 18 + 10;
  const x = Math.min(Math.max(ponto[0] - w / 2, 4), largura - w - 4);
  const y = ponto[1] - h - 14 < 0 ? ponto[1] + 14 : ponto[1] - h - 14;
  return (
    <g className="radar-dica pointer-events-none">
      <rect x={x} y={y} width={w} height={h} rx={12} fill="var(--color-card)" stroke="var(--color-border)" />
      <text x={x + 14} y={y + 22} fontSize={13} fontWeight={800} fill="var(--color-fg)">
        {eixo.nome}
        <tspan dx={8} fill="var(--color-gold)">
          {eixo.pct}%
        </tspan>
      </text>
      {linhas.map((l, k) => (
        <text key={k} x={x + 14} y={y + 42 + k * 18} fontSize={11.5} fontWeight={k === 0 ? 600 : 700} fill={k === 0 ? "var(--color-muted)" : "var(--color-gold)"}>
          {l.length > 46 ? l.slice(0, 45) + "…" : l}
        </text>
      ))}
    </g>
  );
}

function formatValorCampo(campo: CampoAnamnese, valor: string | boolean): string {
  if (typeof valor === "boolean") return valor ? "Sim" : "Não";
  // campo "data" vem do <input type="date"> como YYYY-MM-DD (formato do value do HTML,
  // não é como a profissional lê) — mostra em DD/MM/AAAA, formato brasileiro.
  if (campo.tipo === "data" && /^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [ano, mes, dia] = valor.split("-");
    return `${dia}/${mes}/${ano}`;
  }
  return valor;
}

function formatNascimento(data: string | null): string {
  if (!data || !/^\d{4}-\d{2}-\d{2}/.test(data)) return "—";
  const [ano, mes, dia] = data.slice(0, 10).split("-").map(Number);
  const hoje = new Date();
  let idade = hoje.getFullYear() - ano;
  if (hoje.getMonth() + 1 < mes || (hoje.getMonth() + 1 === mes && hoje.getDate() < dia)) idade -= 1;
  const dd = String(dia).padStart(2, "0");
  const mm = String(mes).padStart(2, "0");
  return `${dd}/${mm}/${ano} (${idade} anos)`;
}

function InfoTile({ Icon, label, valor }: { Icon: LucideIcon; label: string; valor: string }) {
  const vazio = !valor || valor === "—";
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-border/60 bg-sidebar/50 px-3.5 py-3 transition-colors hover:border-border">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-card text-muted">
        <Icon className="h-4 w-4" strokeWidth={1.9} />
      </span>
      <div className="min-w-0">
        <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">{label}</p>
        <p
          className={`mt-0.5 truncate text-[13.5px] leading-snug ${
            vazio ? "font-normal text-muted/60" : "font-semibold text-fg"
          }`}
          title={vazio ? undefined : valor}
        >
          {vazio ? "Não informado" : valor}
        </p>
      </div>
    </div>
  );
}

function StatCard({ Icon, label, valor, cor }: { Icon: LucideIcon; label: string; valor: number; cor: string }) {
  return (
    <div
      className="rounded-2xl border border-border border-t-[3px] bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]"
      style={{ borderTopColor: cor }}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted">{label}</p>
        <Icon className="h-[18px] w-[18px] text-muted" strokeWidth={2} />
      </div>
      <p className="mt-3 text-4xl font-extrabold">{valor}</p>
    </div>
  );
}

function CardUltimoResumoPlaud({
  gravacao,
  salvandoProntuario,
  salvoNoProntuario,
  onSalvarNoProntuario,
  onGerarCfpIA,
  onIrParaModeloLaudo,
}: {
  gravacao: PlaudGravacaoPaciente;
  salvandoProntuario: boolean;
  salvoNoProntuario: boolean;
  onSalvarNoProntuario: () => void;
  onGerarCfpIA: () => void;
  onIrParaModeloLaudo: () => void;
}) {
  const [copiado, setCopiado] = useState(false);
  const [resumoAberto, setResumoAberto] = useState(false);
  const [expandido, setExpandido] = useState(false);

  const textoResumo = gravacao.resumo || gravacao.texto_curto || "Resumo ainda não processado.";
  const resumoLongo = textoResumo.length > 260 || textoResumo.split("\n").length > 4;

  async function copiar() {
    await navigator.clipboard.writeText(textoResumo);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  return (
    <div className="overflow-hidden rounded-[24px] border border-accent/30 bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-sm">
            <Radio className="h-5 w-5 animate-pulse" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-accent-dark">
                Último Resumo Plaud Note
              </span>
              <span className="text-[12px] text-muted">
                Gravado em {formatDataHoraBrasilia(gravacao.gravado_em || gravacao.recebido_em)}
              </span>
            </div>
            <h3 className="mt-0.5 text-base font-extrabold text-fg sm:text-lg">
              {gravacao.titulo || "Sessão Clínica Gravada"}
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={copiar}
            className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-[12px] font-bold text-fg hover:border-accent hover:text-accent transition-colors cursor-pointer"
          >
            {copiado ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copiado ? "Copiado!" : "Copiar Resumo"}
          </button>
          <button
            type="button"
            disabled={salvandoProntuario}
            onClick={onSalvarNoProntuario}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-[12px] font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {salvandoProntuario ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : salvoNoProntuario ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            {salvoNoProntuario ? "Salvo no Prontuário!" : "Salvar no Prontuário"}
          </button>
          <button
            type="button"
            onClick={onGerarCfpIA}
            className="flex items-center gap-1.5 rounded-xl bg-accent-soft px-3 py-1.5 text-[12px] font-bold text-accent-dark hover:bg-accent hover:text-white transition-colors cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Gerar CFP com IA
          </button>
          <button
            type="button"
            onClick={onIrParaModeloLaudo}
            className="flex items-center gap-1.5 rounded-xl bg-accent px-3 py-1.5 text-[12px] font-bold text-white shadow-sm hover:bg-accent-dark transition-colors cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Enquadrar no Modelo de Laudo
          </button>
          {resumoLongo && (
            <button
              type="button"
              onClick={() => setResumoAberto((v) => !v)}
              title={resumoAberto ? "Recolher resumo" : "Expandir resumo"}
              className="flex items-center gap-1 rounded-xl border border-border bg-sidebar px-2.5 py-1.5 text-[12px] font-semibold text-muted hover:border-muted/60 hover:text-fg transition-colors cursor-pointer"
            >
              {resumoAberto ? (
                <>
                  <ChevronUp className="h-4 w-4" />
                  Recolher
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4" />
                  Expandir
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <div className="mt-4">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted">Resumo Clínico da Sessão</p>
        <div className="relative mt-1.5">
          <p
            className={`text-[14px] leading-relaxed text-fg/90 whitespace-pre-wrap transition-all ${
              !resumoAberto && resumoLongo ? "max-h-28 overflow-hidden" : ""
            }`}
          >
            {textoResumo}
          </p>
          {!resumoAberto && resumoLongo && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-card via-card/85 to-transparent" />
          )}
        </div>
        {resumoLongo && (
          <button
            type="button"
            onClick={() => setResumoAberto((v) => !v)}
            className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border/80 bg-sidebar/70 px-3 py-1.5 text-[12px] font-semibold text-fg transition-colors hover:bg-accent-soft"
          >
            {resumoAberto ? (
              <>
                <ChevronUp className="h-3.5 w-3.5 text-muted" />
                Recolher resumo
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5 text-muted" />
                Ler resumo completo
              </>
            )}
          </button>
        )}
      </div>

      {resumoAberto && gravacao.transcricao && (
        <div className="mt-4 border-t border-border/60 pt-3">
          <button
            type="button"
            onClick={() => setExpandido(!expandido)}
            className="cursor-pointer text-[12.5px] font-bold text-accent-dark hover:underline"
          >
            {expandido ? "Ocultar Transcrição Completa" : "Ver Transcrição Completa da Gravação"}
          </button>
          {expandido && (
            <div className="mt-2 max-h-60 overflow-y-auto rounded-xl bg-accent-soft/30 p-3.5 text-[12.5px] leading-relaxed font-mono">
              {gravacao.transcricao}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
