"use client";

import { useState } from "react";
import {
  Boxes,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Layers,
  Plus,
  RefreshCw,
  Sparkles,
  X,
  AlertCircle,
  Receipt,
} from "lucide-react";
import type { PacoteSessao } from "@/lib/api";
import { formatDataBrasilia, formatHoraBrasilia, type Paciente, type SessaoHistorico } from "@/lib/format";

type Props = {
  paciente: Paciente;
  pacotesIniciais: PacoteSessao[];
  sessoesDisponiveis?: SessaoHistorico[];
};

export function PacotesTab({ paciente, pacotesIniciais, sessoesDisponiveis = [] }: Props) {
  const [pacotes, setPacotes] = useState<PacoteSessao[]>(pacotesIniciais);
  const [modalNovo, setModalNovo] = useState(false);
  const [modalVincular, setModalVincular] = useState<PacoteSessao | null>(null);

  // Form de Novo Pacote
  const [nome, setNome] = useState("Pacote Mensal - 4 Sessões");
  const [quantidadeTotal, setQuantidadeTotal] = useState(4);
  const [valorTotal, setValorTotal] = useState("600.00");
  const [formaPagamento, setFormaPagamento] = useState("Pix");
  const [statusPagamento, setStatusPagamento] = useState<"pago" | "pendente">("pago");
  const [observacoes, setObservacoes] = useState("");
  const [salvando, setSalvando] = useState(false);

  // Form de Vincular Sessão
  const [sessaoSelecionadaId, setSessaoSelecionadaId] = useState<string>("");
  const [vinculando, setVinculando] = useState(false);

  // Identifica pacote ativo atual
  const pacoteAtivo = pacotes.find((p) => p.status === "ativo");
  const pacotesHistorico = pacotes.filter((p) => p.status !== "ativo");

  // Sessões não vinculadas a nenhum pacote
  const sessoesSemPacote = sessoesDisponiveis.filter(
    (s) => s.status !== "cancelada"
  );

  async function handleCriarPacote(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      const valorNum = parseFloat(valorTotal.replace(",", ".")) || 0;
      const res = await fetch(`/api/pacientes/${paciente.id}/pacotes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome,
          quantidade_total: Number(quantidadeTotal),
          valor_total: valorNum,
          forma_pagamento: formaPagamento,
          status_pagamento: statusPagamento,
          observacoes: observacoes || null,
        }),
      });

      if (!res.ok) throw new Error("Erro ao criar pacote");
      const { id } = await res.json();

      const novoPacote: PacoteSessao = {
        id,
        nome,
        quantidade_total: Number(quantidadeTotal),
        quantidade_utilizada: 0,
        valor_total: valorNum,
        status: "ativo",
        status_pagamento: statusPagamento,
        forma_pagamento: formaPagamento,
        data_contratacao: new Date().toISOString().split("T")[0],
        observacoes,
        criado_em: new Date().toISOString(),
      };

      // Se havia algum ativo, o novo passa a ser o destaque
      setPacotes([novoPacote, ...pacotes]);
      setModalNovo(false);
      resetForm();
    } catch (err: any) {
      alert("Falha ao salvar pacote: " + (err?.message || "Tente novamente"));
    } finally {
      setSalvando(false);
    }
  }

  function resetForm() {
    setNome("Pacote Mensal - 4 Sessões");
    setQuantidadeTotal(4);
    setValorTotal("600.00");
    setFormaPagamento("Pix");
    setStatusPagamento("pago");
    setObservacoes("");
  }

  async function handleVincularSessao(e: React.FormEvent) {
    e.preventDefault();
    if (!modalVincular || !sessaoSelecionadaId) return;
    setVinculando(true);
    try {
      const res = await fetch(`/api/sessoes/${sessaoSelecionadaId}/vincular-pacote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pacote_id: modalVincular.id }),
      });

      if (!res.ok) throw new Error("Erro ao vincular sessão");

      // Atualiza estado local
      setPacotes((prev) =>
        prev.map((p) => {
          if (p.id === modalVincular.id) {
            const novaQtd = p.quantidade_utilizada + 1;
            const novoStatus = novaQtd >= p.quantidade_total ? "concluido" : p.status;
            return {
              ...p,
              quantidade_utilizada: novaQtd,
              status: novoStatus as any,
            };
          }
          return p;
        })
      );

      setModalVincular(null);
      setSessaoSelecionadaId("");
    } catch (err: any) {
      alert("Falha ao vincular sessão: " + (err?.message || "Tente novamente"));
    } finally {
      setVinculando(false);
    }
  }

  async function handleConcluirPacote(pacoteId: number) {
    if (!confirm("Deseja marcar este pacote como concluído?")) return;
    try {
      await fetch(`/api/pacotes/${pacoteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "concluido" }),
      });
      setPacotes((prev) =>
        prev.map((p) => (p.id === pacoteId ? { ...p, status: "concluido" } : p))
      );
    } catch {
      alert("Erro ao concluir pacote");
    }
  }

  return (
    <div className="space-y-6">
      {/* CABEÇALHO DA ABA */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-[17px] font-bold text-fg flex items-center gap-2">
            <Boxes className="h-5 w-5 text-accent" />
            <span>Pacotes de Sessões & Mensalidades</span>
          </h3>
          <p className="text-[13px] text-muted">
            Acordos de múltiplas sessões, controle de saldo e baixa automática de consultas
          </p>
        </div>

        <button
          onClick={() => setModalNovo(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-[13px] font-bold text-white shadow-sm hover:opacity-90 transition-opacity"
        >
          <Plus className="h-4 w-4" />
          <span>Novo Pacote</span>
        </button>
      </div>

      {/* CARD DE DESTAQUE: PACOTE ATIVO VIGENTE */}
      {pacoteAtivo ? (
        <div className="rounded-2xl border-2 border-accent/40 bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] relative overflow-hidden">
          <div className="absolute top-0 right-0 rounded-bl-xl bg-accent px-3 py-1 text-[11px] font-black uppercase tracking-wider text-white">
            Vigente
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2 max-w-md">
              <div className="flex items-center gap-2">
                <h4 className="text-xl font-black text-fg">{pacoteAtivo.nome}</h4>
              </div>
              <p className="text-[13px] text-muted">
                Contratado em {formatDataBrasilia(pacoteAtivo.data_contratacao)}
                {pacoteAtivo.observacoes && ` • ${pacoteAtivo.observacoes}`}
              </p>

              {/* Status de Pagamento */}
              <div className="flex items-center gap-2 pt-1">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                    pacoteAtivo.status_pagamento === "pago"
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                  }`}
                >
                  <Check className="h-3 w-3" />
                  {pacoteAtivo.status_pagamento === "pago" ? "Pago integralmente" : "Pagamento pendente"}
                </span>
                <span className="text-[12px] text-muted">via {pacoteAtivo.forma_pagamento}</span>
              </div>
            </div>

            {/* Contador & Progresso */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 lg:border-l lg:border-border lg:pl-8">
              <div>
                <div className="text-[12px] font-semibold text-muted">Progresso do Pacote</div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold text-fg">
                    {pacoteAtivo.quantidade_utilizada}
                  </span>
                  <span className="text-lg font-bold text-muted">
                    / {pacoteAtivo.quantidade_total} sessões
                  </span>
                </div>
                {/* Barra de Progresso */}
                <div className="mt-2 w-48 h-2.5 rounded-full bg-sidebar border border-border overflow-hidden">
                  <div
                    className="h-full bg-accent rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        (pacoteAtivo.quantidade_utilizada / pacoteAtivo.quantidade_total) * 100
                      )}%`,
                    }}
                  />
                </div>
                <div className="mt-1 text-[11.5px] text-muted font-medium">
                  {pacoteAtivo.quantidade_total - pacoteAtivo.quantidade_utilizada > 0
                    ? `${pacoteAtivo.quantidade_total - pacoteAtivo.quantidade_utilizada} restantes`
                    : "Todas as sessões foram realizadas"}
                </div>
              </div>

              {/* Valor Total */}
              <div>
                <div className="text-[12px] font-semibold text-muted">Valor do Pacote</div>
                <div className="mt-1 text-2xl font-black text-emerald-400">
                  R$ {Number(pacoteAtivo.valor_total).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </div>
                <div className="mt-1 text-[11px] text-muted">
                  ~ R${" "}
                  {(pacoteAtivo.valor_total / pacoteAtivo.quantidade_total).toFixed(2)}{" "}
                  / sessão
                </div>
              </div>

              {/* Ações Rápidas */}
              <div className="flex flex-col gap-2 w-full sm:w-auto">
                {sessoesSemPacote.length > 0 && (
                  <button
                    onClick={() => setModalVincular(pacoteAtivo)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-[12.5px] font-bold text-white hover:opacity-90 transition"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Abater Sessão</span>
                  </button>
                )}

                <button
                  onClick={() => handleConcluirPacote(pacoteAtivo.id)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-sidebar px-3 py-1.5 text-[12px] font-bold text-muted hover:text-fg hover:border-accent transition"
                >
                  <span>Encerrar Pacote</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center bg-card/50">
          <Boxes className="mx-auto h-12 w-12 text-muted/40 mb-3" />
          <h4 className="text-[16px] font-bold text-fg">Nenhum pacote ativo no momento</h4>
          <p className="mt-1 text-[13px] text-muted max-w-md mx-auto">
            Crie um pacote mensal ou de sessões para gerenciar consultas com desconto, quitação antecipada e controle de saldo.
          </p>
          <button
            onClick={() => setModalNovo(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-[13px] font-bold text-white shadow-sm hover:opacity-90 transition"
          >
            <Plus className="h-4 w-4" />
            <span>Contratar Pacote</span>
          </button>
        </div>
      )}

      {/* HISTÓRICO DE PACOTES ANTERIORES */}
      {pacotesHistorico.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]">
          <h4 className="text-[15px] font-bold text-fg mb-3">Histórico de Pacotes Anteriores</h4>

          {/* CELULAR: cartões. A tabela de 5 colunas não cabe em 390px. */}
          <ul className="flex flex-col gap-2.5 md:hidden">
            {pacotesHistorico.map((p) => (
              <li key={p.id} className="rounded-xl border border-border bg-sidebar/40 p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0 truncate text-[14.5px] font-bold text-fg">{p.nome}</span>
                  <span className="shrink-0 rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-semibold capitalize text-muted">
                    {p.status}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
                  <span className="font-mono font-semibold text-fg">
                    {p.quantidade_utilizada}/{p.quantidade_total} sessões
                  </span>
                  <span aria-hidden>·</span>
                  <span className="font-bold text-fg">
                    R$ {Number(p.valor_total).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </span>
                  <span aria-hidden>·</span>
                  <span>{formatDataBrasilia(p.data_contratacao)}</span>
                </div>
              </li>
            ))}
          </ul>

          <div className="rolagem-contida hidden overflow-x-auto md:block">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-[11.5px] font-bold uppercase tracking-wider text-muted">
                  <th className="py-2.5 px-3">Pacote</th>
                  <th className="py-2.5 px-3">Contratação</th>
                  <th className="py-2.5 px-3">Sessões Realizadas</th>
                  <th className="py-2.5 px-3">Valor Total</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-[13px]">
                {pacotesHistorico.map((p) => (
                  <tr key={p.id} className="hover:bg-sidebar/50">
                    <td className="py-2.5 px-3 font-bold text-fg">{p.nome}</td>
                    <td className="py-2.5 px-3 text-muted">{formatDataBrasilia(p.data_contratacao)}</td>
                    <td className="py-2.5 px-3 text-fg font-mono">
                      {p.quantidade_utilizada} / {p.quantidade_total}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-fg">
                      R$ {Number(p.valor_total).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="rounded-full bg-sidebar border border-border px-2 py-0.5 text-[11px] font-semibold text-muted capitalize">
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: CRIAR NOVO PACOTE */}
      {modalNovo && (
        <div className="animar-fundo fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <form
            onSubmit={handleCriarPacote}
            // Sem max-h + overflow o formulário simplesmente vazava pra fora da tela
            // do celular e não dava pra chegar no botão de salvar.
            className="animar-folha rolagem-contida max-h-[88dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-t-2xl border border-border bg-card p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pb-6"
          >
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <Boxes className="h-5 w-5 text-accent" />
                <h3 className="text-[17px] font-bold text-fg">Novo Pacote de Sessões</h3>
              </div>
              <button
                type="button"
                onClick={() => setModalNovo(false)}
                className="rounded-lg p-1 text-muted hover:text-fg hover:bg-sidebar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-[12.5px] font-bold text-fg mb-1">
                Nome do Pacote *
              </label>
              <input
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Pacote Mensal - 4 Sessões"
                required
                className="w-full rounded-xl border border-border bg-sidebar px-3 py-2 text-[13.5px] text-fg focus:border-accent focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12.5px] font-bold text-fg mb-1">
                  Quantidade de Sessões *
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={quantidadeTotal}
                  onChange={(e) => setQuantidadeTotal(Number(e.target.value))}
                  required
                  className="w-full rounded-xl border border-border bg-sidebar px-3 py-2 text-[13.5px] text-fg focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-bold text-fg mb-1">
                  Valor Total do Pacote (R$) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={valorTotal}
                  onChange={(e) => setValorTotal(e.target.value)}
                  required
                  className="w-full rounded-xl border border-border bg-sidebar px-3 py-2 text-[13.5px] font-bold text-fg focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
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

              <div>
                <label className="block text-[12.5px] font-bold text-fg mb-1">
                  Status do Pagamento *
                </label>
                <select
                  value={statusPagamento}
                  onChange={(e) => setStatusPagamento(e.target.value as any)}
                  className="w-full rounded-xl border border-border bg-sidebar px-3 py-2 text-[13.5px] text-fg focus:border-accent focus:outline-none"
                >
                  <option value="pago">Já Quitado / Pago</option>
                  <option value="pendente">Pendente de Pagamento</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[12.5px] font-bold text-fg mb-1">
                Observações Clínicas / Acordo (Opcional)
              </label>
              <textarea
                rows={2}
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="Ex: Sessões semanais às terças; reposição em caso de aviso prévio de 24h."
                className="w-full rounded-xl border border-border bg-sidebar p-3 text-[13px] text-fg focus:border-accent focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setModalNovo(false)}
                className="rounded-xl px-4 py-2 text-[13px] font-semibold text-muted hover:text-fg"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvando}
                className="rounded-xl bg-accent px-5 py-2 text-[13px] font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
              >
                {salvando ? "Criando..." : "Confirmar Pacote"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: VINCULAR SESSÃO AO PACOTE */}
      {modalVincular && (
        <div className="animar-fundo fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <form
            onSubmit={handleVincularSessao}
            className="animar-folha rolagem-contida max-h-[88dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-2xl border border-border bg-card p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pb-6"
          >
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-accent" />
                <h3 className="text-[17px] font-bold text-fg">Abater Sessão do Pacote</h3>
              </div>
              <button
                type="button"
                onClick={() => setModalVincular(null)}
                className="rounded-lg p-1 text-muted hover:text-fg hover:bg-sidebar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-[13px] text-muted">
              Selecione uma consulta realizada deste paciente para associar ao <strong>{modalVincular.nome}</strong>. A consulta será automaticamente marcada como quitada pelo pacote.
            </p>

            <div>
              <label className="block text-[12.5px] font-bold text-fg mb-1">
                Consulta Realizada *
              </label>
              <select
                value={sessaoSelecionadaId}
                onChange={(e) => setSessaoSelecionadaId(e.target.value)}
                required
                className="w-full rounded-xl border border-border bg-sidebar px-3 py-2 text-[13.5px] text-fg focus:border-accent focus:outline-none"
              >
                <option value="">Selecione uma sessão...</option>
                {sessoesSemPacote.map((s) => (
                  <option key={s.id} value={s.id}>
                    {formatDataBrasilia(s.data_hora)} às {formatHoraBrasilia(s.data_hora)} • {s.modalidade || "Presencial"}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setModalVincular(null)}
                className="rounded-xl px-4 py-2 text-[13px] font-semibold text-muted hover:text-fg"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={vinculando || !sessaoSelecionadaId}
                className="rounded-xl bg-accent px-5 py-2 text-[13px] font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
              >
                {vinculando ? "Vinculando..." : "Confirmar Baixa"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
