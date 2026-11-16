"use client";

import { useEffect, useRef, useState, use } from "react";
import { CheckCircle2, FileSignature, ShieldCheck, Eraser, Check, Loader2 } from "lucide-react";

type ContratoDados = {
  id: number;
  titulo: string;
  conteudo_texto: string;
  valor_sessao: number | null;
  frequencia: string;
  assinado: boolean;
  assinado_em: string | null;
  paciente_nome: string;
  paciente_cpf: string | null;
  profissional_nome: string;
  profissional_crp: string | null;
};

export default function PaginaContratoPublico({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [contrato, setContrato] = useState<ContratoDados | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState(false);
  const [assinando, setAssinando] = useState(false);

  // Canvas de assinatura
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [desenhando, setDesenhando] = useState(false);
  const [teveAssinatura, setTeveAssinatura] = useState(false);

  useEffect(() => {
    async function carregar() {
      try {
        const res = await fetch(`/api/publico/contrato/${token}`);
        if (!res.ok) {
          throw new Error("Contrato não encontrado ou link expirado.");
        }
        const data = await res.json();
        setContrato(data);
        if (data.assinado) {
          setSucesso(true);
        }
      } catch (err: any) {
        setErro(err.message || "Falha ao carregar contrato.");
      } finally {
        setCarregando(false);
      }
    }
    carregar();
  }, [token]);

  // Funções de desenho no Canvas
  function iniciarDesenho(e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    setDesenhando(true);
    setTeveAssinatura(true);

    const rect = canvas.getBoundingClientRect();
    const x = "touches" in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = "touches" in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function desenhar(e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) {
    if (!desenhando) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = "touches" in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = "touches" in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#1e293b";
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function finalizarDesenho() {
    setDesenhando(false);
  }

  function limparAssinatura() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setTeveAssinatura(false);
  }

  async function handleConfirmarAssinatura() {
    if (!teveAssinatura) {
      alert("Por favor, faça sua assinatura ou rubrica com o dedo no quadro antes de confirmar.");
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const base64 = canvas.toDataURL("image/png");

    setAssinando(true);
    try {
      const res = await fetch(`/api/publico/contrato/${token}/assinar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assinatura_base64: base64 }),
      });
      if (!res.ok) {
        throw new Error("Não foi possível registrar a assinatura.");
      }
      setSucesso(true);
    } catch (err: any) {
      alert(err.message || "Erro ao registrar assinatura.");
    } finally {
      setAssinando(false);
    }
  }

  if (carregando) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="flex items-center gap-3 rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          <span className="text-sm font-semibold text-slate-700">Carregando contrato...</span>
        </div>
      </div>
    );
  }

  if (erro || !contrato) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md rounded-2xl bg-white p-6 text-center shadow-sm border border-red-200">
          <p className="text-sm font-bold text-red-600">{erro || "Contrato não encontrado."}</p>
          <p className="mt-2 text-xs text-slate-500">
            Verifique se o link enviado pelo WhatsApp está completo ou solicite um novo link ao consultório.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Cabeçalho do Consultório */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <FileSignature className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-lg font-extrabold text-slate-900 sm:text-xl">{contrato.titulo}</h1>
          <p className="text-xs text-slate-500 mt-1">
            Consultório de Psicologia · {contrato.profissional_nome}
            {contrato.profissional_crp ? ` (${contrato.profissional_crp})` : ""}
          </p>
          <p className="text-xs font-semibold text-slate-700 mt-0.5">
            Paciente: {contrato.paciente_nome}
          </p>
        </div>

        {sucesso ? (
          <div className="rounded-3xl border border-emerald-200 bg-emerald-50/60 p-8 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-md">
              <Check className="h-8 w-8 stroke-[3]" />
            </div>
            <h2 className="mt-4 text-xl font-black text-emerald-950">Contrato Assinado com Sucesso!</h2>
            <p className="mt-2 text-xs leading-relaxed text-emerald-800 max-w-md mx-auto">
              Sua concordância com os termos e consentimento ético foram registrados com sucesso. O documento encontra-se arquivado com segurança no seu prontuário clínico.
            </p>
            <div className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-emerald-900 shadow-sm border border-emerald-200">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Assinatura Digital Válida</span>
            </div>
          </div>
        ) : (
          <>
            {/* Cláusulas do Contrato */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2 mb-4">
                Termos & Condições do Atendimento
              </h2>
              <div className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-slate-50 p-4 text-xs font-sans leading-relaxed text-slate-700 border border-slate-100">
                {contrato.conteudo_texto}
              </div>
            </div>

            {/* Painel de Assinatura */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Sua Assinatura Digital</h3>
                  <p className="text-xs text-slate-500">
                    Faça sua assinatura ou rubrica com o dedo no quadro abaixo:
                  </p>
                </div>
                <button
                  type="button"
                  onClick={limparAssinatura}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  Limpar
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/50">
                <canvas
                  ref={canvasRef}
                  width={600}
                  height={180}
                  onMouseDown={iniciarDesenho}
                  onMouseMove={desenhar}
                  onMouseUp={finalizarDesenho}
                  onMouseLeave={finalizarDesenho}
                  onTouchStart={iniciarDesenho}
                  onTouchMove={desenhar}
                  onTouchEnd={finalizarDesenho}
                  className="w-full h-40 touch-none cursor-crosshair"
                />
              </div>

              <p className="text-[11px] text-slate-400 text-center leading-relaxed">
                Ao clicar em "Assinar Contrato", você declara estar de pleno acordo com as regras de atendimento, honorários e política de sigilo/LGPD.
              </p>

              <button
                type="button"
                onClick={handleConfirmarAssinatura}
                disabled={assinando || !teveAssinatura}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3.5 text-sm font-extrabold text-white shadow-md hover:bg-indigo-700 active:scale-95 transition disabled:opacity-50 cursor-pointer"
              >
                {assinando ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Registrando assinatura segura...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Confirmar e Assinar Contrato
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
