import Link from "next/link";
import type { ReactNode } from "react";
import { Footer } from "./Footer";
import { REVISADO_JURIDICAMENTE } from "@/lib/contato";

export function PaginaLegal({
  titulo,
  atualizadoEm,
  children,
}: {
  titulo: string;
  atualizadoEm: string;
  children: ReactNode;
}) {
  return (
    <>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-4 focus:py-2"
      >
        Pular para o conteúdo
      </a>
      <header className="border-b border-texto/10">
        <div className="mx-auto flex h-16 max-w-3xl items-center px-4 sm:px-6">
          <Link href="/" className="inline-flex min-h-11 items-center text-xl font-extrabold">
            Noroeste Clinic
          </Link>
        </div>
      </header>
      <main id="conteudo" className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        {!REVISADO_JURIDICAMENTE && (
          <p role="note" className="mb-8 rounded-xl border border-acao/40 bg-acao/10 p-4 text-sm">
            Rascunho em revisão jurídica. Esta versão ainda não é a definitiva.
          </p>
        )}
        <h1 className="text-4xl font-extrabold tracking-tight">{titulo}</h1>
        <p className="mt-2 text-sm text-texto-suave">Atualizado em {atualizadoEm}</p>
        <div className="mt-8 space-y-4 leading-relaxed [&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-6">
          {children}
        </div>
      </main>
      <Footer />
    </>
  );
}
