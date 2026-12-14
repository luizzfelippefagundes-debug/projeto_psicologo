"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useClerk } from "@clerk/nextjs";
import { BookOpen, Calendar, Home, LogOut, Megaphone, Mic, Settings, Users, Wrench } from "lucide-react";
import type { Profissional } from "@/lib/api";
import { iniciais } from "@/lib/format";
import { AdminContaSwitcher } from "@/components/AdminContaSwitcher";

const NAV_ITEMS = [
  { href: "/", label: "Visão geral", Icon: Home },
  { href: "/pacientes", label: "Pacientes", Icon: Users },
  { href: "/agenda", label: "Agenda", Icon: Calendar },
  { href: "/financeiro", label: "Instrumentos", Icon: Wrench },
  { href: "/plaud", label: "Plaud", Icon: Mic },
  { href: "/biblioteca", label: "Biblioteca", Icon: BookOpen },
  { href: "/transmissoes", label: "Transmissões", Icon: Megaphone },
  { href: "/configuracoes", label: "Configurações", Icon: Settings },
];

// Só aparece a partir do md — no celular a navegação inteira está na barra de
// baixo (BottomNavMobile) e no menu que sobe dela, então não existe mais nada
// de Sidebar no celular: sem gaveta, sem hambúrguer, sem barra de cima.
export function Sidebar({ profissional }: { profissional: Profissional }) {
  const pathname = usePathname();
  const { signOut } = useClerk();

  async function handleLogout() {
    await signOut({ redirectUrl: "/entrar" });
  }

  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-white/10 bg-[#0b2545] text-white dark:border-border dark:bg-sidebar md:sticky md:top-0 md:flex md:h-dvh md:overflow-y-auto">
      <div className="flex min-h-full flex-col gap-5 px-5 py-6">
        <Link href="/" className="flex items-center px-2 pt-1">
          <Image
            src="/logos/noroeste-clinic-branco.png"
            alt="Noroeste Clinic"
            width={2518}
            height={317}
            className="h-7 w-auto object-contain"
            priority
          />
        </Link>

        <Link
          href="/configuracoes"
          className="group flex min-w-0 items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 transition hover:bg-white/15"
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[12px] font-extrabold text-white shadow-sm"
            style={{ background: "linear-gradient(135deg, #1ea1db 0%, #38bdf8 100%)" }}
          >
            {iniciais(profissional.nome)}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[13.5px] font-bold text-white" title={profissional.nome}>
              {profissional.nome}
            </span>
            <span className="truncate text-[11px] font-medium text-sky-200/80">
              {profissional.crp ? `CRP ${profissional.crp}` : "Consultório ativo"}
            </span>
          </span>
        </Link>

        <AdminContaSwitcher profissional={profissional} />

        <nav className="flex flex-1 flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14px] font-semibold transition-all ${
                  active
                    ? "bg-white text-[#0b2545] shadow-md dark:bg-accent dark:text-white"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <item.Icon
                  className="h-[18px] w-[18px] shrink-0 transition-transform group-hover:scale-105"
                  strokeWidth={active ? 2.25 : 2}
                />
                <span className="flex-1 truncate">{item.label}</span>
                {active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1ea1db]" aria-hidden="true" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col gap-2.5 border-t border-white/15 pt-4">
          <div className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-[11.5px] font-bold text-white">
                {profissional.nome_secretaria || "Noroeste IA"}
              </div>
              <div className="truncate text-[10.5px] text-sky-200/75">
                Dados isolados · LGPD
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-3 rounded-xl px-3.5 py-2 text-[14px] font-semibold text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={2} />
            Sair
          </button>
        </div>
      </div>
    </aside>
  );
}
