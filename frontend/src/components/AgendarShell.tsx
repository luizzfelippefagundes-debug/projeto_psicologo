"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarClock,
  Home,
  LogOut,
  User,
  Heart,
  Wind,
  FileSignature,
} from "lucide-react";
import { SignOutButton } from "@clerk/nextjs";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ClerkSessionKeepAlive } from "@/components/ClerkSessionKeepAlive";
import { iniciais } from "@/lib/format";

export function AgendarShell({
  slug,
  nomeProfissional,
  children,
}: {
  slug: string;
  nomeProfissional: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const base = `/agendar/${slug}`;

  const DESKTOP_NAV = [
    { href: base, label: "Início", Icon: Home, exact: true },
    { href: `${base}/novo`, label: "Agendar", Icon: CalendarClock, exact: false },
    { href: `${base}/diario`, label: "Diário", Icon: Heart, exact: false },
    { href: `${base}/respiracao`, label: "Respirar", Icon: Wind, exact: false },
    { href: `${base}/contratos`, label: "Contratos", Icon: FileSignature, exact: false },
    { href: `${base}/perfil`, label: "Perfil", Icon: User, exact: false },
  ];

  // 5 itens fixos no mobile (sem scroll horizontal) — Contratos fica acessível no Início e no Perfil
  const MOBILE_NAV = [
    { href: base, label: "Início", Icon: Home, exact: true },
    { href: `${base}/novo`, label: "Agendar", Icon: CalendarClock, exact: false },
    { href: `${base}/diario`, label: "Diário", Icon: Heart, exact: false },
    { href: `${base}/respiracao`, label: "SOS", Icon: Wind, exact: false },
    { href: `${base}/perfil`, label: "Perfil", Icon: User, exact: false },
  ];

  return (
    <div className="flex min-h-dvh flex-1 flex-col overflow-x-clip bg-[#F5F7F6] text-slate-900 dark:bg-[#0C1113] dark:text-slate-100">
      <ClerkSessionKeepAlive />
      {/* Header translúcido estilo app de bem-estar */}
      <header
        className="sticky top-0 z-30 border-b border-black/[0.06] bg-white/85 backdrop-blur-xl dark:border-white/[0.07] dark:bg-[#11171A]/90"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-2.5 px-3.5 sm:h-16 sm:gap-3 sm:px-6">
          <Link
            href={base}
            className="flex min-w-0 items-center gap-2.5 transition-opacity active:opacity-80 sm:gap-3"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-700 to-emerald-600 text-[12px] font-bold tracking-tight text-white shadow-sm sm:h-10 sm:w-10 sm:rounded-2xl sm:text-[13px]">
              {iniciais(nomeProfissional)}
            </span>
            <div className="min-w-0 leading-tight">
              <span className="block truncate text-[14px] font-bold tracking-tight text-slate-900 dark:text-white sm:text-[14.5px]">
                {nomeProfissional}
              </span>
              <span className="block truncate text-[10.5px] font-medium text-teal-700/80 dark:text-teal-400/80 sm:text-[11px]">
                Espaço do Paciente
              </span>
            </div>
          </Link>

          {/* Navegação Desktop em cápsula segmentada */}
          <nav
            aria-label="Navegação principal"
            className="hidden items-center gap-1 rounded-full bg-slate-900/[0.045] p-1 dark:bg-white/[0.06] md:flex"
          >
            {DESKTOP_NAV.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-all ${
                    active
                      ? "bg-white text-teal-800 shadow-[0_1px_4px_rgba(15,23,42,0.08)] dark:bg-[#1C2529] dark:text-teal-300"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  }`}
                >
                  <item.Icon className="h-3.5 w-3.5" strokeWidth={active ? 2.4 : 2} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Ações direitas */}
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <SignOutButton redirectUrl={`${base}/entrar`}>
              <button
                type="button"
                aria-label="Sair da conta"
                title="Sair da conta"
                className="flex h-10 w-10 cursor-pointer select-none touch-manipulation items-center justify-center rounded-full border border-black/[0.08] bg-white text-slate-500 transition active:scale-95 hover:border-red-300 hover:text-red-600 dark:border-white/[0.08] dark:bg-[#172024] dark:text-slate-400 dark:hover:border-red-500/40 dark:hover:text-red-400"
              >
                <LogOut className="h-4 w-4" strokeWidth={2} />
              </button>
            </SignOutButton>
          </div>
        </div>
      </header>

      {/* Conteúdo principal */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-3.5 py-5 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:py-8 md:pb-12">
        {children}
      </main>

      {/* Barra Mobile Inferior fixa estilo app nativo */}
      <nav
        aria-label="Menu inferior"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.07] bg-white/95 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#11171A]/95 md:hidden"
        style={{ paddingBottom: "max(0.35rem, env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-center px-1.5 pt-1.5">
          {MOBILE_NAV.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex select-none touch-manipulation flex-col items-center justify-center gap-0.5 py-0.5 text-[10.5px] font-semibold transition-colors active:scale-95 ${
                  active
                    ? "text-teal-700 dark:text-teal-300"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                    active ? "bg-teal-600/12 dark:bg-teal-400/15" : "bg-transparent"
                  }`}
                >
                  <item.Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.4 : 1.9} />
                </span>
                <span className="leading-tight">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
