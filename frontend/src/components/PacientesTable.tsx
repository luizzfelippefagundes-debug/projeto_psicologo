"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CalendarCheck2,
  Check,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  Pencil,
  Search,
  SlidersHorizontal,
  Upload,
  UserCheck2,
  Users,
  UserX,
  X,
} from "lucide-react";

const AVATAR_TONS = [
  "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  "bg-violet-500/12 text-violet-700 dark:text-violet-300",
  "bg-amber-500/12 text-amber-700 dark:text-amber-300",
  "bg-rose-500/12 text-rose-700 dark:text-rose-300",
  "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300",
];

function tomAvatar(id: number): string {
  return AVATAR_TONS[Math.abs(id) % AVATAR_TONS.length];
}

function classeSeloOrigem(origem: string): string {
  const o = origem.toLowerCase();
  if (o.includes("particular")) {
    return "border-sky-500/30 bg-sky-500/15 text-sky-800 dark:text-sky-300";
  }
  if (o.includes("economic") || o.includes("unimed") || o.includes("plano") || o.includes("saúde")) {
    return "border-emerald-500/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300";
  }
  if (o.includes("não atendo") || o.includes("inativo") || o.includes("antigo")) {
    return "border-slate-300 bg-slate-200/80 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-300";
  }
  return "border-border bg-accent-soft text-accent-dark";
}
import { Modal } from "@/components/Modal";
import { ModalImportarHistorico } from "@/components/ModalImportarHistorico";
import { Select } from "@/components/Select";
import {
  formatDataHoraBrasilia,
  formatTelefoneExibicao,
  iniciais,
  labelProcedimento,
  PROCEDIMENTOS,
  type AnamneseListaItem,
  type ContatoBot,
  type Paciente,
} from "@/lib/format";

const API_URL = "/api"; // passa pelo rewrite do Next.js — cookie de sessão nasce no domínio do site

type FormState = {
  nome: string;
  telefone: string;
  email: string;
  dataNascimento: string;
  tipoAtendimento: "individual" | "casal" | "pais";
  tipoProcedimento: string;
  status: "ativo" | "inativo";
  consentimentoLgpd: boolean;
  tags: string[];
  tagInput: string;
};

function pacienteParaFormState(paciente: Paciente): FormState {
  return {
    nome: paciente.nome,
    telefone: paciente.telefone,
    email: paciente.email ?? "",
    dataNascimento: paciente.data_nascimento ?? "",
    tipoAtendimento: paciente.tipo_atendimento,
    tipoProcedimento: paciente.tipo_procedimento ?? "",
    status: paciente.status,
    consentimentoLgpd: paciente.consentimento_lgpd,
    tags: paciente.tags ?? [],
    tagInput: "",
  };
}

function formStateVazio(): FormState {
  return {
    nome: "",
    telefone: "",
    email: "",
    dataNascimento: "",
    tipoAtendimento: "individual",
    tipoProcedimento: "",
    status: "ativo",
    consentimentoLgpd: false,
    tags: [],
    tagInput: "",
  };
}

