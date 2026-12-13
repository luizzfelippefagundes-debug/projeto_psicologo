"use client";

import { useState, useEffect } from "react";
import { Sparkles, Copy, Check, Printer, FileText, Bookmark, RefreshCw, Wand2 } from "lucide-react";
import type { PlaudGravacaoPaciente } from "@/lib/api";
import { formatDataHoraBrasilia } from "@/lib/format";
import { Select } from "@/components/Select";

const MODELO_PADRAO_CFP = `1. IDENTIFICAÇÃO
Nome do(a) Paciente: {NOME_PACIENTE}
Finalidade: Acompanhamento e Avaliação Psicológica Clínica
Autora: Psicóloga Clínica Responsável

2. DESCRIÇÃO DA DEMANDA
Relato dos motivos da procura pelo atendimento psicológico, queixas principais e histórico clínico apresentado pelo(a) paciente.

3. PROCEDIMENTO
Metodologia, recursos técnicos, abordagem psicoterapêutica e frequência das sessões clínicas realizadas.

4. ANÁLISE COMPREENSIVA
Desenvolvimento clínico, manejo das queixas, resposta às intervenções terapêuticas e recursos emocionais/cognitivos observados durante os atendimentos.

5. CONCLUSÃO E ENCAMINHAMENTOS
Síntese diagnóstica/evolutiva, considerações finais sobre o processo e orientações para a continuidade do acompanhamento.`;

const STORAGE_KEY_MODELO = "noroeste_modelo_laudo_custom";

