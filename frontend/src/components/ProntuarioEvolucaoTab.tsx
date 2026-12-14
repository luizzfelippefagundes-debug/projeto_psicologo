"use client";

import { useEffect, useRef, useState } from "react";
import {
  Plus,
  FileText,
  Lock,
  ChevronDown,
  ChevronUp,
  Bookmark,
  Check,
  RotateCcw,
  Sparkles,
  UploadCloud,
  Loader2,
  X,
  Save,
  Mic,
  NotebookPen,
  Calendar,
} from "lucide-react";
import type { EvolucaoProntuario, PlaudGravacaoPaciente } from "@/lib/api";
import { formatDataHoraBrasilia } from "@/lib/format";
import { Select } from "@/components/Select";

interface TemplateCFP {
  id: string;
  nome: string;
  descricao: string;
  demanda: string;
  intervencao: string;
  evolucao: string;
  encaminhamentos: string;
}

const TEMPLATES_CFP: TemplateCFP[] = [
  {
    id: "acompanhamento",
    nome: "Sessão de Acompanhamento",
    descricao: "Rotina clínica semanal",
    demanda: "Paciente compareceu à sessão dando continuidade ao acompanhamento psicoterapêutico. Relatou os eventos e demandas emocionais vivenciados durante a semana.",
    intervencao: "Escuta clínica qualificada, acolhimento psicoterapêutico e intervenção reflexiva sobre padrões de pensamento e comportamento observados.",
    evolucao: "Paciente manteve bom engajamento no enquadre terapêutico, demonstrando capacidade de autorreflexão, diálogo colaborativo e estabilidade emocional.",
    encaminhamentos: "Manutenção do acompanhamento semanal no horário habitual.",
  },
  {
    id: "primeira_sessao",
    nome: "Primeira Sessão / Acolhimento",
    descricao: "Anamnese inicial e enquadre",
    demanda: "Primeira consulta de avaliação inicial e acolhimento psicoterapêutico. Paciente buscou atendimento apresentando queixa principal de...",
    intervencao: "Acolhimento da demanda inicial, levantamento do histórico de vida e sintomas, estabelecimento de rapport e apresentação do contrato terapêutico e sigilo profissional.",
    evolucao: "Paciente receptivo ao enquadre proposto, demonstrando abertura e clareza ao compartilhar suas expectativas com o processo terapêutico.",
    encaminhamentos: "Definição do contrato de atendimento e agendamento dos horários fixos semanais.",
  },
  {
    id: "tcc",
    nome: "TCC / Reestruturação",
    descricao: "Identificação de pensamentos automáticos",
    demanda: "Paciente relatou episódios recentes de sobrecarga e pensamentos automáticos disfuncionais diante de situações cotidianas.",
    intervencao: "Identificação de distorções cognitivas (catastrofização e generalização excessiva) e aplicação de técnicas de reestruturação cognitiva com questionamento socrático.",
    evolucao: "Paciente conseguiu reconhecer os gatilhos dos pensamentos automáticos e formulou pensamentos alternativos mais funcionais.",
    encaminhamentos: "Prática do Registro de Pensamentos Disfuncionais (RPD) durante a semana para discussão na próxima sessão.",
  },
  {
    id: "ansiedade_crise",
    nome: "Manejo de Ansiedade / Crise",
    descricao: "Regulação emocional e aterramento",
    demanda: "Paciente apresentou relato de elevação significativa dos níveis de ansiedade e tensão corporal nos últimos dias.",
    intervencao: "Psicoeducação sobre o ciclo da ansiedade, aplicação guiada de respiração diafragmática e técnica de aterramento sensorial (grounding 5-4-3-2-1).",
    evolucao: "Paciente respondeu positivamente ao manejo, apresentando desaceleração do ritmo respiratório e redução perceptível da tensão corporal ao final da sessão.",
    encaminhamentos: "Orientações sobre higiene do sono e utilização das técnicas de respiração como recurso de autorregulação.",
  },
  {
    id: "alta",
    nome: "Encerramento / Alta",
    descricao: "Consolidação e prevenção de recaída",
    demanda: "Sessão dedicada à revisão do percurso psicoterapêutico, objetivos alcançados e consolidação de ferramentas de autonomia.",
    intervencao: "Retrospectiva dos marcos terapêuticos desenvolvidos, identificação dos recursos internos adquiridos e elaboração do plano de prevenção de recaídas.",
    evolucao: "Paciente expressou sentimento de empoderamento pessoal, clareza sobre suas conquistas e segurança para seguir de forma autônoma.",
    encaminhamentos: "Conclusão do processo terapêutico (alta acordada), mantendo canal aberto para acompanhamento pontual sob demanda.",
  },
];

