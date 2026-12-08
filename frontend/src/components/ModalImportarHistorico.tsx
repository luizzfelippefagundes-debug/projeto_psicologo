"use client";

import { useState, useRef } from "react";
import { useAuth } from "@clerk/nextjs";
import { Modal } from "@/components/Modal";
import {
  Upload,
  FileArchive,
  FolderOpen,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Brain,
  Users,
  Plus,
  X,
} from "lucide-react";

type ModoImportacao = "pacientes" | "testes_neuro";

type PacienteImportado = {
  id: number;
  nome: string;
  criado?: boolean;
  evolucoes: number;
  anexos?: number;
  tags: string[];
};

type ResultadoImportacao = {
  ok: boolean;
  total_pacientes: number;
  total_evolucoes: number;
  total_anexos?: number;
  pacientes: PacienteImportado[];
  falhas?: { nome: string; motivo: string }[];
};

const API_DIRETA = (
  process.env.NEXT_PUBLIC_API_URL || "https://api.noroesteclinic.noroestesistemas.com.br"
).replace(/\/$/, "");

type GrupoPasta = { nome: string; files: File[] };

const EXTENSOES_SUPORTADAS = new Set([
  ".docx",
  ".doc",
  ".pdf",
  ".txt",
  ".md",
  ".csv",
  ".json",
  ".rtf",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".heic",
]);

function limparNomePasta(bruto: string): string {
  return bruto
    .replace(/(\s*[-–—_]?\s*\(?\bok\b\)?\s*)+$/i, "")
    .replace(/^\(?\bok\b\)?\s*[-–—_]?\s*/i, "")
    .trim() || bruto.trim();
}

function extensaoValida(nome: string): boolean {
  const idx = nome.lastIndexOf(".");
  if (idx < 0) return false;
  return EXTENSOES_SUPORTADAS.has(nome.slice(idx).toLowerCase());
}

type FileWithPath = { file: File; relPath: string };

async function lerEntradaRecursiva(entry: FileSystemEntry, prefixo = ""): Promise<FileWithPath[]> {
  if (entry.isFile) {
    const fileEntry = entry as FileSystemFileEntry;
    return new Promise((resolve) => {
      fileEntry.file(
        (file) => resolve([{ file, relPath: prefixo ? `${prefixo}/${file.name}` : file.name }]),
        () => resolve([])
      );
    });
  }
  if (entry.isDirectory) {
    const dirEntry = entry as FileSystemDirectoryEntry;
    const reader = dirEntry.createReader();
    const todos: FileSystemEntry[] = [];
    // readEntries pode retornar em lotes de 100
    while (true) {
      const lote = await new Promise<FileSystemEntry[]>((resolve) =>
        reader.readEntries(resolve, () => resolve([]))
      );
      if (!lote.length) break;
      todos.push(...lote);
    }
    const subResultados = await Promise.all(
      todos.map((child) =>
        lerEntradaRecursiva(child, prefixo ? `${prefixo}/${entry.name}` : entry.name)
      )
    );
    return subResultados.flat();
  }
  return [];
}

const SUBPASTAS_AUXILIARES = new Set([
  "anexo",
  "anexos",
  "arquivo",
  "arquivos",
  "atestado",
  "atestados",
  "desenho",
  "desenhos",
  "documento",
  "documentos",
  "exame",
  "exames",
  "foto",
  "fotos",
  "imagem",
  "imagens",
  "laudo",
  "laudos",
  "midia",
  "midias",
  "prontuario",
  "prontuarios",
]);

