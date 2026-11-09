"use client";

import { useState } from "react";
import { Plus, FileText, Lock, Sparkles, Check, ChevronDown, ChevronUp } from "lucide-react";
import type { EvolucaoProntuario } from "@/lib/api";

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

  // Campos CFP
  const [demanda, setDemanda] = useState("");
  const [intervencao, setIntervencao] = useState("");
  const [evolucao, setEvolucao] = useState("");
  const [encaminhamentos, setEncaminhamentos] = useState("");
  const [notasConfidenciais, setNotasConfidenciais] = useState("");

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
      // Limpar form
      setDemanda("");
      setIntervencao("");
      setEvolucao("");
      setEncaminhamentos("");
      setNotasConfidenciais("");
    } catch (err) {
      alert("Falha ao registrar evolução no prontuário.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-fg">Prontuário & Evolução Clínica (Padrão CFP)</h3>
          <p className="text-xs text-muted">
            Estruturado conforme a Resolução CFP nº 01/2009 para guarda e sigilo profissional.
          </p>
        </div>
        {!mostrandoForm && (
          <button
            type="button"
            onClick={() => setMostrandoForm(true)}
            className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-90 transition cursor-pointer"
          >
            <Plus className="size-4" />
            Nova Evolução
          </button>
        )}
      </div>

      {mostrandoForm && (
        <form onSubmit={handleSalvar} className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-sm animate-aparecer">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h4 className="text-sm font-bold text-fg flex items-center gap-2">
              <FileText className="size-4 text-accent" />
              Registro de Atendimento
            </h4>
            <button
              type="button"
              onClick={() => setMostrandoForm(false)}
              className="text-xs text-muted hover:text-fg"
            >
              Cancelar
            </button>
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
                placeholder="Ex: Paciente relata aumento de sintomas ansiosos e insônia após cobrança no trabalho..."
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
                placeholder="Ex: Reestruturação cognitiva de pensamentos catastróficos, técnica de respiração diafragmática..."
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
                placeholder="Ex: Paciente demonstrou boa adesão, compreendeu a correlação entre pensamento e sintoma físico..."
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
                placeholder="Ex: Registro diário de pensamentos; retorno médico psiquiátrico agendado."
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
                placeholder="Hipóteses diagnósticas íntimas, contratransferência ou notas reservadas..."
                className="w-full rounded-xl border border-border bg-background/50 p-3 text-xs text-muted focus:outline-none focus:ring-1 focus:ring-gold"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMostrandoForm(false)}
              className="px-4 py-2 text-xs font-semibold text-muted hover:text-fg"
            >
              Descartar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="flex items-center gap-2 rounded-xl bg-accent px-5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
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
            Clique em "Nova Evolução" para registrar o atendimento nos padrões éticos do CFP.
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
                    {item.notas_confidenciais && <Lock className="size-3.5 text-gold"  />}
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
