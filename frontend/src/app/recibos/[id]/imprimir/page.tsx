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

export default async function ImprimirReciboPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const reciboId = Number(id);

  const { getToken } = await auth();
  const token = await getToken();

  let recibo;
  try {
    const res = await fetch(`${API_URL}/recibos/${reciboId}`, {
      cache: "no-store",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) notFound();
    recibo = await res.json();
  } catch {
    notFound();
  }

  const sessoes: string[] = recibo.datas_sessoes || [];

  return (
    <div className="min-h-screen w-full bg-neutral-100 text-neutral-900 print:bg-white print:p-0">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm 15mm;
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
          .folha-recibo {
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
          <span className="text-xs text-neutral-400 font-mono hidden sm:inline">
            Recibo Nº {recibo.numero_recibo}
          </span>
          <BotaoImprimir />
        </div>
      </div>

      {/* ÁREA DA FOLHA A4 TIMBRADA */}
      <div className="max-w-3xl mx-auto py-8 px-4 print:p-0 print:m-0 print:max-w-none">
        <div className="folha-recibo rounded-2xl border border-neutral-300 bg-white p-8 sm:p-10 shadow-lg space-y-6 text-xs text-neutral-900 font-sans leading-relaxed">
          {/* 1. CABEÇALHO TIMBRADO */}
          <div className="border-b-2 border-neutral-900 pb-4 flex justify-between items-start">
            <div className="space-y-1 max-w-md">
              <h1 className="text-xl font-black uppercase tracking-tight text-neutral-900">
                {recibo.profissional_nome || "Consultório de Psicologia Clínica"}
              </h1>
              <p className="text-xs font-bold text-neutral-700">
                Psicologia Clínica • <span className="font-mono">{recibo.profissional_crp || "CRP Registrado no CFP"}</span>
              </p>
              {recibo.profissional_cpf_cnpj && (
                <p className="text-[11px] text-neutral-600 font-mono">
                  CPF/CNPJ: {recibo.profissional_cpf_cnpj}
                </p>
              )}
              {recibo.endereco_consultorio && (
                <p className="text-[11px] text-neutral-600">
                  {recibo.endereco_consultorio}
                </p>
              )}
            </div>

            <div className="text-right border border-neutral-300 rounded-xl p-3 bg-neutral-50 min-w-[170px]">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                Recibo Oficial
              </span>
              <span className="block text-sm font-black text-neutral-900 font-mono">
                {recibo.numero_recibo}
              </span>
              <span className="block text-[10px] text-neutral-500 mt-1">
                Emitido em: {new Date(recibo.data_emissao + "T12:00:00").toLocaleDateString("pt-BR")}
              </span>
            </div>
          </div>

          {/* 2. BOX DE VALOR E COMPETÊNCIA */}
          <div className="grid grid-cols-2 gap-4 bg-neutral-50 rounded-xl p-4 border border-neutral-200">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                Valor Total Quitado
              </span>
              <span className="text-2xl font-black text-neutral-900">
                R$ {Number(recibo.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </span>
              <span className="block text-xs italic font-medium text-neutral-600 mt-0.5">
                ({recibo.valor_extenso})
              </span>
            </div>

            <div className="text-right space-y-1">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block">
                  Competência / Mês
                </span>
                <span className="text-sm font-bold text-neutral-900 font-mono">
                  {recibo.mes_referencia}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block">
                  Forma de Pagamento
                </span>
                <span className="text-xs font-semibold text-neutral-800 capitalize">
                  {recibo.forma_pagamento} (À vista)
                </span>
              </div>
            </div>
          </div>

          {/* 3. DADOS DO PACIENTE */}
          <div className="border border-neutral-200 rounded-xl p-4 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block">
              Identificação do(a) Paciente
            </span>
            <div className="flex justify-between items-center text-xs">
              <div>
                <span className="text-neutral-500">Nome: </span>
                <strong className="text-neutral-900 text-sm">{recibo.paciente_nome}</strong>
              </div>
              <div>
                <span className="text-neutral-500">CPF: </span>
                <strong className="font-mono text-neutral-900 text-sm">
                  {formatarCpf(recibo.paciente_cpf) || "Não informado"}
                </strong>
              </div>
            </div>
          </div>

          {/* 4. DECLARAÇÃO FORMAL DE QUITAÇÃO */}
          <div className="space-y-2 text-justify leading-relaxed text-neutral-800">
            <p>
              Declaro para os devidos fins de direito, em especial para comprovação e requerimento de <strong>reembolso perante operadoras de planos de saúde</strong> e para fins de dedução na declaração do <strong>Imposto de Renda da Pessoa Física (IRPF)</strong>, que recebi do(a) paciente acima qualificado(a) a quantia líquida e certa discriminada neste recibo.
            </p>
            <p>
              Referente à prestação de serviços profissionais de <strong>Atendimento Psicológico Clínico Individual</strong>, em estrita observância ao Código de Ética e às resoluções vigentes do Conselho Federal de Psicologia (CFP), dando por este documento plena, geral e irrevogável quitação.
            </p>
          </div>

          {/* 5. TABELA DISCRIMINADA DAS SESSÕES */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block">
              Discriminação dos Atendimentos Realizados
            </span>
            <div className="border border-neutral-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-neutral-100 border-b border-neutral-200 font-bold text-neutral-700">
                    <th className="p-2.5">Item</th>
                    <th className="p-2.5">Data da Consulta</th>
                    <th className="p-2.5">Descrição do Procedimento</th>
                    <th className="p-2.5 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {sessoes.length > 0 ? (
                    sessoes.map((dt, idx) => {
                      const valorIndividual = Number(recibo.valor) / sessoes.length;
                      return (
                        <tr key={dt} className="text-neutral-800">
                          <td className="p-2.5 font-mono">{String(idx + 1).padStart(2, "0")}</td>
                          <td className="p-2.5 font-mono font-bold">{dt}</td>
                          <td className="p-2.5">Sessão de Psicoterapia Clínica Individual</td>
                          <td className="p-2.5 text-right font-mono">
                            R$ {valorIndividual.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr className="text-neutral-800">
                      <td className="p-2.5 font-mono">01</td>
                      <td className="p-2.5 font-mono">{recibo.mes_referencia}</td>
                      <td className="p-2.5">Atendimento Psicológico Clínico</td>
                      <td className="p-2.5 text-right font-mono">
                        R$ {Number(recibo.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  )}
                  <tr className="bg-neutral-50 font-bold text-neutral-900 border-t-2 border-neutral-300">
                    <td colSpan={3} className="p-2.5 text-right uppercase text-[10px]">Total Geral Quitado:</td>
                    <td className="p-2.5 text-right font-mono text-sm">
                      R$ {Number(recibo.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* 6. LOCAL, DATA E ASSINATURA */}
          <div className="pt-8 text-center space-y-8">
            <p className="text-xs text-neutral-600">
              Emitido em {new Date(recibo.data_emissao + "T12:00:00").toLocaleDateString("pt-BR", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}.
            </p>

            <div className="mx-auto max-w-sm border-t-2 border-neutral-900 pt-3 space-y-1">
              <p className="text-sm font-bold text-neutral-900">
                {recibo.profissional_nome || "Psicólogo(a) Responsável"}
              </p>
              <p className="text-xs font-medium text-neutral-700">
                {recibo.profissional_crp || "Conselho Regional de Psicologia (CFP)"}
              </p>
            </div>
          </div>

          {/* 7. CHANCELA DE AUTENTICAÇÃO DIGITAL NO RODAPÉ */}
          <div className="mt-8 pt-4 border-t border-neutral-300 flex items-center justify-between text-[10px] text-neutral-500">
            <div className="flex items-center gap-1.5 font-mono">
              <ShieldCheck className="size-3.5 text-neutral-700" />
              <span className="font-bold uppercase tracking-wider text-neutral-700">Chave de Autenticação:</span>
              <span>{recibo.token_validacao}</span>
            </div>
            <div>
              <span>Documento emitido eletronicamente • Válido para Reembolso e IRPF</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
