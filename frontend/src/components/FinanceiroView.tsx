"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  DollarSign,
  ExternalLink,
  Filter,
  Printer,
  Receipt,
  Search,
  TrendingUp,
  User,
  X,
  FileSpreadsheet,
} from "lucide-react";
import type { ResumoFinanceiro, SessaoPendenteFinanceiro, Recibo } from "@/lib/api";
import { formatDataBrasilia, formatHoraBrasilia } from "@/lib/format";

type Props = {
  resumoInicial: ResumoFinanceiro;
};

export function FinanceiroView({ resumoInicial }: Props) {
  const [resumo, setResumo] = useState<ResumoFinanceiro>(resumoInicial);
  const [abaAtiva, setAbaAtiva] = useState<"recibos" | "pendentes">("recibos");
  const [busca, setBusca] = useState("");
  const [linkCopiadoToken, setLinkCopiadoToken] = useState<string | null>(null);

  // Modal de Baixa de Pagamento
  const [sessaoParaBaixa, setSessaoParaBaixa] = useState<SessaoPendenteFinanceiro | null>(null);
  const [formaPagamento, setFormaPagamento] = useState("Pix");
  const [valorBaixa, setValorBaixa] = useState<string>("200.00");
  const [salvandoBaixa, setSalvandoBaixa] = useState(false);
  const [sucessoBaixa, setSucessoBaixa] = useState<string | null>(null);

  function abrirModalBaixa(sessao: SessaoPendenteFinanceiro) {
    setSessaoParaBaixa(sessao);
    setFormaPagamento("Pix");
    setValorBaixa(sessao.valor_cobrado ? String(sessao.valor_cobrado) : "200.00");
    setSucessoBaixa(null);
  }

  async function handleConfirmarBaixa() {
    if (!sessaoParaBaixa) return;
    setSalvandoBaixa(true);
    try {
      const valorNum = parseFloat(valorBaixa.replace(",", ".")) || 0;
      const res = await fetch(`/api/sessoes/${sessaoParaBaixa.id}/pagamento`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status_pagamento: "pago",
          forma_pagamento: formaPagamento,
          valor_cobrado: valorNum,
        }),
      });

      if (!res.ok) {
        throw new Error("Erro na comunicação com o servidor");
      }

      // Atualiza estado local
      setResumo((prev) => {
        const novasPendentes = prev.sessoes_pendentes.filter((s) => s.id !== sessaoParaBaixa.id);
        const novoPendente = Math.max(0, prev.total_pendente - valorNum);
        return {
          ...prev,
          total_pendente: novoPendente,
          sessoes_pendentes: novasPendentes,
        };
      });

      setSucessoBaixa(`Pagamento de ${sessaoParaBaixa.paciente_nome} confirmado com sucesso!`);
      setTimeout(() => {
        setSessaoParaBaixa(null);
        setSucessoBaixa(null);
      }, 1200);
    } catch (err: any) {
      alert("Erro ao confirmar pagamento: " + (err?.message || "Tente novamente"));
    } finally {
      setSalvandoBaixa(false);
    }
  }

  function copiarLinkValidacao(token: string) {
    const url = `${window.location.origin}/validar/recibo/${token}`;
    navigator.clipboard.writeText(url);
    setLinkCopiadoToken(token);
    setTimeout(() => setLinkCopiadoToken(null), 2500);
  }

  function exportarCarneLeao() {
    if (resumo.recibos.length === 0) {
      alert("Nenhum recibo emitido para exportar.");
      return;
    }

    const cabecalhos = [
      "Data Pagamento",
      "Numero Recibo",
      "Mes Referencia",
      "Nome Paciente",
      "CPF Paciente",
      "Pagador Responsavel",
      "CPF Pagador",
      "Valor (R$)",
      "Descricao / Codigo Carne-Leao",
      "Forma Pagamento",
      "Autenticacao / Token",
    ];

    const linhas = resumo.recibos.map((r) => [
      formatDataBrasilia(r.data_emissao || r.criado_em),
      r.numero_recibo,
      r.mes_referencia,
      `"${(r.paciente_nome || "").replace(/"/g, '""')}"`,
      r.paciente_cpf || "",
      `"${(r.paciente_nome || "").replace(/"/g, '""')}"`,
      r.paciente_cpf || "",
      Number(r.valor).toFixed(2).replace(".", ","),
      `"Serviços Psicológicos Clínicos - Despesa Médica / Saúde"`,
      r.forma_pagamento || "Pix",
      r.token_validacao || "",
    ]);

    const csvContent =
      "\uFEFF" + [cabecalhos.join(";"), ...linhas.map((l) => l.join(";"))].join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `Carne_Leao_Contabilidade_${resumo.mes_referencia_atual.replace("/", "_")}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // Filtros de busca
  const recibosFiltrados = resumo.recibos.filter((r) => {
    if (!busca) return true;
    const termo = busca.toLowerCase();
    return (
      r.numero_recibo.toLowerCase().includes(termo) ||
      (r.paciente_nome && r.paciente_nome.toLowerCase().includes(termo)) ||
      (r.paciente_cpf && r.paciente_cpf.includes(termo)) ||
      r.mes_referencia.includes(termo)
    );
  });

  const pendentesFiltradas = resumo.sessoes_pendentes.filter((s) => {
    if (!busca) return true;
    const termo = busca.toLowerCase();
    return (
      s.paciente_nome.toLowerCase().includes(termo) ||
      (s.paciente_telefone && s.paciente_telefone.includes(termo))
    );
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Cards de Métricas no Topo */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Faturamento do Mês */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-muted">Faturamento do Mês</span>
            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-500">
              {resumo.mes_referencia_atual}
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-[15px] font-bold text-muted">R$</span>
            <span className="text-[28px] font-extrabold tracking-tight text-fg">
              {resumo.faturamento_mes.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[12px] text-muted">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
            <span>Recibos quitados e emitidos</span>
          </div>
        </div>

        {/* Card 2: Total a Receber */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-muted">Total a Receber</span>
            <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-500">
              {resumo.sessoes_pendentes.length} {resumo.sessoes_pendentes.length === 1 ? "sessão" : "sessões"}
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-[15px] font-bold text-muted">R$</span>
            <span className="text-[28px] font-extrabold tracking-tight text-amber-400">
              {resumo.total_pendente.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[12px] text-muted">
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            <span>Consultas realizadas pendentes</span>
          </div>
        </div>

        {/* Card 3: Recibos Emitidos */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-muted">Recibos no Mês</span>
            <Receipt className="h-4 w-4 text-accent" />
          </div>
          <div className="mt-3 text-[28px] font-extrabold tracking-tight text-fg">
            {resumo.qtd_recibos_mes}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[12px] text-muted">
            <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
            <span>Válidos para IRPF e convênios</span>
          </div>
        </div>

        {/* Card 4: Faturamento Anual */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-muted">Faturamento Anual</span>
            <CalendarCheck className="h-4 w-4 text-muted" />
          </div>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-[15px] font-bold text-muted">R$</span>
            <span className="text-[28px] font-extrabold tracking-tight text-fg">
              {resumo.faturamento_ano.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[12px] text-muted">
            <span>Exercício fiscal corrente</span>
          </div>
        </div>
      </div>

      {/* Barra de Navegação de Abas e Busca */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-[0_8px_24px_var(--color-shadow)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          {/* Botões de Aba — grid de 2 colunas iguais no celular (antes eram dois
              botões largos lado a lado e o segundo quebrava em duas linhas), e os
              rótulos encurtam abaixo de sm pra caber sem quebrar. */}
          <div className="grid shrink-0 grid-cols-2 gap-1.5 rounded-xl border border-border bg-sidebar p-1 sm:inline-flex sm:gap-2">
            <button
              onClick={() => setAbaAtiva("recibos")}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-[13.5px] font-bold transition-all sm:px-4 ${
                abaAtiva === "recibos"
                  ? "bg-card text-fg shadow-sm"
                  : "text-muted md:hover:text-fg"
              }`}
            >
              <Receipt className="h-4 w-4 shrink-0" />
              <span className="sm:hidden">Recibos</span>
              <span className="hidden sm:inline">Recibos Emitidos</span>
              <span className="rounded-full bg-border px-2 py-0.5 text-[11px] font-bold text-fg">
                {resumo.recibos.length}
              </span>
            </button>

            <button
              onClick={() => setAbaAtiva("pendentes")}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-[13.5px] font-bold transition-all sm:px-4 ${
                abaAtiva === "pendentes"
                  ? "bg-card text-fg shadow-sm"
                  : "text-muted md:hover:text-fg"
              }`}
            >
              <Clock className="h-4 w-4 shrink-0 text-amber-500" />
              <span className="sm:hidden">A receber</span>
              <span className="hidden sm:inline">A Receber (Baixa)</span>
              {resumo.sessoes_pendentes.length > 0 && (
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-400">
                  {resumo.sessoes_pendentes.length}
                </span>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={exportarCarneLeao}
              className="flex min-h-11 items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 text-[13px] font-bold text-emerald-600 transition hover:bg-emerald-500/20 active:scale-95 cursor-pointer dark:text-emerald-400"
              title="Exportar planilha compatível com Carnê-Leão e Contador (Excel/CSV)"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Exportar Carnê-Leão</span>
            </button>

            {/* Campo de Busca */}
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder={abaAtiva === "recibos" ? "Buscar recibo, paciente ou CPF" : "Buscar por paciente"}
                enterKeyHint="search"
                autoCapitalize="none"
                autoCorrect="off"
                className="min-h-11 w-full rounded-xl border border-border bg-sidebar py-2 pl-9 pr-11 text-[13.5px] text-fg placeholder:text-muted focus:border-accent focus:outline-none"
              />
              {busca && (
                <button
                  onClick={() => setBusca("")}
                  aria-label="Limpar busca"
                  className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted md:hover:text-fg"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Conteúdo da Aba: Recibos Emitidos */}
      {abaAtiva === "recibos" && (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-[17px] font-bold text-fg">Extrato de Recibos de Honorários</h2>
              <p className="text-[13px] text-muted">
                Documentos emitidos com validade fiscal e comprovação jurídica perante planos de saúde e Receita Federal
              </p>
            </div>
          </div>

          {recibosFiltrados.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Receipt className="h-12 w-12 text-muted/40 mb-3" />
              <p className="text-[15px] font-bold text-fg">Nenhum recibo encontrado</p>
              <p className="mt-1 text-[13px] text-muted max-w-sm">
                {busca
                  ? "Nenhum recibo corresponde aos termos digitados na busca."
                  : "Para emitir um novo recibo, acesse a ficha do paciente na aba 'Recibos'."}
              </p>
              <Link
                href="/pacientes"
                className="mt-4 rounded-xl bg-accent px-4 py-2 text-[13.5px] font-bold text-white transition-opacity hover:opacity-90"
              >
                Ir para Pacientes
              </Link>
            </div>
          ) : (
            <>
            {/* CELULAR: um cartão por recibo. A tabela de 7 colunas tinha 739px de
                largura numa tela de 301px — virava rolagem lateral e metade das
                informações (valor, ações) ficava escondida fora da tela. */}
            <ul className="flex flex-col gap-3 md:hidden">
              {recibosFiltrados.map((recibo) => (
                <li
                  key={recibo.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-sidebar/40 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-[15px] font-bold text-fg">
                        {recibo.paciente_nome || "Paciente"}
                      </div>
                      {recibo.paciente_cpf && (
                        <div className="font-mono text-[12px] text-muted">
                          CPF {recibo.paciente_cpf}
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 text-right text-[17px] font-extrabold text-emerald-500">
                      R${" "}
                      {Number(recibo.valor).toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </div>
                  </div>

                  <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[12.5px]">
                    <div>
                      <dt className="text-muted">Recibo</dt>
                      <dd className="font-mono font-bold text-fg">{recibo.numero_recibo}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Competência</dt>
                      <dd className="font-semibold text-fg">{recibo.mes_referencia}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Emissão</dt>
                      <dd className="font-semibold text-fg">
                        {formatDataBrasilia(recibo.data_emissao)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Pagamento</dt>
                      <dd className="font-semibold text-fg">{recibo.forma_pagamento}</dd>
                    </div>
                  </dl>

                  <div className="flex gap-2">
                    <a
                      href={`/recibos/${recibo.id}/imprimir`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 text-[13px] font-bold text-fg active:bg-sidebar"
                    >
                      <Printer className="h-4 w-4 text-accent" />
                      <span>Imprimir / PDF</span>
                    </a>
                    <button
                      onClick={() => copiarLinkValidacao(recibo.token_validacao)}
                      aria-label="Copiar link de validação"
                      className="flex min-h-11 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted active:bg-sidebar"
                    >
                      {linkCopiadoToken === recibo.token_validacao ? (
                        <Check className="h-4 w-4 text-emerald-500" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="rolagem-contida hidden overflow-x-auto md:block">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border text-[12px] font-bold uppercase tracking-wider text-muted">
                    <th className="py-3 px-3">Recibo</th>
                    <th className="py-3 px-3">Paciente</th>
                    <th className="py-3 px-3">Competência</th>
                    <th className="py-3 px-3">Emissão</th>
                    <th className="py-3 px-3">Pagamento</th>
                    <th className="py-3 px-3 text-right">Valor Total</th>
                    <th className="py-3 px-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-[13.5px]">
                  {recibosFiltrados.map((recibo) => (
                    <tr key={recibo.id} className="hover:bg-sidebar/50 transition-colors">
                      {/* Número do Recibo */}
                      <td className="py-3 px-3 font-mono font-bold text-fg">
                        <span className="rounded bg-sidebar px-2 py-1 border border-border">
                          {recibo.numero_recibo}
                        </span>
                      </td>

                      {/* Paciente */}
                      <td className="py-3 px-3">
                        <div className="font-bold text-fg">{recibo.paciente_nome || "Paciente"}</div>
                        {recibo.paciente_cpf && (
                          <div className="font-mono text-[11.5px] text-muted">
                            CPF: {recibo.paciente_cpf}
                          </div>
                        )}
                      </td>

                      {/* Competência / Mês */}
                      <td className="py-3 px-3 text-muted font-medium">
                        {recibo.mes_referencia}
                      </td>

                      {/* Data de Emissão */}
                      <td className="py-3 px-3 text-muted">
                        {formatDataBrasilia(recibo.data_emissao)}
                      </td>

                      {/* Forma de Pagamento */}
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-sidebar border border-border px-2.5 py-0.5 text-[12px] font-semibold text-fg">
                          {recibo.forma_pagamento}
                        </span>
                      </td>

                      {/* Valor Total */}
                      <td className="py-3 px-3 text-right font-extrabold text-emerald-400">
                        R$ {Number(recibo.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      {/* Ações */}
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {/* Botão Imprimir / Salvar PDF em Nova Aba */}
                          <a
                            href={`/recibos/${recibo.id}/imprimir`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-sidebar px-2.5 py-1.5 text-[12px] font-bold text-fg transition-colors hover:bg-card hover:border-accent"
                            title="Abrir recibo pronto para impressão/PDF em nova aba"
                          >
                            <Printer className="h-3.5 w-3.5 text-accent" />
                            <span>Imprimir / PDF</span>
                          </a>

                          {/* Copiar Link de Validação Pública */}
                          <button
                            onClick={() => copiarLinkValidacao(recibo.token_validacao)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-sidebar p-1.5 text-muted transition-colors hover:text-fg hover:border-border"
                            title="Copiar link de autenticação pública para enviar ao paciente/plano"
                          >
                            {linkCopiadoToken === recibo.token_validacao ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      )}

      {/* Conteúdo da Aba: Sessões Pendentes de Pagamento */}
      {abaAtiva === "pendentes" && (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-[17px] font-bold text-fg">Consultas com Pagamento Pendente</h2>
              <p className="text-[13px] text-muted">
                Sessões já realizadas que ainda não receberam baixa ou confirmação de pagamento
              </p>
            </div>
          </div>

          {pendentesFiltradas.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <CheckCircle2 className="h-12 w-12 text-emerald-500/60 mb-3" />
              <p className="text-[15px] font-bold text-fg">Tudo em dia!</p>
              <p className="mt-1 text-[13px] text-muted max-w-sm">
                Não há nenhuma consulta realizada com pagamento pendente no momento.
              </p>
            </div>
          ) : (
            <>
            {/* CELULAR: cartões em vez de tabela de 6 colunas. O botão "Confirmar
                Pago", que é a ação principal da tela, ficava fora da área visível. */}
            <ul className="flex flex-col gap-3 md:hidden">
              {pendentesFiltradas.map((sessao) => (
                <li
                  key={sessao.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-sidebar/40 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/pacientes/${sessao.paciente_id}?aba=recibos`}
                        // -my-2/py-2: dá altura de toque ao nome sem abrir buraco no cartão
                        className="-my-2 flex items-center gap-1.5 py-2 text-[15px] font-bold text-fg"
                      >
                        <span className="truncate">{sessao.paciente_nome}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted" />
                      </Link>
                      {sessao.paciente_telefone && (
                        <div className="text-[12.5px] text-muted">{sessao.paciente_telefone}</div>
                      )}
                    </div>
                    <div className="shrink-0 text-right text-[17px] font-extrabold text-fg">
                      R${" "}
                      {Number(sessao.valor_cobrado || 200).toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[12.5px] text-muted">
                    <span className="font-semibold text-fg">
                      {formatDataBrasilia(sessao.data_hora)} às {formatHoraBrasilia(sessao.data_hora)}
                    </span>
                    <span aria-hidden>·</span>
                    <span className="capitalize">{sessao.modalidade || "Presencial"}</span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-500">
                      <Clock className="h-3 w-3" />
                      Pendente
                    </span>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => abrirModalBaixa(sessao)}
                      className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-[13.5px] font-bold text-white active:bg-emerald-700"
                    >
                      <Check className="h-4 w-4" />
                      <span>Confirmar Pago</span>
                    </button>
                    <Link
                      href={`/pacientes/${sessao.paciente_id}?aba=recibos`}
                      className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 text-[13px] font-bold text-fg active:bg-sidebar"
                    >
                      <Receipt className="h-4 w-4 text-accent" />
                      <span>Recibo</span>
                    </Link>
                  </div>
                </li>
              ))}
            </ul>

            <div className="rolagem-contida hidden overflow-x-auto md:block">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border text-[12px] font-bold uppercase tracking-wider text-muted">
                    <th className="py-3 px-3">Data & Horário</th>
                    <th className="py-3 px-3">Paciente</th>
                    <th className="py-3 px-3">Modalidade</th>
                    <th className="py-3 px-3">Status Sessão</th>
                    <th className="py-3 px-3 text-right">Valor Estimado</th>
                    <th className="py-3 px-3 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-[13.5px]">
                  {pendentesFiltradas.map((sessao) => (
                    <tr key={sessao.id} className="hover:bg-sidebar/50 transition-colors">
                      {/* Data & Horário */}
                      <td className="py-3 px-3 text-fg font-medium">
                        <div className="font-bold">{formatDataBrasilia(sessao.data_hora)}</div>
                        <div className="text-[12px] text-muted">{formatHoraBrasilia(sessao.data_hora)}</div>
                      </td>

                      {/* Paciente */}
                      <td className="py-3 px-3">
                        <Link
                          href={`/pacientes/${sessao.paciente_id}?aba=recibos`}
                          className="font-bold text-fg hover:text-accent hover:underline inline-flex items-center gap-1.5"
                        >
                          <span>{sessao.paciente_nome}</span>
                          <ExternalLink className="h-3 w-3 text-muted" />
                        </Link>
                        {sessao.paciente_telefone && (
                          <div className="text-[11.5px] text-muted">{sessao.paciente_telefone}</div>
                        )}
                      </td>

                      {/* Modalidade */}
                      <td className="py-3 px-3 text-muted capitalize">
                        {sessao.modalidade || "Presencial"}
                      </td>

                      {/* Status da Sessão */}
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-400">
                          <Clock className="h-3 w-3" />
                          <span>Pendente</span>
                        </span>
                      </td>

                      {/* Valor Estimado */}
                      <td className="py-3 px-3 text-right font-extrabold text-fg">
                        R$ {Number(sessao.valor_cobrado || 200).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      {/* Ação: Dar Baixa */}
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => abrirModalBaixa(sessao)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[12.5px] font-bold text-white transition-colors hover:bg-emerald-500"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Confirmar Pago</span>
                          </button>

                          <Link
                            href={`/pacientes/${sessao.paciente_id}?aba=recibos`}
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-sidebar px-2.5 py-1.5 text-[12px] font-bold text-fg transition-colors hover:bg-card hover:border-accent"
                            title="Emitir recibo para este paciente"
                          >
                            <Receipt className="h-3.5 w-3.5 text-accent" />
                            <span>Emitir Recibo</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      )}

      {/* Modal Rápido de Confirmação de Baixa */}
      {sessaoParaBaixa && (
        // No celular sobe do rodapé (items-end) e não passa de 85% da altura visível:
        // com o teclado aberto o modal centralizado ficava cortado sem rolagem.
        <div className="animar-fundo fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="animar-folha rolagem-contida max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-border bg-card p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pb-6">
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <div className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-emerald-400" />
                <h3 className="text-[17px] font-bold text-fg">Confirmar Pagamento</h3>
              </div>
              <button
                onClick={() => setSessaoParaBaixa(null)}
                aria-label="Fechar"
                className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted transition-colors active:bg-sidebar md:hover:bg-sidebar md:hover:text-fg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {sucessoBaixa ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400 mb-2" />
                <p className="text-[15px] font-bold text-fg">{sucessoBaixa}</p>
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-4">
                <div className="rounded-xl border border-border bg-sidebar p-3 text-[13px]">
                  <div className="text-muted">Paciente</div>
                  <div className="font-bold text-fg text-[14.5px]">{sessaoParaBaixa.paciente_nome}</div>
                  <div className="mt-1 text-muted">
                    Sessão em {formatDataBrasilia(sessaoParaBaixa.data_hora)} às {formatHoraBrasilia(sessaoParaBaixa.data_hora)}
                  </div>
                </div>

                <div>
                  <label className="block text-[12.5px] font-bold text-fg mb-1">
                    Valor Recebido (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={valorBaixa}
                    onChange={(e) => setValorBaixa(e.target.value)}
                    inputMode="decimal"
                    className="min-h-11 w-full rounded-xl border border-border bg-sidebar px-3 py-2 text-[14px] font-bold text-fg focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-bold text-fg mb-1">
                    Forma de Pagamento *
                  </label>
                  <select
                    value={formaPagamento}
                    onChange={(e) => setFormaPagamento(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-border bg-sidebar px-3 py-2 text-[13.5px] text-fg focus:border-accent focus:outline-none"
                  >
                    <option value="Pix">Pix</option>
                    <option value="Cartão de Crédito">Cartão de Crédito</option>
                    <option value="Cartão de Débito">Cartão de Débito</option>
                    <option value="Dinheiro">Dinheiro</option>
                    <option value="Transferência Bancária">Transferência Bancária</option>
                  </select>
                </div>

                {/* No celular os dois botões ocupam a largura toda e a ação principal
                    vem por último (perto do polegar); do sm pra cima volta ao canto. */}
                <div className="mt-2 flex items-center gap-3 border-t border-border pt-3 sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setSessaoParaBaixa(null)}
                    disabled={salvandoBaixa}
                    className="min-h-11 flex-1 rounded-xl border border-border px-4 text-[14px] font-semibold text-muted transition-colors active:bg-sidebar sm:flex-none sm:border-0 md:hover:text-fg"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmarBaixa}
                    disabled={salvandoBaixa}
                    className="min-h-11 flex-1 rounded-xl bg-emerald-600 px-5 text-[14px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50 sm:flex-none"
                  >
                    {salvandoBaixa ? "Confirmando..." : "Confirmar Baixa"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
