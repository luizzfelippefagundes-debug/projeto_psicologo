"use client";

import { useState } from "react";
import { Plus, Award, Printer, Check, Copy, ShieldCheck, FileText, Calendar, Clock } from "lucide-react";
import type { DocumentoPsicologico } from "@/lib/api";

const TIPOS = [
  { id: "declaracao_comparecimento", label: "Declaração de Comparecimento (Trabalho/Escola)" },
  { id: "atestado_psicologico", label: "Atestado Psicológico (Afastamento/Saúde Mental)" },
  { id: "relatorio_psicologico", label: "Relatório Psicológico (Norma CFP 06/2019)" },
  { id: "encaminhamento", label: "Encaminhamento Clínico (Psiquiatria/Médico)" },
] as const;

function obterTextoPadrao(tipo: string, pacienteNome: string, dataStr: string) {
  if (tipo === "declaracao_comparecimento") {
    return `Declaro para os devidos fins de comprovação de presença que o(a) paciente ${pacienteNome} compareceu à sessão de atendimento psicológico clínico individual no dia ${dataStr}, com duração regulamentar de 50 minutos.\n\nDocumento emitido a pedido do(a) interessado(a) para fins de justificativa de ausência, resguardado o sigilo diagnóstico em estrita consonância com o Código de Ética Profissional do Psicólogo e a Resolução CFP nº 06/2019.`;
  }
  if (tipo === "atestado_psicologico") {
    return `Atesto para os devidos fins que o(a) paciente ${pacienteNome} encontra-se sob acompanhamento psicológico clínico regular nesta data, apresentando condições clínicas que justificam o seu afastamento temporário de suas atividades habituais pelo período de ___ dias a contar de ${dataStr}.\n\nEste documento tem caráter sigiloso e foi emitido em conformidade com as diretrizes da Resolução CFP nº 06/2019 do Conselho Federal de Psicologia.`;
  }
  if (tipo === "relatorio_psicologico") {
    return `1. IDENTIFICAÇÃO\nNome: ${pacienteNome}\nFinalidade: Comprovação e acompanhamento do processo terapêutico\nAutor: Psicólogo(a) Clínico Responsável\n\n2. DESCRIÇÃO DA DEMANDA\nO(A) paciente compareceu aos atendimentos com queixa inicial relacionada a...\n\n3. PROCEDIMENTO\nForam realizadas sessões clínicas individuais com frequência semanal, fundamentadas em escuta qualificada e intervenções psicoterapêuticas.\n\n4. ANÁLISE\nDurante as sessões, observou-se evolução do quadro terapêutico, demonstrando recursos de enfrentamento e adesão ao manejo clínico.\n\n5. CONCLUSÃO\nCom base no acompanhamento realizado, orienta-se a continuidade do processo psicoterapêutico para consolidação dos ganhos clínicos.`;
  }
  return `Ao(À) Colega Profissional de Saúde / Médico(a) Assistente,\n\nEncaminho para avaliação clínica e acompanhamento multidisciplinar o(a) paciente ${pacienteNome}, que se encontra em atendimento psicológico clínico neste consultório.\n\nMotivo do Encaminhamento:\nNo curso do acompanhamento clínico, identificou-se necessidade de avaliação médica complementar devido a queixas e sintomas de...\n\nColoco-me à inteira disposição para contato e discussão conjunta do caso, visando a melhor assistência integrada ao paciente.\n\nAtenciosamente,`;
}

function obterTituloPadrao(tipo: string) {
  if (tipo === "declaracao_comparecimento") return "Declaração de Comparecimento";
  if (tipo === "atestado_psicologico") return "Atestado Psicológico";
  if (tipo === "relatorio_psicologico") return "Relatório Psicológico";
  return "Encaminhamento Clínico";
}

