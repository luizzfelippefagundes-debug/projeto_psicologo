import { ShieldCheck, CheckCircle2, AlertTriangle } from "lucide-react";

const API_URL = process.env.API_URL ?? "http://localhost:8001";

export default async function ValidarDocumentoPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  let doc = null;
  let erro = false;

  try {
    const res = await fetch(`${API_URL}/publico/documentos/validar/${token}`, {
      cache: "no-store",
    });
    if (res.ok) {
      doc = await res.json();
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

        {erro || !doc ? (
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-red-600 flex items-center justify-center gap-2">
              <AlertTriangle className="size-5" />
              Documento Não Encontrado
            </h1>
            <p className="text-xs text-muted">
              Esta chave de validação não corresponde a nenhum documento oficial ativo emitido no sistema.
            </p>
          </div>
        ) : (
          <div className="space-y-4 text-left">
            <div className="text-center border-b border-border pb-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/10 px-3 py-1 text-xs font-bold text-green-600">
                <CheckCircle2 className="size-4" />
                Documento Autêntico e Válido
              </span>
              <h1 className="mt-3 text-lg font-bold text-fg">{doc.titulo}</h1>
              <p className="text-xs text-muted">
                Emitido em {new Date(doc.data_emissao + "T12:00:00").toLocaleDateString("pt-BR")}
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <span className="font-bold text-fg">Paciente:</span>
                <p className="text-muted">{doc.paciente_nome}</p>
              </div>

              <div>
                <span className="font-bold text-fg">Profissional Responsável:</span>
                <p className="text-muted">{doc.profissional_nome} ({doc.profissional_crp || "CRP Cadastrado"})</p>
              </div>

              <div className="pt-2">
                <span className="font-bold text-fg block mb-1">Teor do Documento:</span>
                <div className="rounded-xl border border-border bg-background p-4 text-xs font-mono text-fg whitespace-pre-wrap leading-relaxed">
                  {doc.conteudo_texto}
                </div>
              </div>
            </div>

            <p className="text-[11px] text-center text-muted pt-2 border-t border-border">
              Sistema de Autenticação Digital Noroeste Clinic · Em conformidade com o Código de Ética do CFP.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
