"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, DollarSign, Percent, Tag, X } from "lucide-react";
import { formatDataBrasilia, formatHoraBrasilia } from "@/lib/format";

export type TipoAtendimentoResumo = {
  id: number;
  nome: string;
  cobranca: "sessao" | "fechado";
  valor: number;
  ativo: boolean;
};

export type SessaoParaBaixa = {
  id: number;
  data_hora: string;
  paciente_nome: string;
  tipo_atendimento_id?: number | null;
  tipo_atendimento_nome?: string | null;
  tipo_atendimento_cobranca?: string | null;
  tipo_atendimento_valor?: number | null;
  valor_cobrado?: number | null;
  desconto_percentual?: number | null;
  desconto_valor?: number | null;
  desconto_motivo?: string | null;
  paciente_desconto_percentual?: number | null;
  paciente_valor_personalizado?: number | null;
};

export type ResultadoBaixa = {
  sessaoId: number;
  valorCobrado: number;
  descontoValor: number;
  descontoPercentual: number;
  descontoMotivo: string | null;
  formaPagamento: string;
  dataPagamento: string;
  tipoAtendimentoId: number | null;
};

const ATALHOS_DESCONTO = [0, 5, 10, 15, 20, 25, 50];

export function ModalBaixaPagamento({
  sessao,
  valorConsultaPadrao = 200,
  onFechar,
  onConfirmado,
}: {
  sessao: SessaoParaBaixa | null;
  valorConsultaPadrao?: number;
  onFechar: () => void;
  onConfirmado: (resultado: ResultadoBaixa) => void;
}) {
  const [valorBase, setValorBase] = useState<string>("200.00");
  const [tipoDesconto, setTipoDesconto] = useState<"percentual" | "fixo">("percentual");
  const [descontoInput, setDescontoInput] = useState<string>("0");
  const [motivoDesconto, setMotivoDesconto] = useState<string>("");
  const [formaPagamento, setFormaPagamento] = useState<string>("Pix");
  const [salvando, setSalvando] = useState(false);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [tipos, setTipos] = useState<TipoAtendimentoResumo[]>([]);
  const [tipoId, setTipoId] = useState<number | null>(null);

  // a lista de tipos é pequena e muda pouco: busca uma vez, na primeira abertura.
  useEffect(() => {
    if (!sessao || tipos.length > 0) return;
    let cancelado = false;
    fetch("/api/tipos-atendimento", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((lista) => {
        if (!cancelado && Array.isArray(lista)) setTipos(lista);
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [sessao, tipos.length]);

  useEffect(() => {
    if (!sessao) return;
    setFormaPagamento("Pix");
    setSucesso(null);
    setErro(null);
    setTipoId(sessao.tipo_atendimento_id ?? null);

    // preço de tabela da sessão: o do tipo de atendimento dela, quando existe;
    // senão o valor único da clínica.
    const valorDoTipo = Number(sessao.tipo_atendimento_valor ?? 0);
    const padrao =
      sessao.tipo_atendimento_cobranca === "sessao" && valorDoTipo > 0
        ? valorDoTipo
        : valorConsultaPadrao > 0
          ? valorConsultaPadrao
          : 200;

    if (sessao.valor_cobrado != null && sessao.valor_cobrado > 0) {
      const descVal = Number(sessao.desconto_valor ?? 0);
      const baseCalc = Number(sessao.valor_cobrado) + descVal;
      setValorBase(baseCalc.toFixed(2));
      if (Number(sessao.desconto_percentual ?? 0) > 0) {
        setTipoDesconto("percentual");
        setDescontoInput(String(Number(sessao.desconto_percentual)));
      } else if (descVal > 0) {
        setTipoDesconto("fixo");
        setDescontoInput(descVal.toFixed(2));
      } else {
        setTipoDesconto("percentual");
        setDescontoInput("0");
      }
      setMotivoDesconto(sessao.desconto_motivo ?? "");
      return;
    }

    if (sessao.paciente_valor_personalizado != null && sessao.paciente_valor_personalizado >= 0) {
      const personalizado = Number(sessao.paciente_valor_personalizado);
      if (personalizado < padrao) {
        setValorBase(padrao.toFixed(2));
        setTipoDesconto("fixo");
        setDescontoInput((padrao - personalizado).toFixed(2));
        setMotivoDesconto("Valor acordado com o paciente");
      } else {
        setValorBase(personalizado.toFixed(2));
        setTipoDesconto("percentual");
        setDescontoInput("0");
        setMotivoDesconto("");
      }
      return;
    }

    setValorBase(padrao.toFixed(2));
    const descPaciente = Number(sessao.paciente_desconto_percentual ?? 0);
    setTipoDesconto("percentual");
    setDescontoInput(descPaciente > 0 ? String(descPaciente) : "0");
    setMotivoDesconto(descPaciente > 0 ? "Desconto padrão do paciente" : "");
  }, [sessao, valorConsultaPadrao]);

  if (!sessao) return null;

  const tipoEscolhido = tipos.find((t) => t.id === tipoId) ?? null;

  function trocarTipo(novoId: number | null) {
    setTipoId(novoId);
    const t = tipos.find((x) => x.id === novoId);
    // só mexe no valor quando o tipo cobra por sessão e tem preço cadastrado;
    // tipo de valor fechado é cobrado à parte, então o campo fica como está.
    if (t && t.cobranca === "sessao" && t.valor > 0) {
      setValorBase(t.valor.toFixed(2));
    }
  }

  const baseNum = Math.max(0, parseFloat(valorBase.replace(",", ".")) || 0);
  const descNum = Math.max(0, parseFloat(descontoInput.replace(",", ".")) || 0);

  let descontoReais = 0;
  let descontoPct = 0;
  if (tipoDesconto === "percentual") {
    descontoPct = Math.min(100, descNum);
    descontoReais = Number(((baseNum * descontoPct) / 100).toFixed(2));
  } else {
    descontoReais = Math.min(baseNum, descNum);
    descontoPct = baseNum > 0 ? Number(((descontoReais / baseNum) * 100).toFixed(2)) : 0;
  }

  const valorFinal = Math.max(0, Number((baseNum - descontoReais).toFixed(2)));

  async function handleConfirmar() {
    if (!sessao) return;
    setSalvando(true);
    setErro(null);
    try {
      const res = await fetch(`/api/sessoes/${sessao.id}/pagamento`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status_pagamento: "pago",
          forma_pagamento: formaPagamento,
          valor_cobrado: valorFinal,
          desconto_valor: descontoReais,
          desconto_percentual: descontoPct,
          desconto_motivo: descontoReais > 0 ? (motivoDesconto.trim() || null) : null,
          tipo_atendimento_id: tipoId,
        }),
      });

      const bruto = await res.text().catch(() => "");
      let data: any = {};
      try {
        data = bruto ? JSON.parse(bruto) : {};
      } catch {
        data = {};
      }

      if (!res.ok) {
        const detalhe = typeof data?.detail === "string" ? data.detail : "";
        throw new Error(
          detalhe ||
            (res.status >= 500
              ? `O servidor falhou ao salvar (erro ${res.status}). A baixa pode não ter sido registrada — recarregue a lista antes de tentar de novo.`
              : `Não foi possível salvar (erro ${res.status}).`),
        );
      }
      const hojeISO =
        data?.sessao?.data_pagamento ||
        new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

      onConfirmado({
        sessaoId: sessao.id,
        valorCobrado: valorFinal,
        descontoValor: descontoReais,
        descontoPercentual: descontoPct,
        descontoMotivo: descontoReais > 0 ? (motivoDesconto.trim() || null) : null,
        formaPagamento,
        dataPagamento: hojeISO,
        tipoAtendimentoId: tipoId,
      });

      setSucesso(`Baixa confirmada! R$ ${valorFinal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} adicionado ao fluxo de caixa.`);
      setTimeout(() => {
        setSucesso(null);
        onFechar();
      }, 1100);
    } catch (err: any) {
      const semRede = err instanceof TypeError;
      setErro(
        semRede
          ? "Sem conexão com o servidor. Confira a internet e tente de novo."
          : err?.message || "Erro ao confirmar pagamento.",
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="animar-fundo fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="animar-folha rolagem-contida max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-border bg-card p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pb-6">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-emerald-500" />
            <h3 className="text-[17px] font-bold text-fg">Confirmar Pagamento</h3>
          </div>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
            className="-mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-sidebar hover:text-fg"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {sucesso ? (
          <div className="py-8 text-center">
            <CheckCircle2 className="mx-auto mb-2 h-12 w-12 text-emerald-500" />
            <p className="text-[15px] font-bold text-fg">{sucesso}</p>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-4">
            <div className="rounded-xl border border-border bg-sidebar p-3 text-[13px]">
              <div className="text-muted">Paciente</div>
              <div className="text-[14.5px] font-bold text-fg">{sessao.paciente_nome}</div>
              <div className="mt-0.5 text-muted">
                Sessão em {formatDataBrasilia(sessao.data_hora)} às {formatHoraBrasilia(sessao.data_hora)}
              </div>
            </div>

            {/* Tipo de atendimento: define o valor de tabela da sessão */}
            <div>
              <label className="mb-1 block text-[12px] font-bold text-fg">
                Tipo de atendimento
              </label>
              <select
                value={tipoId ?? ""}
                onChange={(e) => trocarTipo(e.target.value ? Number(e.target.value) : null)}
                className="min-h-11 w-full rounded-xl border border-border bg-sidebar px-3 py-2 text-[13.5px] text-fg focus:border-accent focus:outline-none"
              >
                <option value="">Sem tipo definido</option>
                {tipos
                  .filter((t) => t.ativo || t.id === sessao.tipo_atendimento_id)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome}
                      {t.cobranca === "sessao" && t.valor > 0
                        ? ` — R$ ${t.valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                        : t.cobranca === "fechado"
                          ? " — valor fechado"
                          : ""}
                    </option>
                  ))}
              </select>
              {tipoEscolhido?.cobranca === "fechado" && (
                <p className="mt-1 text-[11.5px] text-amber-500">
                  Esse tipo é cobrado pelo processo inteiro. O valor abaixo é só a parcela que entra
                  no caixa nesta sessão.
                </p>
              )}
            </div>

            {/* Valor base */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[12px] font-bold text-fg">
                  Valor da Sessão (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={valorBase}
                  onChange={(e) => setValorBase(e.target.value)}
                  inputMode="decimal"
                  className="min-h-11 w-full rounded-xl border border-border bg-sidebar px-3 py-2 text-[14px] font-bold text-fg focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-bold text-fg">
                  Forma de Pagamento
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
            </div>

            {/* Desconto rápido */}
            <div className="rounded-xl border border-border bg-sidebar/50 p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-fg">
                  <Tag className="h-3.5 w-3.5 text-accent" />
                  Desconto
                </span>
                <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-[11.5px] font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setTipoDesconto("percentual");
                      setDescontoInput(descontoPct > 0 ? String(descontoPct) : "0");
                    }}
                    className={`rounded-md px-2.5 py-1 transition-colors ${
                      tipoDesconto === "percentual" ? "bg-accent text-white" : "text-muted hover:text-fg"
                    }`}
                  >
                    %
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTipoDesconto("fixo");
                      setDescontoInput(descontoReais > 0 ? descontoReais.toFixed(2) : "0");
                    }}
                    className={`rounded-md px-2.5 py-1 transition-colors ${
                      tipoDesconto === "fixo" ? "bg-accent text-white" : "text-muted hover:text-fg"
                    }`}
                  >
                    R$
                  </button>
                </div>
              </div>

              {/* Chips de atalho em % */}
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                {ATALHOS_DESCONTO.map((pct) => {
                  const ativo = tipoDesconto === "percentual" && Number(descontoInput) === pct;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => {
                        setTipoDesconto("percentual");
                        setDescontoInput(String(pct));
                      }}
                      className={`rounded-full px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                        ativo
                          ? "bg-accent text-white"
                          : "border border-border bg-card text-muted hover:border-accent hover:text-fg"
                      }`}
                    >
                      {pct === 0 ? "Sem desc." : `${pct}%`}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[12px] font-bold text-muted">
                    {tipoDesconto === "percentual" ? <Percent className="h-3.5 w-3.5" /> : "R$"}
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max={tipoDesconto === "percentual" ? 100 : baseNum}
                    value={descontoInput}
                    onChange={(e) => setDescontoInput(e.target.value)}
                    inputMode="decimal"
                    placeholder="0"
                    className="min-h-10 w-full rounded-xl border border-border bg-card pl-9 pr-3 py-1.5 text-[13.5px] font-bold text-fg focus:border-accent focus:outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={motivoDesconto}
                  onChange={(e) => setMotivoDesconto(e.target.value)}
                  placeholder="Motivo (ex: valor social)"
                  className="min-h-10 w-full rounded-xl border border-border bg-card px-3 py-1.5 text-[13px] text-fg placeholder:text-muted focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            {/* Resumo do valor líquido */}
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-3">
              <div className="flex items-center justify-between text-[12.5px] text-muted">
                <span>Valor base</span>
                <span>R$ {baseNum.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              {descontoReais > 0 && (
                <div className="mt-1 flex items-center justify-between text-[12.5px] font-semibold text-amber-500">
                  <span>Desconto ({descontoPct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%)</span>
                  <span>- R$ {descontoReais.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              )}
              <div className="mt-2 flex items-center justify-between border-t border-emerald-500/20 pt-2">
                <span className="text-[13px] font-bold text-fg">Total a entrar no caixa</span>
                <span className="text-[18px] font-extrabold text-emerald-500">
                  R$ {valorFinal.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {erro && (
              <p className="rounded-lg bg-red-500/10 px-3 py-2 text-[12.5px] font-semibold text-red-500">
                {erro}
              </p>
            )}

            <div className="mt-1 flex items-center gap-3 border-t border-border pt-3 sm:justify-end">
              <button
                type="button"
                onClick={onFechar}
                disabled={salvando}
                className="min-h-11 flex-1 rounded-xl border border-border px-4 text-[14px] font-semibold text-muted transition-colors hover:text-fg sm:flex-none sm:border-0"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmar}
                disabled={salvando}
                className="min-h-11 flex-1 rounded-xl bg-emerald-600 px-5 text-[14px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50 sm:flex-none"
              >
                {salvando ? "Confirmando..." : "Confirmar Baixa"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
