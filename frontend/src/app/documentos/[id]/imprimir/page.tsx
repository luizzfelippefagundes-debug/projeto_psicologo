import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BotaoImprimir } from "@/components/BotaoImprimir";

const API_URL = process.env.API_URL ?? "http://localhost:8001";

function formatarCpf(val?: string | null) {
  if (!val) return "";
  const d = val.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

function formatarDataPorExtenso(isoDate?: string | null) {
  if (!isoDate) return "";
  const d = new Date(isoDate.includes("T") ? isoDate : `${isoDate}T12:00:00`);
  const dia = d.getDate();
  const mes = MESES[d.getMonth()];
  const ano = d.getFullYear();
  return `${dia} de ${mes} de ${ano}`;
}

export default async function ImprimirDocumentoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const docId = Number(id);

  const { getToken } = await auth();
  const token = await getToken();

  let doc;
  try {
    const res = await fetch(`${API_URL}/documentos/${docId}`, {
      cache: "no-store",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) notFound();
    doc = await res.json();
  } catch {
    notFound();
  }

  const tipoLabelMap: Record<string, string> = {
    declaracao_comparecimento: "Declaração de Comparecimento",
    atestado_psicologico: "Atestado Psicológico",
    relatorio_psicologico: "Relatório Psicológico",
    encaminhamento: "Encaminhamento Clínico",
  };
  const tipoFormatado = tipoLabelMap[doc.tipo] || doc.titulo;

  return (
    <div className="min-h-screen w-full bg-neutral-100 text-neutral-900 print:bg-white print:p-0">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 15mm 18mm;
          }
          html, body {
            background-color: #ffffff !important;
            color: #111827 !important;
            font-size: 11pt !important;
            padding: 0 !important;
            margin: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .barra-controles {
            display: none !important;
          }
          .folha-documento {
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
          }
        }
      `}</style>

      {/* BARRA SUPERIOR DE AÇÕES (NUNCA SAI NA IMPRESSÃO) */}
      <div className="barra-controles sticky top-0 z-30 bg-neutral-900 border-b border-neutral-800 text-white px-6 py-3.5 shadow-md flex items-center justify-between">
        <Link
          href="/pacientes"
          className="flex items-center gap-2 text-xs font-semibold text-neutral-300 hover:text-white transition"
        >
          <ArrowLeft className="size-4" />
          <span>Voltar para Pacientes</span>
        </Link>

        <div className="flex items-center gap-4">
          <span className="text-xs text-neutral-400 font-medium hidden sm:inline">
            {tipoFormatado} • {doc.paciente_nome}
          </span>
          <BotaoImprimir />
        </div>
      </div>

      {/* FOLHA A4 TIMBRADA */}
      <div className="max-w-3xl mx-auto py-8 px-4 print:p-0 print:m-0 print:max-w-none">
        <div className="folha-documento rounded-2xl border border-neutral-300 bg-white p-10 sm:p-14 shadow-lg text-neutral-900 font-sans leading-relaxed min-h-[900px] flex flex-col justify-between">
          <div>
            {/* CABEÇALHO TIMBRADO */}
            <div className="border-b-2 border-neutral-900 pb-5 flex justify-between items-start">
              <div className="space-y-1">
                <h1 className="text-xl font-black uppercase tracking-tight text-neutral-900">
                  {doc.profissional_nome || "Consultório de Psicologia Clínica"}
                </h1>
                <p className="text-xs font-semibold text-neutral-700">
                  {doc.especialidade || "Psicologia Clínica"} • {doc.profissional_crp ? `CRP ${doc.profissional_crp.replace(/crp/i, "").trim()}` : "CRP Registrado no CFP"}
                </p>
                {doc.profissional_cpf_cnpj && (
                  <p className="text-[11px] text-neutral-500 font-mono">
                    CPF/CNPJ: {formatarCpf(doc.profissional_cpf_cnpj)}
                  </p>
                )}
                {doc.endereco_consultorio && (
                  <p className="text-[11px] text-neutral-500">
                    {doc.endereco_consultorio}
                  </p>
                )}
              </div>

              <div className="text-right">
                <span className="inline-block rounded-md bg-neutral-100 border border-neutral-300 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-neutral-800">
                  Documento Oficial
                </span>
                <p className="mt-1 text-[10px] text-neutral-500">
                  Resolução CFP nº 06/2019
                </p>
              </div>
            </div>

            {/* TÍTULO CENTRAL DO DOCUMENTO */}
            <div className="py-8 text-center">
              <h2 className="text-lg font-black uppercase tracking-wider text-neutral-900 underline underline-offset-8">
                {doc.titulo || tipoFormatado}
              </h2>
            </div>

            {/* CORPO DO DOCUMENTO */}
            <div className="text-[13.5px] leading-relaxed text-neutral-800 text-justify whitespace-pre-wrap font-sans px-2">
              {doc.conteudo_texto}
            </div>
          </div>

          {/* PARTE INFERIOR: DATA, ASSINATURA E AUTENTICAÇÃO */}
          <div className="pt-12 space-y-8">
            {/* Data e Localidade */}
            <div className="text-right text-xs text-neutral-700">
              Emitido em {formatarDataPorExtenso(doc.data_emissao)}.
            </div>

            {/* Linha de Assinatura Formal */}
            <div className="flex flex-col items-center justify-center pt-6 text-center">
              <div className="w-72 border-t border-neutral-900 mb-2" />
              <div className="font-bold text-xs uppercase tracking-wide text-neutral-900">
                {doc.profissional_nome}
              </div>
              <div className="text-[11px] text-neutral-600">
                Psicólogo(a) Responsável • {doc.profissional_crp ? `CRP ${doc.profissional_crp.replace(/crp/i, "").trim()}` : "Conselho Regional de Psicologia"}
              </div>
            </div>

            {/* RODAPÉ DE VALIDAÇÃO DIGITAL E AUDITORIA */}
            <div className="border-t border-dashed border-neutral-300 pt-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-[10px] text-neutral-500">
              <div className="flex items-center gap-1.5 font-mono">
                <ShieldCheck className="size-3.5 text-neutral-700 shrink-0" />
                <span>CHAVE DE AUTENTICAÇÃO:</span>
                <span className="font-bold text-neutral-800 tracking-wider">
                  {doc.token_validacao}
                </span>
              </div>
              <div className="text-right">
                Documento emitido digitalmente • Válido perante instituições públicas e privadas
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
