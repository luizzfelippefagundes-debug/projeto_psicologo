"use client";

import { useState } from "react";
import { Plus, Award, Printer, ExternalLink, Check, Copy, ShieldCheck } from "lucide-react";
import type { DocumentoPsicologico } from "@/lib/api";

const TIPOS = [
  { id: "declaracao_comparecimento", label: "Declaração de Comparecimento" },
  { id: "atestado_psicologico", label: "Atestado Psicológico" },
  { id: "relatorio_psicologico", label: "Relatório Psicológico" },
  { id: "encaminhamento", label: "Encaminhamento" },
] as const;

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
  const [tipo, setTipo] = useState<string>("declaracao_comparecimento");
  const [titulo, setTitulo] = useState("Declaração de Comparecimento");
  const [conteudo, setConteudo] = useState(
    `Declaro para os devidos fins que ${pacienteNome} compareceu à sessão de atendimento psicológico nesta data, no período das __:__ às __:__.`
  );
  const [salvando, setSalvando] = useState(false);
  const [copiadoId, setCopiadoId] = useState<number | null>(null);

  function trocarTipo(novoTipo: string) {
    setTipo(novoTipo);
    if (novoTipo === "declaracao_comparecimento") {
      setTitulo("Declaração de Comparecimento");
      setConteudo(
        `Declaro para os devidos fins que ${pacienteNome} compareceu à sessão de atendimento psicológico nesta data, no período das __:__ às __:__.`
      );
    } else if (novoTipo === "atestado_psicologico") {
      setTitulo("Atestado Psicológico");
      setConteudo(
        `Atesto para os devidos fins que ${pacienteNome} encontra-se em acompanhamento psicológico regular, necessitando de afastamento de suas atividades por __ dias a contar desta data por motivos de saúde mental.`
      );
    } else if (novoTipo === "relatorio_psicologico") {
      setTitulo("Relatório Psicológico");
      setConteudo(
        `RELATÓRIO PSICOLÓGICO\n\n1. Identificação\nPaciente: ${pacienteNome}\n\n2. Descrição da Demanda\n...\n\n3. Procedimento e Análise\n...\n\n4. Conclusão\n...`
      );
    } else {
      setTitulo("Encaminhamento Profissional");
      setConteudo(
        `Ao profissional de saúde / médico psiquiatra,\n\nEncaminho o(a) paciente ${pacienteNome} para avaliação e conduta complementar em decorrência de quadro clínico com queixas de...\n\nAtenciosamente,`
      );
    }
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
        }),
      });

      if (!res.ok) throw new Error("Erro ao emitir");
      const { id, token_validacao } = await res.json();

      const novo: DocumentoPsicologico = {
        id,
        tipo: tipo as any,
        titulo,
        conteudo_texto: conteudo,
        data_emissao: new Date().toISOString().split("T")[0],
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
    setTimeout(() => setCopiadoId(null), 2000);
  }

  function imprimirDocumento(doc: DocumentoPsicologico) {
    const janela = window.open("", "_blank");
    if (!janela) return;

    janela.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${doc.titulo}</title>
          <style>
            body { font-family: 'Times New Roman', serif; margin: 40mm 25mm 25mm 25mm; line-height: 1.6; font-size: 14pt; }
            .cabecalho { text-align: center; border-bottom: 1px solid #ccc; padding-bottom: 15px; margin-bottom: 30px; }
            .titulo { font-size: 16pt; font-weight: bold; text-transform: uppercase; margin-bottom: 25px; text-align: center; }
            .conteudo { text-align: justify; margin-bottom: 40px; white-space: pre-wrap; }
            .rodape { margin-top: 60px; text-align: center; }
            .linha-assinatura { width: 250px; border-top: 1px solid #000; margin: 0 auto 10px auto; }
            .validacao { font-size: 8pt; color: #666; margin-top: 40px; text-align: center; border-top: 1px dashed #ccc; padding-top: 10px; }
          </style>
        </head>
        <body>
          <div class="cabecalho">
            <h2 style="margin:0; font-size: 15pt;">CONSULTÓRIO DE PSICOLOGIA CLÍNICA</h2>
          </div>
          <div class="titulo">${doc.titulo}</div>
          <div class="conteudo">${doc.conteudo_texto}</div>
          <div class="rodape">
            <div class="linha-assinatura"></div>
            <div>Assinatura do Profissional</div>
          </div>
          <div class="validacao">
            Documento emitido digitalmente via Noroeste Clinic.<br>
            Autenticidade verificável em: ${window.location.origin}/validar/${doc.token_validacao}
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `);
    janela.document.close();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-fg">Documentos Oficiais & Atestados</h3>
          <p className="text-xs text-muted">
            Emita declarações, atestados e relatórios com link de autenticação pública digital.
          </p>
        </div>
        {!mostrandoForm && (
          <button
            type="button"
            onClick={() => setMostrandoForm(true)}
            className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-90 transition cursor-pointer"
          >
            <Plus className="size-4" />
            Emitir Documento
          </button>
        )}
      </div>

      {mostrandoForm && (
        <form onSubmit={handleEmitir} className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-sm animate-aparecer">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h4 className="text-sm font-bold text-fg flex items-center gap-2">
              <Award className="size-4 text-accent" />
              Novo Documento
            </h4>
            <button type="button" onClick={() => setMostrandoForm(false)} className="text-xs text-muted hover:text-fg">
              Cancelar
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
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
            <div>
              <label className="block text-xs font-semibold text-fg mb-1">Título do Documento</label>
              <input
                type="text"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-fg mb-1">Texto do Documento</label>
            <textarea
              rows={6}
              value={conteudo}
              onChange={(e) => setConteudo(e.target.value)}
              className="w-full rounded-xl border border-border bg-background p-3 text-xs text-fg font-mono focus:outline-none focus:ring-1 focus:ring-accent"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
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
              {salvando ? "Emitindo..." : "Emitir e Gerar Chave de Validação"}
            </button>
          </div>
        </form>
      )}

      {documentos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <Award className="mx-auto size-8 text-muted mb-2 opacity-50" />
          <p className="text-sm font-semibold text-fg">Nenhum documento emitido para este paciente</p>
          <p className="text-xs text-muted mt-1">
            Clique em "Emitir Documento" para gerar declarações ou atestados formatados.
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
                  className="flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-fg hover:bg-accent-soft transition cursor-pointer"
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
                <button
                  type="button"
                  onClick={() => imprimirDocumento(doc)}
                  className="flex items-center gap-1.5 rounded-xl bg-accent px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:opacity-90 transition cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  Imprimir / PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
