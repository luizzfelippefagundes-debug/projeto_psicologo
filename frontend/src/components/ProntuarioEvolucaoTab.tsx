"use client";

import { useState } from "react";
import {
  Plus,
  FileText,
  Lock,
  ChevronDown,
  ChevronUp,
  Bookmark,
  Check,
  RotateCcw,
} from "lucide-react";
import type { EvolucaoProntuario } from "@/lib/api";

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
}: {
  pacienteId: number;
  evolucoesIniciais: EvolucaoProntuario[];
}) {
  const [evolucoes, setEvolucoes] = useState<EvolucaoProntuario[]>(evolucoesIniciais);
  const [mostrandoForm, setMostrandoForm] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [expandidoId, setExpandidoId] = useState<number | null>(evolucoesIniciais[0]?.id ?? null);
  const [modeloSelecionado, setModeloSelecionado] = useState<string | null>(null);

  // Campos Oficiais CFP
  const [demanda, setDemanda] = useState("");
  const [intervencao, setIntervencao] = useState("");
  const [evolucao, setEvolucao] = useState("");
  const [encaminhamentos, setEncaminhamentos] = useState("");
  const [notasConfidenciais, setNotasConfidenciais] = useState("");

  function aplicarModelo(tpl: TemplateCFP) {
    setDemanda(tpl.demanda);
    setIntervencao(tpl.intervencao);
    setEvolucao(tpl.evolucao);
    setEncaminhamentos(tpl.encaminhamentos);
    setModeloSelecionado(tpl.id);
    setMostrandoForm(true);
  }

  function limparFormulario() {
    setDemanda("");
    setIntervencao("");
    setEvolucao("");
    setEncaminhamentos("");
    setNotasConfidenciais("");
    setModeloSelecionado(null);
  }

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    if (!demanda || !intervencao || !evolucao) {
      alert("Demanda, Intervenção e Evolução são campos obrigatórios pelo CFP.");
      return;
    }

    setSalvando(true);
    try {
      const res = await fetch(`/api/pacientes/${pacienteId}/evolucoes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paciente_id: pacienteId,
          demanda,
          intervencao,
          evolucao,
          encaminhamentos: encaminhamentos || null,
          notas_confidenciais: notasConfidenciais || null,
        }),
      });

      if (!res.ok) throw new Error("Erro ao salvar evolução");
      const { id } = await res.json();

      const nova: EvolucaoProntuario = {
        id,
        data_registro: new Date().toISOString().split("T")[0],
        demanda,
        intervencao,
        evolucao,
        encaminhamentos,
        notas_confidenciais: notasConfidenciais,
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

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-fg">Prontuário & Evolução Clínica (Padrão CFP)</h3>
          <p className="text-xs text-muted">
            Estruturado conforme a Resolução CFP nº 01/2009. Preenchimento rápido e seguro com modelos clínicos.
          </p>
        </div>

        {!mostrandoForm && (
          <button
            type="button"
            onClick={() => {
              limparFormulario();
              setMostrandoForm(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
          >
            <Plus className="size-3.5" />
            Nova Evolução
          </button>
        )}
      </div>

      {/* Barra de Modelos Rápidos Clínicos */}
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

      {/* FORMULÁRIO CFP */}
      {mostrandoForm && (
        <form onSubmit={handleSalvar} className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-sm animate-aparecer">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <FileText className="size-4 text-accent" />
              <h4 className="text-sm font-bold text-fg">Registro de Atendimento</h4>
              {modeloSelecionado && (
                <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent">
                  Modelo aplicado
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
            Escolha um dos <strong>Modelos Rápidos</strong> acima ou clique em <strong>"Nova Evolução"</strong> para registrar.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {evolucoes.map((item) => {
            const expandido = expandidoId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm transition"
              >
                <div
                  onClick={() => setExpandidoId(expandido ? null : item.id)}
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-accent-soft/30 transition select-none"
                >
                  <div className="flex items-center gap-3">
                    <span className="rounded-lg bg-accent/10 px-2.5 py-1 text-xs font-bold text-accent">
                      {new Date(item.data_registro + "T12:00:00").toLocaleDateString("pt-BR")}
                    </span>
                    <span className="text-xs font-semibold text-fg truncate max-w-md">
                      {item.demanda}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-muted">
                    {item.notas_confidenciais && <Lock className="size-3.5 text-gold" />}
                    {expandido ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                  </div>
                </div>

                {expandido && (
                  <div className="p-5 pt-0 border-t border-border/60 space-y-3 text-xs animate-aparecer">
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