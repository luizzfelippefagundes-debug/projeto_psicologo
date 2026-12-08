"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  ArrowLeft,
  Bold,
  BookOpen,
  Check,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  FileText,
  Folder,
  FolderOpen,
  Italic,
  List,
  Loader2,
  Printer,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  Underline,
  Upload,
} from "lucide-react";
import { Modal } from "@/components/Modal";
import type { Paciente } from "@/lib/format";

type BibliotecaItem = {
  id: number;
  categoria: string;
  titulo: string;
  nome_arquivo: string;
  mime_type: string;
  tamanho_bytes: number;
  url: string;
  criado_em: string;
};

const API_DIRETA = (
  process.env.NEXT_PUBLIC_API_URL || "https://api.noroesteclinic.noroestesistemas.com.br"
).replace(/\/$/, "");

type ArquivoComCategoria = { file: File; categoria: string };

async function lerEntradaBiblioteca(
  entry: FileSystemEntry,
  categoriaBase: string,
  caminho: string[] = []
): Promise<ArquivoComCategoria[]> {
  if (entry.isFile) {
    const fileEntry = entry as FileSystemFileEntry;
    return new Promise((resolve) => {
      fileEntry.file(
        (file) => {
          if (file.name.startsWith(".") || file.name.startsWith("~$")) {
            resolve([]);
            return;
          }
          const cat = caminho.length > 0 ? caminho[0] : categoriaBase;
          resolve([{ file, categoria: cat || "Geral" }]);
        },
        () => resolve([])
      );
    });
  }
  if (entry.isDirectory) {
    const dirEntry = entry as FileSystemDirectoryEntry;
    const reader = dirEntry.createReader();
    const todos: FileSystemEntry[] = [];
    while (true) {
      const lote = await new Promise<FileSystemEntry[]>((resolve) =>
        reader.readEntries(resolve, () => resolve([]))
      );
      if (!lote.length) break;
      todos.push(...lote);
    }
    const proximoCaminho = [...caminho, entry.name];
    const sub = await Promise.all(
      todos.map((c) => lerEntradaBiblioteca(c, categoriaBase, proximoCaminho))
    );
    return sub.flat();
  }
  return [];
}

