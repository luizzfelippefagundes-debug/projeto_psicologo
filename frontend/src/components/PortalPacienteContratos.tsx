"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import {
  FileSignature,
  CheckCircle2,
  Clock,
  ExternalLink,
  ShieldCheck,
  Loader2,
  FileText,
} from "lucide-react";
import { getMeuPerfil } from "@/lib/apiPublico";

type Contrato = {
  id: number;
  titulo: string;
  assinado: boolean;
  assinado_em: string | null;
  token_assinatura: string;
  frequencia?: string | null;
  valor_sessao?: number | null;
};

export function PortalPacienteContratos({ slug }: { slug: string }) {
  const { getToken } = useAuth();
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    async function carregar() {
      try {
        const token = await getToken();
        if (!token) return;
        const p = await getMeuPerfil(slug, token);
        if (p?.token_diario) {
          const res = await fetch(`/api/publico/portal/${p.token_diario}`);
          if (res.ok) {
            const data = await res.json();
            setContratos(data.contratos || []);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setCarregando(false);
      }
    }
    carregar();
  }, [slug, getToken]);

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/10 px-3 py-1 text-[11.5px] font-semibold text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
          <FileSignature className="h-3.5 w-3.5" />
          Documentos & Termos
        </span>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Contratos e Consentimento
        </h1>
        <p className="mt-1 text-[13.5px] text-slate-500 dark:text-slate-400">
          Consulte e assine seus termos de atendimento com transparência e validade jurídica.
        </p>
      </div>

      <section className="rounded-3xl border border-black/[0.06] bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-white/[0.07] dark:bg-[#141B1F] sm:p-7">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[15.5px] font-bold text-slate-900 dark:text-white">
            <FileText className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            Seus documentos
          </h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11.5px] font-semibold text-slate-600 dark:bg-white/[0.06] dark:text-slate-300">
            {contratos.length}
          </span>
        </div>

        {carregando ? (
          <div className="flex h-40 items-center justify-center gap-2 text-[13.5px] text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
            Carregando documentos...
          </div>
        ) : contratos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-black/[0.1] bg-slate-50/60 py-14 px-6 text-center dark:border-white/[0.1] dark:bg-white/[0.02]">
            <FileSignature className="mx-auto mb-3 h-8 w-8 text-slate-400" />
            <p className="text-[15px] font-bold text-slate-800 dark:text-slate-200">
              Nenhum contrato emitido no momento
            </p>
            <p className="mx-auto mt-1 max-w-sm text-[13px] text-slate-500 dark:text-slate-400">
              Quando sua psicóloga emitir um contrato terapêutico ou termo de consentimento, ele aparecerá aqui para leitura e assinatura digital.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {contratos.map((c) => (
              <div
                key={c.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-black/[0.06] bg-slate-50/60 p-5 transition hover:border-teal-600/25 dark:border-white/[0.07] dark:bg-white/[0.025] sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                      {c.titulo}
                    </h3>
                    {c.assinado ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Assinado
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                        <Clock className="h-3 w-3" />
                        Aguardando assinatura
                      </span>
                    )}
                  </div>
                  <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                    {c.assinado && c.assinado_em
                      ? `Assinado digitalmente em ${new Date(c.assinado_em).toLocaleDateString("pt-BR")}`
                      : "Disponível para leitura e assinatura online"}
                  </p>
                </div>

                <Link
                  href={`/contrato/${c.token_assinatura}`}
                  target="_blank"
                  className={`inline-flex min-h-[44px] w-full shrink-0 select-none touch-manipulation items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-[13px] font-bold transition active:scale-[0.98] sm:w-auto ${
                    c.assinado
                      ? "border border-black/[0.08] bg-white text-slate-700 hover:bg-slate-50 dark:border-white/[0.1] dark:bg-[#1C2529] dark:text-slate-200"
                      : "bg-teal-700 text-white shadow-sm hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
                  }`}
                >
                  <span>{c.assinado ? "Visualizar termo" : "Ler e assinar"}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 flex items-start gap-2.5 border-t border-black/[0.06] pt-5 text-[12px] text-slate-500 dark:border-white/[0.07] dark:text-slate-400">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
          <span>
            Assinatura eletrônica com registro de data, hora e validade jurídica conforme o Marco Civil da Internet (Lei 12.965/14) e LGPD.
          </span>
        </div>
      </section>
    </div>
  );
}