export function DocumentosTab({
  pacienteId,
  pacienteNome,
  documentosIniciais,
}: {
  pacienteId: number;
  pacienteNome: string;
  documentosIniciais: DocumentoPsicologico[];
}) {
  const [documentos, setDocumentos] = useState<DocumentoPsicologico[]>(documentosIniciais);
  const [mostrandoForm, setMostrandoForm] = useState(false);
  const hoje = new Date();
  const dataHojeStr = `${String(hoje.getDate()).padStart(2, "0")}/${String(hoje.getMonth() + 1).padStart(2, "0")}/${hoje.getFullYear()}`;
  const dataHojeISO = hoje.toISOString().split("T")[0];

  const [tipo, setTipo] = useState<string>("declaracao_comparecimento");
  const [titulo, setTitulo] = useState(obterTituloPadrao("declaracao_comparecimento"));
  const [dataEmissao, setDataEmissao] = useState(dataHojeISO);
  const [conteudo, setConteudo] = useState(obterTextoPadrao("declaracao_comparecimento", pacienteNome, dataHojeStr));
  const [salvando, setSalvando] = useState(false);
  const [copiadoId, setCopiadoId] = useState<number | null>(null);

  function trocarTipo(novoTipo: string) {
    setTipo(novoTipo);
    setTitulo(obterTituloPadrao(novoTipo));
    setConteudo(obterTextoPadrao(novoTipo, pacienteNome, dataHojeStr));
  }

  async function handleEmitir(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      const res = await fetch(`/api/pacientes/${pacienteId}/documentos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo,
          titulo,
          conteudo_texto: conteudo,
          data_emissao: dataEmissao,
        }),
      });

      if (!res.ok) throw new Error("Erro ao emitir");
      const { id, token_validacao } = await res.json();

      const novo: DocumentoPsicologico = {
        id,
        tipo: tipo as any,
        titulo,
        conteudo_texto: conteudo,
        data_emissao: dataEmissao,
        token_validacao,
        criado_em: new Date().toISOString(),
      };

      setDocumentos([novo, ...documentos]);
      setMostrandoForm(false);
    } catch {
      alert("Falha ao emitir documento.");
    } finally {
      setSalvando(false);
    }
  }

  function copiarLinkValidacao(token: string, id: number) {
    const url = `${window.location.origin}/validar/${token}`;
    navigator.clipboard.writeText(url);
    setCopiadoId(id);
    setTimeout(() => setCopiadoId(null), 2500);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-fg">Documentos Oficiais & Atestados</h3>
          <p className="text-xs text-muted">
            Emita declarações, atestados e relatórios em PDF timbrado com validação digital (Resolução CFP nº 06/2019).
          </p>
        </div>
        {!mostrandoForm && (
          <button
            type="button"
            onClick={() => setMostrandoForm(true)}
            className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-90 transition cursor-pointer"
          >
            <Plus className="size-4" />
            Novo Documento Oficial
          </button>
        )}
      </div>

      {mostrandoForm && (
        <form onSubmit={handleEmitir} className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-sm animate-aparecer">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h4 className="text-sm font-bold text-fg flex items-center gap-2">
              <Award className="size-4 text-accent" />
              Emitir Novo Documento Clínico
            </h4>
            <button type="button" onClick={() => setMostrandoForm(false)} className="text-xs text-muted hover:text-fg">
              Cancelar
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-fg mb-1">Tipo de Documento</label>
              <select
                value={tipo}
                onChange={(e) => trocarTipo(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
              >
                {TIPOS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-fg mb-1">Título Oficial</label>
              <input
                type="text"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
                required
              />
            </div>

            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-fg mb-1">Data de Emissão</label>
              <input
                type="date"
                value={dataEmissao}
                onChange={(e) => setDataEmissao(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
                required
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-fg">Texto do Documento (Editável)</label>
              <button
                type="button"
                onClick={() => setConteudo(obterTextoPadrao(tipo, pacienteNome, dataHojeStr))}
                className="text-[11px] text-accent hover:underline"
              >
                Restaurar Modelo CFP
              </button>
            </div>
            <textarea
              rows={8}
              value={conteudo}
              onChange={(e) => setConteudo(e.target.value)}
              className="w-full rounded-xl border border-border bg-background p-3 text-xs text-fg font-sans leading-relaxed focus:outline-none focus:ring-1 focus:ring-accent"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={() => setMostrandoForm(false)}
              className="px-4 py-2 text-xs font-semibold text-muted hover:text-fg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="flex items-center gap-2 rounded-xl bg-accent px-5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
            >
              {salvando ? "Emitindo..." : "Emitir Documento Timbrado"}
            </button>
          </div>
        </form>
      )}

      {documentos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <Award className="mx-auto size-8 text-muted mb-2 opacity-50" />
          <p className="text-sm font-semibold text-fg">Nenhum documento emitido para este paciente</p>
          <p className="text-xs text-muted mt-1">
            Clique em "Novo Documento Oficial" para gerar declarações, atestados ou relatórios em PDF.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {documentos.map((doc) => (
            <div
              key={doc.id}
              className="rounded-2xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm hover:border-accent/40 transition"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-accent/10 px-2.5 py-0.5 text-[11px] font-bold text-accent">
                    {new Date(doc.data_emissao + "T12:00:00").toLocaleDateString("pt-BR")}
                  </span>
                  <h4 className="text-xs font-bold text-fg">{doc.titulo}</h4>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-muted">
                  <ShieldCheck className="size-3.5 text-accent" />
                  <span>Código de Autenticação: <span className="font-mono text-fg">{doc.token_validacao.slice(0, 10)}...</span></span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => copiarLinkValidacao(doc.token_validacao, doc.id)}
                  className="flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-fg hover:bg-sidebar transition cursor-pointer"
                  title="Copiar link de autenticidade para o paciente ou terceiro conferir"
                >
                  {copiadoId === doc.id ? (
                    <>
                      <Check className="size-3.5 text-green-600" />
                      <span className="text-green-600">Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-3.5 text-muted" />
                      <span>Link Validação</span>
                    </>
                  )}
                </button>

                <a
                  href={`/documentos/${doc.id}/imprimir`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-xl bg-accent px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:opacity-90 transition cursor-pointer"
                  title="Abrir folha timbrada oficial pronta para impressão ou salvar em PDF"
                >
                  <Printer className="size-3.5" />
                  <span>Imprimir / PDF</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
