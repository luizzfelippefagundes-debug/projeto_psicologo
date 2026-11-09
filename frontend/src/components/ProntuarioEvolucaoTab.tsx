"use client";

import { useState, useRef, useEffect } from "react";
import {
  Plus,
  FileText,
  Lock,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Mic,
  Square,
  Loader2,
  X,
  Volume2,
  CheckCircle,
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

  // Modal de IA (Gravação de Áudio Real ou Texto)
  const [modalIAAberto, setModalIAAberto] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [tempoGravacao, setTempoGravacao] = useState(0);
  const [processandoIA, setProcessandoIA] = useState(false);
  const [relatoLivre, setRelatoLivre] = useState("");
  const [audioGravadoBlob, setAudioGravadoBlob] = useState<Blob | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Campos Oficiais CFP
  const [demanda, setDemanda] = useState("");
  const [intervencao, setIntervencao] = useState("");
  const [evolucao, setEvolucao] = useState("");
  const [encaminhamentos, setEncaminhamentos] = useState("");
  const [notasConfidenciais, setNotasConfidenciais] = useState("");

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  async function iniciarGravacao() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      audioChunksRef.current = [];
      setAudioGravadoBlob(null);

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        setAudioGravadoBlob(audioBlob);
      };

      mediaRecorder.start(200);
      mediaRecorderRef.current = mediaRecorder;
      setGravando(true);
      setTempoGravacao(0);

      timerRef.current = setInterval(() => {
        setTempoGravacao((t) => t + 1);
      }, 1000);
    } catch (err) {
      alert("Permissão de microfone não concedida ou dispositivo não encontrado. Você pode digitar ou colar o relato na caixa de texto.");
    }
  }

  function pararGravacao() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setGravando(false);

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach((track) => track.stop());
      mediaRecorderRef.current = null;
    }
  }

  async function processarComIA() {
    // 1. Se tem áudio gravado, envia o arquivo de áudio direto
    if (audioGravadoBlob && audioGravadoBlob.size > 500) {
      setProcessandoIA(true);
      try {
        const formData = new FormData();
        formData.append("audio", audioGravadoBlob, "gravacao.webm");

        const res = await fetch("/api/ia/transcrever-audio", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) throw new Error("Erro no processamento de áudio");
        const dados = await res.json();
        aplicarDadosNoFormulario(dados);
        return;
      } catch (e) {
        console.error("Falha ao enviar áudio", e);
      } finally {
        setProcessandoIA(false);
      }
    }

    // 2. Se tem texto digitado
    const textoParaEnviar = relatoLivre.trim();
    if (!textoParaEnviar) {
      alert("Por favor, grave sua voz no microfone ou digite o relato da consulta na caixa.");
      return;
    }

    setProcessandoIA(true);
    try {
      const res = await fetch("/api/ia/estruturar-evolucao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ relato: textoParaEnviar }),
      });

      if (!res.ok) throw new Error("Erro na IA");
      const dados = await res.json();
      aplicarDadosNoFormulario(dados);
    } catch {
      alert("Falha ao estruturar com a IA. Você pode preencher os campos diretamente.");
    } finally {
      setProcessandoIA(false);
    }
  }

  function aplicarDadosNoFormulario(dados: any) {
    if (dados.demanda) setDemanda(dados.demanda);
    if (dados.intervencao) setIntervencao(dados.intervencao);
    if (dados.evolucao) setEvolucao(dados.evolucao);
    if (dados.encaminhamentos) setEncaminhamentos(dados.encaminhamentos);
    if (dados.notas_confidenciais) setNotasConfidenciais(dados.notas_confidenciais);

    setModalIAAberto(false);
    setAudioGravadoBlob(null);
    setRelatoLivre("");
    setMostrandoForm(true);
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
      setDemanda("");
      setIntervencao("");
      setEvolucao("");
      setEncaminhamentos("");
      setNotasConfidenciais("");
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
          <button
            type="button"
            onClick={() => setModalIAAberto(true)}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent-dark px-4 py-2 text-xs font-bold text-white shadow hover:opacity-95 transition cursor-pointer"
            title="Ditar por voz ou colar notas brutas para a IA estruturar no padrão CFP"
          >
            <Mic className="size-4" />
            <span>Ditar com IA</span>
            <Sparkles className="size-3.5 text-gold" />
          </button>

          {!mostrandoForm && (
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

      {/* MODAL INTELIGENTE DE IA */}
      {modalIAAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-aparecer">
          <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <div className="grid size-8 place-items-center rounded-xl bg-accent/10 text-accent">
                  <Sparkles className="size-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-fg">Assistente de Prontuário CFP</h4>
                  <p className="text-[11px] text-muted">Grave seu áudio ou digite o resumo da sessão</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  pararGravacao();
                  setModalIAAberto(false);
                }}
                className="rounded-full p-1 text-muted hover:bg-accent-soft hover:text-fg"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Gravação de Áudio via Microfone */}
            <div className="rounded-2xl border border-border bg-background/50 p-5 text-center space-y-3">
              {gravando ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-center gap-2 text-xs font-bold text-red-600 animate-pulse">
                    <span className="size-3 rounded-full bg-red-600 animate-ping" />
                    Gravando seu microfone... ({formatarTempo(tempoGravacao)})
                  </div>
                  <button
                    type="button"
                    onClick={pararGravacao}
                    className="mx-auto flex items-center gap-2 rounded-full bg-red-600 px-6 py-2.5 text-xs font-bold text-white shadow hover:bg-red-700 transition cursor-pointer"
                  >
                    <Square className="size-3.5 fill-white" />
                    Concluir Gravação
                  </button>
                </div>
              ) : audioGravadoBlob ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-center gap-2 text-xs font-bold text-green-600">
                    <CheckCircle className="size-4" />
                    Áudio gravado com sucesso ({formatarTempo(tempoGravacao)})
                  </div>
                  <div className="flex justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={iniciarGravacao}
                      className="text-xs text-muted hover:text-fg underline cursor-pointer"
                    >
                      Gravar novamente
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={iniciarGravacao}
                    className="mx-auto flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-bold text-white shadow hover:opacity-90 transition cursor-pointer"
                  >
                    <Mic className="size-4" />
                    Iniciar Gravação no Microfone
                  </button>
                  <p className="text-[11px] text-muted">
                    Fale em 1 minuto o que aconteceu no atendimento (queixa, técnicas, evolução...)
                  </p>
                </div>
              )}
            </div>

            {/* Ou digite / cole notas */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-fg">
                  Ou digite/cole suas anotações soltas:
                </label>
                {audioGravadoBlob && (
                  <span className="text-[10px] text-green-600 font-semibold">
                    (Áudio pronto para envio)
                  </span>
                )}
              </div>
              <textarea
                rows={3}
                value={relatoLivre}
                onChange={(e) => setRelatoLivre(e.target.value)}
                placeholder="Exemplo: Mariana veio queixando-se de ansiedade no trabalho e pensamentos catastróficos. Fizemos reestruturação cognitiva e respiração guiada. Ela se acalmou e combinamos diário de pensamentos para a próxima semana..."
                className="w-full rounded-xl border border-border bg-background p-3 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            {/* Ações */}
            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-muted flex items-center gap-1">
                <Volume2 className="size-3.5 text-accent" />
                Estrutura automática padrão CFP
              </span>
              <button
                type="button"
                disabled={processandoIA || (!audioGravadoBlob && !relatoLivre.trim())}
                onClick={processarComIA}
                className="flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-xs font-bold text-white shadow hover:opacity-90 transition cursor-pointer disabled:opacity-50"
              >
                {processandoIA ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Estruturando Prontuário...
                  </>
                ) : (
                  <>
                    <Sparkles className="size-3.5 text-gold" />
                    Gerar Prontuário CFP
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {mostrandoForm && (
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
              className="text-xs text-muted hover:text-fg cursor-pointer"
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
                placeholder="Ex: Paciente relata aumento de sintomas ansiosos e insônia..."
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
                placeholder="Ex: Reestruturação cognitiva de pensamentos disfuncionais..."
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
                placeholder="Ex: Paciente demonstrou compreensão da técnica..."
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
                placeholder="Ex: Registro diário de pensamentos; retorno regular agendado."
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
