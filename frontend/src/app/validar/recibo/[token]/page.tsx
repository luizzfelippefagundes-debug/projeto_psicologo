import { ShieldCheck, CheckCircle2, AlertTriangle, Receipt } from "lucide-react";

const API_URL = process.env.API_URL ?? "http://localhost:8001";

export default async function ValidarReciboPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  let recibo = null;
  let erro = false;

  try {
    const res = await fetch(`${API_URL}/publico/recibos/validar/${token}`, {
      cache: "no-store",
    });
    if (res.ok) {
      recibo = await res.json();
    } else {
      erro = true;
    }
  } catch {
    erro = true;
  }

  return (
    <main className="min-h-dvh bg-background p-6 flex flex-col items-center justify-center">
      <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-8 shadow-lg text-center space-y-6">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-accent-soft text-accent">
          <ShieldCheck className="size-8" />
        </div>

        {erro || !recibo ? (
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-red-600 flex items-center justify-center gap-2">
              <AlertTriangle className="size-5" />
              Recibo Não Encontrado
            </h1>
            <p className="text-xs text-muted">
              Esta chave de validação não corresponde a nenhum recibo oficial ativo emitido no sistema.
            </p>
          </div>
        ) : (
          <div className="space-y-4 text-left">
            <div className="text-center border-b border-border pb-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/10 px-3 py-1 text-xs font-bold text-green-600">
                <CheckCircle2 className="size-4" />
                Recibo de Honorários Autêntico e Válido
              </span>
              <h1 className="mt-3 text-lg font-bold text-fg flex items-center justify-center gap-2">
                <Receipt className="size-4 text-accent" />
                {recibo.numero_recibo}
              </h1>
              <p className="text-xs text-muted">
                Emitido em {new Date(recibo.data_emissao + "T12:00:00").toLocaleDateString("pt-BR")}
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-2xl border border-border bg-background p-4 space-y-2">
                <div className="flex justify-between items-baseline">
                  <span className="text-muted">Valor Total:</span>
                  <span className="text-base font-extrabold text-fg">
                    R$ {Number(recibo.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="text-[11px] text-muted italic">
                  ({recibo.valor_extenso})
                </div>
                <div className="text-[11px] text-muted">
                  Forma de Pagamento: <strong className="text-fg capitalize">{recibo.forma_pagamento}</strong>
                </div>
              </div>

              <div>
                <span className="font-bold text-fg">Paciente:</span>
                <p className="text-muted">
                  {recibo.paciente_nome}
                  {recibo.paciente_cpf && <span> (CPF: {recibo.paciente_cpf})</span>}
                </p>
              </div>

              <div>
                <span className="font-bold text-fg">Profissional Emissor:</span>
                <p className="text-muted">
                  {recibo.profissional_nome} — {recibo.profissional_crp || "CRP Registrado"}
                  {recibo.profissional_cpf_cnpj && <span> (CPF/CNPJ: {recibo.profissional_cpf_cnpj})</span>}
                </p>
              </div>

              <div>
                <span className="font-bold text-fg">Mês de Referência:</span>
                <p className="text-muted">{recibo.mes_referencia}</p>
              </div>

              {recibo.datas_sessoes && recibo.datas_sessoes.length > 0 && (
                <div>
                  <span className="font-bold text-fg">Datas dos Atendimentos:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {recibo.datas_sessoes.map((dt: string) => (
                      <span key={dt} className="rounded-lg bg-accent/10 px-2 py-0.5 text-[11px] font-semibold text-accent font-mono">
                        {dt}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2">
                <span className="font-bold text-fg block mb-1">Discriminação dos Serviços:</span>
                <div className="rounded-xl border border-border bg-background p-3 text-xs text-muted leading-relaxed">
                  {recibo.descricao}
                </div>
              </div>
            </div>

            <p className="text-[11px] text-center text-muted pt-2 border-t border-border">
              Autenticação Oficial Noroeste Clinic · Documento válido para auditoria de reembolso de convênios e IRPF.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
