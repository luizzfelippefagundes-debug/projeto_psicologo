"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  DollarSign,
  Eye,
  EyeOff,
  ExternalLink,
  Printer,
  Receipt,
  Search,
  Tag,
  TrendingUp,
  X,
  FileSpreadsheet,
} from "lucide-react";
import type { ResumoFinanceiro, SessaoPagaFinanceiro, SessaoPendenteFinanceiro } from "@/lib/api";
import { formatDataBrasilia, formatHoraBrasilia, formatTelefoneExibicao } from "@/lib/format";
import { ModalBaixaPagamento, type ResultadoBaixa } from "@/components/ModalBaixaPagamento";

type Props = {
  resumoInicial: ResumoFinanceiro;
};

function calcularValorEstimado(sessao: SessaoPendenteFinanceiro, valorPadrao: number): number {
  if (sessao.valor_cobrado != null && sessao.valor_cobrado > 0) {
    return Number(sessao.valor_cobrado);
  }
  if (sessao.paciente_valor_personalizado != null && sessao.paciente_valor_personalizado >= 0) {
    return Number(sessao.paciente_valor_personalizado);
  }
  // preço de tabela: o do tipo de atendimento da sessão quando houver
  const valorDoTipo = Number(sessao.tipo_atendimento_valor ?? 0);
  const base =
    sessao.tipo_atendimento_cobranca === "sessao" && valorDoTipo > 0 ? valorDoTipo : valorPadrao;
  const descPct = Number(sessao.paciente_desconto_percentual ?? 0);
  return Number((base * (1 - descPct / 100)).toFixed(2));
}

