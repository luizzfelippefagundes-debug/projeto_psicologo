"use client";

import { useEffect, useState } from "react";
import { ShieldAlert, ArrowLeftRight, RotateCcw } from "lucide-react";
import type { Profissional } from "@/lib/api";
import { Select } from "@/components/Select";

type ProfissionalAdminItem = {
  id: number;
  nome: string;
  email: string;
  slug: string;
  crp?: string | null;
};

function definirCookieAdmin(id: number | null) {
  if (id === null) {
    document.cookie = "nc_admin_profissional_id=; path=/; max-age=0; SameSite=Lax";
  } else {
    document.cookie = `nc_admin_profissional_id=${id}; path=/; max-age=604800; SameSite=Lax`;
  }
  window.location.reload();
}

export function AdminContaSwitcher({ profissional }: { profissional: Profissional }) {
  const [lista, setLista] = useState<ProfissionalAdminItem[]>([]);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    if (!profissional.eh_superadmin) return;
    let cancelado = false;
    setCarregando(true);
    fetch("/api/admin/profissionais", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((dados: ProfissionalAdminItem[]) => {
        if (!cancelado && Array.isArray(dados)) setLista(dados);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [profissional.eh_superadmin]);

  if (!profissional.eh_superadmin) return null;

  const visualizandoOutro =
    profissional.profissional_real_id != null &&
    profissional.id !== profissional.profissional_real_id;

  return (
    <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-amber-300">
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Modo Superadmin
        </span>
        {visualizandoOutro && (
          <button
            type="button"
            onClick={() => definirCookieAdmin(null)}
            title="Voltar para minha conta"
            className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/35"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            Minha
          </button>
        )}
      </div>

      <Select
        value={String(profissional.id)}
        onChange={(val) => {
          const id = Number(val);
          if (!Number.isFinite(id)) return;
          if (id === profissional.profissional_real_id) {
            definirCookieAdmin(null);
          } else {
            definirCookieAdmin(id);
          }
        }}
        disabled={carregando || lista.length === 0}
        searchable
        searchPlaceholder="Buscar psicólogo..."
        placeholder={carregando ? "Carregando contas..." : "Trocar conta"}
        options={lista.map((p) => ({
          value: String(p.id),
          label: p.nome,
          desc: p.email,
          badge: p.id === profissional.profissional_real_id ? "Você" : undefined,
        }))}
        className="flex min-h-9 w-full items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/25 px-3 py-1.5 text-left text-xs font-semibold text-white outline-none transition hover:border-amber-400/50"
      />
    </div>
  );
}

export function AdminImpersonationBanner({ profissional }: { profissional: Profissional }) {
  if (!profissional.eh_superadmin) return null;
  const visualizandoOutro =
    profissional.profissional_real_id != null &&
    profissional.id !== profissional.profissional_real_id;

  if (!visualizandoOutro) return null;

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs">
      <div className="flex items-center gap-2 font-semibold text-amber-700 dark:text-amber-300">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <span>
          Modo Superadmin: visualizando a conta de <strong>{profissional.nome}</strong> ({profissional.email})
        </span>
      </div>
      <button
        type="button"
        onClick={() => definirCookieAdmin(null)}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-[11.5px] font-bold text-black transition hover:bg-amber-400"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Voltar para minha conta
      </button>
    </div>
  );
}