export function ProntuarioEvolucaoTab({
  pacienteId,
  evolucoesIniciais,
  novaEvolucaoExterna,
  acaoPlaudIA,
}: {
  pacienteId: number;
  evolucoesIniciais: EvolucaoProntuario[];
  novaEvolucaoExterna?: EvolucaoProntuario | null;
  acaoPlaudIA?: { nonce: number; texto: string; titulo: string } | null;
}) {
  const secaoRef = useRef<HTMLDivElement>(null);
  const [evolucoes, setEvolucoes] = useState<EvolucaoProntuario[]>(evolucoesIniciais);
  const [modoRegistro, setModoRegistro] = useState<"livre" | "cfp">("livre");
  const [mostrandoForm, setMostrandoForm] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [expandidoId, setExpandidoId] = useState<number | null>(evolucoesIniciais[0]?.id ?? null);
  const [modeloSelecionado, setModeloSelecionado] = useState<string | null>(null);
  const [dataRegistro, setDataRegistro] = useState<string>(
    () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" })
  );

  useEffect(() => {
    try {
      const salvo = localStorage.getItem("nc_prontuario_modo");
      if (salvo === "livre" || salvo === "cfp") {
        setModoRegistro(salvo);
      }
    } catch {}
  }, []);

  function trocarModoRegistro(novoModo: "livre" | "cfp") {
    setModoRegistro(novoModo);
    try {
      localStorage.setItem("nc_prontuario_modo", novoModo);
    } catch {}
  }

  // Estados IA & Plaud
  const [mostrandoIA, setMostrandoIA] = useState(false);
  const [gravacoesPlaud, setGravacoesPlaud] = useState<PlaudGravacaoPaciente[]>([]);
  const [gravacaoSelecionada, setGravacaoSelecionada] = useState<string>("manual");
  const [tituloPlaud, setTituloPlaud] = useState("");
  const [textoIA, setTextoIA] = useState("");
  const [gerandoIA, setGerandoIA] = useState(false);
  const [salvandoPlaudDireto, setSalvandoPlaudDireto] = useState(false);
  const [erroIA, setErroIA] = useState<string | null>(null);

  // Campos Oficiais CFP
  const [demanda, setDemanda] = useState("");
  const [intervencao, setIntervencao] = useState("");
  const [evolucao, setEvolucao] = useState("");
  const [encaminhamentos, setEncaminhamentos] = useState("");
  const [notasConfidenciais, setNotasConfidenciais] = useState("");

  useEffect(() => {
    let cancelado = false;
    fetch(`/api/pacientes/${pacienteId}/gravacoes-plaud`)
      .then((r) => (r.ok ? r.json() : []))
      .then((lista: PlaudGravacaoPaciente[]) => {
        if (!cancelado && Array.isArray(lista)) {
          setGravacoesPlaud(lista);
        }
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [pacienteId]);

  function selecionarGravacaoPlaud(val: string) {
    setGravacaoSelecionada(val);
    setErroIA(null);
    if (val === "manual") {
      return;
    }
    const g = gravacoesPlaud.find((item) => String(item.id) === val);
    if (g) {
      setTituloPlaud(g.titulo || "Registro Plaud");
      setTextoIA((g.resumo || g.transcricao || "").trim());
    }
  }

  function aplicarModelo(tpl: TemplateCFP) {
    trocarModoRegistro("cfp");
    setDemanda(tpl.demanda);
    setIntervencao(tpl.intervencao);
    setEvolucao(tpl.evolucao);
    setEncaminhamentos(tpl.encaminhamentos);
    setModeloSelecionado(tpl.id);
    setMostrandoForm(true);
  }

  function limparFormulario() {
    setDataRegistro(new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }));
    setDemanda("");
    setIntervencao("");
    setEvolucao("");
    setEncaminhamentos("");
    setNotasConfidenciais("");
    setModeloSelecionado(null);
  }

  async function handleUploadArquivo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setTextoIA(text);
      if (!tituloPlaud.trim()) {
        setTituloPlaud(file.name.replace(/\.(txt|md|text)$/i, ""));
      }
      setGravacaoSelecionada("manual");
    } catch {
      setErroIA("Não foi possível ler o arquivo. Você pode copiar e colar o texto.");
    }
  }

  const [gerandoResumoSigiloso, setGerandoResumoSigiloso] = useState(false);
  const [resumoSigiloso, setResumoSigiloso] = useState<string | null>(null);
  const [metaResumoSigiloso, setMetaResumoSigiloso] = useState<{ evolucoes: number; plaud: number } | null>(null);
  const [erroResumoSigiloso, setErroResumoSigiloso] = useState<string | null>(null);

  async function handleGerarResumoSigiloso() {
    setGerandoResumoSigiloso(true);
    setErroResumoSigiloso(null);
    try {
      const res = await fetch(`/api/pacientes/${pacienteId}/resumo-sigiloso`, {
        method: "POST",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail ?? "Não foi possível gerar o resumo.");
      }
      const d = await res.json();
      setResumoSigiloso(d.resumo);
      setMetaResumoSigiloso(
        typeof d.total_evolucoes === "number" || typeof d.total_plaud === "number"
          ? { evolucoes: d.total_evolucoes ?? 0, plaud: d.total_plaud ?? 0 }
          : null
      );
    } catch (err: unknown) {
      setErroResumoSigiloso(err instanceof Error ? err.message : "Erro ao gerar resumo sigiloso.");
    } finally {
      setGerandoResumoSigiloso(false);
    }
  }

  async function handleSalvarPlaudDireto() {
    const conteudo = textoIA.trim();
    if (!conteudo) {
      setErroIA("Selecione uma gravação, suba um arquivo ou cole o texto do Plaud antes de salvar.");
      return;
    }

    const tituloFinal =
      tituloPlaud.trim() ||
      conteudo.split("\n")[0].replace(/^#+\s*/, "").slice(0, 90) ||
      "Registro Plaud";

    setSalvandoPlaudDireto(true);
    setErroIA(null);
    try {
      const gravacaoAtual = gravacoesPlaud.find((g) => String(g.id) === gravacaoSelecionada);
      const res = await fetch(`/api/pacientes/${pacienteId}/evolucoes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paciente_id: pacienteId,
          sessao_id: gravacaoAtual?.sessao_id ?? null,
          demanda: tituloFinal,
          intervencao: "",
          evolucao: conteudo,
          encaminhamentos: null,
          notas_confidenciais: null,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail ?? "Erro ao salvar registro do Plaud");
      }
      const { id } = await res.json();

      const nova: EvolucaoProntuario = {
        id,
        sessao_id: gravacaoAtual?.sessao_id ?? null,
        data_registro: new Date().toISOString().split("T")[0],
        demanda: tituloFinal,
        intervencao: "",
        evolucao: conteudo,
        encaminhamentos: null,
        notas_confidenciais: null,
        criado_em: new Date().toISOString(),
      };

      setEvolucoes([nova, ...evolucoes]);
      setExpandidoId(id);
      setMostrandoIA(false);
      setTextoIA("");
      setTituloPlaud("");
      setGravacaoSelecionada("manual");
    } catch (err: unknown) {
      setErroIA(err instanceof Error ? err.message : "Falha ao salvar registro do Plaud.");
    } finally {
      setSalvandoPlaudDireto(false);
    }
  }

  async function handleGerarComIA(textoBase?: string) {
    const fonte = (textoBase ?? textoIA).trim();
    if (!fonte) {
      setErroIA("Cole a transcrição/resumo ou suba um arquivo antes de gerar.");
      return;
    }
    setGerandoIA(true);
    setErroIA(null);
    try {
      const res = await fetch("/api/ia/gerar-prontuario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          texto: fonte,
          paciente_id: pacienteId,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail ?? "Falha ao processar com IA");
      }

      const data = await res.json();
      trocarModoRegistro("cfp");
      setDemanda(data.demanda || "");
      setIntervencao(data.intervencao || "");
      setEvolucao(data.evolucao || "");
      setEncaminhamentos(data.encaminhamentos || "");
      setModeloSelecionado("ia_plaud");
      setMostrandoForm(true);
      setMostrandoIA(false);
    } catch (err: unknown) {
      setErroIA(err instanceof Error ? err.message : "Erro de conexão com o serviço de IA.");
    } finally {
      setGerandoIA(false);
    }
  }

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    const ehLivre = modoRegistro === "livre";
    const demandaLimpa = demanda.trim();

    if (ehLivre) {
      if (!demandaLimpa) {
        alert("Escreva o registro da sessão antes de salvar.");
        return;
      }
    } else if (!demandaLimpa || !intervencao.trim() || !evolucao.trim()) {
      alert("Demanda, Intervenção e Evolução são campos obrigatórios pelo CFP.");
      return;
    }

    const dataFinal =
      dataRegistro || new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

    setSalvando(true);
    try {
      const payload = ehLivre
        ? {
            paciente_id: pacienteId,
            data_registro: dataFinal,
            demanda: demandaLimpa,
            intervencao: "",
            evolucao: "",
            encaminhamentos: null,
            notas_confidenciais: null,
          }
        : {
            paciente_id: pacienteId,
            data_registro: dataFinal,
            demanda: demandaLimpa,
            intervencao: intervencao.trim(),
            evolucao: evolucao.trim(),
            encaminhamentos: encaminhamentos || null,
            notas_confidenciais: notasConfidenciais || null,
          };

      const res = await fetch(`/api/pacientes/${pacienteId}/evolucoes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Erro ao salvar evolução");
      const { id } = await res.json();

      const nova: EvolucaoProntuario = {
        id,
        data_registro: dataFinal,
        demanda: payload.demanda,
        intervencao: payload.intervencao,
        evolucao: payload.evolucao,
        encaminhamentos: payload.encaminhamentos,
        notas_confidenciais: payload.notas_confidenciais,
        criado_em: new Date().toISOString(),
      };

      setEvolucoes([nova, ...evolucoes]);
      setExpandidoId(id);
      setMostrandoForm(false);
      limparFormulario();
    } catch {
      alert("Falha ao registrar evolução no prontuário.");
    } finally {
      setSalvando(false);
    }
  }

  useEffect(() => {
    if (!novaEvolucaoExterna) return;
    setEvolucoes((prev) =>
      prev.some((e) => e.id === novaEvolucaoExterna.id) ? prev : [novaEvolucaoExterna, ...prev]
    );
    setExpandidoId(novaEvolucaoExterna.id);
    secaoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [novaEvolucaoExterna]);

  useEffect(() => {
    if (!acaoPlaudIA?.texto) return;
    setTituloPlaud(acaoPlaudIA.titulo);
    setTextoIA(acaoPlaudIA.texto);
    setMostrandoForm(false);
    setMostrandoIA(true);
    secaoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    void handleGerarComIA(acaoPlaudIA.texto);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acaoPlaudIA?.nonce]);

  return (
    <div ref={secaoRef} className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-fg">Prontuário & Evolução Clínica (Padrão CFP)</h3>
          <p className="text-xs text-muted">
            Salve o registro direto do Plaud, estruture com IA no padrão CFP (Resolução nº 01/2009) ou use os modelos clínicos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(evolucoes.length > 0 || gravacoesPlaud.length > 0) && (
            <button
              type="button"
              disabled={gerandoResumoSigiloso}
              onClick={handleGerarResumoSigiloso}
              className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-bold text-fg shadow-sm hover:bg-accent-soft transition cursor-pointer disabled:opacity-50"
            >
              {gerandoResumoSigiloso ? (
                <Loader2 className="size-3.5 animate-spin text-accent" />
              ) : (
                <Lock className="size-3.5 text-accent" />
              )}
              Resumo Geral (Plaud + CFP)
            </button>
          )}

          {!mostrandoForm && (
            <button
              type="button"
              onClick={() => {
                setErroIA(null);
                setMostrandoIA((v) => !v);
              }}
              className="flex items-center gap-1.5 rounded-xl border border-accent/40 bg-accent/10 px-3.5 py-2 text-xs font-bold text-accent-dark shadow-sm hover:bg-accent/20 transition cursor-pointer"
            >
              <Sparkles className="size-3.5" />
              {mostrandoIA ? "Fechar Plaud / IA" : "Plaud / Gerar com IA"}
            </button>
          )}

          {!mostrandoForm && (
            <button
              type="button"
              onClick={() => {
                limparFormulario();
                setMostrandoIA(false);
                setMostrandoForm(true);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
            >
              <Plus className="size-3.5" />
              Nova Evolução
            </button>
          )}
        </div>
      </div>

      {erroResumoSigiloso && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-500">
          {erroResumoSigiloso}
        </div>
      )}

      {resumoSigiloso && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 space-y-2.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                <Lock className="size-3.5" />
                Resumo Geral Clínico (Resolução CFP nº 01/2009)
              </div>
              {metaResumoSigiloso && (
                <p className="mt-0.5 text-[11px] text-muted">
                  Síntese consolidada de {metaResumoSigiloso.evolucoes} evolução(ões) do prontuário e {metaResumoSigiloso.plaud} resumo(s) do Plaud.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setResumoSigiloso(null)}
              className="rounded-lg p-1 text-muted hover:bg-card hover:text-fg"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-fg">
            {resumoSigiloso}
          </div>
        </div>
      )}

      {/* ÁREA DE IMPORTAÇÃO PLAUD (SALVAR DIRETO OU GERAR COM IA) */}
      {mostrandoIA && !mostrandoForm && (
        <div className="rounded-2xl border border-border bg-card p-5 space-y-4 animate-aparecer shadow-md">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Mic className="size-4 text-emerald-500" />
              <h4 className="text-sm font-bold text-fg">Importar do Plaud ou Gerar Prontuário com IA</h4>
            </div>
            <button
              type="button"
              onClick={() => setMostrandoIA(false)}
              className="rounded-lg p-1 text-muted hover:bg-sidebar hover:text-fg cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>

          <p className="text-xs text-muted leading-relaxed">
            Escolha uma gravação do Plaud, suba um arquivo (<code className="font-mono">.txt</code>, <code className="font-mono">.md</code>) ou cole o texto abaixo. Você pode <strong>salvar exatamente como veio do Plaud</strong> ou pedir para a <strong>IA estruturar no padrão CFP</strong>.
          </p>

          <div className="space-y-3">
            {gravacoesPlaud.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-fg">
                  Gravações Plaud vinculadas a este paciente
                </label>
                <Select
                  value={gravacaoSelecionada}
                  onChange={selecionarGravacaoPlaud}
                  options={[
                    { value: "manual", label: "Colar texto ou subir arquivo manualmente" },
                    ...gravacoesPlaud.map((g, idx) => ({
                      value: String(g.id),
                      label: g.titulo || "Gravação Plaud",
                      badge: idx === 0 ? "Mais recente" : undefined,
                      desc: formatDataHoraBrasilia(g.gravado_em || g.recebido_em),
                    })),
                  ]}
                />
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-fg">
                  Título do registro (opcional)
                </label>
                <input
                  type="text"
                  value={tituloPlaud}
                  onChange={(e) => setTituloPlaud(e.target.value)}
                  placeholder="Ex: Sessão Plaud — Ansiedade e trabalho"
                  className="min-h-11 w-full rounded-xl border border-border bg-sidebar px-3.5 py-2 text-xs text-fg placeholder:text-muted/70 focus:border-accent-dark focus:outline-none"
                />
              </div>
              <div className="flex flex-col justify-end">
                <label className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-sidebar/60 px-3.5 py-2 text-xs font-semibold text-fg cursor-pointer hover:border-muted hover:bg-sidebar transition">
                  <UploadCloud className="size-4 text-emerald-500" />
                  <span>Subir arquivo exportado do Plaud (.txt / .md)</span>
                  <input
                    type="file"
                    accept=".txt,.md,.text"
                    onChange={handleUploadArquivo}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-fg">
                Conteúdo do Plaud / Anotações da sessão
              </label>
              <textarea
                value={textoIA}
                onChange={(e) => setTextoIA(e.target.value)}
                placeholder="Cole aqui o resumo ou transcrição do Plaud exatamente como veio..."
                rows={7}
                className="w-full rounded-xl border border-border bg-sidebar p-3.5 text-xs leading-relaxed text-fg placeholder:text-muted/70 focus:border-accent-dark focus:outline-none"
              />
            </div>

            {erroIA && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-500">
                {erroIA}
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setMostrandoIA(false)}
                className="rounded-xl border border-border px-3.5 py-2.5 text-xs font-medium text-muted hover:bg-sidebar hover:text-fg cursor-pointer"
              >
                Cancelar
              </button>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <button
                  type="button"
                  onClick={handleSalvarPlaudDireto}
                  disabled={salvandoPlaudDireto || gerandoIA || !textoIA.trim()}
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 transition cursor-pointer"
                >
                  {salvandoPlaudDireto ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      <span>Salvando...</span>
                    </>
                  ) : (
                    <>
                      <Save className="size-3.5" />
                      <span>Salvar como veio do Plaud</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleGerarComIA()}
                  disabled={gerandoIA || salvandoPlaudDireto || !textoIA.trim()}
                  className="flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-50 transition cursor-pointer"
                >
                  {gerandoIA ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      <span>Estruturando CFP com IA...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="size-3.5" />
                      <span>Gerar Prontuário CFP com IA</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Seletor de Modo: Bloco de Notas (Livre) vs Padrão CFP */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-border bg-card/70 px-4 py-3">
        <div className="inline-flex w-fit items-center rounded-xl border border-border bg-sidebar p-1">
          <button
            type="button"
            onClick={() => trocarModoRegistro("livre")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              modoRegistro === "livre"
                ? "bg-accent text-white shadow-xs"
                : "text-muted hover:text-fg"
            }`}
          >
            <NotebookPen className="size-3.5" />
            Bloco de Notas
          </button>
          <button
            type="button"
            onClick={() => trocarModoRegistro("cfp")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              modoRegistro === "cfp"
                ? "bg-accent text-white shadow-xs"
                : "text-muted hover:text-fg"
            }`}
          >
            <FileText className="size-3.5" />
            Padrão CFP (4 campos)
          </button>
        </div>

        <span className="text-[11.5px] text-muted">
          {modoRegistro === "livre"
            ? "Apenas data da sessão e texto livre sobre o atendimento."
            : "Estrutura completa com modelos prontos (Resolução CFP nº 01/2009)."}
        </span>
      </div>

      {/* Barra de Modelos Rápidos Clínicos (só no modo CFP) */}
      {modoRegistro === "cfp" && (
        <div className="rounded-2xl border border-border bg-card/60 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-fg flex items-center gap-1.5">
              <Bookmark className="size-3.5 text-accent" />
              Modelos de Evolução CFP:
            </span>
            <span className="text-[11px] text-muted">Clique para carregar a estrutura</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {TEMPLATES_CFP.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => aplicarModelo(tpl)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                  modeloSelecionado === tpl.id && mostrandoForm
                    ? "border-accent bg-accent/10 text-accent font-semibold"
                    : "border-border bg-background hover:bg-accent-soft hover:text-fg text-muted"
                }`}
              >
                <span>{tpl.nome}</span>
                {modeloSelecionado === tpl.id && mostrandoForm && <Check className="size-3 text-accent" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* FORMULÁRIO (BLOCO DE NOTAS OU CFP) */}
      {mostrandoForm && (
        <form onSubmit={handleSalvar} className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-sm animate-aparecer">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              {modoRegistro === "livre" ? (
                <NotebookPen className="size-4 text-accent" />
              ) : (
                <FileText className="size-4 text-accent" />
              )}
              <h4 className="text-sm font-bold text-fg">
                {modoRegistro === "livre" ? "Registro da Sessão (Bloco de Notas)" : "Registro de Atendimento"}
              </h4>
              {modoRegistro === "cfp" && modeloSelecionado && (
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  modeloSelecionado === "ia_plaud"
                    ? "bg-accent text-white shadow-sm"
                    : "bg-accent/10 text-accent"
                }`}>
                  {modeloSelecionado === "ia_plaud" ? "✨ Estruturado com IA (Plaud)" : "Modelo aplicado"}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={limparFormulario}
                className="flex items-center gap-1 text-[11px] text-muted hover:text-fg cursor-pointer"
                title="Limpar campos"
              >
                <RotateCcw className="size-3" />
                Limpar
              </button>
              <button
                type="button"
                onClick={() => setMostrandoForm(false)}
                className="text-xs text-muted hover:text-fg cursor-pointer ml-2"
              >
                Cancelar
              </button>
            </div>
          </div>

          {/* Data da sessão (disponível nos dois modos) */}
          <div className="max-w-[220px]">
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-fg">
              <Calendar className="size-3.5 text-accent" />
              Data da sessão *
            </label>
            <input
              type="date"
              value={dataRegistro}
              onChange={(e) => setDataRegistro(e.target.value)}
              required
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-fg focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>

          {modoRegistro === "livre" ? (
            <div>
              <label className="block text-xs font-semibold text-fg mb-1.5">
                Demanda / Anotações da sessão *
              </label>
              <textarea
                rows={8}
                value={demanda}
                onChange={(e) => setDemanda(e.target.value)}
                placeholder="Escreva livremente tudo o que foi falado e observado nesta sessão..."
                className="w-full rounded-xl border border-border bg-background p-3.5 text-[13.5px] leading-relaxed text-fg focus:outline-none focus:ring-1 focus:ring-accent"
                required
              />
            </div>
          ) : (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-fg mb-1">
                1. Demanda Principal / Queixa Trazida *
              </label>
              <textarea
                rows={2}
                value={demanda}
                onChange={(e) => setDemanda(e.target.value)}
                placeholder="Ex: Paciente compareceu à sessão relatando..."
                className="w-full rounded-xl border border-border bg-background p-3 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg mb-1">
                2. Intervenções Técnicas & Manejo Clínico *
              </label>
              <textarea
                rows={2}
                value={intervencao}
                onChange={(e) => setIntervencao(e.target.value)}
                placeholder="Ex: Escuta clínica qualificada, acolhimento psicoterapêutico..."
                className="w-full rounded-xl border border-border bg-background p-3 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg mb-1">
                3. Evolução / Resposta do Paciente *
              </label>
              <textarea
                rows={2}
                value={evolucao}
                onChange={(e) => setEvolucao(e.target.value)}
                placeholder="Ex: Paciente manteve bom engajamento no enquadre terapêutico..."
                className="w-full rounded-xl border border-border bg-background p-3 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg mb-1">
                4. Encaminhamentos & Tarefas de Casa (Opcional)
              </label>
              <input
                type="text"
                value={encaminhamentos}
                onChange={(e) => setEncaminhamentos(e.target.value)}
                placeholder="Ex: Manutenção das sessões semanais; diário de pensamentos."
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            <div className="pt-2 border-t border-border">
              <label className="block text-xs font-semibold text-muted flex items-center gap-1.5 mb-1">
                <Lock className="size-3.5 text-gold" />
                Notas Confidenciais do Terapeuta (Uso Exclusivo / Não sai no documento)
              </label>
              <textarea
                rows={2}
                value={notasConfidenciais}
                onChange={(e) => setNotasConfidenciais(e.target.value)}
                placeholder="Hipóteses diagnósticas íntimas, contratransferência..."
                className="w-full rounded-xl border border-border bg-background/50 p-3 text-xs text-muted focus:outline-none focus:ring-1 focus:ring-gold"
              />
            </div>
          </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMostrandoForm(false)}
              className="px-4 py-2 text-xs font-semibold text-muted hover:text-fg cursor-pointer"
            >
              Descartar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="flex items-center gap-2 rounded-xl bg-accent px-5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {salvando ? "Salvando..." : "Salvar no Prontuário"}
            </button>
          </div>
        </form>
      )}

      {/* Lista de Evoluções */}
      {evolucoes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <FileText className="mx-auto size-8 text-muted mb-2 opacity-50" />
          <p className="text-sm font-semibold text-fg">Nenhuma evolução registrada ainda</p>
          <p className="text-xs text-muted mt-1">
            Importe direto do <strong>Plaud</strong>, gere com <strong>IA</strong> ou clique em <strong>&quot;Nova Evolução&quot;</strong> para registrar.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {evolucoes.map((item) => {
            const expandido = expandidoId === item.id;
            const ehNotaLivre = !item.intervencao?.trim() && !item.evolucao?.trim();
            const ehPlaudOriginal = !item.intervencao?.trim() && Boolean(item.evolucao?.trim());
            const textoBruto = ehNotaLivre ? item.demanda : item.evolucao;
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm transition"
              >
                <div
                  onClick={() => setExpandidoId(expandido ? null : item.id)}
                  className="flex items-center justify-between gap-3 p-4 cursor-pointer hover:bg-accent-soft/30 transition select-none"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="shrink-0 rounded-lg bg-accent/10 px-2.5 py-1 text-xs font-bold text-accent-dark">
                      {new Date(item.data_registro + "T12:00:00").toLocaleDateString("pt-BR")}
                    </span>
                    {ehNotaLivre && (
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-md bg-sky-500/15 px-2 py-0.5 text-[10.5px] font-bold text-sky-700 dark:text-sky-300">
                        <NotebookPen className="size-3" />
                        Bloco de Notas
                      </span>
                    )}
                    {ehPlaudOriginal && (
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-400">
                        <Mic className="size-3" />
                        Plaud Original
                      </span>
                    )}
                    <span className="text-xs font-semibold text-fg truncate">
                      {item.demanda}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-muted">
                    {item.notas_confidenciais && <Lock className="size-3.5 text-gold" />}
                    {expandido ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                  </div>
                </div>

                {expandido && (
                  <div className="p-5 pt-4 border-t border-border/60 space-y-3 text-xs animate-aparecer">
                    {ehNotaLivre || ehPlaudOriginal ? (
                      <>
                        <div className="rounded-xl border border-border bg-sidebar/60 p-4 text-[13.5px] leading-relaxed text-fg whitespace-pre-wrap">
                          {textoBruto}
                        </div>

                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            disabled={gerandoIA}
                            onClick={() => {
                              setTextoIA(textoBruto);
                              handleGerarComIA(textoBruto);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-sidebar px-3.5 py-2 text-xs font-semibold text-fg hover:bg-accent-soft transition cursor-pointer disabled:opacity-50"
                          >
                            {gerandoIA ? (
                              <>
                                <Loader2 className="size-3.5 animate-spin text-accent" />
                                <span>Gerando versão CFP...</span>
                              </>
                            ) : (
                              <>
                                <Sparkles className="size-3.5 text-accent" />
                                <span>Estruturar no padrão CFP com IA</span>
                              </>
                            )}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <span className="font-bold text-fg block mb-0.5">Demanda:</span>
                          <p className="text-muted leading-relaxed whitespace-pre-wrap">{item.demanda}</p>
                        </div>

                        <div>
                          <span className="font-bold text-fg block mb-0.5">Intervenções Realizadas:</span>
                          <p className="text-muted leading-relaxed whitespace-pre-wrap">{item.intervencao}</p>
                        </div>

                        <div>
                          <span className="font-bold text-fg block mb-0.5">Evolução Clínica:</span>
                          <p className="text-muted leading-relaxed whitespace-pre-wrap">{item.evolucao}</p>
                        </div>

                        {item.encaminhamentos && (
                          <div>
                            <span className="font-bold text-fg block mb-0.5">Encaminhamentos / Tarefas:</span>
                            <p className="text-muted leading-relaxed whitespace-pre-wrap">{item.encaminhamentos}</p>
                          </div>
                        )}

                        {item.notas_confidenciais && (
                          <div className="rounded-xl bg-gold-soft/20 border border-gold/30 p-3 mt-2">
                            <span className="font-bold text-gold flex items-center gap-1.5 mb-1">
                              <Lock className="size-3.5" />
                              Notas Confidenciais do Terapeuta:
                            </span>
                            <p className="text-muted leading-relaxed whitespace-pre-wrap">{item.notas_confidenciais}</p>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