function formatTamanho(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function BibliotecaView({ pacientes }: { pacientes: Paciente[] }) {
  const { getToken } = useAuth();
  const [itens, setItens] = useState<BibliotecaItem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [pastaAberta, setPastaAberta] = useState<string | null>(null);
  const [vinculandoAuto, setVinculandoAuto] = useState(false);
  const [categoriaUpload, setCategoriaUpload] = useState("Testes Neuropsicológicos");
  const [enviando, setEnviando] = useState<{ atual: number; total: number; nome: string } | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [itemParaVincular, setItemParaVincular] = useState<BibliotecaItem | null>(null);
  const [buscaPaciente, setBuscaPaciente] = useState("");
  const [vinculandoId, setVinculandoId] = useState<number | null>(null);
  const [avisoSucesso, setAvisoSucesso] = useState<string | null>(null);

  const [itemPreview, setItemPreview] = useState<BibliotecaItem | null>(null);
  const [previewData, setPreviewData] = useState<{
    tipo: "pdf" | "imagem" | "texto" | "a4_html" | "download";
    url: string;
    texto?: string;
    html?: string;
  } | null>(null);
  const [carregandoPreview, setCarregandoPreview] = useState(false);
  const [editandoDoc, setEditandoDoc] = useState(false);
  const [salvandoDoc, setSalvandoDoc] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);

  async function abrirPreview(item: BibliotecaItem) {
    setItemPreview(item);
    setPreviewData(null);
    setEditandoDoc(false);
    setCarregandoPreview(true);
    try {
      const res = await fetch(`/api/biblioteca/${item.id}/preview`, { cache: "no-store" });
      if (res.ok) {
        setPreviewData(await res.json());
      } else {
        setPreviewData({ tipo: "download", url: item.url });
      }
    } catch {
      setPreviewData({ tipo: "download", url: item.url });
    } finally {
      setCarregandoPreview(false);
    }
  }

  async function salvarEdicaoDoc() {
    if (!itemPreview || !editorRef.current) return;
    setSalvandoDoc(true);
    setErro(null);
    try {
      const htmlAtual = editorRef.current.innerHTML;
      const textoAtual = editorRef.current.innerText;
      const res = await fetch(`/api/biblioteca/${itemPreview.id}/conteudo`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ html: htmlAtual, texto: textoAtual }),
      });
      if (!res.ok) {
        throw new Error("Não foi possível salvar as alterações.");
      }
      const d = await res.json();
      setPreviewData((prev) =>
        prev
          ? {
              ...prev,
              html: htmlAtual,
              texto: textoAtual,
              url: d.url || prev.url,
            }
          : prev
      );
      setItemPreview((prev) =>
        prev ? { ...prev, tamanho_bytes: d.tamanho_bytes ?? prev.tamanho_bytes } : prev
      );
      setItens((prev) =>
        prev.map((x) =>
          x.id === itemPreview.id
            ? { ...x, tamanho_bytes: d.tamanho_bytes ?? x.tamanho_bytes }
            : x
        )
      );
      setEditandoDoc(false);
      setAvisoSucesso(`Alterações salvas no arquivo "${itemPreview.nome_arquivo}".`);
    } catch (err: unknown) {
      setErro(err instanceof Error ? err.message : "Erro ao salvar documento.");
    } finally {
      setSalvandoDoc(false);
    }
  }

  const pastaInputRef = useRef<HTMLInputElement>(null);
  const arquivosInputRef = useRef<HTMLInputElement>(null);

  async function carregar() {
    setCarregando(true);
    try {
      const res = await fetch("/api/biblioteca", { cache: "no-store" });
      if (res.ok) {
        setItens(await res.json());
      }
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  async function enviarLote(arquivos: ArquivoComCategoria[]) {
    if (arquivos.length === 0) return;
    setErro(null);
    setEnviando({ atual: 0, total: arquivos.length, nome: "Iniciando..." });

    let concluidos = 0;
    let idx = 0;
    const CONCORRENCIA = 4;
    const adicionados: BibliotecaItem[] = [];

    async function worker() {
      while (true) {
        const i = idx++;
        if (i >= arquivos.length) break;
        const { file, categoria } = arquivos[i];
        try {
          const token = await getToken();
          const form = new FormData();
          form.append("categoria", categoria || categoriaUpload || "Geral");
          form.append("file", file, file.name);

          const url = token ? `${API_DIRETA}/biblioteca` : "/api/biblioteca";
          const res = await fetch(url, {
            method: "POST",
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
            body: form,
          });
          if (res.ok) {
            const salvo: BibliotecaItem = await res.json();
            adicionados.push(salvo);
          }
        } catch {
          // segue os demais arquivos
        } finally {
          concluidos += 1;
          setEnviando({ atual: concluidos, total: arquivos.length, nome: file.name });
        }
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(CONCORRENCIA, arquivos.length) }, () => worker())
    );

    setEnviando(null);
    if (adicionados.length > 0) {
      await carregar();
    } else {
      setErro("Não foi possível enviar os arquivos selecionados.");
    }
  }

  function handlePastaInput(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    const lista: ArquivoComCategoria[] = [];
    for (const file of files) {
      if (file.name.startsWith(".") || file.name.startsWith("~$")) continue;
      const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      const partes = rel.split("/").filter(Boolean);
      const cat = partes.length >= 3 ? partes[1] : partes.length === 2 ? partes[0] : categoriaUpload;
      lista.push({ file, categoria: cat || "Geral" });
    }
    enviarLote(lista);
  }

  function handleArquivosInput(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    const lista = files
      .filter((f) => !f.name.startsWith(".") && !f.name.startsWith("~$"))
      .map((file) => ({ file, categoria: categoriaUpload.trim() || "Geral" }));
    enviarLote(lista);
  }

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setArrastando(false);
    if (enviando) return;

    const entries = Array.from(e.dataTransfer.items || [])
      .map((it) => it.webkitGetAsEntry?.())
      .filter((ent): ent is FileSystemEntry => Boolean(ent));

    if (entries.length > 0) {
      const listas = await Promise.all(
        entries.map((entry) => lerEntradaBiblioteca(entry, categoriaUpload.trim() || "Geral"))
      );
      await enviarLote(listas.flat());
    }
  }

  async function handleExcluir(item: BibliotecaItem) {
    if (!confirm(`Remover "${item.titulo}" da biblioteca?`)) return;
    const res = await fetch(`/api/biblioteca/${item.id}`, { method: "DELETE" });
    if (res.ok) {
      setItens((prev) => prev.filter((x) => x.id !== item.id));
    }
  }

  async function handleVincular(paciente: Paciente) {
    if (!itemParaVincular) return;
    setVinculandoId(paciente.id);
    try {
      const res = await fetch(`/api/biblioteca/${itemParaVincular.id}/vincular/${paciente.id}`, {
        method: "POST",
      });
      if (res.ok) {
        setAvisoSucesso(`"${itemParaVincular.titulo}" enviado para os Documentos de ${paciente.nome}.`);
        setItemParaVincular(null);
        setBuscaPaciente("");
      }
    } finally {
      setVinculandoId(null);
    }
  }

  async function handleVincularAutomatico(categoriaAlvo?: string, itemIds?: number[]) {
    setVinculandoAuto(true);
    setErro(null);
    try {
      const res = await fetch("/api/biblioteca/vincular-automatico", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoria: categoriaAlvo ?? pastaAberta ?? undefined,
          item_ids: itemIds,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        const qtdVinc = (d.vinculados || []).length;
        const qtdDup = d.ja_existiam || 0;
        const qtdNao = (d.nao_encontrados || []).length;
        setAvisoSucesso(
          `Vínculo automático concluído: ${qtdVinc} vinculado(s), ${qtdDup} já estavam anexados (sem duplicar), ${qtdNao} sem nome de paciente correspondente.`
        );
      } else {
        setErro("Não foi possível executar o vínculo automático.");
      }
    } finally {
      setVinculandoAuto(false);
    }
  }

  const categorias = Array.from(new Set(itens.map((i) => i.categoria))).sort((a, b) =>
    a.localeCompare(b, "pt-BR")
  );
  const termo = busca.trim().toLowerCase();
  const filtrados = itens.filter((i) => {
    const matchPasta = pastaAberta === null || i.categoria === pastaAberta;
    const matchBusca =
      !termo ||
      i.titulo.toLowerCase().includes(termo) ||
      i.nome_arquivo.toLowerCase().includes(termo) ||
      i.categoria.toLowerCase().includes(termo);
    return matchPasta && matchBusca;
  });

  const pacientesFiltrados = pacientes.filter((p) =>
    p.nome.toLowerCase().includes(buscaPaciente.trim().toLowerCase())
  );

  if (itemPreview) {
    return (
      <div className="space-y-5">
        {/* Barra superior estilo Toldos Print: Voltar à esquerda, ações à direita */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                setItemPreview(null);
                setPreviewData(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[14px] font-bold text-fg transition hover:bg-accent-soft"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </button>
            <div className="min-w-0">
              <div className="truncate text-[15px] font-extrabold text-fg">{itemPreview.titulo}</div>
              <div className="truncate text-[12px] text-muted">
                {itemPreview.categoria} · {itemPreview.nome_arquivo} · {formatTamanho(itemPreview.tamanho_bytes)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(previewData?.tipo === "a4_html" || previewData?.tipo === "texto") && !editandoDoc && (
              <button
                type="button"
                onClick={() => setEditandoDoc(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-[13px] font-bold text-fg shadow-sm hover:bg-accent-soft"
              >
                <Edit3 className="h-4 w-4" />
                Editar Word
              </button>
            )}
            {editandoDoc && (
              <>
                <button
                  type="button"
                  disabled={salvandoDoc}
                  onClick={() => setEditandoDoc(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-[13px] font-bold text-muted hover:text-fg"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={salvandoDoc}
                  onClick={salvarEdicaoDoc}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-[13px] font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                >
                  {salvandoDoc ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Salvar alterações
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setItemParaVincular(itemPreview)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-[13px] font-bold text-fg shadow-sm hover:bg-accent-soft"
            >
              <Send className="h-4 w-4" />
              Enviar p/ paciente
            </button>
            <a
              href={itemPreview.url}
              download={itemPreview.nome_arquivo}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-[13px] font-bold text-fg shadow-sm hover:bg-accent-soft"
            >
              <Download className="h-4 w-4" />
              Baixar
            </a>
            {(previewData?.tipo === "a4_html" || previewData?.tipo === "texto") && (
              <button
                type="button"
                onClick={() => {
                  const w = window.open("", "_blank");
                  if (!w) return;
                  const corpo =
                    previewData.tipo === "a4_html"
                      ? previewData.html || ""
                      : `<pre style="white-space:pre-wrap;font-family:inherit">${previewData.texto || ""}</pre>`;
                  w.document.write(`<!doctype html><html><head><title>${itemPreview.titulo}</title><style>body{font-family:Arial,sans-serif;padding:20mm;color:#111;line-height:1.5}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{border:1px solid #cbd5e1;padding:6px 8px;font-size:12px}th{background:#f1f5f9}</style></head><body>${corpo}</body></html>`);
                  w.document.close();
                  w.print();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-[13px] font-bold text-white shadow-sm hover:opacity-95"
              >
                <Printer className="h-4 w-4" />
                Imprimir / salvar PDF
              </button>
            )}
          </div>
        </div>

        {/* Folha A4 centralizada em tela cheia */}
        {carregandoPreview ? (
          <div className="flex h-80 items-center justify-center rounded-2xl border border-border bg-card text-sm text-muted">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" />
            Carregando documento...
          </div>
        ) : previewData?.tipo === "pdf" ? (
          <div className="mx-auto w-full max-w-[230mm] overflow-hidden rounded-lg border border-border bg-white shadow-[0_12px_40px_rgba(0,0,0,0.16)]">
            <iframe
              src={previewData.url}
              title={itemPreview.titulo}
              className="h-[82vh] w-full bg-white"
            />
          </div>
        ) : previewData?.tipo === "imagem" ? (
          <div className="mx-auto flex w-full max-w-[210mm] justify-center rounded-lg border border-border bg-white p-6 shadow-[0_12px_40px_rgba(0,0,0,0.16)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewData.url}
              alt={itemPreview.titulo}
              className="max-h-[80vh] rounded object-contain"
            />
          </div>
        ) : previewData?.tipo === "a4_html" || previewData?.tipo === "texto" ? (
          <div className="space-y-3">
            {editandoDoc && (
              <div className="mx-auto flex max-w-[210mm] flex-wrap items-center gap-1.5 rounded-xl border border-border bg-card p-2 shadow-sm">
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    document.execCommand("bold");
                  }}
                  title="Negrito"
                  className="rounded-lg p-2 text-fg hover:bg-accent-soft"
                >
                  <Bold className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    document.execCommand("italic");
                  }}
                  title="Itálico"
                  className="rounded-lg p-2 text-fg hover:bg-accent-soft"
                >
                  <Italic className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    document.execCommand("underline");
                  }}
                  title="Sublinhado"
                  className="rounded-lg p-2 text-fg hover:bg-accent-soft"
                >
                  <Underline className="h-4 w-4" />
                </button>
                <span className="mx-1 h-5 w-px bg-border" />
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    document.execCommand("justifyLeft");
                  }}
                  title="Alinhar à esquerda"
                  className="rounded-lg p-2 text-fg hover:bg-accent-soft"
                >
                  <AlignLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    document.execCommand("justifyCenter");
                  }}
                  title="Centralizar"
                  className="rounded-lg p-2 text-fg hover:bg-accent-soft"
                >
                  <AlignCenter className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    document.execCommand("justifyFull");
                  }}
                  title="Justificar"
                  className="rounded-lg p-2 text-fg hover:bg-accent-soft"
                >
                  <AlignJustify className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    document.execCommand("insertUnorderedList");
                  }}
                  title="Lista"
                  className="rounded-lg p-2 text-fg hover:bg-accent-soft"
                >
                  <List className="h-4 w-4" />
                </button>
                <span className="ml-auto text-[11px] font-semibold text-muted">
                  Editando direto na folha A4
                </span>
              </div>
            )}

            <div className="mx-auto min-h-[297mm] w-full max-w-[210mm] bg-white px-8 py-10 text-[14px] leading-relaxed text-slate-900 shadow-[0_12px_40px_rgba(0,0,0,0.18)] sm:px-16 sm:py-14">
              {editandoDoc ? (
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  className="min-h-[250mm] space-y-1.5 outline-none ring-2 ring-sky-500/30 rounded-sm p-2"
                  dangerouslySetInnerHTML={{
                    __html:
                      previewData.tipo === "a4_html"
                        ? previewData.html || "<p></p>"
                        : `<p>${(previewData.texto || "").replace(/\n/g, "<br/>")}</p>`,
                  }}
                />
              ) : previewData.tipo === "a4_html" ? (
                <div
                  className="space-y-1.5"
                  dangerouslySetInnerHTML={{
                    __html: previewData.html || "<p>Documento vazio.</p>",
                  }}
                />
              ) : (
                <div className="whitespace-pre-wrap">
                  {previewData.texto?.trim() || "Documento sem texto extraível."}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-xl flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card py-16 text-center shadow-sm">
            <FileText className="h-12 w-12 text-muted" />
            <div className="text-base font-bold text-fg">
              Pré-visualização indisponível para este formato
            </div>
            <a
              href={itemPreview.url}
              download={itemPreview.nome_arquivo}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:opacity-95"
            >
              <Download className="h-4 w-4" />
              Baixar arquivo agora
            </a>
          </div>
        )}

        <Modal
          open={Boolean(itemParaVincular)}
          onClose={() => {
            setItemParaVincular(null);
            setBuscaPaciente("");
          }}
          title={`Enviar "${itemParaVincular?.titulo || ""}" para paciente`}
        >
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-xl border border-border bg-accent-soft px-3 py-2 text-[14px]">
              <Search className="h-4 w-4 shrink-0 text-muted" />
              <input
                type="text"
                value={buscaPaciente}
                onChange={(e) => setBuscaPaciente(e.target.value)}
                placeholder="Buscar paciente..."
                className="w-full bg-transparent outline-none placeholder:text-muted"
              />
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-border rounded-xl border border-border bg-card">
              {pacientesFiltrados.length === 0 ? (
                <p className="p-4 text-center text-xs text-muted">Nenhum paciente encontrado.</p>
              ) : (
                pacientesFiltrados.slice(0, 50).map((p) => (
                  <div key={p.id} className="flex items-center justify-between px-4 py-2.5">
                    <div className="min-w-0">
                      <div className="truncate text-[13.5px] font-bold text-fg">{p.nome}</div>
                      {p.origem_pasta && (
                        <div className="text-[11px] text-muted">{p.origem_pasta}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={vinculandoId !== null}
                      onClick={() => handleVincular(p)}
                      className="shrink-0 rounded-xl bg-accent px-3 py-1.5 text-[12px] font-bold text-white hover:opacity-95 disabled:opacity-50"
                    >
                      {vinculandoId === p.id ? "Enviando..." : "Anexar"}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-[24px] font-extrabold tracking-tight text-fg">
          Biblioteca Clínica
        </h1>
        <p className="text-[14px] text-muted">
          Guarde seus testes neuropsicológicos, questionários e escalas de avaliação. Envie para qualquer paciente quando precisar.
        </p>
      </div>

      {avisoSucesso && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-[13px] font-semibold text-emerald-700 dark:text-emerald-300">
          <span>{avisoSucesso}</span>
          <button type="button" onClick={() => setAvisoSucesso(null)} className="text-xs underline">
            Fechar
          </button>
        </div>
      )}

      {/* Área de Upload */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1">
            <label className="block text-[12px] font-bold text-fg">
              Pasta / Categoria padrão (quando subir arquivos soltos)
            </label>
            <input
              type="text"
              value={categoriaUpload}
              onChange={(e) => setCategoriaUpload(e.target.value)}
              placeholder="Ex: Testes Neuropsicológicos, Questionários, Avaliação..."
              className="w-full rounded-xl border border-border bg-accent-soft/50 px-3 py-2 text-[13.5px] text-fg outline-none focus:border-primary"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={pastaInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handlePastaInput}
              {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
            />
            <input
              ref={arquivosInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleArquivosInput}
            />
            <button
              type="button"
              disabled={Boolean(enviando)}
              onClick={() => pastaInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-[13px] font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
            >
              <FolderOpen className="h-4 w-4" />
              Subir Pasta
            </button>
            <button
              type="button"
              disabled={Boolean(enviando)}
              onClick={() => arquivosInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-sidebar px-4 py-2.5 text-[13px] font-bold text-fg hover:bg-accent-soft disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              Subir Arquivos
            </button>
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed px-4 py-5 text-center transition ${
            arrastando ? "border-primary bg-primary/5" : "border-border bg-accent-soft/20"
          }`}
        >
          {enviando ? (
            <div className="mx-auto max-w-md space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-2 truncate">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  Enviando: {enviando.nome}
                </span>
                <span className="text-primary">
                  {enviando.atual}/{enviando.total}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-accent-soft">
                <div
                  className="h-full bg-accent transition-all"
                  style={{ width: `${Math.round((enviando.atual / enviando.total) * 100)}%` }}
                />
              </div>
            </div>
          ) : (
            <p className="text-[13px] text-muted">
              Ou <strong className="text-fg">arraste as pastas de testes e questionários</strong> direto do Windows para cá — o nome de cada pasta vira a categoria automaticamente.
            </p>
          )}
        </div>

        {erro && <p className="text-xs font-semibold text-red-500">{erro}</p>}
      </div>

      {/* Lista de Pastas e Materiais */}
      <div className="rounded-2xl border border-border bg-card shadow-[0_8px_24px_var(--color-shadow)]">
        <div className="flex flex-col gap-3 border-b border-border p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {pastaAberta ? (
                <button
                  type="button"
                  onClick={() => setPastaAberta(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-sidebar px-3 py-1.5 text-[12.5px] font-bold text-fg hover:bg-accent-soft"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Pastas
                </button>
              ) : (
                <BookOpen className="h-5 w-5 text-accent" />
              )}
              <h2 className="text-[16px] font-bold">
                {pastaAberta ? pastaAberta : "Pastas da Biblioteca"}
              </h2>
              <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[12px] font-bold text-muted">
                {pastaAberta || termo ? filtrados.length : `${categorias.length} pastas`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {itens.length > 0 && (
                <button
                  type="button"
                  disabled={vinculandoAuto}
                  onClick={() => handleVincularAutomatico(pastaAberta ?? undefined)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-accent-soft px-3 py-2 text-[12.5px] font-bold text-accent-dark hover:opacity-90 disabled:opacity-50"
                >
                  {vinculandoAuto ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Vincular por nome (sem duplicar)
                </button>
              )}
              <div className="flex items-center gap-2 rounded-xl border border-border bg-accent-soft px-3 py-2 text-[14px]">
                <Search className="h-4 w-4 shrink-0 text-muted" />
                <input
                  type="text"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar teste ou questionário..."
                  className="w-full bg-transparent outline-none placeholder:text-muted"
                />
              </div>
            </div>
          </div>
        </div>

        {carregando ? (
          <div className="flex items-center justify-center py-12 text-sm text-muted">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando biblioteca...
          </div>
        ) : pastaAberta === null && !termo ? (
          categorias.length === 0 ? (
            <p className="px-6 py-10 text-center text-[14px] text-muted">
              Nenhuma pasta cadastrada ainda. Arraste suas pastas acima para começar.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 p-6 sm:grid-cols-2 lg:grid-cols-3">
              {categorias.map((cat) => {
                const qtd = itens.filter((i) => i.categoria === cat).length;
                return (
                  <div
                    key={cat}
                    className="group flex flex-col justify-between gap-3 rounded-2xl border border-border bg-sidebar/50 p-4 transition hover:-translate-y-0.5 hover:border-fg/20 hover:bg-card hover:shadow-md"
                  >
                    <button
                      type="button"
                      onClick={() => setPastaAberta(cat)}
                      className="flex items-center gap-3 text-left"
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-dark">
                        <Folder className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14.5px] font-bold text-fg">{cat}</div>
                        <div className="text-[12px] text-muted">
                          {qtd} {qtd === 1 ? "arquivo" : "arquivos"}
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-fg" />
                    </button>

                    <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                      <button
                        type="button"
                        onClick={() => setPastaAberta(cat)}
                        className="text-[12px] font-bold text-accent-dark hover:underline"
                      >
                        Abrir pasta
                      </button>
                      <button
                        type="button"
                        disabled={vinculandoAuto}
                        onClick={() => handleVincularAutomatico(cat)}
                        className="inline-flex items-center gap-1 rounded-lg bg-accent-soft px-2.5 py-1 text-[11px] font-bold text-accent-dark hover:opacity-90 disabled:opacity-50"
                      >
                        <Sparkles className="h-3 w-3" />
                        Vincular p/ nome
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : filtrados.length === 0 ? (
          <p className="px-6 py-10 text-center text-[14px] text-muted">
            Nenhum material encontrado nesta pasta.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {filtrados.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-accent-soft/25"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-dark">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[14px] font-bold text-fg">{item.titulo}</span>
                      <span className="rounded-full border border-border bg-sidebar px-2.5 py-0.5 text-[11px] font-bold text-fg">
                        {item.categoria}
                      </span>
                    </div>
                    <div className="truncate text-[12px] text-muted">
                      {item.nome_arquivo} · {formatTamanho(item.tamanho_bytes)}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => abrirPreview(item)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-[12.5px] font-bold text-fg hover:bg-accent-soft"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Abrir
                  </button>
                  <button
                    type="button"
                    onClick={() => setItemParaVincular(item)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-accent-soft px-3 py-1.5 text-[12.5px] font-bold text-accent-dark hover:opacity-90"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Enviar p/ paciente
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExcluir(item)}
                    aria-label="Excluir material"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-muted hover:bg-red-500/10 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Modal
        open={Boolean(itemParaVincular)}
        onClose={() => {
          setItemParaVincular(null);
          setBuscaPaciente("");
        }}
        title={`Enviar "${itemParaVincular?.titulo || ""}" para paciente`}
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-accent-soft px-3 py-2 text-[14px]">
            <Search className="h-4 w-4 shrink-0 text-muted" />
            <input
              type="text"
              value={buscaPaciente}
              onChange={(e) => setBuscaPaciente(e.target.value)}
              placeholder="Buscar paciente..."
              className="w-full bg-transparent outline-none placeholder:text-muted"
            />
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-border rounded-xl border border-border bg-card">
            {pacientesFiltrados.length === 0 ? (
              <p className="p-4 text-center text-xs text-muted">Nenhum paciente encontrado.</p>
            ) : (
              pacientesFiltrados.slice(0, 50).map((p) => (
                <div key={p.id} className="flex items-center justify-between px-4 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-bold text-fg">{p.nome}</div>
                    {p.origem_pasta && (
                      <div className="text-[11px] text-muted">{p.origem_pasta}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={vinculandoId !== null}
                    onClick={() => handleVincular(p)}
                    className="shrink-0 rounded-xl bg-accent px-3 py-1.5 text-[12px] font-bold text-white hover:opacity-95 disabled:opacity-50"
                  >
                    {vinculandoId === p.id ? "Enviando..." : "Anexar"}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