function agruparArquivos(items: FileWithPath[], modo: ModoImportacao): GrupoPasta[] {
  const validos = items.filter(
    ({ file }) => !file.name.startsWith(".") && !file.name.startsWith("~$") && extensaoValida(file.name)
  );
  if (validos.length === 0) return [];

  const mapa = new Map<string, File[]>();
  const raizes = new Set(validos.map(({ relPath }) => relPath.split("/").filter(Boolean)[0]));
  const temRaizUnica = raizes.size === 1;
  const temArquivoNaRaiz = validos.some(({ relPath }) => relPath.split("/").filter(Boolean).length === 2);

  // Se todos os arquivos compartilham a mesma raiz e há arquivos soltos direto nela
  // (ex: "Maria/prontuario.docx" + "Maria/anexos/desenho.jpg"), a raiz é o próprio paciente.
  const raizEhPacienteUnico =
    modo === "pacientes" &&
    temRaizUnica &&
    (temArquivoNaRaiz ||
      validos.every(({ relPath }) => {
        const p = relPath.split("/").filter(Boolean);
        return p.length >= 3 && SUBPASTAS_AUXILIARES.has(p[1].toLowerCase());
      }));

  for (const { file, relPath } of validos) {
    const partes = relPath.split("/").filter(Boolean);
    let chaveGrupo = "";

    if (raizEhPacienteUnico && partes.length >= 2) {
      chaveGrupo = partes[0];
    } else if (partes.length >= 3) {
      chaveGrupo = partes[1];
    } else if (modo === "pacientes" && partes.length === 2) {
      chaveGrupo = partes[0];
    } else {
      const base = file.name.replace(/\.[^.]+$/, "");
      chaveGrupo = base.split(" - ")[0].split("_")[0].trim() || base;
    }

    chaveGrupo = limparNomePasta(chaveGrupo);
    if (!mapa.has(chaveGrupo)) mapa.set(chaveGrupo, []);
    mapa.get(chaveGrupo)!.push(file);
  }

  return Array.from(mapa.entries()).map(([nome, files]) => ({ nome, files }));
}

function mesclarGrupos(atuais: GrupoPasta[] | null, novos: GrupoPasta[]): GrupoPasta[] {
  const mapa = new Map<string, File[]>();
  for (const g of atuais || []) {
    mapa.set(g.nome, [...g.files]);
  }
  for (const g of novos) {
    const existentes = mapa.get(g.nome) || [];
    const assinaturas = new Set(existentes.map((f) => `${f.name}:${f.size}`));
    const filtrados = g.files.filter((f) => !assinaturas.has(`${f.name}:${f.size}`));
    mapa.set(g.nome, [...existentes, ...filtrados]);
  }
  return Array.from(mapa.entries()).map(([nome, files]) => ({ nome, files }));
}

