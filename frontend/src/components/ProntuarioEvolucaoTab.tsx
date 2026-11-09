"use client";

import { useState, useRef, useEffect } from "react";
import {
  Plus,
  FileText,
  Lock,
  Sparkles,
  Check,
  ChevronDown,
  ChevronUp,
  Mic,
  Square,
  Loader2,
  RefreshCw,
} from "lucide-react";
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

  // Estados de IA e Gravação
  const [gravando, setGravando] = useState(false);
  const [tempoGravacao, setTempoGravacao] = useState(0);
  const [processandoIA, setProcessandoIA] = useState(false);
  const [relatoLivre, setRelatoLivre] = useState("");
  const recognitionRef = useRef<any>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Campos CFP
  const [demanda, setDemanda] = useState("");
  const [intervencao, setIntervencao] = useState("");
  const [evolucao, setEvolucao] = useState("");
  const [encaminhamentos, setEncaminhamentos] = useState("");
  const [notasConfidenciais, setNotasConfidenciais] = useState("");

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recognitionRef.current) recognitionRef.current.stop();
    };
  }, []);

  function iniciarGravacaoVoz() {
    // Web Speech API nativa (SpeechRecognition)
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      const texto = prompt(
        "Seu navegador não suporta ditado direto por voz. Digite ou cole suas anotações brutas para a IA estruturar:"
      );
      if (texto) processarComIA(texto);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = "pt-BR";
      recognition.continuous = true;
      recognition.interimResults = true;

      let transcricaoCompleta = "";

      recognition.onstart = () => {
        setGravando(true);
        setTempoGravacao(0);
        timerRef.current = setInterval(() => {
          setTempoGravacao((t) => t + 1);
        }, 1000);
      };

      recognition.onresult = (event: any) => {
        let textoAtual = "";
        for (let i = 0; i < event.results.length; i++) {
          textoAtual += event.results[i][0].transcript + " ";
        }
        transcricaoCompleta = textoAtual;
        setRelatoLivre(textoAtual);
      };

      recognition.onerror = () => {
        pararGravacao(transcricaoCompleta);
      };

      recognition.onend = () => {
        pararGravacao(transcricaoCompleta);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      alert("Não foi possível acessar o microfone.");
    }
  }

  function pararGravacao(textoFinal?: string) {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setGravando(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }

    const texto = textoFinal || relatoLivre;
    if (texto.trim().length > 5) {
      processarComIA(texto);
    }
  }

  async function processarComIA(textoParaProcessar: string) {
    setProcessandoIA(true);
    setMostrandoForm(true);

    try {
      const res = await fetch("/api/ia/estruturar-evolucao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ relato: textoParaProcessar }),
      });

      if (!res.ok) throw new Error("Erro na IA");
      const dados = await res.json();

      if (dados.demanda) setDemanda(dados.demanda);
      if (dados.intervencao) setIntervencao(dados.intervencao);
      if (dados.evolucao) setEvolucao(dados.evolucao);
      if (dados.encaminhamentos) setEncaminhamentos(dados.encaminhamentos);
      if (dados.notas_confidenciais) setNotasConfidenciais(dados.notas_confidenciais);
    } catch {
      alert("Não foi possível processar automaticamente com a IA. Você pode preencher manualmente.");
    } finally {
      setProcessandoIA(false);
    }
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
      // Limpar form
      setDemanda("");
      setIntervencao("");
      setEvolucao("");
      setEncaminhamentos("");
      setNotasConfidenciais("");
      setRelatoLivre("");
    } catch {
      alert("Falha ao registrar evolução no prontuário.");
    } finally {
      setSalvando(false);
    }
  }

  function formatarTempo(segundos: number) {
    const mins = Math.floor(segundos / 60);
    const segs = segundos % 60;
    return `${mins.toString().padStart(2, "0")}:${segs.toString().padStart(2, "0")}`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-fg">Prontuário & Evolução Clínica (Padrão CFP)</h3>
          <p className="text-xs text-muted">
            Estruturado conforme a Resolução CFP nº 01/2009. Fale livremente ou digite.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {gravando ? (
            <button
              type="button"
              onClick={() => pararGravacao()}
              className="flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow animate-pulse hover:bg-red-700 transition cursor-pointer"
            >
              <Square className="size-3.5 fill-white" />
              <span>Parar ({formatarTempo(tempoGravacao)})</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={processandoIA}
              onClick={iniciarGravacaoVoz}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent-dark px-4 py-2 text-xs font-bold text-white shadow hover:opacity-95 transition cursor-pointer disabled:opacity-50"
              title="Grave suas impressões da sessão por voz e a IA estrutura no padrão CFP"
            >
              <Mic className="size-4" />
              <span>Ditar com IA</span>
              <Sparkles className="size-3.5 text-gold" />
            </button>
          )}

          {!mostrandoForm && !gravando && (
            <button
              type="button"
              onClick={() => setMostrandoForm(true)}
              className="flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-fg hover:bg-accent-soft transition cursor-pointer"
            >
              <Plus className="size-3.5" />
              Digitar
            </button>
          )}
        </div>
      </div>

      {/* Caixa de Ditado / Transcrição em Andamento */}
      {gravando && (
        <div className="rounded-2xl border border-red-200 bg-red-50/40 dark:bg-red-950/20 p-4 space-y-2 animate-aparecer">
          <div className="flex items-center justify-between text-xs font-semibold text-red-700 dark:text-red-400">
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-red-600 animate-ping" />
              Gravando relato pós-sessão... Fale livremente.
            </span>
            <span className="font-mono">{formatarTempo(tempoGravacao)}</span>
          </div>
          <p className="text-xs text-fg/80 italic min-h-[30px]">
            {relatoLivre || "Aguardando sua voz..."}
          </p>
        </div>
      )}

      {/* Processamento da IA */}
      {processandoIA && (
        <div className="rounded-2xl border border-accent/30 bg-accent-soft/40 p-6 text-center space-y-2 animate-aparecer">
          <Loader2 className="size-6 text-accent animate-spin mx-auto" />
          <h4 className="text-xs font-bold text-fg">Estruturando prontuário com IA...</h4>
          <p className="text-[11px] text-muted">
            Formatando queixa, intervenções e evolução clínica no padrão técnico do CFP.
          </p>
        </div>
      )}

      {mostrandoForm && !processandoIA && (
        <form onSubmit={handleSalvar} className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-sm animate-aparecer">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h4 className="text-sm font-bold text-fg flex items-center gap-2">
              <FileText className="size-4 text-accent" />
              Registro de Atendimento
              {demanda && <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent">Preenchido com IA</span>}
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
            Clique em <strong>"Ditar com IA"</strong> ou "Digitar" para registrar a sessão nos padrões éticos do CFP.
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