export function ModeloDeLaudoTab({
  pacienteId,
  pacienteNome,
  gravacoesPlaud = [],
}: {
  pacienteId: number;
  pacienteNome: string;
  gravacoesPlaud?: PlaudGravacaoPaciente[];
}) {
  const [modeloLaudo, setModeloLaudo] = useState(MODELO_PADRAO_CFP);
  const [textoOrigem, setTextoOrigem] = useState("");
  const [gravacaoSelecionada, setGravacaoSelecionada] = useState<number | "manual">("manual");
  const [laudoGerado, setLaudoGerado] = useState("");
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [salvandoEmDocumentos, setSalvandoEmDocumentos] = useState(false);
  const [salvoSucesso, setSalvoSucesso] = useState(false);
  const [modeloSalvoFeedback, setModeloSalvoFeedback] = useState(false);

  // Carrega modelo salvo no localStorage se existir
  useEffect(() => {
    try {
      const salvo = localStorage.getItem(STORAGE_KEY_MODELO);
      if (salvo && salvo.trim()) {
        setModeloLaudo(salvo);
      }
    } catch {
      // Ignora erro de acesso a storage
    }
  }, []);

  // Ao carregar, se houver gravações do Plaud, já pré-seleciona a mais recente
  useEffect(() => {
    if (gravacoesPlaud.length > 0 && !textoOrigem) {
      const maisRecente = gravacoesPlaud[0];
      setGravacaoSelecionada(maisRecente.id);
      setTextoOrigem(maisRecente.resumo || maisRecente.texto_curto || maisRecente.transcricao || "");
    }
  }, [gravacoesPlaud]);

  function selecionarGravacao(idStr: string) {
    if (idStr === "manual") {
      setGravacaoSelecionada("manual");
      return;
    }
    const id = Number(idStr);
    setGravacaoSelecionada(id);
    const grav = gravacoesPlaud.find((g) => g.id === id);
    if (grav) {
      setTextoOrigem(grav.resumo || grav.texto_curto || grav.transcricao || "");
    }
  }

  function salvarModeloComoPadrao() {
    try {
      localStorage.setItem(STORAGE_KEY_MODELO, modeloLaudo);
      setModeloSalvoFeedback(true);
      setTimeout(() => setModeloSalvoFeedback(false), 2500);
    } catch {
      alert("Não foi possível salvar as preferências locais.");
    }
  }

  function restaurarModeloPadrao() {
    setModeloLaudo(MODELO_PADRAO_CFP);
    try {
      localStorage.removeItem(STORAGE_KEY_MODELO);
    } catch {}
  }

  async function handleEnquadrarComIA() {
    if (!textoOrigem.trim()) {
      setErro("Insira ou selecione o resumo ou transcrição clínica da sessão para enquadrar.");
      return;
    }
    if (!modeloLaudo.trim()) {
      setErro("Defina o modelo de laudo desejado.");
      return;
    }

    setErro(null);
    setProcessando(true);
    setSalvoSucesso(false);

    try {
      const res = await fetch("/api/ia/gerar-laudo-modelo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          paciente_id: pacienteId,
          texto: textoOrigem,
          modelo_laudo: modeloLaudo,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Erro ao processar laudo com a IA.");
      }

      const { laudo_gerado } = await res.json();
      setLaudoGerado(laudo_gerado);
    } catch (err: any) {
      setErro(err.message || "Erro inesperado ao gerar laudo com IA.");
    } finally {
      setProcessando(false);
    }
  }

  async function handleCopiar() {
    if (!laudoGerado) return;
    await navigator.clipboard.writeText(laudoGerado);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  async function handleSalvarEmDocumentos() {
    if (!laudoGerado) return;
    setSalvandoEmDocumentos(true);
    try {
      const res = await fetch(`/api/pacientes/${pacienteId}/documentos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          tipo: "relatorio_psicologico",
          titulo: `Laudo Psicológico - ${new Date().toLocaleDateString("pt-BR")}`,
          conteudo_texto: laudoGerado,
          data_emissao: new Date().toISOString().split("T")[0],
        }),
      });

      if (!res.ok) throw new Error("Erro ao salvar documento");
      setSalvoSucesso(true);
    } catch {
      alert("Não foi possível arquivar o documento automaticamente.");
    } finally {
      setSalvandoEmDocumentos(false);
    }
  }

  function handleImprimir() {
    const janela = window.open("", "_blank");
    if (!janela) return;
    janela.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Laudo Psicológico - ${pacienteNome}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #111; line-height: 1.6; }
            h1 { font-size: 18px; text-transform: uppercase; border-bottom: 2px solid #333; padding-bottom: 8px; margin-bottom: 20px; text-align: center; }
            pre { white-space: pre-wrap; font-family: inherit; font-size: 14px; }
            .rodape { margin-top: 50px; text-align: center; font-size: 13px; color: #555; }
          </style>
        </head>
        <body>
          <h1>Laudo / Relatório Psicológico</h1>
          <pre>${laudoGerado}</pre>
          <div class="rodape">
            <p>________________________________________________</p>
            <p>Psicóloga Responsável</p>
          </div>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    janela.document.close();
  }

  return (
    <div className="space-y-6">
      {/* Banner Explicativo */}
      <div className="rounded-2xl border border-accent/20 bg-gradient-to-r from-accent/5 via-card to-accent/10 p-5 shadow-sm sm:p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-sm">
            <Wand2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold sm:text-lg">Modelo de Laudo Inteligente (CFP)</h2>
            <p className="mt-1 text-[13.5px] text-muted leading-relaxed">
              Enquadre automaticamente o <strong>resumo ou transcrição da sessão (Plaud Note)</strong> no seu modelo padrão de laudo psicológico. A IA distribui as informações de forma ética, técnica e precisa entre as seções exigidas.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Painel Esquerdo: Modelo de Laudo Personalizado */}
        <div className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h3 className="text-sm font-bold">1. Seu Modelo de Laudo</h3>
              <p className="text-[12px] text-muted">Defina a estrutura de tópicos que o laudo deve seguir</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={salvarModeloComoPadrao}
                className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11.5px] font-bold text-fg hover:border-accent hover:text-accent transition-colors"
                title="Salvar este modelo como seu padrão no navegador"
              >
                <Bookmark className="h-3.5 w-3.5" />
                {modeloSalvoFeedback ? "Salvo!" : "Salvar Padrão"}
              </button>
              <button
                type="button"
                onClick={restaurarModeloPadrao}
                className="rounded-lg border border-border bg-card p-1.5 text-muted hover:text-fg transition-colors"
                title="Restaurar padrão CFP 06/2019"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-3 flex-1">
            <textarea
              value={modeloLaudo}
              onChange={(e) => setModeloLaudo(e.target.value)}
              rows={14}
              placeholder="Digite ou cole aqui o seu modelo de laudo..."
              className="w-full resize-y rounded-xl border border-border bg-[var(--color-accent-soft)] p-3 text-[13px] font-mono leading-relaxed outline-none focus:border-accent"
            />
          </div>
          <p className="mt-2 text-[11.5px] text-muted">
            Dica: A IA substituirá campos como <code className="rounded bg-black/5 px-1 py-0.5">{"{NOME_PACIENTE}"}</code> pelo nome oficial de {pacienteNome}.
          </p>
        </div>

        {/* Painel Direito: Conteúdo da Sessão / Plaud */}
        <div className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="border-b border-border pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">2. Conteúdo da Sessão / Plaud</h3>
                <p className="text-[12px] text-muted">Selecione uma gravação do Plaud ou digite o resumo clínico</p>
              </div>
            </div>

            {gravacoesPlaud.length > 0 && (
              <div className="mt-3">
                <label className="text-[11.5px] font-bold uppercase tracking-wider text-muted">
                  Gravações Plaud do Paciente
                </label>
                <div className="mt-1">
                  <Select
                    value={String(gravacaoSelecionada)}
                    onChange={selecionarGravacao}
                    options={[
                      ...gravacoesPlaud.map((g, idx) => ({
                        value: String(g.id),
                        label: g.titulo || "Gravação Plaud",
                        badge: idx === 0 ? "Mais recente" : undefined,
                        desc: formatDataHoraBrasilia(g.gravado_em || g.recebido_em),
                      })),
                      { value: "manual", label: "Digitar / Colar texto livremente" },
                    ]}
                    className="flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-left text-[13px] font-medium text-fg outline-none transition-all duration-150 hover:border-muted/60 focus:border-accent-dark focus:ring-2 focus:ring-accent/20"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="mt-3 flex-1">
            <textarea
              value={textoOrigem}
              onChange={(e) => {
                setTextoOrigem(e.target.value);
                setGravacaoSelecionada("manual");
              }}
              rows={11}
              placeholder="Cole o resumo da gravação do Plaud, anotações da consulta ou evolução clínica da sessão..."
              className="w-full resize-y rounded-xl border border-border bg-[var(--color-accent-soft)] p-3 text-[13px] leading-relaxed outline-none focus:border-accent placeholder:text-muted"
            />
          </div>

          {erro && (
            <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-2.5 text-[12.5px] text-red-600 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400">
              {erro}
            </div>
          )}

          <div className="mt-4">
            <button
              type="button"
              onClick={handleEnquadrarComIA}
              disabled={processando || !textoOrigem.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-[13.5px] font-bold text-white shadow-sm transition-all hover:bg-accent-dark disabled:opacity-60"
            >
              {processando ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Enquadrando informações no seu modelo com IA...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  ✨ Enquadrar no Modelo de Laudo com IA
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Painel Inferior: Resultado do Laudo Enquadrado */}
      {laudoGerado && (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent-soft text-accent-dark text-[12px] font-bold">
                  ✓
                </span>
                <h3 className="text-base font-extrabold">Laudo Redigido Conforme Seu Modelo</h3>
              </div>
              <p className="mt-0.5 text-[12.5px] text-muted">
                Você pode revisar, editar livremente o texto abaixo, copiar ou salvar diretamente no prontuário.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopiar}
                className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-[12.5px] font-bold text-fg hover:border-accent hover:text-accent transition-colors"
              >
                {copiado ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                {copiado ? "Copiado!" : "Copiar Texto"}
              </button>

              <button
                type="button"
                onClick={handleImprimir}
                className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-[12.5px] font-bold text-fg hover:border-accent hover:text-accent transition-colors"
              >
                <Printer className="h-4 w-4" />
                Imprimir / PDF
              </button>

              <button
                type="button"
                onClick={handleSalvarEmDocumentos}
                disabled={salvandoEmDocumentos || salvoSucesso}
                className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-[12.5px] font-bold text-white transition-colors hover:bg-accent-dark disabled:opacity-70"
              >
                <FileText className="h-4 w-4" />
                {salvoSucesso ? "Salvo em Documentos!" : salvandoEmDocumentos ? "Salvando..." : "Arquivar em Documentos"}
              </button>
            </div>
          </div>

          <div className="mt-4">
            <textarea
              value={laudoGerado}
              onChange={(e) => setLaudoGerado(e.target.value)}
              rows={18}
              className="w-full resize-y rounded-xl border border-border bg-[var(--color-accent-soft)] p-4 text-[13.5px] leading-relaxed font-sans outline-none focus:border-accent"
            />
          </div>
          <p className="mt-2 text-[12px] text-muted">
            Este documento está redigido em conformidade com as diretrizes do Conselho Federal de Psicologia (CFP).
          </p>
        </div>
      )}
    </div>
  );
}
