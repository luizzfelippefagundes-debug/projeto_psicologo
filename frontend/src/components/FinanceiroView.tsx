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
          {/* Botões de Aba */}
          <div className="flex items-center gap-2 rounded-xl bg-sidebar p-1 border border-border">
            <button
              onClick={() => setAbaAtiva("recibos")}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-[13.5px] font-bold transition-all ${
                abaAtiva === "recibos"
                  ? "bg-card text-fg shadow-sm"
                  : "text-muted hover:text-fg"
              }`}
            >
              <Receipt className="h-4 w-4" />
              <span>Recibos Emitidos</span>
              <span className="rounded-full bg-border px-2 py-0.5 text-[11px] font-bold text-fg">
                {resumo.recibos.length}
              </span>
            </button>

            <button
              onClick={() => setAbaAtiva("pendentes")}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-[13.5px] font-bold transition-all ${
                abaAtiva === "pendentes"
                  ? "bg-card text-fg shadow-sm"
                  : "text-muted hover:text-fg"
              }`}
            >
              <Clock className="h-4 w-4 text-amber-500" />
              <span>A Receber (Baixa)</span>
              {resumo.sessoes_pendentes.length > 0 && (
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-400">
                  {resumo.sessoes_pendentes.length}
                </span>
              )}
            </button>
          </div>

          {/* Campo de Busca */}
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder={abaAtiva === "recibos" ? "Buscar por recibo, paciente ou CPF..." : "Buscar por paciente..."}
              className="w-full rounded-xl border border-border bg-sidebar pl-9 pr-3 py-2 text-[13.5px] text-fg placeholder:text-muted focus:border-accent focus:outline-none"
            />
            {busca && (
              <button
                onClick={() => setBusca("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-fg"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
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
            <div className="overflow-x-auto">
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
            <div className="overflow-x-auto">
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
          )}
        </div>
      )}

      {/* Modal Rápido de Confirmação de Baixa */}
      {sessaoParaBaixa && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <div className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-emerald-400" />
                <h3 className="text-[17px] font-bold text-fg">Confirmar Pagamento</h3>
              </div>
              <button
                onClick={() => setSessaoParaBaixa(null)}
                className="rounded-lg p-1 text-muted hover:text-fg hover:bg-sidebar transition-colors"
              >
                <X className="h-4 w-4" />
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
                    className="w-full rounded-xl border border-border bg-sidebar px-3 py-2 text-[14px] font-bold text-fg focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[12.5px] font-bold text-fg mb-1">
                    Forma de Pagamento *
                  </label>
                  <select
                    value={formaPagamento}
                    onChange={(e) => setFormaPagamento(e.target.value)}
                    className="w-full rounded-xl border border-border bg-sidebar px-3 py-2 text-[13.5px] text-fg focus:border-accent focus:outline-none"
                  >
                    <option value="Pix">Pix</option>
                    <option value="Cartão de Crédito">Cartão de Crédito</option>
                    <option value="Cartão de Débito">Cartão de Débito</option>
                    <option value="Dinheiro">Dinheiro</option>
                    <option value="Transferência Bancária">Transferência Bancária</option>
                  </select>
                </div>

                <div className="mt-2 flex items-center justify-end gap-3 pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setSessaoParaBaixa(null)}
                    disabled={salvandoBaixa}
                    className="rounded-xl px-4 py-2 text-[13.5px] font-semibold text-muted hover:text-fg transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmarBaixa}
                    disabled={salvandoBaixa}
                    className="rounded-xl bg-emerald-600 px-5 py-2 text-[13.5px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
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