function ContatosCard({
  contatos,
  onCadastrar,
}: {
  contatos: ContatoBot[];
  onCadastrar: (contato: ContatoBot) => void;
}) {
  return (
      <div className="rounded-2xl border border-border bg-card shadow-[0_8px_24px_var(--color-shadow)]">
      <div className="border-b border-border p-6">
        <h2 className="text-[16px] font-bold">Conversaram mas não agendaram</h2>
        <p className="mt-1 text-[13px] text-muted">
          Pessoas que mandaram mensagem pro assistente do WhatsApp mas ainda não têm
          agendamento.
        </p>
      </div>
      {contatos.length === 0 ? (
        <p className="px-6 py-8 text-center text-[14px] text-muted">
          Ninguém conversou com o bot ainda.
        </p>
      ) : (
        <>
          <ul className="flex flex-col md:hidden">
            {contatos.map((c) => (
              <li
                key={c.telefone_paciente}
                className="flex flex-col gap-2.5 border-b border-border px-5 py-4 last:border-0"
              >
                <div>
                  <div className="text-[14.5px] font-bold">{c.nome_whatsapp ?? "Não informado"}</div>
                  <div className="text-[12.5px] text-muted">
                    {c.telefone_paciente} · {formatDataHoraBrasilia(c.atualizado_em)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onCadastrar(c)}
                  className="self-start rounded-xl border border-border px-3 py-1.5 text-[13px] font-bold text-fg hover:bg-accent-soft"
                >
                  Cadastrar como paciente
                </button>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[560px] border-collapse">
              <thead>
                <tr>
                  {["Nome", "Telefone", "Última mensagem", ""].map((col) => (
                    <th
                      key={col}
                      className="border-b border-border px-6 py-3.5 text-left text-[12.5px] font-bold uppercase tracking-wide text-muted"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {contatos.map((c) => (
                  <tr key={c.telefone_paciente}>
                    <td className="border-b border-border px-6 py-4 text-[14.5px] font-bold last:border-0">
                      {c.nome_whatsapp ?? "Não informado"}
                    </td>
                    <td className="border-b border-border px-6 py-4 text-[14.5px] text-muted">
                      {c.telefone_paciente}
                    </td>
                    <td className="border-b border-border px-6 py-4 text-[14.5px] text-muted">
                      {formatDataHoraBrasilia(c.atualizado_em)}
                    </td>
                    <td className="border-b border-border px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => onCadastrar(c)}
                        className="rounded-xl border border-border px-3 py-1.5 text-[13px] font-bold text-fg hover:bg-accent-soft"
                      >
                        Cadastrar como paciente
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function AnamnesesCard({
  itens,
  onVer,
}: {
  itens: AnamneseListaItem[];
  onVer: (id: number) => void;
}) {
  return (
      <div className="rounded-2xl border border-border bg-card shadow-[0_8px_24px_var(--color-shadow)]">
      <div className="border-b border-border p-6">
        <h2 className="text-[16px] font-bold">Anamneses de tDCS</h2>
        <p className="mt-1 text-[13px] text-muted">
          Pacientes com procedimento de estimulação/neuromodulação e o status do formulário.
        </p>
      </div>
      {itens.length === 0 ? (
        <p className="px-6 py-8 text-center text-[14px] text-muted">
          Nenhum paciente com procedimento de estimulação cadastrado ainda.
        </p>
      ) : (
        <>
          <ul className="flex flex-col md:hidden">
            {itens.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-2.5 border-b border-border px-5 py-4 last:border-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[14.5px] font-bold">{item.nome}</div>
                    <div className="text-[12.5px] text-muted">{item.telefone}</div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      item.respondido_em
                        ? "bg-accent-soft text-accent-dark"
                        : item.enviado_em
                          ? "bg-gold-soft text-gold"
                          : "bg-black/5 text-muted"
                    }`}
                  >
                    {item.respondido_em
                      ? `Respondido em ${formatDataHoraBrasilia(item.respondido_em)}`
                      : item.enviado_em
                        ? "Aguardando resposta"
                        : "Não enviado"}
                  </span>
                </div>
                {item.respondido_em && (
                  <button
                    type="button"
                    onClick={() => onVer(item.id)}
                    className="self-start rounded-xl border border-border px-3 py-1.5 text-[13px] font-bold text-fg hover:bg-accent-soft"
                  >
                    Ver respostas
                  </button>
                )}
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[560px] border-collapse">
              <thead>
                <tr>
                  {["Paciente", "Telefone", "Status", ""].map((col) => (
                    <th
                      key={col}
                      className="border-b border-border px-6 py-3.5 text-left text-[12.5px] font-bold uppercase tracking-wide text-muted"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {itens.map((item) => (
                  <tr key={item.id}>
                    <td className="border-b border-border px-6 py-4 text-[14.5px] font-bold last:border-0">
                      {item.nome}
                    </td>
                    <td className="border-b border-border px-6 py-4 text-[14.5px] text-muted">
                      {item.telefone}
                    </td>
                    <td className="border-b border-border px-6 py-4">
                      <span
                        className={`inline-block rounded-full px-3 py-1 text-[12.5px] font-bold ${
                          item.respondido_em
                            ? "bg-accent-soft text-accent-dark"
                            : item.enviado_em
                              ? "bg-gold-soft text-gold"
                              : "bg-black/5 text-muted"
                        }`}
                      >
                        {item.respondido_em
                          ? `Respondido em ${formatDataHoraBrasilia(item.respondido_em)}`
                          : item.enviado_em
                            ? "Aguardando resposta"
                            : "Não enviado"}
                      </span>
                    </td>
                    <td className="border-b border-border px-6 py-4 text-right">
                      {item.respondido_em && (
                        <button
                          type="button"
                          onClick={() => onVer(item.id)}
                          className="rounded-xl border border-border px-3 py-1.5 text-[13px] font-bold text-fg hover:bg-accent-soft"
                        >
                          Ver respostas
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function PacientesCard({
  pacientes,
  busca,
  onBuscaChange,
  onSelecionar,
  onEditar,
}: {
  pacientes: Paciente[];
  busca: string;
  onBuscaChange: (busca: string) => void;
  onSelecionar: (paciente: Paciente) => void;
  onEditar: (paciente: Paciente) => void;
}) {
  const [origemFiltro, setOrigemFiltro] = useState<string>("__todas__");
  const [statusFiltro, setStatusFiltro] = useState<"todos" | "ativo" | "inativo">("todos");
  const [procFiltro, setProcFiltro] = useState<string>("__todos__");
  const [tagFiltro, setTagFiltro] = useState<string | null>(null);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [pagina, setPagina] = useState(1);
  const POR_PAGINA = 40;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const s = params.get("status");
    if (s === "ativo" || s === "inativo") {
      setStatusFiltro(s);
    }
  }, []);

  const origensDisponiveis = Array.from(
    new Set(pacientes.map((p) => (p.origem_pasta || "").trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, "pt-BR"));
  const temSemOrigem = pacientes.some((p) => !(p.origem_pasta || "").trim());

  const procedimentosDisponiveis = Array.from(
    new Set(pacientes.map((p) => (p.tipo_procedimento || "").trim()).filter(Boolean))
  ).sort();

  const todasTags = Array.from(
    new Set(pacientes.flatMap((p) => p.tags ?? []))
  ).sort((a, b) => a.localeCompare(b, "pt-BR"));

  const termo = busca.trim().toLowerCase();
  const filtrados = pacientes.filter((p) => {
    const matchBusca =
      !termo ||
      p.nome.toLowerCase().includes(termo) ||
      (p.telefone || "").toLowerCase().includes(termo) ||
      (p.origem_pasta || "").toLowerCase().includes(termo) ||
      (p.tags ?? []).some((t) => t.toLowerCase().includes(termo));

    const origemAtual = (p.origem_pasta || "").trim();
    const matchOrigem =
      origemFiltro === "__todas__" ||
      (origemFiltro === "__sem__" ? !origemAtual : origemAtual === origemFiltro);

    const matchStatus = statusFiltro === "todos" || p.status === statusFiltro;
    const matchProc = procFiltro === "__todos__" || (p.tipo_procedimento || "") === procFiltro;
    const matchTag = tagFiltro === null || (p.tags ?? []).includes(tagFiltro);

    return matchBusca && matchOrigem && matchStatus && matchProc && matchTag;
  });

  const qtdFiltrosExtras =
    (statusFiltro !== "todos" ? 1 : 0) +
    (procFiltro !== "__todos__" ? 1 : 0) +
    (tagFiltro !== null ? 1 : 0);

  const temFiltroAtivo =
    Boolean(termo) || origemFiltro !== "__todas__" || qtdFiltrosExtras > 0;

  useEffect(() => {
    setPagina(1);
  }, [termo, origemFiltro, statusFiltro, procFiltro, tagFiltro]);

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const paginados = filtrados.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);

  function limparFiltros() {
    onBuscaChange("");
    setOrigemFiltro("__todas__");
    setStatusFiltro("todos");
    setProcFiltro("__todos__");
    setTagFiltro(null);
  }

  const totalAtivos = pacientes.filter((p) => p.status === "ativo").length;
  const totalInativos = pacientes.length - totalAtivos;
  const totalComSessao = pacientes.filter((p) => Boolean(p.proxima_sessao)).length;
  const totalPastas = origensDisponiveis.length;

  return (
    <div className="space-y-5">
      {/* Faixa de KPIs clicáveis (Cockpit Executivo) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => {
            limparFiltros();
          }}
          className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 text-left transition-all hover:-translate-y-0.5 ${
            !temFiltroAtivo
              ? "border-fg/25 bg-card shadow-[0_6px_20px_var(--color-shadow)]"
              : "border-border bg-card/80 hover:border-fg/20"
          }`}
        >
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Total cadastrados
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-fg">
              {pacientes.length}
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-dark">
            <Users className="h-5 w-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFiltro((s) => (s === "ativo" ? "todos" : "ativo"))}
          className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 text-left transition-all hover:-translate-y-0.5 ${
            statusFiltro === "ativo"
              ? "border-emerald-500/50 bg-emerald-500/8 shadow-[0_6px_20px_var(--color-shadow)]"
              : "border-border bg-card/80 hover:border-emerald-500/35"
          }`}
        >
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Ativos
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-fg">
              {totalAtivos}
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <UserCheck2 className="h-5 w-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFiltro((s) => (s === "inativo" ? "todos" : "inativo"))}
          className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 text-left transition-all hover:-translate-y-0.5 ${
            statusFiltro === "inativo"
              ? "border-amber-500/50 bg-amber-500/10 shadow-[0_6px_20px_var(--color-shadow)]"
              : "border-border bg-card/80 hover:border-amber-500/35"
          }`}
        >
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Inativos
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-fg">
              {totalInativos}
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
            <UserX className="h-5 w-5" />
          </div>
        </button>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-card/80 p-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Com sessão
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-fg">
              {totalComSessao}
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
            <CalendarCheck2 className="h-5 w-5" />
          </div>
        </div>

        <div className="col-span-2 flex items-center justify-between rounded-2xl border border-border bg-card/80 p-4 sm:col-span-1">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Pastas / Convênios
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-fg">
              {totalPastas}
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-400">
            <FolderKanban className="h-5 w-5" />
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card shadow-[0_8px_24px_var(--color-shadow)]">
      <div className="flex flex-col gap-4 border-b border-border p-5 sm:p-6">
        {/* Linha principal: Título + Abas rápidas de Status + Busca + Botão Filtros */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-[16px] font-bold text-fg">
                {statusFiltro === "ativo"
                  ? "Pacientes ativos"
                  : statusFiltro === "inativo"
                    ? "Pacientes inativos"
                    : "Todos os pacientes"}
              </h2>
              <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[12px] font-bold text-accent-dark">
                {temFiltroAtivo ? `${filtrados.length} de ${pacientes.length}` : pacientes.length}
              </span>
            </div>

            {/* Abas rápidas clicáveis: Todos / Ativos / Inativos */}
            <div className="inline-flex items-center rounded-xl border border-border bg-sidebar/70 p-1">
              {(
                [
                  { id: "todos", label: "Todos", qtd: pacientes.length },
                  { id: "ativo", label: "Ativos", qtd: totalAtivos },
                  { id: "inativo", label: "Inativos", qtd: totalInativos },
                ] as const
              ).map((aba) => {
                const ativa = statusFiltro === aba.id;
                return (
                  <button
                    key={aba.id}
                    type="button"
                    onClick={() => setStatusFiltro(aba.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-bold transition ${
                      ativa
                        ? aba.id === "inativo"
                          ? "bg-amber-500/15 text-amber-700 shadow-2xs dark:text-amber-300"
                          : aba.id === "ativo"
                            ? "bg-emerald-500/15 text-emerald-700 shadow-2xs dark:text-emerald-300"
                            : "bg-card text-fg shadow-2xs"
                        : "text-muted hover:text-fg"
                    }`}
                  >
                    <span>{aba.label}</span>
                    <span className="text-[11px] opacity-75">{aba.qtd}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-border bg-accent-soft/60 px-3 py-2 text-[14px] sm:w-[260px] sm:flex-initial">
              <Search className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
              <input
                type="text"
                value={busca}
                onChange={(e) => onBuscaChange(e.target.value)}
                placeholder="Buscar nome, selo ou tag..."
                className="w-full bg-transparent outline-none placeholder:text-muted"
              />
              {busca && (
                <button
                  type="button"
                  onClick={() => onBuscaChange("")}
                  aria-label="Limpar busca"
                  className="text-muted hover:text-fg"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setFiltrosAbertos((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-bold transition ${
                filtrosAbertos || qtdFiltrosExtras > 0
                  ? "border-accent bg-accent-soft text-accent-dark"
                  : "border-border bg-card text-fg hover:bg-accent-soft/60"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filtros</span>
              {qtdFiltrosExtras > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-extrabold text-white">
                  {qtdFiltrosExtras}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Painel expansível de filtros avançados (não polui quando fechado) */}
        {filtrosAbertos && (
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-sidebar/60 p-3.5 sm:grid-cols-3">
            <div>
              <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted">
                Status
              </div>
              <Select
                value={statusFiltro}
                onChange={(v) => setStatusFiltro(v as "todos" | "ativo" | "inativo")}
                options={[
                  { value: "todos", label: "Todos status" },
                  { value: "ativo", label: "Somente ativos" },
                  { value: "inativo", label: "Somente inativos" },
                ]}
              />
            </div>

            <div>
              <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted">
                Procedimento
              </div>
              <Select
                value={procFiltro}
                onChange={(v) => setProcFiltro(v)}
                options={[
                  { value: "__todos__", label: "Todos procedimentos" },
                  ...procedimentosDisponiveis.map((proc) => ({
                    value: proc,
                    label: labelProcedimento(proc),
                  })),
                ]}
              />
            </div>

            <div>
              <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted">
                Tag clínica
              </div>
              <Select
                value={tagFiltro ?? "__todas__"}
                onChange={(v) => setTagFiltro(v === "__todas__" ? null : v)}
                options={[
                  { value: "__todas__", label: "Todas as tags" },
                  ...todasTags.map((t) => ({ value: t, label: t })),
                ]}
              />
            </div>
          </div>
        )}

        {/* Chips rápidos de Selo / Pasta de Origem */}
        {origensDisponiveis.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => setOrigemFiltro("__todas__")}
              className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-bold transition ${
                origemFiltro === "__todas__"
                  ? "bg-accent text-white"
                  : "border border-border bg-sidebar text-muted hover:bg-accent-soft hover:text-fg"
              }`}
            >
              Todos ({pacientes.length})
            </button>
            {origensDisponiveis.map((origem) => {
              const qtd = pacientes.filter((p) => (p.origem_pasta || "").trim() === origem).length;
              const ativo = origemFiltro === origem;
              return (
                <button
                  key={origem}
                  type="button"
                  onClick={() => setOrigemFiltro(ativo ? "__todas__" : origem)}
                  className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-bold transition ${
                    ativo
                      ? "bg-accent text-white"
                      : "border border-border bg-card text-fg hover:bg-accent-soft"
                  }`}
                >
                  {origem} ({qtd})
                </button>
              );
            })}
            {temSemOrigem && (
              <button
                type="button"
                onClick={() => setOrigemFiltro(origemFiltro === "__sem__" ? "__todas__" : "__sem__")}
                className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-bold transition ${
                  origemFiltro === "__sem__"
                    ? "bg-accent text-white"
                    : "border border-border bg-sidebar text-muted hover:bg-accent-soft hover:text-fg"
                }`}
              >
                Sem selo ({pacientes.filter((p) => !(p.origem_pasta || "").trim()).length})
              </button>
            )}
            {temFiltroAtivo && (
              <button
                type="button"
                onClick={limparFiltros}
                className="ml-auto shrink-0 text-[12px] font-semibold text-muted underline hover:text-fg"
              >
                Limpar tudo
              </button>
            )}
          </div>
        )}
      </div>

      {filtrados.length === 0 ? (
        <p className="px-6 py-10 text-center text-[14px] text-muted">Nenhum paciente encontrado.</p>
      ) : (
        <>
          {/* Lista em cards no celular */}
          <ul className="flex flex-col md:hidden">
            {paginados.map((p) => {
              const telFormatado = formatTelefoneExibicao(p.telefone);
              const temDesconto =
                (p.desconto_padrao_percentual ?? 0) > 0 || p.valor_sessao_personalizado != null;
              return (
                <li key={p.id} className="border-b border-border last:border-0">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelecionar(p)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelecionar(p);
                      }
                    }}
                    className="flex w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left active:bg-accent-soft/40"
                  >
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13.5px] font-extrabold ${tomAvatar(p.id)}`}>
                      {iniciais(p.nome)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[14.5px] font-bold">{p.nome}</span>
                        {p.origem_pasta && (
                          <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${classeSeloOrigem(p.origem_pasta)}`}>
                            {p.origem_pasta}
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[12.5px] text-muted">
                        {telFormatado} · {labelProcedimento(p.tipo_procedimento)}
                      </div>
                      {((p.tags ?? []).length > 0 || temDesconto) && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {temDesconto && (
                            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-bold text-emerald-500">
                              {p.valor_sessao_personalizado != null
                                ? `R$ ${Number(p.valor_sessao_personalizado).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                                : `-${Number(p.desconto_padrao_percentual)}%`}
                            </span>
                          )}
                          {(p.tags ?? []).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-bold text-accent-dark"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        p.status === "ativo"
                          ? "bg-accent-soft text-accent-dark"
                          : "bg-black/5 text-muted"
                      }`}
                    >
                      {p.status === "ativo" ? "Ativo" : "Inativo"}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditar(p);
                      }}
                      aria-label="Editar paciente"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-accent-soft hover:text-fg"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={2.25} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Tabela responsiva no desktop e tablet — colunas compactas que cabem sem cortar a ação à direita */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-border text-left text-[11.5px] font-bold uppercase tracking-wider text-muted">
                  <th className="py-3.5 pl-5 pr-3">Paciente</th>
                  <th className="px-3 py-3.5 whitespace-nowrap">Telefone</th>
                  <th className="px-3 py-3.5">Atendimento</th>
                  <th className="hidden px-3 py-3.5 whitespace-nowrap lg:table-cell">Próxima sessão</th>
                  <th className="px-3 py-3.5 whitespace-nowrap">Status</th>
                  <th className="w-14 py-3.5 pl-2 pr-5 text-right">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginados.map((p) => {
                  const telFormatado = formatTelefoneExibicao(p.telefone);
                  const semTelefone = telFormatado === "Sem telefone";
                  const temDesconto =
                    (p.desconto_padrao_percentual ?? 0) > 0 || p.valor_sessao_personalizado != null;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => onSelecionar(p)}
                      className="group cursor-pointer transition-colors hover:bg-accent-soft/40"
                    >
                      <td className="py-3.5 pl-5 pr-3">
                        <div className="flex items-center gap-3">
                          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold ${tomAvatar(p.id)}`}>
                            {iniciais(p.nome)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[14px] font-bold leading-snug text-fg">
                                {p.nome}
                              </span>
                              {p.origem_pasta && (
                                <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${classeSeloOrigem(p.origem_pasta)}`}>
                                  {p.origem_pasta}
                                </span>
                              )}
                            </div>
                            {((p.tags ?? []).length > 0 || temDesconto) && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                {temDesconto && (
                                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400">
                                    {p.valor_sessao_personalizado != null
                                      ? `Valor R$ ${Number(p.valor_sessao_personalizado).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                                      : `Desconto ${Number(p.desconto_padrao_percentual)}%`}
                                  </span>
                                )}
                                {(p.tags ?? []).slice(0, 3).map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-semibold text-muted"
                                  >
                                    {tag}
                                  </span>
                                ))}
                                {(p.tags ?? []).length > 3 && (
                                  <span className="rounded-full bg-accent-soft/60 px-2 py-0.5 text-[10.5px] font-semibold text-muted">
                                    +{(p.tags ?? []).length - 3}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-[13.5px]">
                        <span className={semTelefone ? "italic text-muted/60" : "text-muted"}>
                          {telFormatado}
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="text-[13.5px] font-medium leading-snug text-fg">
                          {labelProcedimento(p.tipo_procedimento)}
                        </div>
                        <div className="text-[12px] capitalize text-muted">
                          {p.tipo_atendimento}
                        </div>
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-3.5 text-[13.5px] text-muted lg:table-cell">
                        {p.proxima_sessao ? formatDataHoraBrasilia(p.proxima_sessao) : "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5">
                        <span
                          className={`inline-block rounded-full px-2.5 py-1 text-[12px] font-bold ${
                            p.status === "ativo"
                              ? "bg-accent-soft text-accent-dark"
                              : "bg-black/5 text-muted"
                          }`}
                        >
                          {p.status === "ativo" ? "Ativo" : "Inativo"}
                        </span>
                      </td>
                      <td className="py-3.5 pl-2 pr-5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span className="hidden items-center gap-1 rounded-lg bg-accent-soft/80 px-2.5 py-1 text-[11.5px] font-bold text-fg opacity-0 transition group-hover:opacity-100 lg:inline-flex">
                            Abrir
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditar(p);
                            }}
                            aria-label={`Editar ${p.nome}`}
                            title="Editar paciente"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-accent-soft hover:text-fg"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={2.25} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Paginação limpa no rodapé */}
      {totalPaginas > 1 && (
        <div className="flex items-center justify-between border-t border-border px-5 py-3.5 text-[13px]">
          <span className="text-muted">
            Mostrando{" "}
            <strong className="text-fg">
              {(paginaAtual - 1) * POR_PAGINA + 1}–{Math.min(paginaAtual * POR_PAGINA, filtrados.length)}
            </strong>{" "}
            de <strong className="text-fg">{filtrados.length}</strong>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={paginaAtual <= 1}
              onClick={() => setPagina((p) => Math.max(1, p - 1))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-fg transition hover:bg-accent-soft disabled:opacity-40"
              aria-label="Página anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 text-[12.5px] font-bold text-fg">
              {paginaAtual} / {totalPaginas}
            </span>
            <button
              type="button"
              disabled={paginaAtual >= totalPaginas}
              onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-fg transition hover:bg-accent-soft disabled:opacity-40"
              aria-label="Próxima página"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

export function PacientesTable({
  pacientes,
  contatos,
  anamneses,
  abaAtiva,
  prefillNovoPaciente,
}: {
  pacientes: Paciente[];
  contatos: ContatoBot[];
  anamneses: AnamneseListaItem[];
  abaAtiva: "pacientes" | "contatos" | "anamneses";
  prefillNovoPaciente?: { nome?: string; dataNascimento?: string };
}) {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [modalAberto, setModalAberto] = useState(false);
  const [modalImportarAberto, setModalImportarAberto] = useState(false);
  const [pacienteEditando, setPacienteEditando] = useState<Paciente | null>(null);
  const [form, setForm] = useState<FormState>(formStateVazio());
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (prefillNovoPaciente) {
      abrirCriacao(prefillNovoPaciente);
    }
    // roda só uma vez, no carregamento — abrirCriacao muda a cada render mas não
    // precisa disparar o efeito de novo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function abrirCriacao(prefill?: { nome?: string; telefone?: string; dataNascimento?: string }) {
    setPacienteEditando(null);
    setForm(prefill ? { ...formStateVazio(), ...prefill } : formStateVazio());
    setErro(null);
    setModalAberto(true);
  }

  function abrirEdicao(paciente: Paciente) {
    setPacienteEditando(paciente);
    setForm(pacienteParaFormState(paciente));
    setErro(null);
    setModalAberto(true);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);

    if (!pacienteEditando && !form.tipoProcedimento) {
      setErro("Selecione o tipo de procedimento.");
      return;
    }

    setSalvando(true);

    const payload: Record<string, unknown> = {
      nome: form.nome,
      telefone: form.telefone,
      email: form.email || null,
      data_nascimento: form.dataNascimento || null,
      tipo_atendimento: form.tipoAtendimento,
      consentimento_lgpd: form.consentimentoLgpd,
      tags: form.tags,
    };
    if (form.tipoProcedimento) {
      payload.tipo_procedimento = form.tipoProcedimento;
    }
    if (pacienteEditando) {
      payload.status = form.status;
    }

    const url = pacienteEditando
      ? `${API_URL}/pacientes/${pacienteEditando.id}`
      : `${API_URL}/pacientes`;
    const method = pacienteEditando ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErro(data.detail ?? "Não deu pra salvar o paciente.");
      setSalvando(false);
      return;
    }

    setSalvando(false);
    setModalAberto(false);
    router.refresh();
  }

  async function handleExcluir() {
    if (!pacienteEditando) return;
    const confirmado = confirm(
      `Excluir "${pacienteEditando.nome}"? Isso apaga também todas as sessões e anamneses desse ` +
        "paciente — não é possível desfazer. Se só quiser tirá-lo da lista de pacientes ativos, use " +
        'o campo "Status" (Inativo) em vez de excluir.'
    );
    if (!confirmado) return;

    setSalvando(true);
    const res = await fetch(`${API_URL}/pacientes/${pacienteEditando.id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErro(data.detail ?? "Não deu pra excluir o paciente.");
      setSalvando(false);
      return;
    }
    setSalvando(false);
    setModalAberto(false);
    router.refresh();
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={() => setModalImportarAberto(true)}
          className="flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-[13.5px] font-bold text-fg transition hover:bg-accent-soft hover:border-primary/40 shadow-sm"
          title="Importar pacientes e prontuários antigos de pastas (.zip)"
        >
          <Upload className="h-4 w-4 text-primary" />
          Importar Histórico (.zip)
        </button>
        <button
          type="button"
          onClick={() => abrirCriacao()}
          className="rounded-xl bg-accent px-4 py-2.5 text-[13.5px] font-bold text-white transition-colors hover:bg-accent-dark"
        >
          + Novo paciente
        </button>
      </div>

      <div className="mb-4 flex gap-2 overflow-x-auto">
        <Link
          href="/pacientes?aba=pacientes"
          className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-[13.5px] font-bold ${
            abaAtiva === "pacientes"
              ? "bg-accent text-white"
              : "border border-border bg-card text-fg"
          }`}
        >
          Pacientes
        </Link>
        <Link
          href="/pacientes?aba=contatos"
          className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-[13.5px] font-bold ${
            abaAtiva === "contatos"
              ? "bg-accent text-white"
              : "border border-border bg-card text-fg"
          }`}
        >
          Contatos{contatos.length > 0 ? ` (${contatos.length})` : ""}
        </Link>
        <Link
          href="/pacientes?aba=anamneses"
          className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-[13.5px] font-bold ${
            abaAtiva === "anamneses"
              ? "bg-accent text-white"
              : "border border-border bg-card text-fg"
          }`}
        >
          Anamneses
        </Link>
      </div>

      {abaAtiva === "contatos" ? (
        <ContatosCard
          contatos={contatos}
          onCadastrar={(c) =>
            abrirCriacao({ nome: c.nome_whatsapp ?? "", telefone: c.telefone_paciente })
          }
        />
      ) : abaAtiva === "anamneses" ? (
        <AnamnesesCard itens={anamneses} onVer={(id) => router.push(`/pacientes/${id}`)} />
      ) : (
        <PacientesCard
          pacientes={pacientes}
          busca={busca}
          onBuscaChange={setBusca}
          onSelecionar={(p) => router.push(`/pacientes/${p.id}`)}
          onEditar={abrirEdicao}
        />
      )}

      <ModalImportarHistorico
        open={modalImportarAberto}
        onClose={() => setModalImportarAberto(false)}
        onSucesso={() => router.refresh()}
      />

      <Modal
        open={modalAberto}
        onClose={() => setModalAberto(false)}
        title={pacienteEditando ? "Editar paciente" : "Novo paciente"}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col">
            <label htmlFor="nome" className="mb-1.5 text-sm font-semibold">
              Nome
            </label>
            <input
              id="nome"
              required
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
              placeholder="Nome completo"
              className="rounded-xl border-[1.5px] border-border bg-[var(--color-accent-soft)] px-3 py-2.5 text-[14.5px] outline-none focus:border-accent"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col">
              <label htmlFor="telefone" className="mb-1.5 text-sm font-semibold">
                Telefone
              </label>
              <input
                id="telefone"
                type="tel"
                required
                value={form.telefone}
                onChange={(e) => setForm({ ...form, telefone: e.target.value })}
                placeholder="11999999999"
                className="rounded-xl border-[1.5px] border-border bg-[var(--color-accent-soft)] px-3 py-2.5 text-[14.5px] outline-none focus:border-accent"
              />
            </div>
            <div className="flex flex-col">
              <label htmlFor="email" className="mb-1.5 text-sm font-semibold">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="opcional"
                className="rounded-xl border-[1.5px] border-border bg-[var(--color-accent-soft)] px-3 py-2.5 text-[14.5px] outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="flex flex-col">
            <label htmlFor="data-nascimento" className="mb-1.5 text-sm font-semibold">
              Data de nascimento
            </label>
            <input
              id="data-nascimento"
              type="date"
              value={form.dataNascimento}
              onChange={(e) => setForm({ ...form, dataNascimento: e.target.value })}
              className="rounded-xl border-[1.5px] border-border bg-[var(--color-accent-soft)] px-3 py-2.5 text-[14.5px] outline-none focus:border-accent"
            />
          </div>

          <div className="flex flex-col">
            <label htmlFor="tipo-procedimento" className="mb-1.5 text-sm font-semibold">
              Tipo de procedimento
            </label>
            <Select
              id="tipo-procedimento"
              value={form.tipoProcedimento}
              onChange={(value) => setForm({ ...form, tipoProcedimento: value })}
              placeholder="Selecione..."
              options={PROCEDIMENTOS.map((proc) => ({ value: proc.value, label: proc.label }))}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col">
              <label htmlFor="tipo" className="mb-1.5 text-sm font-semibold">
                Tipo de atendimento
              </label>
              <Select
                id="tipo"
                value={form.tipoAtendimento}
                onChange={(value) =>
                  setForm({ ...form, tipoAtendimento: value as "individual" | "casal" | "pais" })
                }
                options={[
                  { value: "individual", label: "Individual" },
                  { value: "casal", label: "Casal" },
                  { value: "pais", label: "Pais" },
                ]}
              />
            </div>
            {pacienteEditando && (
              <div className="flex flex-col">
                <label htmlFor="status" className="mb-1.5 text-sm font-semibold">
                  Status
                </label>
                <Select
                  id="status"
                  value={form.status}
                  onChange={(value) => setForm({ ...form, status: value as "ativo" | "inativo" })}
                  options={[
                    { value: "ativo", label: "Ativo" },
                    { value: "inativo", label: "Inativo" },
                  ]}
                />
              </div>
            )}
          </div>

          <div className="flex flex-col">
            <label className="mb-1.5 text-sm font-semibold">Palavras-chave</label>
            <div className="flex flex-wrap gap-1.5 rounded-xl border-[1.5px] border-border bg-[var(--color-accent-soft)] px-3 py-2.5 focus-within:border-accent">
              {form.tags.map((tag) => (
                <span
                  key={tag}
                  className="flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-[12px] font-bold text-white"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, tags: form.tags.filter((t) => t !== tag) })}
                    className="ml-0.5 opacity-70 hover:opacity-100"
                    aria-label={`Remover ${tag}`}
                  >
                    ×
                  </button>
                </span>
              ))}
              <input
                type="text"
                value={form.tagInput}
                onChange={(e) => setForm({ ...form, tagInput: e.target.value })}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === ",") && form.tagInput.trim()) {
                    e.preventDefault();
                    const nova = form.tagInput.trim().toLowerCase();
                    if (!form.tags.includes(nova)) {
                      setForm({ ...form, tags: [...form.tags, nova], tagInput: "" });
                    } else {
                      setForm({ ...form, tagInput: "" });
                    }
                  } else if (e.key === "Backspace" && !form.tagInput && form.tags.length > 0) {
                    setForm({ ...form, tags: form.tags.slice(0, -1) });
                  }
                }}
                placeholder={form.tags.length === 0 ? "Digite e pressione Enter..." : ""}
                className="min-w-[140px] flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-muted"
              />
            </div>
            <p className="mt-1 text-[11.5px] text-muted">
              Ex: tdcs, ansiedade, adolescente — pressione Enter ou vírgula pra adicionar
            </p>
          </div>

          {pacienteEditando?.consentimento_lgpd ? (
            <p className="flex items-center gap-1.5 text-[13px] text-muted">
              <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
              Consentimento LGPD registrado em{" "}
              {pacienteEditando.consentimento_lgpd_data &&
                formatDataHoraBrasilia(pacienteEditando.consentimento_lgpd_data)}
            </p>
          ) : (
            <label className="flex items-start gap-2.5 text-[13.5px]">
              <input
                type="checkbox"
                required
                checked={form.consentimentoLgpd}
                onChange={(e) => setForm({ ...form, consentimentoLgpd: e.target.checked })}
                className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
              />
              <span>
                O paciente consentiu explicitamente com o tratamento dos seus dados de saúde,
                conforme a LGPD.
              </span>
            </label>
          )}

          {erro && <p className="text-[13px] font-semibold text-red-600">{erro}</p>}

          <div className="flex items-center justify-between gap-4 pt-1">
            {pacienteEditando ? (
              <button
                type="button"
                onClick={handleExcluir}
                disabled={salvando}
                className="text-[13.5px] font-semibold text-red-600 hover:underline disabled:opacity-60"
              >
                Excluir paciente
              </button>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={salvando}
              className="rounded-xl bg-accent px-5 py-2.5 text-[14.5px] font-bold text-white transition-colors hover:bg-accent-dark disabled:opacity-60"
            >
              {salvando ? "Salvando..." : pacienteEditando ? "Salvar alterações" : "Criar paciente"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