export function ModalImportarHistorico({
  open,
  onClose,
  onSucesso,
}: {
  open: boolean;
  onClose: () => void;
  onSucesso: () => void;
}) {
  const { getToken } = useAuth();
  const [modo, setModo] = useState<ModoImportacao>("pacientes");
  const [tagLote, setTagLote] = useState<string>("");
  const [arquivoZip, setArquivoZip] = useState<File | null>(null);
  const [gruposPasta, setGruposPasta] = useState<GrupoPasta[] | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [lendoPastas, setLendoPastas] = useState(false);
  const [progresso, setProgresso] = useState<{ atual: number; total: number; nomeAtual: string } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoImportacao | null>(null);
  const [arrastando, setArrastando] = useState(false);

  const zipInputRef = useRef<HTMLInputElement>(null);
  const pastaInputRef = useRef<HTMLInputElement>(null);

  function resetar() {
    setArquivoZip(null);
    setGruposPasta(null);
    setCarregando(false);
    setProgresso(null);
    setErro(null);
    setResultado(null);
    setArrastando(false);
  }

  function handleClose() {
    if (carregando) return;
    resetar();
    onClose();
  }

  function handleZipChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".zip")) {
      setErro("Por favor selecione um arquivo compactado (.zip) ou arraste as pastas.");
      return;
    }
    setGruposPasta(null);
    setArquivoZip(file);
    setErro(null);
  }

  function handlePastaChange(e: React.ChangeEvent<HTMLInputElement>) {
    const lista = Array.from(e.target.files || []);
    e.target.value = "";
    if (lista.length === 0) return;

    const items: FileWithPath[] = lista.map((file) => ({
      file,
      relPath: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
    }));
    const novos = agruparArquivos(items, modo);
    if (novos.length === 0) {
      setErro("Nenhum arquivo Word (.docx/.doc), PDF ou texto encontrado nessa pasta.");
      return;
    }

    setArquivoZip(null);
    setGruposPasta((prev) => mesclarGrupos(prev, novos));
    setErro(null);
  }

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setArrastando(false);
    if (carregando) return;

    const dtItems = Array.from(e.dataTransfer.items || []);
    const entries = dtItems
      .map((item) => item.webkitGetAsEntry?.())
      .filter((entry): entry is FileSystemEntry => Boolean(entry));

    // Se arrastou um único .zip
    if (entries.length === 1 && entries[0].isFile && entries[0].name.toLowerCase().endsWith(".zip")) {
      const file = e.dataTransfer.files?.[0];
      if (file) {
        setGruposPasta(null);
        setArquivoZip(file);
        setErro(null);
      }
      return;
    }

    // Se arrastou uma ou VÁRIAS pastas (ou arquivos soltos)
    if (entries.length > 0) {
      setLendoPastas(true);
      setErro(null);
      try {
        const todosArquivos: FileWithPath[] = [];
        const resultadosPorEntrada = await Promise.all(
          entries.map(async (entry) => {
            const coletados = await lerEntradaRecursiva(entry, "");
            if (entry.isDirectory) {
              // Sempre prefixa com lote/ para preservar qualquer subpasta interna (ex: anexos/) dentro do mesmo paciente
              return coletados.map((item) => ({
                file: item.file,
                relPath: `lote/${item.relPath}`,
              }));
            }
            return coletados;
          })
        );
        for (const r of resultadosPorEntrada) {
          todosArquivos.push(...r);
        }

        const novos = agruparArquivos(todosArquivos, modo);
        if (novos.length === 0) {
          setErro("Nenhum arquivo Word (.docx/.doc), PDF ou texto encontrado nas pastas arrastadas.");
          return;
        }

        setArquivoZip(null);
        setGruposPasta((prev) => mesclarGrupos(prev, novos));
      } finally {
        setLendoPastas(false);
      }
      return;
    }

    const file = e.dataTransfer.files?.[0];
    if (file && file.name.toLowerCase().endsWith(".zip")) {
      setGruposPasta(null);
      setArquivoZip(file);
      setErro(null);
    } else {
      setErro("Arraste uma ou mais pastas de pacientes, ou um arquivo .zip.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!arquivoZip && !gruposPasta) return;

    setCarregando(true);
    setErro(null);

    try {
      if (gruposPasta && gruposPasta.length > 0) {
        const CONCORRENCIA = 4;
        const importados: PacienteImportado[] = [];
        const falhas: { nome: string; motivo: string }[] = [];
        const filaOriginal = [...gruposPasta];
        let concluidos = 0;
        let proximoIndice = 0;

        setProgresso({
          atual: 0,
          total: filaOriginal.length,
          nomeAtual: `Processando ${Math.min(CONCORRENCIA, filaOriginal.length)} em paralelo...`,
        });

        async function lerJsonSeguro(res: Response) {
          const texto = await res.text();
          try {
            return JSON.parse(texto);
          } catch {
            return { detail: texto.slice(0, 180) || `Erro HTTP ${res.status}` };
          }
        }

        async function trabalhador() {
          while (true) {
            const idx = proximoIndice++;
            if (idx >= filaOriginal.length) break;
            const grupo = filaOriginal[idx];

            try {
              const token = await getToken();
              const formData = new FormData();
              formData.append("nome_pasta", grupo.nome);
              formData.append("modo", modo);
              if (tagLote.trim()) formData.append("tag_lote", tagLote.trim());
              const datasObj: Record<string, string> = {};
              for (const f of grupo.files) {
                formData.append("files", f, f.name);
                if (f.lastModified) {
                  datasObj[f.name] = new Date(f.lastModified).toISOString();
                }
              }
              formData.append("file_dates", JSON.stringify(datasObj));

              const endpoint = token
                ? `${API_DIRETA}/pacientes/importar-pasta-paciente`
                : "/api/pacientes/importar-pasta-paciente";

              const res = await fetch(endpoint, {
                method: "POST",
                headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                body: formData,
              });
              const data = await lerJsonSeguro(res);
              if (!res.ok) {
                falhas.push({
                  nome: grupo.nome,
                  motivo: data.detail || `Erro HTTP ${res.status}`,
                });
              } else {
                importados.push(data);
                // Remove da fila visual quem já foi importado com sucesso
                setGruposPasta((prev) => {
                  const next = (prev || []).filter((g) => g.nome !== grupo.nome);
                  return next.length > 0 ? next : null;
                });
              }
            } catch (errItem: unknown) {
              falhas.push({
                nome: grupo.nome,
                motivo: errItem instanceof Error ? errItem.message : "Falha de rede",
              });
            } finally {
              concluidos += 1;
              setProgresso({
                atual: concluidos,
                total: filaOriginal.length,
                nomeAtual: grupo.nome,
              });
            }
          }
        }

        const workers = Array.from(
          { length: Math.min(CONCORRENCIA, filaOriginal.length) },
          () => trabalhador()
        );
        await Promise.all(workers);

        if (importados.length === 0 && falhas.length > 0) {
          throw new Error(`${falhas[0].nome}: ${falhas[0].motivo}`);
        }

        const totalEvolucoes = importados.reduce((acc, item) => acc + (item.evolucoes || 0), 0);
        const totalAnexos = importados.reduce((acc, item) => acc + (item.anexos || 0), 0);

        const consolidado = new Map<number, PacienteImportado>();
        for (const item of importados) {
          const prev = consolidado.get(item.id);
          if (prev) {
            prev.evolucoes += item.evolucoes || 0;
            prev.anexos = (prev.anexos || 0) + (item.anexos || 0);
          } else {
            consolidado.set(item.id, { ...item });
          }
        }

        const listaFinal = Array.from(consolidado.values());
        setResultado({
          ok: true,
          total_pacientes: listaFinal.length,
          total_evolucoes: totalEvolucoes,
          total_anexos: totalAnexos,
          pacientes: listaFinal,
          falhas,
        });
      } else if (arquivoZip) {
        const formData = new FormData();
        formData.append("file", arquivoZip);
        formData.append("modo", modo);
        if (tagLote.trim()) formData.append("tag_lote", tagLote.trim());

        const res = await fetch("/api/pacientes/importar-zip", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.detail || "Erro ao processar o arquivo.");
        }
        setResultado(data);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Falha ao enviar arquivos. Tente novamente.";
      setErro(msg);
    } finally {
      setCarregando(false);
      setProgresso(null);
    }
  }

  return (
    <Modal open={open} onClose={handleClose} title="Importar Histórico da Clínica">
      {resultado ? (
        <div className="space-y-5 py-2">
          <div className="flex flex-col items-center justify-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="mt-3 text-lg font-bold">Importação Concluída com Sucesso!</h3>
            <p className="mt-1 text-sm text-muted">
              Pacientes, prontuários e documentos originais organizados e isolados na sua conta.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-border bg-card p-3 text-center">
              <div className="text-2xl font-extrabold text-primary">{resultado.total_pacientes}</div>
              <div className="text-[11px] font-semibold text-muted">Pacientes</div>
            </div>
            <div className="rounded-xl border border-border bg-card p-3 text-center">
              <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                {resultado.total_evolucoes}
              </div>
              <div className="text-[11px] font-semibold text-muted">Evoluções</div>
            </div>
            <div className="rounded-xl border border-border bg-card p-3 text-center">
              <div className="text-2xl font-extrabold text-sky-600 dark:text-sky-400">
                {resultado.total_anexos ?? 0}
              </div>
              <div className="text-[11px] font-semibold text-muted">Anexos Salvos</div>
            </div>
          </div>

          {resultado.pacientes.length > 0 && (
            <div className="max-h-52 overflow-y-auto rounded-xl border border-border bg-card p-2 space-y-1">
              {resultado.pacientes.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium hover:bg-accent-soft"
                >
                  <div className="flex items-center gap-2 truncate">
                    <UserCheck className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span className="truncate font-semibold text-fg">{p.nome}</span>
                  </div>
                  <span className="shrink-0 text-muted">
                    {p.evolucoes} {p.evolucoes === 1 ? "registro" : "registros"} · {p.anexos ?? 0}{" "}
                    {(p.anexos ?? 0) === 1 ? "arquivo" : "arquivos"}
                  </span>
                </div>
              ))}
            </div>
          )}

          {resultado.falhas && resultado.falhas.length > 0 && (
            <div className="max-h-32 overflow-y-auto rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs space-y-1">
              <div className="font-bold text-amber-700 dark:text-amber-300">
                {resultado.falhas.length} pasta(s) com aviso (continuam na fila se quiser tentar de novo):
              </div>
              {resultado.falhas.map((f, i) => (
                <div key={i} className="text-[11px] text-amber-800 dark:text-amber-200">
                  • <strong>{f.nome}</strong>: {f.motivo}
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              handleClose();
              onSucesso();
            }}
            className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95"
          >
            Ver Meus Pacientes
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Seletor de Tipo de Pasta */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={carregando}
              onClick={() => {
                setModo("pacientes");
                setGruposPasta(null);
              }}
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                modo === "pacientes"
                  ? "border-primary bg-primary/5"
                  : "border-border bg-card hover:bg-accent-soft/40"
              }`}
            >
              <Users className={`h-4 w-4 mt-0.5 shrink-0 ${modo === "pacientes" ? "text-primary" : "text-muted"}`} />
              <div>
                <div className="text-xs font-bold text-fg">Pasta de Pacientes</div>
                <div className="text-[11px] text-muted leading-tight mt-0.5">
                  Subpastas por paciente com prontuário e anamnese
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={carregando}
              onClick={() => {
                setModo("testes_neuro");
                setGruposPasta(null);
              }}
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                modo === "testes_neuro"
                  ? "border-primary bg-primary/5"
                  : "border-border bg-card hover:bg-accent-soft/40"
              }`}
            >
              <Brain className={`h-4 w-4 mt-0.5 shrink-0 ${modo === "testes_neuro" ? "text-primary" : "text-muted"}`} />
              <div>
                <div className="text-xs font-bold text-fg">Testes Neuropsicológicos</div>
                <div className="text-[11px] text-muted leading-tight mt-0.5">
                  Vincula laudos/testes já feitos aos pacientes
                </div>
              </div>
            </button>
          </div>

          {/* Campo opcional de Tag / Pasta de Origem */}
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-fg">
              Etiqueta / Pasta de origem <span className="font-normal text-muted">(opcional)</span>
            </label>
            <input
              type="text"
              value={tagLote}
              onChange={(e) => setTagLote(e.target.value)}
              disabled={carregando}
              placeholder="Ex: Economic Saúde NV, Particular, Unimed..."
              className="w-full rounded-xl border border-border bg-card px-3 py-2 text-xs text-fg placeholder:text-muted focus:border-primary focus:outline-none"
            />
          </div>

          {/* Alerta de Confidencialidade */}
          <div className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-emerald-800 dark:text-emerald-300">
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
            <div>
              <span className="font-bold">100% Confidencial & Isolado (CFP / LGPD)</span>
              <p className="mt-0.5 text-[11px] opacity-90">
                Os dados entram exclusivos na sua conta. Todos os arquivos originais ficam salvos na aba Documentos de cada paciente.
              </p>
            </div>
          </div>

          {/* Área de Seleção / Arrastar múltiplas pastas */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setArrastando(true);
            }}
            onDragLeave={() => setArrastando(false)}
            onDrop={handleDrop}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition-all ${
              arrastando
                ? "border-primary bg-primary/5"
                : gruposPasta || arquivoZip
                ? "border-primary/50 bg-accent-soft/30"
                : "border-border hover:border-primary/40 hover:bg-accent-soft/20"
            }`}
          >
            <input
              ref={zipInputRef}
              type="file"
              accept=".zip,application/zip,application/x-zip-compressed"
              className="hidden"
              onChange={handleZipChange}
              disabled={carregando}
            />
            <input
              ref={pastaInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handlePastaChange}
              disabled={carregando}
              {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
            />

            {lendoPastas ? (
              <div className="flex flex-col items-center gap-2 py-4">
                <Loader2 className="h-7 w-7 animate-spin text-primary" />
                <div className="text-xs font-semibold text-fg">Lendo pastas e arquivos...</div>
              </div>
            ) : gruposPasta && gruposPasta.length > 0 ? (
              <div className="w-full space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-fg">
                    {gruposPasta.length}{" "}
                    {gruposPasta.length === 1 ? "paciente na fila" : "pacientes na fila"}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={carregando}
                      onClick={() => pastaInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-[11px] font-bold text-white hover:opacity-95"
                    >
                      <Plus className="h-3 w-3" />
                      Adicionar Pasta
                    </button>
                    <button
                      type="button"
                      disabled={carregando}
                      onClick={() => setGruposPasta(null)}
                      className="text-[11px] font-semibold text-muted hover:text-fg"
                    >
                      Limpar
                    </button>
                  </div>
                </div>

                <div className="max-h-36 overflow-y-auto rounded-xl border border-border bg-card p-1.5 text-left space-y-1">
                  {gruposPasta.map((g) => (
                    <div
                      key={g.nome}
                      className="flex items-center justify-between rounded-lg px-2.5 py-1 text-xs hover:bg-accent-soft/40"
                    >
                      <span className="truncate font-medium text-fg">
                        {g.nome}{" "}
                        <span className="text-[11px] text-muted">({g.files.length} arq.)</span>
                      </span>
                      <button
                        type="button"
                        disabled={carregando}
                        onClick={() =>
                          setGruposPasta((prev) => {
                            const next = (prev || []).filter((x) => x.nome !== g.nome);
                            return next.length > 0 ? next : null;
                          })
                        }
                        className="text-muted hover:text-red-500"
                        title="Remover da fila"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <p className="text-[11px] text-muted">
                  Dica: você pode continuar arrastando mais pastas direto do Windows pra cá.
                </p>
              </div>
            ) : arquivoZip ? (
              <div className="flex flex-col items-center gap-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <FileArchive className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-fg truncate max-w-[280px]">{arquivoZip.name}</div>
                  <div className="text-xs text-muted">
                    {(arquivoZip.size / (1024 * 1024)).toFixed(2)} MB
                  </div>
                </div>
                <button
                  type="button"
                  disabled={carregando}
                  onClick={() => zipInputRef.current?.click()}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Trocar arquivo
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 w-full">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted/10 text-muted">
                  <Upload className="h-5 w-5" />
                </div>
                <div className="text-xs font-semibold text-fg">
                  Arraste <span className="text-primary font-bold">várias pastas de uma vez</span> para cá
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={carregando}
                    onClick={() => pastaInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95"
                  >
                    <FolderOpen className="h-4 w-4" />
                    Selecionar Pasta do PC
                  </button>
                  <button
                    type="button"
                    disabled={carregando}
                    onClick={() => zipInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-fg hover:bg-accent-soft"
                  >
                    <FileArchive className="h-4 w-4" />
                    Ou enviar .ZIP
                  </button>
                </div>
                <div className="text-[11px] text-muted">
                  Suporta <strong>Word (.docx)</strong>, <strong>PDF</strong>, imagens e texto — sem precisar compactar
                </div>
              </div>
            )}
          </div>

          {progresso && (
            <div className="space-y-1.5 rounded-xl border border-border bg-card p-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="truncate">Processando: {progresso.nomeAtual}</span>
                <span className="shrink-0 text-primary">
                  {progresso.atual}/{progresso.total}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-accent-soft">
                <div
                  className="h-full bg-accent transition-all duration-300"
                  style={{ width: `${Math.round((progresso.atual / progresso.total) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Dica */}
          <div className="rounded-xl border border-border bg-card p-3 text-[11.5px] text-muted space-y-1">
            <div className="font-semibold text-fg flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Como organizar:
            </div>
            <p>
              {modo === "pacientes"
                ? "Selecione várias pastas no Windows e arraste todas para a caixa acima (ou clique em + Adicionar Pasta). Cadastramos cada paciente, extraímos anamnese/prontuário/atestados e anexamos os originais."
                : "Arraste a pasta ou os arquivos dos Testes Neuropsicológicos já feitos. A IA vincula ao paciente certo, anexa nos Documentos e registra a síntese no prontuário."}
            </p>
          </div>

          {erro && (
            <div className="flex items-center gap-2 rounded-lg bg-red-500/10 p-3 text-xs font-semibold text-red-600 dark:text-red-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{erro}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={carregando}
              className="rounded-xl border border-border px-4 py-2.5 text-xs font-semibold text-muted hover:bg-accent-soft"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={(!arquivoZip && !gruposPasta) || carregando}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50"
            >
              {carregando ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {progresso ? `Importando ${progresso.atual}/${progresso.total}...` : "Processando com IA..."}
                </>
              ) : (
                "Iniciar Importação"
              )}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
