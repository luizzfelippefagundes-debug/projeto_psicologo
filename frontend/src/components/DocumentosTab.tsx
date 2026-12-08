"use client";

import { useState, useRef } from "react";
import {
  Plus,
  Award,
  Printer,
  Check,
  Copy,
  ShieldCheck,
  FileText,
  Upload,
  Download,
  Trash2,
  Paperclip,
  Calendar,
  Sparkles,
  Loader2,
} from "lucide-react";
import type { DocumentoPsicologico, Laudo } from "@/lib/api";
import { formatDataHoraBrasilia } from "@/lib/format";

const API_URL = "/api";
const MAX_BYTES = 25 * 1024 * 1024;

const TIPOS = [
  { id: "declaracao_comparecimento", label: "Declaração de Comparecimento (Trabalho/Escola)" },
  { id: "atestado_psicologico", label: "Atestado Psicológico (Afastamento/Saúde Mental)" },
  { id: "relatorio_psicologico", label: "Relatório Psicológico (Norma CFP 06/2019)" },
  { id: "encaminhamento", label: "Encaminhamento Clínico (Psiquiatria/Médico)" },
] as const;

function formatBytes(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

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
  documentosIniciais = [],
  laudosIniciais = [],
}: {
  pacienteId: number;
  pacienteNome: string;
  documentosIniciais?: DocumentoPsicologico[];
  laudosIniciais?: Laudo[];
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [documentos, setDocumentos] = useState<DocumentoPsicologico[]>(documentosIniciais);
  const [anexos, setAnexos] = useState<Laudo[]>(laudosIniciais);
  const [abaFiltro, setAbaFiltro] = useState<"todos" | "emitidos" | "anexos">("todos");

  const [mostrandoForm, setMostrandoForm] = useState(false);
  const [enviandoAnexo, setEnviandoAnexo] = useState(false);
  const [erroAnexo, setErroAnexo] = useState<string | null>(null);

  const hoje = new Date();
  const dataHojeStr = `${String(hoje.getDate()).padStart(2, "0")}/${String(hoje.getMonth() + 1).padStart(2, "0")}/${hoje.getFullYear()}`;
  const dataHojeISO = hoje.toISOString().split("T")[0];

  const [tipo, setTipo] = useState<string>("declaracao_comparecimento");
  const [titulo, setTitulo] = useState(obterTituloPadrao("declaracao_comparecimento"));
  const [dataEmissao, setDataEmissao] = useState(dataHojeISO);
  const [conteudo, setConteudo] = useState(obterTextoPadrao("declaracao_comparecimento", pacienteNome, dataHojeStr));
  const [salvando, setSalvando] = useState(false);
  const [gerandoRelatorioCFP, setGerandoRelatorioCFP] = useState(false);
  const [copiadoId, setCopiadoId] = useState<number | null>(null);

  async function handleGerarRelatorioCFP() {
    setGerandoRelatorioCFP(true);
    try {
      const res = await fetch(`${API_URL}/pacientes/${pacienteId}/relatorio-cfp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ finalidade: titulo || "Acompanhamento psicoterapêutico" }),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.conteudo_texto) setConteudo(d.conteudo_texto);
      } else {
        alert("Não foi possível gerar o relatório automático agora.");
      }
    } finally {
      setGerandoRelatorioCFP(false);
    }
  }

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
        credentials: "include",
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

  async function handleUploadArquivo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!fileInputRef.current) return;
    fileInputRef.current.value = "";
    if (!file) return;

    if (file.size > MAX_BYTES) {
      setErroAnexo("Arquivo muito grande. O limite máximo é 25 MB.");
      return;
    }

    setErroAnexo(null);
    setEnviandoAnexo(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("paciente_id", String(pacienteId));

      const uploadRes = await fetch("/blob/upload", { method: "POST", body: formData });
      if (!uploadRes.ok) {
        const data = await uploadRes.json().catch(() => ({}));
        throw new Error(data.error ?? "Não foi possível carregar o arquivo.");
      }

      const { url, nome, tamanho_bytes } = await uploadRes.json();

      const saveRes = await fetch(`${API_URL}/pacientes/${pacienteId}/laudos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ nome, url, tamanho_bytes }),
      });

      if (!saveRes.ok) throw new Error("Erro ao salvar registro do anexo.");

      const novoAnexo: Laudo = await saveRes.json();
      setAnexos((prev) => [novoAnexo, ...prev]);
    } catch (err: any) {
      setErroAnexo(err.message || "Falha no envio do anexo.");
    } finally {
      setEnviandoAnexo(false);
    }
  }

  async function handleExcluirAnexo(anexo: Laudo) {
    if (!confirm(`Deseja excluir o arquivo "${anexo.nome}"?`)) return;

    const res = await fetch("/blob/delete", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ laudo_id: anexo.id, url: anexo.url }),
    });

    if (res.ok || res.status === 204) {
      setAnexos((prev) => prev.filter((a) => a.id !== anexo.id));
    } else {
      alert("Não foi possível excluir o arquivo.");
    }
  }

  function copiarLinkValidacao(token: string, id: number) {
    const url = `${window.location.origin}/validar/${token}`;
    navigator.clipboard.writeText(url);
    setCopiadoId(id);
    setTimeout(() => setCopiadoId(null), 2500);
  }

  const totalGeral = documentos.length + anexos.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-extrabold text-fg sm:text-lg">Prontuário de Documentos & Laudos</h3>
          <p className="text-xs text-muted">
            Emita declarações/atestados em papel timbrado ou anexe PDFs externos (exames, relatórios médicos e pareceres).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.txt"
            onChange={handleUploadArquivo}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={enviandoAnexo}
            className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-fg hover:border-accent hover:text-accent shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            <Upload className="size-4" />
            {enviandoAnexo ? "Enviando arquivo..." : "Anexar PDF / Exame Externo"}
          </button>

          {!mostrandoForm && (
            <button
              type="button"
              onClick={() => setMostrandoForm(true)}
              className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-90 transition cursor-pointer"
            >
              <Plus className="size-4" />
              Novo Documento Oficial
            </button>
          )}
        </div>
      </div>

      {erroAnexo && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-600 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400">
          {erroAnexo}
        </div>
      )}

      {/* Formulário de Emissão de Documento */}
      {mostrandoForm && (
        <form onSubmit={handleEmitir} className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-sm animate-aparecer">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h4 className="text-sm font-bold text-fg flex items-center gap-2">
              <Award className="size-4 text-accent" />
              Emitir Novo Documento Clínico Oficial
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
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label className="text-xs font-semibold text-fg">Texto do Documento (Editável)</label>
              <div className="flex items-center gap-3">
                {tipo === "relatorio_psicologico" && (
                  <button
                    type="button"
                    disabled={gerandoRelatorioCFP}
                    onClick={handleGerarRelatorioCFP}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-accent-soft px-2.5 py-1 text-[11px] font-bold text-accent-dark hover:opacity-90 disabled:opacity-50"
                  >
                    {gerandoRelatorioCFP ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    Gerar com IA (Norma CRP 06/2019)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConteudo(obterTextoPadrao(tipo, pacienteNome, dataHojeStr))}
                  className="text-[11px] text-accent hover:underline"
                >
                  Restaurar Modelo CFP
                </button>
              </div>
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

      {/* Filtros de Visualização */}
      <div className="flex gap-2 border-b border-border pb-2 text-xs font-bold">
        <button
          type="button"
          onClick={() => setAbaFiltro("todos")}
          className={`px-3 py-1.5 rounded-lg transition-colors ${
            abaFiltro === "todos" ? "bg-accent text-white" : "text-muted hover:text-fg"
          }`}
        >
          Todos ({totalGeral})
        </button>
        <button
          type="button"
          onClick={() => setAbaFiltro("emitidos")}
          className={`px-3 py-1.5 rounded-lg transition-colors ${
            abaFiltro === "emitidos" ? "bg-accent text-white" : "text-muted hover:text-fg"
          }`}
        >
          Emitidos no Consultório ({documentos.length})
        </button>
        <button
          type="button"
          onClick={() => setAbaFiltro("anexos")}
          className={`px-3 py-1.5 rounded-lg transition-colors ${
            abaFiltro === "anexos" ? "bg-accent text-white" : "text-muted hover:text-fg"
          }`}
        >
          Anexos & Exames Externos ({anexos.length})
        </button>
      </div>

      {totalGeral === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <Award className="mx-auto size-8 text-muted mb-2 opacity-50" />
          <p className="text-sm font-semibold text-fg">Nenhum documento ou exame registrado para este paciente</p>
          <p className="text-xs text-muted mt-1">
            Você pode emitir novos atestados e declarações ou anexar laudos e exames externos em PDF.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Documentos Emitidos */}
          {(abaFiltro === "todos" || abaFiltro === "emitidos") &&
            documentos.map((doc) => (
              <div
                key={`doc-${doc.id}`}
                className="rounded-2xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm hover:border-accent/40 transition"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-accent/10 px-2.5 py-0.5 text-[11px] font-bold text-accent">
                      {new Date(doc.data_emissao + "T12:00:00").toLocaleDateString("pt-BR")}
                    </span>
                    <span className="rounded-lg bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-bold text-emerald-600">
                      Emitido no Sistema
                    </span>
                    <h4 className="text-xs font-bold text-fg">{doc.titulo}</h4>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-muted">
                    <ShieldCheck className="size-3.5 text-accent" />
                    <span>
                      Código de Autenticação: <span className="font-mono text-fg">{doc.token_validacao.slice(0, 10)}...</span>
                    </span>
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

          {/* Anexos Externos */}
          {(abaFiltro === "todos" || abaFiltro === "anexos") &&
            anexos.map((anexo) => (
              <div
                key={`anexo-${anexo.id}`}
                className="rounded-2xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm hover:border-accent/40 transition"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-accent-soft px-2.5 py-0.5 text-[11px] font-bold text-accent-dark">
                      {formatDataHoraBrasilia(anexo.criado_em)}
                    </span>
                    <span className="rounded-lg bg-blue-500/10 px-2 py-0.5 text-[10.5px] font-bold text-blue-600">
                      Anexo Externo
                    </span>
                    <h4 className="text-xs font-bold text-fg truncate">{anexo.nome}</h4>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-muted">
                    <Paperclip className="size-3.5 text-muted" />
                    <span>{anexo.tamanho_bytes ? formatBytes(anexo.tamanho_bytes) : "Documento Anexo"}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={anexo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-fg hover:border-accent hover:text-accent transition cursor-pointer"
                    title="Visualizar ou baixar arquivo"
                  >
                    <Download className="size-3.5" />
                    <span>Abrir / Baixar</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => handleExcluirAnexo(anexo)}
                    className="p-1.5 rounded-xl border border-border text-muted hover:text-red-600 hover:border-red-300 transition cursor-pointer"
                    title="Excluir anexo"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
