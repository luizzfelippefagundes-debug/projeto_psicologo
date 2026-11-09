"use client";

import { useState, useEffect } from "react";
import {
  Plus,
  Receipt,
  Printer,
  ExternalLink,
  Check,
  Copy,
  ShieldCheck,
  Calendar,
  CreditCard,
  DollarSign,
  X,
  Building2,
  FileCheck,
} from "lucide-react";
import type { Recibo, Profissional } from "@/lib/api";
import type { Paciente, SessaoHistorico } from "@/lib/format";

// Máscaras automáticas brasileiras
function formatarCpf(val?: string | null) {
  if (!val) return "";
  const d = val.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

function formatarData(val: string) {
  const d = val.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

function formatarMes(val: string) {
  const d = val.replace(/\D/g, "").slice(0, 6);
  if (d.length <= 2) return d;
  return `${d.slice(0, 2)}/${d.slice(2)}`;
}

export function RecibosTab({
  paciente,
  sessoes,
  recibosIniciais,
  profissional,
}: {
  paciente: Paciente & { cpf?: string | null };
  sessoes: SessaoHistorico[];
  recibosIniciais: Recibo[];
  profissional?: Profissional | null;
}) {
  const [recibos, setRecibos] = useState<Recibo[]>(recibosIniciais);
  const [mostrandoForm, setMostrandoForm] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [reciboParaImprimir, setReciboParaImprimir] = useState<Recibo | null>(null);
  const [copiadoId, setCopiadoId] = useState<number | null>(null);

  // Mês atual como padrão (ex: 11/2026)
  const agora = new Date();
  const mesPadrao = `${String(agora.getMonth() + 1).padStart(2, "0")}/${agora.getFullYear()}`;

  const [valor, setValor] = useState("200.00");
  const [mesReferencia, setMesReferencia] = useState(mesPadrao);
  const [formaPagamento, setFormaPagamento] = useState("pix");
  const [pacienteCpf, setPacienteCpf] = useState(formatarCpf(paciente.cpf));
  const [datasSelecionadas, setDatasSelecionadas] = useState<string[]>([]);
  const [novaDataManual, setNovaDataManual] = useState("");

  // Fechar com tecla ESC e travar scroll de fundo quando o modal estiver aberto
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setReciboParaImprimir(null);
      }
    }
    if (reciboParaImprimir) {
      window.addEventListener("keydown", onKeyDown);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [reciboParaImprimir]);

  // Sessões recentes do paciente formatadas como DD/MM/AAAA
  const datasSessoesDisponiveis = sessoes
    .slice(0, 10)
    .map((s) => {
      const d = new Date(s.data_hora);
      return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
    })
    .filter((v, i, a) => a.indexOf(v) === i);

  function alternarData(data: string) {
    if (datasSelecionadas.includes(data)) {
      setDatasSelecionadas(datasSelecionadas.filter((d) => d !== data));
    } else {
      setDatasSelecionadas([...datasSelecionadas, data]);
    }
  }

  function adicionarDataManual() {
    let limpa = novaDataManual.trim();
    if (!limpa) return;

    limpa = formatarData(limpa);

    if (limpa.length >= 8 && !datasSelecionadas.includes(limpa)) {
      setDatasSelecionadas([...datasSelecionadas, limpa]);
      const partes = limpa.split("/");
      if (partes.length === 3 && partes[1] && partes[2]) {
        setMesReferencia(`${partes[1]}/${partes[2]}`);
      }
      setNovaDataManual("");
    }
  }

  function adicionarPeloCalendario(dataYMD: string) {
    if (!dataYMD) return;
    const [y, m, d] = dataYMD.split("-");
    const dataFormatada = `${d}/${m}/${y}`;
    if (!datasSelecionadas.includes(dataFormatada)) {
      setDatasSelecionadas([...datasSelecionadas, dataFormatada]);
      setMesReferencia(`${m}/${y}`);
    }
  }

  async function handleEmitir(e: React.FormEvent) {
    e.preventDefault();
    const valorNum = parseFloat(valor.replace(",", "."));
    if (isNaN(valorNum) || valorNum <= 0) {
      alert("Por favor, informe um valor válido maior que zero.");
      return;
    }

    setSalvando(true);
    try {
      const res = await fetch(`/api/pacientes/${paciente.id}/recibos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          valor: valorNum,
          mes_referencia: mesReferencia,
          forma_pagamento: formaPagamento,
          datas_sessoes: datasSelecionadas,
          paciente_cpf: pacienteCpf || null,
        }),
      });

      if (!res.ok) throw new Error("Erro ao emitir recibo");
      const dados = await res.json();

      const novo: Recibo = {
        id: dados.id,
        numero_recibo: dados.numero_recibo,
        valor: dados.valor,
        valor_extenso: dados.valor_extenso,
        forma_pagamento: formaPagamento,
        mes_referencia: mesReferencia,
        datas_sessoes: datasSelecionadas,
        descricao: `Referente a ${datasSelecionadas.length} sessão(ões) de psicoterapia no mês de ${mesReferencia}.`,
        token_validacao: dados.token_validacao,
        status: "emitido",
        data_emissao: new Date().toISOString().split("T")[0],
        criado_em: new Date().toISOString(),
        paciente_nome: paciente.nome,
        paciente_cpf: pacienteCpf,
      };

      setRecibos([novo, ...recibos]);
      setMostrandoForm(false);
      setReciboParaImprimir(novo);
    } catch {
      alert("Falha ao emitir recibo.");
    } finally {
      setSalvando(false);
    }
  }

  function copiarLinkValidacao(token: string, id: number) {
    const url = `${window.location.origin}/validar/recibo/${token}`;
    navigator.clipboard.writeText(url);
    setCopiadoId(id);
    setTimeout(() => setCopiadoId(null), 2000);
  }

  const totalEmitido = recibos.reduce((acc, r) => acc + Number(r.valor), 0);

  return (
    <div className="space-y-6">
      {/* Estilo Global de Impressão A4 */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm 15mm;
          }
          html, body {
            background-color: #ffffff !important;
            color: #111827 !important;
            font-size: 10.5pt !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          #folha-recibo-print, #folha-recibo-print * {
            visibility: visible !important;
          }
          #folha-recibo-print {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: #ffffff !important;
            color: #111827 !important;
            display: block !important;
          }
          .nao-imprimir {
            display: none !important;
          }
        }
      `}</style>

      {/* Cabeçalho da Aba */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-fg flex items-center gap-2">
            <Receipt className="size-4 text-accent" />
            Recibos & Reembolso de Convênio
          </h3>
          <p className="text-xs text-muted">
            Emissão oficial com CRP e CPF para reembolso em planos de saúde (Bradesco, Amil, SulAmérica, Unimed) e declaração de IRPF.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {recibos.length > 0 && (
            <span className="text-xs text-muted font-medium">
              Total emitido: <strong className="text-fg">R$ {totalEmitido.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</strong>
            </span>
          )}

          {!mostrandoForm && (
            <button
              type="button"
              onClick={() => setMostrandoForm(true)}
              className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
            >
              <Plus className="size-3.5" />
              Emitir Novo Recibo
            </button>
          )}
        </div>
      </div>

      {/* Formulário de Emissão */}
      {mostrandoForm && (
        <form onSubmit={handleEmitir} className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-sm animate-aparecer">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Receipt className="size-4 text-accent" />
              <h4 className="text-sm font-bold text-fg">Novo Recibo de Honorários</h4>
            </div>
            <button
              type="button"
              onClick={() => setMostrandoForm(false)}
              className="text-xs text-muted hover:text-fg cursor-pointer"
            >
              Cancelar
            </button>
          </div>

          {/* Linha 1: Valor em 1º lugar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-fg mb-1">
                Valor Total (R$) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted">
                  R$
                </span>
                <input
                  type="text"
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  placeholder="200,00"
                  className="w-full rounded-xl border border-border bg-background pl-9 pr-3 py-2 text-sm text-fg font-bold focus:outline-none focus:ring-1 focus:ring-accent"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg mb-1">
                Mês de Referência *
              </label>
              <input
                type="text"
                value={mesReferencia}
                onChange={(e) => setMesReferencia(formatarMes(e.target.value))}
                placeholder="MM/AAAA"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg mb-1">
                Forma de Pagamento *
              </label>
              <select
                value={formaPagamento}
                onChange={(e) => setFormaPagamento(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
              >
                <option value="pix">Pix</option>
                <option value="transferencia">Transferência Bancária (TED/DOC)</option>
                <option value="cartao">Cartão de Crédito / Débito</option>
                <option value="dinheiro">Dinheiro em Espécie</option>
              </select>
            </div>
          </div>

          {/* Linha 2: CPF e Datas com Máscaras */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-fg mb-1">
                CPF do Paciente (Obrigatório para Reembolso e IRPF)
              </label>
              <input
                type="text"
                value={pacienteCpf}
                onChange={(e) => setPacienteCpf(formatarCpf(e.target.value))}
                onBlur={() => setPacienteCpf((prev) => formatarCpf(prev))}
                placeholder="000.000.000-00"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-fg font-mono focus:outline-none focus:ring-1 focus:ring-accent"
              />
              <span className="text-[10px] text-muted">Salvo automaticamente no cadastro do paciente.</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg mb-1">
                Datas das Sessões Realizadas
              </label>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={novaDataManual}
                  onChange={(e) => setNovaDataManual(formatarData(e.target.value))}
                  onBlur={() => setNovaDataManual((prev) => formatarData(prev))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      adicionarDataManual();
                    }
                  }}
                  placeholder="DD/MM/AAAA"
                  className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-fg font-mono focus:outline-none focus:ring-1 focus:ring-accent"
                />
                <button
                  type="button"
                  onClick={adicionarDataManual}
                  className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-fg hover:bg-accent-soft shrink-0 cursor-pointer"
                >
                  Adicionar
                </button>
                <input
                  type="date"
                  onChange={(e) => {
                    adicionarPeloCalendario(e.target.value);
                    e.target.value = "";
                  }}
                  className="rounded-xl border border-border bg-background px-2 py-1.5 text-xs text-muted hover:text-fg shrink-0 cursor-pointer"
                  title="Selecionar data no calendário"
                />
              </div>

              {datasSelecionadas.length > 0 && (
                <div className="space-y-1 mb-2">
                  <span className="text-[10px] font-semibold text-fg block">
                    Datas incluídas neste recibo ({datasSelecionadas.length}):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {datasSelecionadas.map((dt) => (
                      <span
                        key={dt}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-accent/10 border border-accent/30 px-2.5 py-0.5 text-xs font-semibold text-accent font-mono"
                      >
                        {dt}
                        <button
                          type="button"
                          onClick={() => alternarData(dt)}
                          className="hover:text-red-500 cursor-pointer"
                          title="Remover data"
                        >
                          <X className="size-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {datasSessoesDisponiveis.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] text-muted block">Sessões recentes na agenda:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {datasSessoesDisponiveis.map((dt) => {
                      const sel = datasSelecionadas.includes(dt);
                      return (
                        <button
                          key={dt}
                          type="button"
                          onClick={() => alternarData(dt)}
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-medium transition cursor-pointer font-mono ${
                            sel
                              ? "bg-accent text-white"
                              : "border border-border bg-background text-muted hover:text-fg"
                          }`}
                        >
                          {sel ? `✓ ${dt}` : `+ ${dt}`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={() => setMostrandoForm(false)}
              className="px-4 py-2 text-xs font-semibold text-muted hover:text-fg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="flex items-center gap-2 rounded-xl bg-accent px-5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {salvando ? "Emitindo..." : "Emitir Recibo Oficial"}
            </button>
          </div>
        </form>
      )}

      {/* Lista de Recibos Emitidos */}
      {recibos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <Receipt className="mx-auto size-8 text-muted mb-2 opacity-50" />
          <p className="text-sm font-semibold text-fg">Nenhum recibo emitido ainda</p>
          <p className="text-xs text-muted mt-1">
            Clique em <strong>"Emitir Novo Recibo"</strong> para gerar um recibo com CRP para o plano de saúde ou Imposto de Renda.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {recibos.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-border bg-card p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition hover:border-accent/40"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-accent/10 px-2 py-0.5 text-xs font-bold text-accent font-mono">
                    {item.numero_recibo}
                  </span>
                  <span className="text-xs font-bold text-fg">
                    Mês Ref: {item.mes_referencia}
                  </span>
                  <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-[10px] font-bold text-green-600">
                    Emitido
                  </span>
                </div>

                <div className="flex items-baseline gap-2">
                  <span className="text-base font-extrabold text-fg">
                    R$ {Number(item.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </span>
                  <span className="text-xs text-muted">
                    ({item.valor_extenso})
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                  <span>Pago via <strong className="text-fg capitalize">{item.forma_pagamento}</strong></span>
                  <span>•</span>
                  <span>Emitido em {new Date(item.data_emissao + "T12:00:00").toLocaleDateString("pt-BR")}</span>
                  {item.datas_sessoes && item.datas_sessoes.length > 0 && (
                    <>
                      <span>•</span>
                      <span>Sessões: {item.datas_sessoes.join(", ")}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => window.open(`/recibos/${item.id}/imprimir`, "_blank")}
                  className="flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
                  title="Abrir Recibo Oficial para Impressão / Salvar PDF"
                >
                  <Printer className="size-3.5" />
                  Imprimir / PDF
                </button>

                <button
                  type="button"
                  onClick={() => copiarLinkValidacao(item.token_validacao, item.id)}
                  className="flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-muted hover:text-fg transition cursor-pointer"
                  title="Copiar link de autenticidade para o plano de saúde"
                >
                  {copiadoId === item.id ? (
                    <>
                      <Check className="size-3.5 text-green-600" />
                      <span className="text-green-600 font-bold">Copiado!</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="size-3.5 text-accent" />
                      Link Validação
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL FIXO COM TOPO SEMPRE VISÍVEL E FOLHA COMPACTA SEM SCROLL */}
      {reciboParaImprimir && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/80 backdrop-blur-sm animate-aparecer">
          {/* BARRA SUPERIOR FIXA (SEMPRE 100% VISÍVEL NO TOPO DA TELA) */}
          <div className="nao-imprimir shrink-0 bg-neutral-900 border-b border-neutral-700/80 px-6 py-3 flex items-center justify-between shadow-lg z-20">
            <div className="flex items-center gap-3">
              <div className="grid size-9 place-items-center rounded-xl bg-accent/20 text-accent">
                <Receipt className="size-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  Visualização do Recibo Oficial
                  <span className="rounded-md bg-accent px-2 py-0.5 text-[11px] font-mono font-bold text-white">
                    {reciboParaImprimir.numero_recibo}
                  </span>
                </h4>
                <p className="text-[11px] text-neutral-400">
                  Pronto para gerar PDF ou imprimir na impressora
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => window.open(`/recibos/${reciboParaImprimir.id}/imprimir`, "_blank")}
                className="flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2 text-xs font-bold text-white shadow-md transition cursor-pointer"
                title="Abrir página de impressão oficial (Salvar como PDF)"
              >
                <Printer className="size-4" />
                <span>Imprimir / Salvar PDF</span>
              </button>

              <button
                type="button"
                onClick={() => setReciboParaImprimir(null)}
                className="flex items-center gap-1.5 rounded-xl border border-neutral-600 bg-neutral-800 hover:bg-neutral-700 px-4 py-2 text-xs font-semibold text-neutral-200 transition cursor-pointer"
                title="Fechar visualização (ou pressione ESC)"
              >
                <X className="size-4" />
                <span>Fechar</span>
                <span className="text-[10px] text-neutral-400 font-mono ml-0.5">(ESC)</span>
              </button>
            </div>
          </div>

          {/* ÁREA CENTRALIZADA DA FOLHA: COMPACTA PARA CABER NA TELA SEM SCROLL */}
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setReciboParaImprimir(null);
            }}
            className="flex-1 overflow-y-auto p-4 sm:p-6 flex items-center justify-center cursor-pointer"
          >
            <div
              id="folha-recibo-print"
              onClick={(e) => e.stopPropagation()}
              className="cursor-default w-full max-w-2xl rounded-2xl border border-neutral-300 bg-white p-6 sm:p-7 text-neutral-900 shadow-2xl space-y-4 font-sans text-xs leading-normal"
              style={{ backgroundColor: "#ffffff", color: "#111827" }}
            >
              {/* 1. CABEÇALHO TIMBRADO DA CLÍNICA / PROFISSIONAL */}
              <div className="border-b-2 border-neutral-800 pb-3 flex justify-between items-start">
                <div className="space-y-0.5 max-w-md">
                  <h1 className="text-base font-black tracking-tight text-neutral-900 uppercase">
                    {profissional?.nome || "Consultório de Psicologia Clínica"}
                  </h1>
                  <p className="text-[11px] font-bold text-neutral-700">
                    {profissional?.especialidade || "Psicologia Clínica"} •{" "}
                    <span className="font-mono">{profissional?.crp || "CRP Registrado no CFP"}</span>
                  </p>
                  {profissional?.cpf_cnpj && (
                    <p className="text-[10px] text-neutral-600">
                      CPF/CNPJ: <span className="font-mono">{profissional.cpf_cnpj}</span>
                    </p>
                  )}
                  {profissional?.endereco_consultorio && (
                    <p className="text-[10px] text-neutral-600">
                      {profissional.endereco_consultorio}
                    </p>
                  )}
                </div>

                <div className="text-right border border-neutral-300 rounded-xl p-2.5 bg-neutral-50 min-w-[150px]">
                  <span className="block text-[9px] font-bold uppercase tracking-wider text-neutral-500">
                    Recibo Oficial
                  </span>
                  <span className="block text-xs font-black text-neutral-900 font-mono">
                    {reciboParaImprimir.numero_recibo}
                  </span>
                  <span className="block text-[9px] text-neutral-500 mt-0.5">
                    Emitido em: {new Date(reciboParaImprimir.data_emissao + "T12:00:00").toLocaleDateString("pt-BR")}
                  </span>
                </div>
              </div>

              {/* 2. BOX DE VALOR E COMPETÊNCIA */}
              <div className="grid grid-cols-2 gap-3 bg-neutral-50 rounded-xl p-3 border border-neutral-200">
                <div>
                  <span className="block text-[9px] font-bold uppercase text-neutral-500">
                    Valor Total Quitado
                  </span>
                  <span className="text-xl font-black text-neutral-900">
                    R$ {Number(reciboParaImprimir.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </span>
                  <span className="block text-[10px] italic font-medium text-neutral-600">
                    ({reciboParaImprimir.valor_extenso})
                  </span>
                </div>

                <div className="text-right space-y-0.5">
                  <div>
                    <span className="text-[9px] font-bold uppercase text-neutral-500 block">
                      Competência / Mês
                    </span>
                    <span className="text-xs font-bold text-neutral-900 font-mono">
                      {reciboParaImprimir.mes_referencia}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold uppercase text-neutral-500 block">
                      Forma de Pagamento
                    </span>
                    <span className="text-[11px] font-semibold text-neutral-800 capitalize">
                      {reciboParaImprimir.forma_pagamento} (À vista)
                    </span>
                  </div>
                </div>
              </div>

              {/* 3. DADOS DO PACIENTE */}
              <div className="border border-neutral-200 rounded-xl p-3 space-y-1">
                <span className="text-[9px] font-bold uppercase tracking-wider text-neutral-500 block">
                  Identificação do(a) Paciente
                </span>
                <div className="flex justify-between items-center text-xs">
                  <div>
                    <span className="text-neutral-500">Nome: </span>
                    <strong className="text-neutral-900">{paciente.nome}</strong>
                  </div>
                  <div>
                    <span className="text-neutral-500">CPF: </span>
                    <strong className="font-mono text-neutral-900">
                      {formatarCpf(paciente.cpf || reciboParaImprimir.paciente_cpf) || "Não informado"}
                    </strong>
                  </div>
                </div>
              </div>

              {/* 4. DECLARAÇÃO FORMAL DE QUITAÇÃO */}
              <div className="space-y-1.5 text-justify leading-relaxed text-[11px] text-neutral-800">
                <p>
                  Declaro para os devidos fins de direito, em especial para comprovação e requerimento de <strong>reembolso perante operadoras de planos de saúde</strong> e para fins de dedução na declaração do <strong>Imposto de Renda da Pessoa Física (IRPF)</strong>, que recebi do(a) paciente acima qualificado(a) a quantia líquida e certa discriminada neste recibo.
                </p>
                <p>
                  Referente à prestação de serviços profissionais de <strong>Atendimento Psicológico Clínico Individual</strong>, em estrita observância ao Código de Ética e às resoluções vigentes do Conselho Federal de Psicologia (CFP), dando por este documento plena, geral e irrevogável quitação.
                </p>
              </div>

              {/* 5. TABELA DISCRIMINADA DAS SESSÕES */}
              <div className="space-y-1">
                <span className="text-[9px] font-bold uppercase tracking-wider text-neutral-500 block">
                  Discriminação dos Atendimentos Realizados
                </span>
                <div className="border border-neutral-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-neutral-100 border-b border-neutral-200 font-bold text-neutral-700">
                        <th className="p-2">Item</th>
                        <th className="p-2">Data da Consulta</th>
                        <th className="p-2">Descrição do Procedimento</th>
                        <th className="p-2 text-right">Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200">
                      {reciboParaImprimir.datas_sessoes && reciboParaImprimir.datas_sessoes.length > 0 ? (
                        reciboParaImprimir.datas_sessoes.map((dt, idx) => {
                          const valorIndividual = Number(reciboParaImprimir.valor) / reciboParaImprimir.datas_sessoes.length;
                          return (
                            <tr key={dt} className="text-neutral-800">
                              <td className="p-2 font-mono">{String(idx + 1).padStart(2, "0")}</td>
                              <td className="p-2 font-mono font-bold">{dt}</td>
                              <td className="p-2">Sessão de Psicoterapia Clínica Individual</td>
                              <td className="p-2 text-right font-mono">
                                R$ {valorIndividual.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr className="text-neutral-800">
                          <td className="p-2 font-mono">01</td>
                          <td className="p-2 font-mono">{reciboParaImprimir.mes_referencia}</td>
                          <td className="p-2">Atendimento Psicológico Clínico</td>
                          <td className="p-2 text-right font-mono">
                            R$ {Number(reciboParaImprimir.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      )}
                      <tr className="bg-neutral-50 font-bold text-neutral-900 border-t-2 border-neutral-300">
                        <td colSpan={3} className="p-2 text-right uppercase text-[9px]">Total Geral Quitado:</td>
                        <td className="p-2 text-right font-mono text-xs">
                          R$ {Number(reciboParaImprimir.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 6. LOCAL, DATA E ASSINATURA */}
              <div className="pt-4 text-center space-y-5">
                <p className="text-[10px] text-neutral-600">
                  Emitido em {new Date(reciboParaImprimir.data_emissao + "T12:00:00").toLocaleDateString("pt-BR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}.
                </p>

                <div className="mx-auto max-w-xs border-t-2 border-neutral-900 pt-2 space-y-0.5">
                  <p className="text-xs font-bold text-neutral-900">
                    {profissional?.nome || "Psicólogo(a) Responsável"}
                  </p>
                  <p className="text-[10px] font-medium text-neutral-700">
                    {profissional?.crp || "Conselho Regional de Psicologia (CFP)"}
                  </p>
                </div>
              </div>

              {/* 7. CHANCELA DE AUTENTICAÇÃO DIGITAL NO RODAPÉ */}
              <div className="pt-2 border-t border-neutral-300 flex items-center justify-between text-[9px] text-neutral-500">
                <div className="flex items-center gap-1 font-mono">
                  <span className="font-bold uppercase tracking-wider text-neutral-700">Chave de Autenticação:</span>
                  <span>{reciboParaImprimir.token_validacao}</span>
                </div>
                <div>
                  <span>Documento emitido eletronicamente • Válido para Reembolso e IRPF</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
