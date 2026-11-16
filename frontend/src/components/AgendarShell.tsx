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
  const NAV_ITEMS = [
    { href: base, label: "Início", Icon: Home, exact: true },
    { href: `${base}/novo`, label: "Agendar", Icon: CalendarClock, exact: false },
    { href: `${base}/diario`, label: "Diário de Humor", Icon: Heart, exact: false },
    { href: `${base}/respiracao`, label: "SOS Ansiedade", Icon: Wind, exact: false },
    { href: `${base}/contratos`, label: "Contratos", Icon: FileSignature, exact: false },
    { href: `${base}/perfil`, label: "Perfil", Icon: User, exact: false },
  ];

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[var(--color-bg)]">
      {/* Topo perfeitamente alinhado com o conteúdo abaixo */}
      <header className="sticky top-0 z-20 border-b border-border bg-card shadow-xs">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href={base} className="flex min-w-0 items-center gap-2.5 text-[15px] font-extrabold hover:opacity-90 transition">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-[13px] font-extrabold text-accent-dark">
              {iniciais(nomeProfissional)}
            </span>
            <span className="truncate">{nomeProfissional}</span>
          </Link>

          {/* Navegação Desktop Central */}
          <nav className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-bold transition-all ${
                    active
                      ? "bg-accent-soft text-accent-dark shadow-xs"
                      : "text-muted hover:bg-hover hover:text-fg"
                  }`}
                >
                  <item.Icon className="h-4 w-4" strokeWidth={active ? 2.5 : 2} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Ações Direitas */}
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <SignOutButton redirectUrl={`${base}/entrar`}>
              <button
                type="button"
                aria-label="Sair"
                title="Sair da conta"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-muted hover:text-fg hover:border-accent transition cursor-pointer"
              >
                <LogOut className="h-4 w-4" strokeWidth={2} />
              </button>
            </SignOutButton>
          </div>
        </div>
      </header>

      {/* Conteúdo Principal centralizado e alinhado ao topo */}
      <main className="mx-auto flex-1 w-full max-w-5xl px-4 sm:px-6 py-6 pb-24 md:pb-10">
        {children}
      </main>

      {/* Barra Mobile Inferior */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex h-16 border-t border-border bg-card/95 backdrop-blur-md md:hidden overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden px-2">
        <div className="flex w-full items-center justify-around min-w-max gap-1">
          {NAV_ITEMS.map((item) => {
            const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 px-3 py-1 text-[10.5px] font-bold transition-colors whitespace-nowrap ${
                  active ? "text-accent-dark font-extrabold" : "text-muted"
                }`}
              >
                <item.Icon className="h-4 w-4" strokeWidth={active ? 2.5 : 2} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
