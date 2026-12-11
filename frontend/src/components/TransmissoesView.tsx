"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  Cake,
  CheckCircle2,
  Clock,
  History,
  Megaphone,
  PartyPopper,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  TreePine,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { Select } from "@/components/Select";
import type { Profissional, TransmissoesResumo } from "@/lib/api";
import type { Paciente } from "@/lib/format";

type Aba = "aniversarios" | "campanhas" | "historico";
type TipoCampanha = "natal" | "ano_novo" | "personalizada";
type ModoPublico = "pasta" | "individual";

function formatarPreview(template: string, nomePaciente: string, nomeProfissional: string) {
  const primeiroNome = nomePaciente.trim().split(/\s+/)[0] || "Maria";
  return template
    .replaceAll("{nome}", primeiroNome)
    .replaceAll("{nome_completo}", nomePaciente)
    .replaceAll("{profissional}", nomeProfissional || "Dra. Psicóloga");
}

function labelTipo(tipo: string) {
  if (tipo === "aniversario") return "Aniversário";
  if (tipo === "natal") return "Natal";
  if (tipo === "ano_novo") return "Ano Novo";
  return "Personalizada";
}

function formatarDataHora(iso: string) {
  try {
    return new Date(iso).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function TransmissoesView({
  resumoInicial,
  profissional,
}: {
  resumoInicial: TransmissoesResumo;
  profissional: Profissional;
}) {
  const [resumo, setResumo] = useState<TransmissoesResumo>(resumoInicial);
  const [aba, setAba] = useState<Aba>("aniversarios");

  // Config / Templates
  const [aniversarioAuto, setAniversarioAuto] = useState(resumoInicial.config.aniversario_auto);
  const [aniversarioHora, setAniversarioHora] = useState(String(resumoInicial.config.aniversario_hora));
  const [aniversarioMsg, setAniversarioMsg] = useState(resumoInicial.config.aniversario_mensagem);
  const [natalMsg, setNatalMsg] = useState(resumoInicial.config.natal_mensagem);
  const [anoNovoMsg, setAnoNovoMsg] = useState(resumoInicial.config.ano_novo_mensagem);
  const [personalizadaMsg, setPersonalizadaMsg] = useState(
    "Olá, {nome}! Passando para desejar uma ótima semana e lembrar que estou à disposição para o seu acompanhamento. Um abraço, {profissional}."
  );

  // Campanha em massa
  const [tipoCampanha, setTipoCampanha] = useState<TipoCampanha>("natal");
  const [filtroPasta, setFiltroPasta] = useState<string>("__todas__");
  const [ignorarJaEnviados, setIgnorarJaEnviados] = useState(true);
  const [confirmarDisparo, setConfirmarDisparo] = useState(false);
  const [modoPublico, setModoPublico] = useState<ModoPublico>("pasta");
  const [pacientes, setPacientes] = useState<Paciente[] | null>(null);
  const [carregandoPacientes, setCarregandoPacientes] = useState(false);
  const [buscaPaciente, setBuscaPaciente] = useState("");
  const [pacientesSelecionados, setPacientesSelecionados] = useState<number[]>([]);

  // Feedback / loading
  const [atualizando, setAtualizando] = useState(false);
  const [salvandoConfig, setSalvandoConfig] = useState(false);
  const [disparando, setDisparando] = useState(false);
  const [feedback, setFeedback] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  async function recarregar() {
    setAtualizando(true);
    try {
      const res = await fetch("/api/transmissoes/resumo", { cache: "no-store" });
      if (!res.ok) throw new Error(`Falha ao atualizar (HTTP ${res.status})`);
      const novo: TransmissoesResumo = await res.json();
      setResumo(novo);
    } catch (e) {
      setFeedback({
        tipo: "erro",
        texto: e instanceof Error ? e.message : "Não foi possível atualizar os dados.",
      });
    } finally {
      setAtualizando(false);
    }
  }

  async function salvarConfiguracoes() {
    setSalvandoConfig(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/transmissoes/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aniversario_auto: aniversarioAuto,
          aniversario_hora: Number(aniversarioHora) || 9,
          aniversario_mensagem: aniversarioMsg,
          natal_mensagem: natalMsg,
          ano_novo_mensagem: anoNovoMsg,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.detail || `Erro ao salvar (HTTP ${res.status})`);
      }
      setFeedback({ tipo: "ok", texto: "Configurações e modelos salvos com sucesso." });
      await recarregar();
    } catch (e) {
      setFeedback({
        tipo: "erro",
        texto: e instanceof Error ? e.message : "Erro ao salvar configurações.",
      });
    } finally {
      setSalvandoConfig(false);
    }
  }

  async function dispararAniversariantesHoje() {
    setDisparando(true);
    setFeedback(null);
    try {
      const resp = await fetch("/api/transmissoes/disparar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: "aniversario",
          mensagem: aniversarioMsg,
          apenas_ativos: true,
          ignorar_ja_enviados_ano: true,
        }),
      });
      const res = await resp.json().catch(() => null);
      if (!resp.ok) throw new Error(res?.detail || `Falha ao disparar (HTTP ${resp.status})`);
      if (res.status === "vazio") {
        setFeedback({
          tipo: "ok",
          texto: "Nenhum aniversariante pendente com WhatsApp válido para hoje.",
        });
      } else if (res.status === "iniciado") {
        setFeedback({
          tipo: "ok",
          texto: `Disparo iniciado em segundo plano para ${res.total_elegiveis} aniversariantes.`,
        });
      } else {
        setFeedback({
          tipo: "ok",
          texto: `Parabéns enviados: ${res.enviados} com sucesso${res.erros ? `, ${res.erros} falhas` : ""}.`,
        });
      }
      await recarregar();
    } catch (e) {
      setFeedback({
        tipo: "erro",
        texto: e instanceof Error ? e.message : "Falha ao disparar aniversários.",
      });
    } finally {
      setDisparando(false);
    }
  }

  function mensagemCampanhaAtual() {
    if (tipoCampanha === "natal") return natalMsg;
    if (tipoCampanha === "ano_novo") return anoNovoMsg;
    return personalizadaMsg;
  }

  function atualizarMensagemCampanhaAtual(valor: string) {
    if (tipoCampanha === "natal") setNatalMsg(valor);
    else if (tipoCampanha === "ano_novo") setAnoNovoMsg(valor);
    else setPersonalizadaMsg(valor);
  }

  const destinatariosCampanha =
    modoPublico === "individual"
      ? pacientesSelecionados.length
      : filtroPasta === "__todas__"
      ? resumo.destinatarios_resumo.com_whatsapp
      : resumo.destinatarios_resumo.pastas.find((p) => p.pasta === filtroPasta)?.com_whatsapp ?? 0;

  async function carregarPacientes() {
    if (pacientes || carregandoPacientes) return;
    setCarregandoPacientes(true);
    try {
      const res = await fetch("/api/pacientes", { cache: "no-store" });
      if (!res.ok) throw new Error(`Falha ao carregar pacientes (HTTP ${res.status})`);
      const lista: Paciente[] = await res.json();
      setPacientes(lista.filter((p) => p.status === "ativo"));
    } catch (e) {
      setFeedback({
        tipo: "erro",
        texto: e instanceof Error ? e.message : "Não foi possível carregar a lista de pacientes.",
      });
    } finally {
      setCarregandoPacientes(false);
    }
  }

  function alternarPacienteSelecionado(id: number) {
    setPacientesSelecionados((atual) =>
      atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]
    );
    setConfirmarDisparo(false);
  }

  const pacientesFiltrados = (pacientes ?? []).filter((p) =>
    p.nome.toLowerCase().includes(buscaPaciente.trim().toLowerCase())
  );

  async function executarDisparoCampanha() {
    setConfirmarDisparo(false);
    setDisparando(true);
    setFeedback(null);
    try {
      // Se for Natal ou Ano Novo, já persiste o texto editado antes de disparar
      if (tipoCampanha === "natal" || tipoCampanha === "ano_novo") {
        const cfgRes = await fetch("/api/transmissoes/config", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            aniversario_auto: aniversarioAuto,
            aniversario_hora: Number(aniversarioHora) || 9,
            aniversario_mensagem: aniversarioMsg,
            natal_mensagem: natalMsg,
            ano_novo_mensagem: anoNovoMsg,
          }),
        });
        if (!cfgRes.ok) {
          const err = await cfgRes.json().catch(() => null);
          throw new Error(err?.detail || "Erro ao salvar modelo antes do disparo.");
        }
      }

      const resp = await fetch("/api/transmissoes/disparar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: tipoCampanha,
          mensagem: mensagemCampanhaAtual(),
          filtro_pasta: modoPublico === "individual" || filtroPasta === "__todas__" ? null : filtroPasta,
          apenas_ativos: true,
          paciente_ids: modoPublico === "individual" ? pacientesSelecionados : null,
          ignorar_ja_enviados_ano:
            modoPublico === "individual" || tipoCampanha === "personalizada" ? false : ignorarJaEnviados,
        }),
      });
      const res = await resp.json().catch(() => null);
      if (!resp.ok) throw new Error(res?.detail || `Erro ao iniciar transmissão (HTTP ${resp.status})`);

      if (res.status === "vazio") {
        setFeedback({
          tipo: "ok",
          texto: "Nenhum paciente elegível com WhatsApp válido encontrado para este filtro.",
        });
      } else if (res.status === "iniciado") {
        setFeedback({
          tipo: "ok",
          texto: `Transmissão iniciada em segundo plano para ${res.total_elegiveis} pacientes! Acompanhe o andamento na aba Histórico.`,
        });
      } else {
        setFeedback({
          tipo: "ok",
          texto: `Transmissão concluída: ${res.enviados} enviadas${res.erros ? `, ${res.erros} erros` : ""}${
            res.ignorados_sem_telefone ? ` (${res.ignorados_sem_telefone} sem telefone válido)` : ""
          }.`,
        });
      }
      await recarregar();
    } catch (e) {
      setFeedback({
        tipo: "erro",
        texto: e instanceof Error ? e.message : "Erro ao iniciar transmissão.",
      });
    } finally {
      setDisparando(false);
    }
  }

  const pendentesHoje = resumo.aniversariantes_hoje.filter(
    (a) => a.telefone_valido && !a.enviado_este_ano
  ).length;

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-foreground">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0b2545] text-white shadow-sm">
              <Megaphone className="h-5 w-5" />
            </span>
            Transmissões e Datas Especiais
          </h1>
          <p className="mt-1 text-sm text-muted">
            Envio automático de aniversários e transmissões em massa de Natal, Ano Novo ou comunicados pelo WhatsApp.
          </p>
        </div>

        <button
          type="button"
          onClick={recarregar}
          disabled={atualizando}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-bold text-foreground shadow-sm transition hover:bg-background disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${atualizando ? "animate-spin" : ""}`} />
          Atualizar
        </button>
      </div>

      {/* Status do WhatsApp */}
      {resumo.whatsapp_estado === "sem_instancia" ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-300/80 bg-amber-50/90 p-4 text-amber-950 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-sm">
              <p className="font-bold">Instância WhatsApp ainda não vinculada a esta conta</p>
              <p className="mt-0.5 text-xs text-amber-900/90">
                Você já pode personalizar todas as mensagens, ativar o envio automático de aniversário e conferir os
                aniversariantes. Quando o WhatsApp da clínica for conectado, os disparos passam a funcionar na hora.
              </p>
            </div>
          </div>
          <Link
            href="/configuracoes"
            className="shrink-0 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-amber-700"
          >
            Ir para Configurações
          </Link>
        </div>
      ) : resumo.whatsapp_conectado ? (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-950">
          <Wifi className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            <strong>WhatsApp conectado</strong> — pronto para disparos automáticos e campanhas em massa.
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-rose-950 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 text-sm">
            <WifiOff className="h-5 w-5 shrink-0 text-rose-600" />
            <span>
              <strong>WhatsApp desconectado</strong> — reconecte o QR Code nas Configurações para enviar mensagens.
            </span>
          </div>
          <Link
            href="/configuracoes"
            className="shrink-0 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-rose-700"
          >
            Reconectar WhatsApp
          </Link>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium ${
            feedback.tipo === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          {feedback.tipo === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{feedback.texto}</span>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted">
            <span>Aniversários hoje</span>
            <Cake className="h-4 w-4 text-[#1ea1db]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-foreground">{resumo.aniversariantes_hoje.length}</p>
          <p className="mt-0.5 text-xs text-muted">{pendentesHoje} pendentes de envio</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted">
            <span>Aniversariantes do mês</span>
            <PartyPopper className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-foreground">{resumo.aniversariantes_mes.length}</p>
          <p className="mt-0.5 text-xs text-muted">Pacientes ativos com data cadastrada</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted">
            <span>Ativos com WhatsApp</span>
            <Users className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-foreground">
            {resumo.destinatarios_resumo.com_whatsapp}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            de {resumo.destinatarios_resumo.total_ativos} pacientes ativos
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted">
            <span>Disparos registrados</span>
            <History className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-foreground">{resumo.historico.length}</p>
          <p className="mt-0.5 text-xs text-muted">Últimos envios registrados</p>
        </div>
      </div>

      {/* Abas */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {[
          { id: "aniversarios" as const, label: "Aniversários", Icon: Cake },
          { id: "campanhas" as const, label: "Natal, Ano Novo e Massa", Icon: TreePine },
          { id: "historico" as const, label: "Histórico de Envios", Icon: History },
        ].map((item) => {
          const ativo = aba === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setAba(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
                ativo
                  ? "bg-[#0b2545] text-white shadow-sm"
                  : "border border-border bg-card text-foreground hover:bg-background"
              }`}
            >
              <item.Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* ABA 1: ANIVERSÁRIOS */}
      {aba === "aniversarios" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm lg:col-span-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground">Automação de Aniversários</h2>
                <p className="text-xs text-muted">
                  Envia uma única vez por ano para cada paciente ativo na data do aniversário.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={aniversarioAuto}
                  onChange={(e) => setAniversarioAuto(e.target.checked)}
                  className="h-4 w-4 accent-[#0b2545]"
                />
                {aniversarioAuto ? "Ativo" : "Desativado"}
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-foreground">
                  Horário do disparo automático (Brasília)
                </label>
                <Select
                  value={aniversarioHora}
                  onChange={setAniversarioHora}
                  options={[
                    { value: "8", label: "08:00" },
                    { value: "9", label: "09:00" },
                    { value: "10", label: "10:00" },
                    { value: "12", label: "12:00" },
                    { value: "14", label: "14:00" },
                    { value: "18", label: "18:00" },
                  ]}
                />
              </div>
              <div className="flex items-end">
                <p className="text-xs text-muted">
                  Variáveis disponíveis: <code className="rounded bg-background px-1 py-0.5">{"{nome}"}</code>,{" "}
                  <code className="rounded bg-background px-1 py-0.5">{"{nome_completo}"}</code>,{" "}
                  <code className="rounded bg-background px-1 py-0.5">{"{profissional}"}</code>
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-foreground">Mensagem de aniversário</label>
              <textarea
                rows={4}
                value={aniversarioMsg}
                onChange={(e) => setAniversarioMsg(e.target.value)}
                className="w-full rounded-xl border border-border bg-background p-3 text-sm text-foreground outline-none focus:border-[#1ea1db]"
              />
            </div>

            <div className="rounded-xl border border-border bg-background/80 p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Prévia no WhatsApp</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">
                {formatarPreview(aniversarioMsg, "Maria Eduarda", profissional.nome)}
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={salvarConfiguracoes}
                disabled={salvandoConfig}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0b2545] px-4 py-2.5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {salvandoConfig ? "Salvando..." : "Salvar configuração"}
              </button>

              <button
                type="button"
                onClick={dispararAniversariantesHoje}
                disabled={disparando || !resumo.whatsapp_conectado || pendentesHoje === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {disparando ? "Enviando..." : `Enviar pendentes de hoje (${pendentesHoje})`}
              </button>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm lg:col-span-6">
            <div>
              <h2 className="text-base font-bold text-foreground">Aniversariantes de Hoje e do Mês</h2>
              <p className="text-xs text-muted">
                Lista gerada automaticamente a partir da data de nascimento dos pacientes ativos.
              </p>
            </div>

            {resumo.aniversariantes_hoje.length > 0 && (
              <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/70 p-3">
                <p className="text-xs font-extrabold uppercase tracking-wider text-sky-900">Hoje</p>
                {resumo.aniversariantes_hoje.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm shadow-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-foreground">{a.nome}</p>
                      <p className="text-xs text-muted">
                        {a.telefone || "Sem telefone"} {a.origem_pasta ? `· ${a.origem_pasta}` : ""}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        a.enviado_este_ano
                          ? "bg-emerald-100 text-emerald-800"
                          : a.telefone_valido
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {a.enviado_este_ano ? "Enviado" : a.telefone_valido ? "Pendente" : "Sem WhatsApp"}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
              {resumo.aniversariantes_mes.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted">
                  Nenhum paciente ativo com data de nascimento neste mês.
                </div>
              ) : (
                resumo.aniversariantes_mes.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 px-3 py-2.5 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0b2545] text-xs font-extrabold text-white">
                        {String(a.dia).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">{a.nome}</p>
                        <p className="truncate text-xs text-muted">{a.telefone || "Sem telefone"}</p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        a.enviado_este_ano
                          ? "bg-emerald-100 text-emerald-800"
                          : a.telefone_valido
                          ? "bg-sky-100 text-sky-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {a.enviado_este_ano ? "Enviado este ano" : a.telefone_valido ? "Com WhatsApp" : "Sem telefone"}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ABA 2: NATAL, ANO NOVO E CAMPANHAS EM MASSA */}
      {aba === "campanhas" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm lg:col-span-7">
            <div>
              <h2 className="text-base font-bold text-foreground">Transmissão em Massa (Natal, Ano Novo e Avisos)</h2>
              <p className="text-xs text-muted">
                Escolha o modelo, ajuste a mensagem e filtre por pasta ou envie para todos os pacientes ativos.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "natal" as const, label: "Natal", Icon: TreePine },
                { id: "ano_novo" as const, label: "Ano Novo", Icon: Sparkles },
                { id: "personalizada" as const, label: "Personalizada", Icon: Megaphone },
              ].map((c) => {
                const selected = tipoCampanha === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setTipoCampanha(c.id);
                      setConfirmarDisparo(false);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-bold transition ${
                      selected
                        ? "border-[#0b2545] bg-[#0b2545] text-white"
                        : "border-border bg-background text-foreground hover:bg-card"
                    }`}
                  >
                    <c.Icon className="h-4 w-4" />
                    {c.label}
                  </button>
                );
              })}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-foreground">Mensagem da campanha</label>
              <textarea
                rows={5}
                value={mensagemCampanhaAtual()}
                onChange={(e) => atualizarMensagemCampanhaAtual(e.target.value)}
                className="w-full rounded-xl border border-border bg-background p-3 text-sm text-foreground outline-none focus:border-[#1ea1db]"
              />
              <p className="mt-1 text-xs text-muted">
                Variáveis: <code className="rounded bg-background px-1 py-0.5">{"{nome}"}</code>,{" "}
                <code className="rounded bg-background px-1 py-0.5">{"{nome_completo}"}</code>,{" "}
                <code className="rounded bg-background px-1 py-0.5">{"{profissional}"}</code>
              </p>
            </div>

            <div className="rounded-xl border border-border bg-background/80 p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Prévia da mensagem</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">
                {formatarPreview(mensagemCampanhaAtual(), "João Pedro", profissional.nome)}
              </p>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm lg:col-span-5">
            <h2 className="text-base font-bold text-foreground">Público e Envio</h2>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setModoPublico("pasta");
                  setConfirmarDisparo(false);
                }}
                className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  modoPublico === "pasta"
                    ? "border-[#0b2545] bg-[#0b2545] text-white"
                    : "border-border bg-background text-foreground hover:bg-card"
                }`}
              >
                Por pasta / todos
              </button>
              <button
                type="button"
                onClick={() => {
                  setModoPublico("individual");
                  setConfirmarDisparo(false);
                  void carregarPacientes();
                }}
                className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  modoPublico === "individual"
                    ? "border-[#0b2545] bg-[#0b2545] text-white"
                    : "border-border bg-background text-foreground hover:bg-card"
                }`}
              >
                Selecionar pacientes
              </button>
            </div>

            {modoPublico === "pasta" ? (
              <div>
                <label className="mb-1.5 block text-xs font-bold text-foreground">Filtrar por pasta / origem</label>
                <Select
                  value={filtroPasta}
                  onChange={(v) => {
                    setFiltroPasta(v);
                    setConfirmarDisparo(false);
                  }}
                  options={[
                    {
                      value: "__todas__",
                      label: `Todos os pacientes ativos (${resumo.destinatarios_resumo.com_whatsapp} com WhatsApp)`,
                    },
                    ...resumo.destinatarios_resumo.pastas.map((p) => ({
                      value: p.pasta,
                      label: `${p.pasta} (${p.com_whatsapp} com WhatsApp / ${p.total} total)`,
                    })),
                  ]}
                />
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-foreground">
                    Pacientes selecionados ({pacientesSelecionados.length})
                  </label>
                  {pacientesSelecionados.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPacientesSelecionados([])}
                      className="text-xs font-bold text-rose-600 hover:underline"
                    >
                      Limpar seleção
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={buscaPaciente}
                  onChange={(e) => setBuscaPaciente(e.target.value)}
                  placeholder="Buscar paciente pelo nome..."
                  className="w-full rounded-xl border border-border bg-background p-2.5 text-sm text-foreground outline-none focus:border-[#1ea1db]"
                />
                <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-border bg-background/60 p-2">
                  {carregandoPacientes ? (
                    <p className="p-3 text-center text-xs text-muted">Carregando pacientes...</p>
                  ) : pacientesFiltrados.length === 0 ? (
                    <p className="p-3 text-center text-xs text-muted">Nenhum paciente encontrado.</p>
                  ) : (
                    pacientesFiltrados.map((p) => (
                      <label
                        key={p.id}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm hover:bg-card"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <input
                            type="checkbox"
                            checked={pacientesSelecionados.includes(p.id)}
                            onChange={() => alternarPacienteSelecionado(p.id)}
                            className="h-4 w-4 shrink-0 accent-[#0b2545]"
                          />
                          <span className="truncate font-semibold text-foreground">{p.nome}</span>
                        </span>
                        <span className="shrink-0 text-xs text-muted">
                          {p.telefone ? "" : "sem WhatsApp"}
                        </span>
                      </label>
                    ))
                  )}
                </div>
              </div>
            )}

            {modoPublico === "pasta" && tipoCampanha !== "personalizada" && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-background/70 p-3 text-xs">
                <input
                  type="checkbox"
                  checked={ignorarJaEnviados}
                  onChange={(e) => setIgnorarJaEnviados(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#0b2545]"
                />
                <span>
                  <strong>Evitar duplicados no mesmo ano:</strong> não reenviar para pacientes que já receberam{" "}
                  {labelTipo(tipoCampanha)} neste ano.
                </span>
              </label>
            )}

            <div className="rounded-xl border border-border bg-background/80 p-3.5 text-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">Resumo do público selecionado</p>
              <p className="mt-1.5 text-lg font-extrabold text-foreground">
                {destinatariosCampanha} pacientes com WhatsApp válido
              </p>
              <p className="mt-0.5 text-xs text-muted">
                Pacientes inativos ou sem número válido são ignorados automaticamente.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={salvarConfiguracoes}
                disabled={salvandoConfig}
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-bold text-foreground transition hover:bg-card disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {salvandoConfig ? "Salvando..." : "Salvar modelos"}
              </button>

              {!confirmarDisparo ? (
                <button
                  type="button"
                  onClick={() => setConfirmarDisparo(true)}
                  disabled={disparando || !resumo.whatsapp_conectado || destinatariosCampanha === 0}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  Disparar transmissão
                </button>
              ) : (
                <div className="w-full space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3">
                  <p className="text-xs font-bold text-amber-950">
                    Confirmar envio de &ldquo;{labelTipo(tipoCampanha)}&rdquo; para até {destinatariosCampanha}{" "}
                    pacientes?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={executarDisparoCampanha}
                      disabled={disparando}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {disparando ? "Iniciando..." : "Sim, iniciar agora"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmarDisparo(false)}
                      className="rounded-lg border border-border bg-white px-3 py-2 text-xs font-bold text-foreground hover:bg-background"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ABA 3: HISTÓRICO */}
      {aba === "historico" && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <div>
              <h2 className="text-base font-bold text-foreground">Histórico recente de disparos</h2>
              <p className="text-xs text-muted">Últimas 60 mensagens registradas pelo módulo de transmissões.</p>
            </div>
          </div>

          {resumo.historico.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">
              Nenhuma transmissão enviada até o momento.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-background/70 text-xs uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Paciente</th>
                    <th className="px-4 py-3">Campanha</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Mensagem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {resumo.historico.map((h) => (
                    <tr key={h.id} className="hover:bg-background/50">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatarDataHora(h.enviado_em)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-foreground">{h.paciente_nome}</div>
                        <div className="text-xs text-muted">{h.telefone}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-bold text-foreground">
                        {labelTipo(h.tipo)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            h.status === "enviado"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                          title={h.erro_detalhe || undefined}
                        >
                          {h.status === "enviado" ? "Enviado" : "Erro"}
                        </span>
                      </td>
                      <td className="max-w-md truncate px-4 py-3 text-xs text-muted" title={h.mensagem}>
                        {h.mensagem}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
