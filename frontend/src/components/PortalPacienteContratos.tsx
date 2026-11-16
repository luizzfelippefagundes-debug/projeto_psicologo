"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import {
  FileSignature,
  CheckCircle2,
  Clock,
  ArrowLeft,
  ExternalLink,
  ShieldCheck,
  Loader2,
  FileText,
} from "lucide-react";
import { getMeuPerfil, type PerfilPublico } from "@/lib/apiPublico";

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
  const [perfil, setPerfil] = useState<PerfilPublico | null>(null);
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    async function carregar() {
      try {
        const token = await getToken();
        if (!token) return;
        const p = await getMeuPerfil(slug, token);
        setPerfil(p);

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

  if (carregando) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
        <span className="ml-2 text-sm text-muted">Carregando seus documentos...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500/15 px-2.5 py-0.5 text-xs font-bold text-indigo-500 border border-indigo-500/30">
              <FileSignature className="h-3.5 w-3.5" />
              Documentos & Termos
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-fg">
              Contratos & Consentimento Terapêutico
            </h1>
            <p className="text-xs sm:text-sm text-muted">
              Consulte e assine seus termos de atendimento com total transparência e segurança jurídica.
            </p>
          </div>
          <Link
            href={`/agendar/${slug}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-fg hover:bg-hover transition w-fit"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao Início
          </Link>
        </div>
      </div>

      {/* Lista de Contratos */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] space-y-4">
        <h3 className="text-sm font-extrabold text-fg flex items-center gap-2">
          <FileText className="h-4 w-4 text-accent" />
          Seus Termos e Contratos ({contratos.length})
        </h3>

        {contratos.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <FileSignature className="mx-auto h-8 w-8 text-muted/50" />
            <p className="text-sm font-bold text-fg">Nenhum contrato emitido no momento</p>
            <p className="text-xs text-muted max-w-sm mx-auto">
              Quando sua psicóloga emitir um contrato terapêutico ou termo de consentimento, ele aparecerá aqui com opção de leitura e assinatura digital.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {contratos.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-border bg-hover/20 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition hover:border-border/80"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-extrabold text-fg">{c.titulo}</h4>
                    {c.assinado ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-500 border border-emerald-500/30">
                        <CheckCircle2 className="h-3 w-3" />
                        Assinado
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-500 border border-amber-500/30">
                        <Clock className="h-3 w-3" />
                        Aguardando Assinatura
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted">
                    {c.assinado && c.assinado_em
                      ? `Assinado digitalmente em ${new Date(c.assinado_em).toLocaleDateString("pt-BR")}`
                      : "Pendente de leitura e assinatura online"}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/contrato/${c.token_assinatura}`}
                    target="_blank"
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition shadow-sm ${
                      c.assinado
                        ? "border border-border bg-card text-fg hover:bg-hover"
                        : "bg-accent text-white hover:opacity-95"
                    }`}
                  >
                    <span>{c.assinado ? "Visualizar Termo" : "Ler e Assinar Agora"}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pt-4 border-t border-border flex items-center gap-2 text-xs text-muted">
          <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
          <span>Assinatura eletrônica com validade jurídica pelo Marco Civil da Internet (Lei 12.965/14) e LGPD.</span>
        </div>
      </div>
    </div>
  );
}
