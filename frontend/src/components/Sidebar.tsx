"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useClerk } from "@clerk/nextjs";
import { Calendar, CircleDollarSign, Home, LogOut, Mic, Settings, Users } from "lucide-react";
import type { Profissional } from "@/lib/api";
import { iniciais } from "@/lib/format";

const NAV_ITEMS = [
  { href: "/", label: "Visão geral", Icon: Home },
  { href: "/pacientes", label: "Pacientes", Icon: Users },
  { href: "/agenda", label: "Agenda", Icon: Calendar },
  { href: "/financeiro", label: "Financeiro", Icon: CircleDollarSign },
  { href: "/plaud", label: "Plaud", Icon: Mic },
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
    <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-sidebar md:flex">
      <div className="flex min-h-full flex-col gap-6 px-7 py-7">
        <Link href="/" className="flex items-center px-1">
          <Image
            src="/logos/noroeste-clinic-navy.png"
            alt="Noroeste Clinic"
            width={2518}
            height={317}
            className="h-8 w-auto object-contain dark:hidden"
            priority
          />
          <Image
            src="/logos/noroeste-clinic-branco.png"
            alt="Noroeste Clinic"
            width={2518}
            height={317}
            className="hidden h-8 w-auto object-contain dark:block"
            priority
          />
        </Link>

        <Link
          href="/configuracoes"
          className="flex min-w-0 items-center gap-2.5 rounded-xl border border-border/40 bg-accent-soft/70 px-3 py-2 hover:bg-accent-soft"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-[12px] font-extrabold text-white">
            {iniciais(profissional.nome)}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[14px] font-bold text-fg" title={profissional.nome}>
              {profissional.nome}
            </span>
            <span className="truncate text-[11px] text-muted">
              {profissional.crp ? `CRP ${profissional.crp}` : "Consultório"}
            </span>
          </span>
        </Link>

        <nav className="flex flex-1 flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14.5px] font-semibold transition-colors ${
                  active ? "bg-accent text-white" : "text-muted hover:bg-accent-soft hover:text-fg"
                }`}
              >
                <item.Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={2} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14.5px] font-semibold text-muted transition-colors hover:bg-accent-soft hover:text-fg"
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={2} />
            Sair
          </button>
        </div>
      </div>
    </aside>
  );
}