export function FinanceiroView({ resumoInicial }: Props) {
  const [resumo, setResumo] = useState<ResumoFinanceiro>(resumoInicial);
  const valorPadrao = resumo.valor_consulta_padrao ?? 200;
  const sessoesPagas = resumo.sessoes_pagas ?? [];

  const [abaAtiva, setAbaAtiva] = useState<"caixa" | "pendentes" | "recibos">(() => {
    if ((resumoInicial.sessoes_pendentes?.length ?? 0) > 0) return "pendentes";
    if ((resumoInicial.sessoes_pagas?.length ?? 0) > 0) return "caixa";
    return "recibos";
  });
  const [busca, setBusca] = useState("");
  const [linkCopiadoToken, setLinkCopiadoToken] = useState<string | null>(null);
  const [sessaoParaBaixa, setSessaoParaBaixa] = useState<SessaoPendenteFinanceiro | null>(null);
  const [valoresVisiveis, setValoresVisiveis] = useState(() => {
    if (typeof window === "undefined") return true;
    return localStorage.getItem("financeiro-valores-visiveis") !== "0";
  });

  function alternarValoresVisiveis() {
    setValoresVisiveis((prev) => {
      const novo = !prev;
      localStorage.setItem("financeiro-valores-visiveis", novo ? "1" : "0");
      return novo;
    });
  }

  function ocultar(valorFormatado: string): string {
    return valoresVisiveis ? valorFormatado : "••••";
  }

  function handleBaixaConfirmada(resultado: ResultadoBaixa) {
    if (!sessaoParaBaixa) return;
    const estimadoAnterior = calcularValorEstimado(sessaoParaBaixa, valorPadrao);
    const novaEntradaPaga: SessaoPagaFinanceiro = {
      id: sessaoParaBaixa.id,
      data_hora: sessaoParaBaixa.data_hora,
      data_pagamento: resultado.dataPagamento,
      modalidade: sessaoParaBaixa.modalidade,
      status: sessaoParaBaixa.status,
      status_pagamento: "pago",
      forma_pagamento: resultado.formaPagamento,
      valor_cobrado: resultado.valorCobrado,
      desconto_valor: resultado.descontoValor,
      desconto_percentual: resultado.descontoPercentual,
      desconto_motivo: resultado.descontoMotivo,
      paciente_id: sessaoParaBaixa.paciente_id,
      paciente_nome: sessaoParaBaixa.paciente_nome,
      paciente_telefone: sessaoParaBaixa.paciente_telefone,
    };

    setResumo((prev) => {
      const novasPendentes = prev.sessoes_pendentes.filter((s) => s.id !== resultado.sessaoId);
      const novoPendente = Math.max(0, Number((prev.total_pendente - estimadoAnterior).toFixed(2)));
      const pagasAnteriores = prev.sessoes_pagas ?? [];
      return {
        ...prev,
        faturamento_mes: Number((prev.faturamento_mes + resultado.valorCobrado).toFixed(2)),
        faturamento_ano: Number((prev.faturamento_ano + resultado.valorCobrado).toFixed(2)),
        total_pendente: novoPendente,
        sessoes_pendentes: novasPendentes,
        sessoes_pagas: [novaEntradaPaga, ...pagasAnteriores.filter((s) => s.id !== resultado.sessaoId)],
      };
    });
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

  const pagasFiltradas = sessoesPagas.filter((s) => {
    if (!busca) return true;
    const termo = busca.toLowerCase();
    return (
      s.paciente_nome.toLowerCase().includes(termo) ||
      (s.forma_pagamento && s.forma_pagamento.toLowerCase().includes(termo)) ||
      (s.desconto_motivo && s.desconto_motivo.toLowerCase().includes(termo))
    );
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Cards de Métricas no Topo */}
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={alternarValoresVisiveis}
          className="flex min-h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-[12.5px] font-semibold text-muted transition hover:text-fg"
        >
          {valoresVisiveis ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          {valoresVisiveis ? "Ocultar valores" : "Mostrar valores"}
        </button>
      </div>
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
              {ocultar(resumo.faturamento_mes.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[12px] text-muted">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
            <span>Fluxo de caixa realizado (baixas e pacotes)</span>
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
              {ocultar(resumo.total_pendente.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}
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
              {ocultar(resumo.faturamento_ano.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}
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
          <div className="grid shrink-0 grid-cols-3 gap-1 rounded-xl border border-border bg-sidebar p-1 sm:inline-flex sm:gap-1.5">
            <button
              onClick={() => setAbaAtiva("caixa")}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2.5 text-[13px] font-bold transition-all sm:px-4 ${
                abaAtiva === "caixa"
                  ? "bg-card text-fg shadow-sm"
                  : "text-muted md:hover:text-fg"
              }`}
            >
              <DollarSign className="h-4 w-4 shrink-0 text-emerald-500" />
              <span className="sm:hidden">Caixa</span>
              <span className="hidden sm:inline">Fluxo de Caixa</span>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-500">
                {sessoesPagas.length}
              </span>
            </button>

            <button
              onClick={() => setAbaAtiva("pendentes")}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2.5 text-[13px] font-bold transition-all sm:px-4 ${
                abaAtiva === "pendentes"
                  ? "bg-card text-fg shadow-sm"
                  : "text-muted md:hover:text-fg"
              }`}
            >
              <Clock className="h-4 w-4 shrink-0 text-amber-500" />
              <span className="sm:hidden">Receber</span>
              <span className="hidden sm:inline">A Receber (Baixa)</span>
              {resumo.sessoes_pendentes.length > 0 && (
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-400">
                  {resumo.sessoes_pendentes.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setAbaAtiva("recibos")}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2.5 text-[13px] font-bold transition-all sm:px-4 ${
                abaAtiva === "recibos"
                  ? "bg-card text-fg shadow-sm"
                  : "text-muted md:hover:text-fg"
              }`}
            >
              <Receipt className="h-4 w-4 shrink-0" />
              <span className="sm:hidden">Recibos</span>
              <span className="hidden sm:inline">Recibos</span>
              <span className="rounded-full bg-border px-2 py-0.5 text-[11px] font-bold text-fg">
                {resumo.recibos.length}
              </span>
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

      {/* Conteúdo da Aba: Fluxo de Caixa (Pagamentos Recebidos) */}
      {abaAtiva === "caixa" && (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-[17px] font-bold text-fg">Fluxo de Caixa — Entradas Confirmadas</h2>
              <p className="text-[13px] text-muted">
                Todas as baixas de atendimentos confirmadas entram automaticamente aqui e no faturamento do mês
              </p>
            </div>
          </div>

          {pagasFiltradas.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <DollarSign className="mb-3 h-12 w-12 text-muted/40" />
              <p className="text-[15px] font-bold text-fg">Nenhuma baixa registrada ainda</p>
              <p className="mt-1 max-w-sm text-[13px] text-muted">
                Ao confirmar o pagamento de uma consulta na aba &quot;A Receber (Baixa)&quot;, o valor aparece automaticamente no fluxo de caixa.
              </p>
              {resumo.sessoes_pendentes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAbaAtiva("pendentes")}
                  className="mt-4 rounded-xl bg-emerald-600 px-4 py-2 text-[13.5px] font-bold text-white transition-opacity hover:opacity-90"
                >
                  Ver {resumo.sessoes_pendentes.length} sessões a receber
                </button>
              )}
            </div>
          ) : (
            <>
              <ul className="flex flex-col gap-3 md:hidden">
                {pagasFiltradas.map((sessao) => (
                  <li
                    key={sessao.id}
                    className="flex flex-col gap-2.5 rounded-xl border border-border bg-sidebar/40 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/pacientes/${sessao.paciente_id}`}
                          className="truncate text-[15px] font-bold text-fg hover:text-accent"
                        >
                          {sessao.paciente_nome}
                        </Link>
                        <div className="text-[12px] text-muted">
                          Sessão em {formatDataBrasilia(sessao.data_hora)} · Pago em{" "}
                          {formatDataBrasilia(sessao.data_pagamento || sessao.data_hora)}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-[17px] font-extrabold text-emerald-500">
                          R${" "}
                          {ocultar(Number(sessao.valor_cobrado ?? 0).toLocaleString("pt-BR", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }))}
                        </div>
                        {Number(sessao.desconto_valor ?? 0) > 0 && (
                          <div className="text-[11px] font-bold text-amber-500">
                            Desc. R$ {Number(sessao.desconto_valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[12px]">
                      <span className="rounded-full border border-border bg-card px-2.5 py-0.5 font-semibold text-fg">
                        {sessao.forma_pagamento || "Pix"}
                      </span>
                      {sessao.desconto_motivo && (
                        <span className="text-muted">{sessao.desconto_motivo}</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              <div className="rolagem-contida hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border text-[12px] font-bold uppercase tracking-wider text-muted">
                      <th className="px-3 py-3">Data Baixa</th>
                      <th className="px-3 py-3">Paciente</th>
                      <th className="px-3 py-3">Sessão</th>
                      <th className="px-3 py-3">Pagamento</th>
                      <th className="px-3 py-3">Desconto</th>
                      <th className="px-3 py-3 text-right">Valor Recebido</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-[13.5px]">
                    {pagasFiltradas.map((sessao) => (
                      <tr key={sessao.id} className="transition-colors hover:bg-sidebar/50">
                        <td className="whitespace-nowrap px-3 py-3 font-medium text-fg">
                          {formatDataBrasilia(sessao.data_pagamento || sessao.data_hora)}
                        </td>
                        <td className="px-3 py-3">
                          <Link
                            href={`/pacientes/${sessao.paciente_id}`}
                            className="font-bold text-fg hover:text-accent hover:underline"
                          >
                            {sessao.paciente_nome}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-muted">
                          {formatDataBrasilia(sessao.data_hora)} às {formatHoraBrasilia(sessao.data_hora)}
                        </td>
                        <td className="px-3 py-3">
                          <span className="inline-flex rounded-full border border-border bg-sidebar px-2.5 py-0.5 text-[12px] font-semibold text-fg">
                            {sessao.forma_pagamento || "Pix"}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          {Number(sessao.desconto_valor ?? 0) > 0 ? (
                            <div>
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11.5px] font-bold text-amber-500">
                                -R$ {Number(sessao.desconto_valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                                {Number(sessao.desconto_percentual ?? 0) > 0 && (
                                  <> ({Number(sessao.desconto_percentual).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%)</>
                                )}
                              </span>
                              {sessao.desconto_motivo && (
                                <div className="mt-0.5 text-[11px] text-muted">{sessao.desconto_motivo}</div>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-extrabold text-emerald-500">
                          R${" "}
                          {ocultar(Number(sessao.valor_cobrado ?? 0).toLocaleString("pt-BR", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }))}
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
                      {ocultar(Number(recibo.valor).toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }))}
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
                        R$ {ocultar(Number(recibo.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}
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
            <ul className="rolagem-contida flex max-h-[70vh] flex-col gap-3 overflow-y-auto md:hidden">
              {pendentesFiltradas.map((sessao) => {
                const valorEstimado = calcularValorEstimado(sessao, valorPadrao);
                const temDescontoPadrao =
                  (sessao.paciente_desconto_percentual ?? 0) > 0 ||
                  sessao.paciente_valor_personalizado != null;
                return (
                  <li
                    key={sessao.id}
                    className="flex flex-col gap-3 rounded-xl border border-border bg-sidebar/40 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/pacientes/${sessao.paciente_id}`}
                          className="-my-2 flex items-center gap-1.5 py-2 text-[15px] font-bold text-fg"
                        >
                          <span className="truncate">{sessao.paciente_nome}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted" />
                        </Link>
                        <div className="text-[12.5px] text-muted">
                          {formatTelefoneExibicao(sessao.paciente_telefone)}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-[17px] font-extrabold text-fg">
                          R${" "}
                          {ocultar(valorEstimado.toLocaleString("pt-BR", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }))}
                        </div>
                        {temDescontoPadrao && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-bold text-emerald-500">
                            <Tag className="h-2.5 w-2.5" />
                            Valor especial
                          </span>
                        )}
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
                        onClick={() => setSessaoParaBaixa(sessao)}
                        className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-[13.5px] font-bold text-white active:bg-emerald-700"
                      >
                        <Check className="h-4 w-4" />
                        <span>Dar Baixa / Desconto</span>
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
                );
              })}
            </ul>

            <div className="rolagem-contida hidden max-h-[70vh] overflow-auto md:block">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-card">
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
                  {pendentesFiltradas.map((sessao) => {
                    const valorEstimado = calcularValorEstimado(sessao, valorPadrao);
                    const temDescontoPadrao =
                      (sessao.paciente_desconto_percentual ?? 0) > 0 ||
                      sessao.paciente_valor_personalizado != null;
                    return (
                      <tr key={sessao.id} className="hover:bg-sidebar/50 transition-colors">
                        <td className="py-3 px-3 text-fg font-medium">
                          <div className="font-bold">{formatDataBrasilia(sessao.data_hora)}</div>
                          <div className="text-[12px] text-muted">{formatHoraBrasilia(sessao.data_hora)}</div>
                        </td>

                        <td className="py-3 px-3">
                          <Link
                            href={`/pacientes/${sessao.paciente_id}`}
                            className="font-bold text-fg hover:text-accent hover:underline inline-flex items-center gap-1.5"
                          >
                            <span>{sessao.paciente_nome}</span>
                            <ExternalLink className="h-3 w-3 text-muted" />
                          </Link>
                          <div className="text-[11.5px] text-muted">
                            {formatTelefoneExibicao(sessao.paciente_telefone)}
                          </div>
                        </td>

                        <td className="py-3 px-3 text-muted capitalize">
                          {sessao.modalidade || "Presencial"}
                        </td>

                        <td className="py-3 px-3">
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-400">
                            <Clock className="h-3 w-3" />
                            <span>Pendente</span>
                          </span>
                        </td>

                        <td className="py-3 px-3 text-right">
                          <div className="font-extrabold text-fg">
                            R$ {ocultar(valorEstimado.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}
                          </div>
                          {temDescontoPadrao && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-bold text-emerald-500">
                              <Tag className="h-2.5 w-2.5" />
                              {sessao.paciente_valor_personalizado != null
                                ? "Valor acordado"
                                : `-${Number(sessao.paciente_desconto_percentual)}%`}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setSessaoParaBaixa(sessao)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[12.5px] font-bold text-white transition-colors hover:bg-emerald-500"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Dar Baixa / Desconto</span>
                            </button>

                            <Link
                              href={`/pacientes/${sessao.paciente_id}?aba=recibos`}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-sidebar px-2.5 py-1.5 text-[12px] font-bold text-fg transition-colors hover:bg-card hover:border-accent"
                              title="Emitir recibo para este paciente"
                            >
                              <Receipt className="h-3.5 w-3.5 text-accent" />
                              <span>Recibo</span>
                            </Link>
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
        </div>
      )}

      {/* Modal Rápido de Confirmação de Baixa com Desconto */}
      <ModalBaixaPagamento
        sessao={sessaoParaBaixa}
        valorConsultaPadrao={valorPadrao}
        onFechar={() => setSessaoParaBaixa(null)}
        onConfirmado={handleBaixaConfirmada}
      />
    </div>
  );
}
