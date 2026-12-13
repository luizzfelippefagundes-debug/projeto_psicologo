"use client";

import { useEffect, useState } from "react";
import { Select } from "@/components/Select";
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
  Loader2,
  FileText,
  Info,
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
      {/* Topo / Apresentação */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <FileSignature className="h-5 w-5" strokeWidth={2.2} />
              </span>
              <h3 className="text-base font-extrabold text-fg">
                Contratos Terapêuticos & Consentimento LGPD
              </h3>
            </div>
            <p className="text-xs text-muted max-w-2xl leading-relaxed">
              Formalize o enquadre terapêutico com <strong>{pacienteNome}</strong>: regras de faltas e cancelamento (24h de antecedência), frequência, honorários e termo de sigilo profissional com assinatura digital touchscreen no celular.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setModalAberto(true)}
            className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 active:scale-95 transition cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Gerar Novo Contrato
          </button>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-border bg-hover/50 p-3.5 text-xs text-muted">
          <Info className="h-4 w-4 text-accent shrink-0 mt-0.5" />
          <p className="text-[11.5px] leading-relaxed">
            O paciente abre o link no celular, confere as cláusulas acordadas e assina com a ponta do dedo na tela. O sistema registra a assinatura com carimbo de data/hora, endereço IP e validade jurídica para o prontuário.
          </p>
        </div>
      </div>

      {carregando ? (
        <div className="flex h-40 items-center justify-center rounded-2xl border border-border bg-card">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
          <span className="ml-2 text-sm text-muted">Carregando contratos...</span>
        </div>
      ) : contratos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <FileSignature className="h-6 w-6" strokeWidth={2} />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-fg">Nenhum contrato gerado para este paciente</h4>
            <p className="text-xs text-muted max-w-md mx-auto leading-relaxed">
              Gere o contrato para estabelecer as regras de faltas (24h), periodicidade e sigilo. O paciente recebe um link para assinar com o dedo no celular.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalAberto(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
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
                className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)] space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-extrabold text-fg">{c.titulo}</h4>
                      {c.assinado ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-500 border border-emerald-500/30">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Assinado pelo Paciente
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-500 border border-amber-500/30">
                          <Clock className="h-3.5 w-3.5" />
                          Aguardando Assinatura
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Emitido em {formatDataHoraBrasilia(c.criado_em)} · Frequência: {c.frequencia}
                      {c.valor_sessao ? ` · R$ ${Number(c.valor_sessao).toFixed(2)} / sessão` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setContratoVisualizar(c)}
                      className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-fg hover:bg-hover transition cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5 text-muted" />
                      Visualizar
                    </button>

                    {!c.assinado ? (
                      <>
                        <button
                          type="button"
                          onClick={() => copiarLink(c.token_assinatura)}
                          className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-1.5 text-xs font-bold text-fg hover:bg-hover transition cursor-pointer"
                        >
                          {jaCopiado ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 text-muted" />
                          )}
                          {jaCopiado ? "Link Copiado!" : "Copiar Link"}
                        </button>
                        <button
                          type="button"
                          onClick={() => enviarWhatsApp(c.token_assinatura)}
                          className="flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-1.5 text-xs font-bold text-white hover:brightness-105 transition cursor-pointer shadow-sm"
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
                        className="flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-500 hover:bg-emerald-500/20 transition"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Comprovante Assinado
                      </a>
                    )}
                  </div>
                </div>

                {/* Bloco de assinatura se já assinado */}
                {c.assinado && (
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-white">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-bold text-fg">Assinatura Digital Válida</p>
                        <p className="text-[11px] text-muted">
                          Registrada em {c.assinado_em ? formatDataHoraBrasilia(c.assinado_em) : "-"}
                          {c.ip_assinatura ? ` · IP: ${c.ip_assinatura}` : ""}
                        </p>
                      </div>
                    </div>

                    {c.assinatura_base64 && (
                      <div className="rounded-lg border border-border bg-white p-1">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-5 animate-in fade-in zoom-in-95 text-fg">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <FileSignature className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-fg">Gerar Contrato Terapêutico</h3>
                  <p className="text-[11px] text-muted">Paciente: {pacienteNome}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                className="rounded-lg p-1 text-muted hover:bg-hover hover:text-fg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCriarContrato} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-fg">Frequência</label>
                  <Select
                    value={frequencia}
                    onChange={setFrequencia}
                    options={[
                      { value: "semanal", label: "Semanal" },
                      { value: "quinzenal", label: "Quinzenal" },
                      { value: "duas vezes por semana", label: "Duas vezes por semana" },
                      { value: "mensal", label: "Mensal" },
                    ]}
                    className="flex min-h-9 w-full items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-left text-xs text-fg outline-none transition-all duration-150 hover:border-muted/60 focus:border-accent-dark focus:ring-2 focus:ring-accent/20"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-fg">Valor da Sessão (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Ex: 180.00"
                    value={valorSessao}
                    onChange={(e) => setValorSessao(e.target.value)}
                    className="w-full rounded-xl border border-border bg-card p-2 text-xs text-fg outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-fg flex items-center justify-between">
                  <span>Cláusulas Customizadas (Opcional)</span>
                  <span className="text-[10px] text-muted">Em branco = modelo padrão CFP / LGPD</span>
                </label>
                <textarea
                  rows={4}
                  value={conteudoCustom}
                  onChange={(e) => setConteudoCustom(e.target.value)}
                  placeholder="Deixe em branco para usar o contrato automático com regras de cancelamento de 24h, honorários e termo de sigilo/LGPD..."
                  className="w-full rounded-xl border border-border bg-card p-2.5 text-xs text-fg outline-none focus:border-accent"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setModalAberto(false)}
                  className="rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold text-muted hover:bg-hover hover:text-fg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={emitindo}
                  className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 active:scale-95 transition disabled:opacity-50 cursor-pointer"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 text-fg">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-fg">{contratoVisualizar.titulo}</h3>
                <p className="text-[11px] text-muted">
                  Emitido em {formatDataHoraBrasilia(contratoVisualizar.criado_em)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContratoVisualizar(null)}
                className="rounded-lg p-1 text-muted hover:bg-hover hover:text-fg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto whitespace-pre-wrap rounded-xl bg-hover/40 p-4 text-xs font-sans leading-relaxed text-fg border border-border">
              {contratoVisualizar.conteudo_texto}
            </div>

            {contratoVisualizar.assinado && contratoVisualizar.assinatura_base64 && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-fg">Assinado Digitalmente</p>
                  <p className="text-[10px] text-muted">
                    {contratoVisualizar.assinado_em ? formatDataHoraBrasilia(contratoVisualizar.assinado_em) : "-"}
                  </p>
                </div>
                <img
                  src={contratoVisualizar.assinatura_base64}
                  alt="Assinatura"
                  className="h-10 max-w-[120px] object-contain bg-white rounded-lg p-1 border border-border"
                />
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setContratoVisualizar(null)}
                className="rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white hover:opacity-95 cursor-pointer"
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
