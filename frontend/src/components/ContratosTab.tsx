"use client";

import { useEffect, useState } from "react";
import {
  FileSignature,
  Plus,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  MessageCircle,
  ExternalLink,
  ShieldCheck,
  Printer,
  Loader2,
  AlertCircle,
  FileText,
} from "lucide-react";
import { formatDataHoraBrasilia } from "@/lib/format";

type Contrato = {
  id: number;
  titulo: string;
  conteudo_texto: string;
  valor_sessao: number | null;
  frequencia: string;
  token_assinatura: string;
  assinado: boolean;
  assinado_em: string | null;
  assinatura_base64: string | null;
  ip_assinatura: string | null;
  criado_em: string;
};

export function ContratosTab({
  pacienteId,
  pacienteNome,
  pacienteTelefone,
  valorConsultaPadrao,
}: {
  pacienteId: number;
  pacienteNome: string;
  pacienteTelefone?: string | null;
  valorConsultaPadrao?: number | null;
}) {
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  // Modal / Novo Contrato
  const [modalAberto, setModalAberto] = useState(false);
  const [frequencia, setFrequencia] = useState("semanal");
  const [valorSessao, setValorSessao] = useState<string>(
    valorConsultaPadrao ? String(valorConsultaPadrao) : ""
  );
  const [conteudoCustom, setConteudoCustom] = useState<string>("");
  const [emitindo, setEmitindo] = useState(false);

  // Copiado ID
  const [copiadoToken, setCopiadoToken] = useState<string | null>(null);

  // Modal de visualização
  const [contratoVisualizar, setContratoVisualizar] = useState<Contrato | null>(null);

  async function carregarContratos() {
    try {
      setCarregando(true);
      const res = await fetch(`/api/pacientes/${pacienteId}/contratos`);
      if (!res.ok) throw new Error("Erro ao carregar contratos.");
      const data = await res.json();
      setContratos(data);
    } catch (err: any) {
      setErro(err.message || "Falha ao obter lista de contratos.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarContratos();
  }, [pacienteId]);

  async function handleCriarContrato(e: React.FormEvent) {
    e.preventDefault();
    setEmitindo(true);
    try {
      const valorNum = valorSessao ? parseFloat(valorSessao.replace(",", ".")) : null;
      const res = await fetch(`/api/pacientes/${pacienteId}/contrato`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          frequencia,
          valor_sessao: valorNum,
          conteudo_customizado: conteudoCustom.trim() || null,
        }),
      });

      if (!res.ok) {
        throw new Error("Falha ao gerar contrato.");
      }

      setModalAberto(false);
      setConteudoCustom("");
      await carregarContratos();
    } catch (err: any) {
      alert(err.message || "Erro ao gerar contrato.");
    } finally {
      setEmitindo(false);
    }
  }

  function getLinkAssinatura(token: string) {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/contrato/${token}`;
  }

  async function copiarLink(token: string) {
    const link = getLinkAssinatura(token);
    await navigator.clipboard.writeText(link);
    setCopiadoToken(token);
    setTimeout(() => setCopiadoToken(null), 2500);
  }

  function enviarWhatsApp(token: string) {
    const link = getLinkAssinatura(token);
    const msg = encodeURIComponent(
      `Olá, ${pacienteNome}! Tudo bem?\n\nSegue o link para leitura e assinatura digital do nosso Contrato Terapêutico e Termo de Consentimento:\n👉 ${link}\n\nVocê pode assinar diretamente na tela do seu celular com o dedo em menos de 1 minuto!`
    );
    const telLimpo = pacienteTelefone ? pacienteTelefone.replace(/\D/g, "") : "";
    const url = telLimpo ? `https://wa.me/55${telLimpo}?text=${msg}` : `https://wa.me/?text=${msg}`;
    window.open(url, "_blank");
  }

  return (
    <div className="space-y-6">
      {/* Topo / Ações */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-3xl border border-indigo-100 bg-gradient-to-r from-indigo-50/70 via-purple-50/30 to-white p-5 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <FileSignature className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-black text-slate-900">
              Contratos Terapêuticos & Consentimento LGPD
            </h3>
          </div>
          <p className="text-xs text-slate-600 max-w-xl">
            Formalize as regras de atendimento, faltas, cancelamentos e política de honorários com assinatura digital touchscreen do paciente no celular.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalAberto(true)}
          className="flex items-center gap-2 rounded-2xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-indigo-700 active:scale-95 transition cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Gerar Novo Contrato
        </button>
      </div>

      {carregando ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          <span className="ml-2 text-sm text-slate-500">Carregando contratos...</span>
        </div>
      ) : contratos.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
          <FileSignature className="mx-auto h-10 w-10 text-slate-300" />
          <h4 className="text-sm font-bold text-slate-800">Nenhum contrato gerado para este paciente</h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Gere o contrato para estabelecer as regras de faltas (24h de antecedência), periodicidade e sigilo. O paciente recebe um link para assinar com o dedo no celular.
          </p>
          <button
            type="button"
            onClick={() => setModalAberto(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-50 px-4 py-2 text-xs font-bold text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Gerar Primeiro Contrato
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {contratos.map((c) => {
            const link = getLinkAssinatura(c.token_assinatura);
            const jaCopiado = copiadoToken === c.token_assinatura;

            return (
              <div
                key={c.id}
                className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm hover:border-slate-300 transition space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-black text-slate-900">{c.titulo}</h4>
                      {c.assinado ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Assinado pelo Paciente
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 border border-amber-200">
                          <Clock className="h-3.5 w-3.5" />
                          Aguardando Assinatura
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Emitido em {formatDataHoraBrasilia(c.criado_em)} · Frequência: {c.frequencia}
                      {c.valor_sessao ? ` · R$ ${Number(c.valor_sessao).toFixed(2)} / sessão` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setContratoVisualizar(c)}
                      className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5 text-slate-500" />
                      Visualizar
                    </button>

                    {!c.assinado ? (
                      <>
                        <button
                          type="button"
                          onClick={() => copiarLink(c.token_assinatura)}
                          className="flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                        >
                          {jaCopiado ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 text-slate-500" />
                          )}
                          {jaCopiado ? "Link Copiado!" : "Copiar Link"}
                        </button>
                        <button
                          type="button"
                          onClick={() => enviarWhatsApp(c.token_assinatura)}
                          className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition cursor-pointer shadow-sm"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </button>
                      </>
                    ) : (
                      <a
                        href={`/contrato/${c.token_assinatura}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Comprovante Assinado
                      </a>
                    )}
                  </div>
                </div>

                {/* Bloco de assinatura se já assinado */}
                {c.assinado && (
                  <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-bold text-emerald-950">
                          Assinatura Digital Válida
                        </p>
                        <p className="text-[11px] text-emerald-800">
                          Registrada em {c.assinado_em ? formatDataHoraBrasilia(c.assinado_em) : "-"}
                          {c.ip_assinatura ? ` · IP: ${c.ip_assinatura}` : ""}
                        </p>
                      </div>
                    </div>

                    {c.assinatura_base64 && (
                      <div className="rounded-xl border border-slate-200 bg-white p-1 shadow-inner">
                        <img
                          src={c.assinatura_base64}
                          alt="Assinatura Touchscreen"
                          className="h-10 max-w-[120px] object-contain"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL NOVO CONTRATO */}
      {modalAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl border border-slate-100 space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <FileSignature className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">Gerar Contrato Terapêutico</h3>
                  <p className="text-[11px] text-slate-500">Paciente: {pacienteNome}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCriarContrato} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Frequência</label>
                  <select
                    value={frequencia}
                    onChange={(e) => setFrequencia(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="semanal">Semanal</option>
                    <option value="quinzenal">Quinzenal</option>
                    <option value="duas vezes por semana">Duas vezes por semana</option>
                    <option value="mensal">Mensal</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Valor da Sessão (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Ex: 180.00"
                    value={valorSessao}
                    onChange={(e) => setValorSessao(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span>Cláusulas Customizadas (Opcional)</span>
                  <span className="text-[10px] text-slate-400">Em branco = modelo padrão CFP / LGPD</span>
                </label>
                <textarea
                  rows={4}
                  value={conteudoCustom}
                  onChange={(e) => setConteudoCustom(e.target.value)}
                  placeholder="Deixe em branco para usar o contrato automático completo do sistema com regras de cancelamento de 24h, honorários e termo de sigilo/LGPD..."
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalAberto(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={emitindo}
                  className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-indigo-700 active:scale-95 transition disabled:opacity-50 cursor-pointer"
                >
                  {emitindo ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Gerando...
                    </>
                  ) : (
                    <>
                      <FileSignature className="h-3.5 w-3.5" />
                      Emitir e Gerar Link
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL VISUALIZAR CONTRATO */}
      {contratoVisualizar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl bg-white p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-900">{contratoVisualizar.titulo}</h3>
                <p className="text-[11px] text-slate-500">
                  Emitido em {formatDataHoraBrasilia(contratoVisualizar.criado_em)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContratoVisualizar(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-slate-50 p-4 text-xs font-mono leading-relaxed text-slate-700 border border-slate-100">
              {contratoVisualizar.conteudo_texto}
            </div>

            {contratoVisualizar.assinado && contratoVisualizar.assinatura_base64 && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-emerald-950">Assinado Digitalmente</p>
                  <p className="text-[10px] text-emerald-700">
                    {contratoVisualizar.assinado_em ? formatDataHoraBrasilia(contratoVisualizar.assinado_em) : "-"}
                  </p>
                </div>
                <img
                  src={contratoVisualizar.assinatura_base64}
                  alt="Assinatura"
                  className="h-10 max-w-[120px] object-contain bg-white rounded-lg p-1 border border-slate-200"
                />
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setContratoVisualizar(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
