"use client";

import { useState } from "react";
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
} from "lucide-react";
import type { Recibo } from "@/lib/api";
import type { Paciente, SessaoHistorico } from "@/lib/format";

// Máscaras automáticas brasileiras
function formatarCpf(val: string) {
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
}: {
  paciente: Paciente & { cpf?: string | null };
  sessoes: SessaoHistorico[];
  recibosIniciais: Recibo[];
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
  const [pacienteCpf, setPacienteCpf] = useState(
    paciente.cpf ? formatarCpf(paciente.cpf) : ""
  );
  const [datasSelecionadas, setDatasSelecionadas] = useState<string[]>([]);
  const [novaDataManual, setNovaDataManual] = useState("");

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

    // Se digitou só números (ex: 05022001), formata automaticamente
    limpa = formatarData(limpa);

    if (limpa.length >= 8 && !datasSelecionadas.includes(limpa)) {
      setDatasSelecionadas([...datasSelecionadas, limpa]);
      // Atualiza mês de referência automaticamente baseado na data adicionada se desejado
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
        descricao: `Referente a ${datasSelecionadas.length} sessão(ões) no mês de ${mesReferencia}.`,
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
      {/* Cabeçalho */}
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

          {/* Linha 1: Valor em primeiro lugar, seguido de Mês de Referência e Forma de Pagamento */}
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

          {/* Linha 2: CPF com máscara automática e Datas com máscara e seletor */}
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

              {/* Tags das datas já incluídas no recibo */}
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

              {/* Sugestões da agenda */}
              {datasSessoesDisponiveis.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] text-muted block">Sessões recentes encontradas na agenda:</span>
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
                  onClick={() => setReciboParaImprimir(item)}
                  className="flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-fg hover:bg-accent-soft hover:text-accent transition cursor-pointer"
                  title="Visualizar e Imprimir Recibo em PDF"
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

      {/* MODAL DE IMPRESSÃO / VISUALIZAÇÃO DO RECIBO */}
      {reciboParaImprimir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-aparecer print:p-0 print:bg-white">
          <div className="w-full max-w-2xl rounded-3xl border border-border bg-card p-6 shadow-2xl space-y-6 print:border-none print:shadow-none print:p-0 print:max-w-none">
            {/* Barra de Ações (oculta na impressão) */}
            <div className="flex items-center justify-between border-b border-border pb-3 print:hidden">
              <div className="flex items-center gap-2">
                <Receipt className="size-4 text-accent" />
                <h4 className="text-sm font-bold text-fg">Recibo de Honorários Psicológicos</h4>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-90 transition cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  Imprimir / Salvar PDF
                </button>
                <button
                  type="button"
                  onClick={() => setReciboParaImprimir(null)}
                  className="rounded-full p-1.5 text-muted hover:bg-accent-soft hover:text-fg"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* DOCUMENTO OFICIAL A4 PARA IMPRESSÃO */}
            <div className="rounded-2xl border border-border bg-background p-8 font-serif text-fg space-y-6 print:border-none print:p-4">
              {/* Cabeçalho */}
              <div className="text-center border-b border-border pb-4 space-y-1">
                <h2 className="text-xl font-bold tracking-wide uppercase font-sans">
                  Recibo de Honorários Psicológicos
                </h2>
                <p className="text-xs font-mono font-bold text-accent">
                  Nº {reciboParaImprimir.numero_recibo}
                </p>
              </div>

              {/* Corpo Formal */}
              <div className="text-sm leading-relaxed space-y-4">
                <p className="text-justify indent-8">
                  Recebi de <strong className="font-sans">{paciente.nome}</strong>
                  {paciente.cpf || reciboParaImprimir.paciente_cpf ? (
                    <>, inscrito(a) no CPF sob o nº <strong className="font-sans font-mono">{paciente.cpf || reciboParaImprimir.paciente_cpf}</strong></>
                  ) : null}
                  , a quantia de <strong className="font-sans">R$ {Number(reciboParaImprimir.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</strong> (
                  <em>{reciboParaImprimir.valor_extenso}</em>
                  ), referente a <strong>serviços de atendimento psicológico clínico individual</strong>
                  {reciboParaImprimir.datas_sessoes && reciboParaImprimir.datas_sessoes.length > 0 && (
                    <> realizados nas seguintes datas: <strong className="font-sans font-mono">{reciboParaImprimir.datas_sessoes.join(", ")}</strong></>
                  )}
                  , correspondente ao mês de <strong className="font-sans">{reciboParaImprimir.mes_referencia}</strong>.
                </p>

                <p className="text-justify indent-8">
                  Pagamento efetuado via <strong className="capitalize font-sans">{reciboParaImprimir.forma_pagamento}</strong>, dando por este documento plena e irrevogável quitação dos referidos honorários.
                </p>
              </div>

              {/* Local, Data e Assinatura */}
              <div className="pt-8 text-center space-y-8">
                <p className="text-xs text-muted">
                  Emitido em {new Date(reciboParaImprimir.data_emissao + "T12:00:00").toLocaleDateString("pt-BR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}.
                </p>

                <div className="mx-auto max-w-xs border-t border-fg/40 pt-2 space-y-0.5">
                  <p className="text-xs font-bold font-sans">Psicólogo(a) Responsável</p>
                  <p className="text-[11px] font-sans text-muted">Conselho Regional de Psicologia (CFP)</p>
                </div>
              </div>

              {/* Rodapé de Validação Digital para Convênio / IRPF */}
              <div className="pt-4 border-t border-border flex flex-col sm:flex-row items-center justify-between text-[10px] text-muted font-sans gap-2">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="size-3.5 text-accent" />
                  <span>Autenticação Digital: <code className="font-mono">{reciboParaImprimir.token_validacao.slice(0, 16)}...</code></span>
                </div>
                <span>Válido para Reembolso em Planos de Saúde e Declaração de IRPF</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
