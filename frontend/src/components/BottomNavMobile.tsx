"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useClerk } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import {
  BookOpen,
  Calendar,
  Home,
  LogOut,
  Grid2x2 as MaisIcon,
  Megaphone,
  Mic,
  Settings,
  Users,
  Wrench,
  X,
} from "lucide-react";
import type { Profissional } from "@/lib/api";
import { iniciais } from "@/lib/format";

// Altura real da barra de baixo (min-h-14 = 56px dos itens). Usada pra calcular
// onde o cartão de "Mais opções" para, sem cobrir a barra.
const ALTURA_BARRA = "56px";

// Quatro destinos diretos — os que se abre o tempo todo — e "Mais" no lugar do
// quinto, pra chegar em Plaud/Configurações/Sair sem gaveta lateral nenhuma.
const ITENS = [
  { href: "/", label: "Início", Icon: Home },
  { href: "/agenda", label: "Agenda", Icon: Calendar },
  { href: "/pacientes", label: "Pacientes", Icon: Users },
  { href: "/financeiro", label: "Instrumentos", Icon: Wrench },
];

const ITENS_MAIS = [
  { href: "/plaud", label: "Plaud", Icon: Mic },
  { href: "/biblioteca", label: "Biblioteca", Icon: BookOpen },
  { href: "/transmissoes", label: "Transmissões", Icon: Megaphone },
  { href: "/configuracoes", label: "Configurações", Icon: Settings },
];

export function BottomNavMobile({ profissional }: { profissional: Profissional }) {
  const pathname = usePathname();
  const { signOut } = useClerk();
  const [maisAberto, setMaisAberto] = useState(false);

  const maisAtivo = ITENS_MAIS.some((item) => pathname.startsWith(item.href));

  // Com o cartão aberto a página atrás não rola junto.
  useEffect(() => {
    if (!maisAberto) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = anterior;
    };
  }, [maisAberto]);

  // Trocar de página fecha o cartão.
  useEffect(() => {
    setMaisAberto(false);
  }, [pathname]);

  async function handleLogout() {
    await signOut({ redirectUrl: "/entrar" });
  }

  return (
    <>
      <nav
        aria-label="Navegação principal"
        // grid-cols-5: cada item ocupa exatamente 1/5 da largura, grade regular.
        // pb-seguro: acima da barra de gestos do iPhone.
        className="pb-seguro fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-card/95 backdrop-blur-md md:hidden"
      >
        {ITENS.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 px-1 transition-colors active:bg-accent-soft ${
                active ? "text-accent" : "text-muted"
              }`}
            >
              <item.Icon className="h-[22px] w-[22px] shrink-0" strokeWidth={active ? 2.5 : 2} />
              <span className={`text-[10.5px] leading-none ${active ? "font-bold" : "font-semibold"}`}>
                {item.label}
              </span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setMaisAberto(true)}
          aria-label="Mais opções"
          aria-expanded={maisAberto}
          className={`flex min-h-14 flex-col items-center justify-center gap-1 px-1 transition-colors active:bg-accent-soft ${
            maisAtivo || maisAberto ? "text-accent" : "text-muted"
          }`}
        >
          <MaisIcon className="h-[22px] w-[22px] shrink-0" strokeWidth={maisAtivo ? 2.5 : 2} />
          <span className={`text-[10.5px] leading-none ${maisAtivo ? "font-bold" : "font-semibold"}`}>
            Mais
          </span>
        </button>
      </nav>

      {/* Cartão de "Mais opções": flutua acima da barra de baixo (que continua
          visível e tocável), em vez de uma folha cobrindo a tela inteira. */}
      {maisAberto && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Fechar"
            // Para exatamente onde a barra de baixo começa — ela não fica escurecida.
            className="animar-fundo absolute inset-x-0 top-0 bg-black/40"
            style={{ bottom: `calc(env(safe-area-inset-bottom) + ${ALTURA_BARRA})` }}
            onClick={() => setMaisAberto(false)}
          />

          <div
            className="animar-folha rolagem-contida absolute inset-x-4 max-h-[65dvh] overflow-y-auto rounded-3xl border border-border bg-card shadow-[0_10px_30px_var(--color-shadow)]"
            style={{ bottom: `calc(env(safe-area-inset-bottom) + ${ALTURA_BARRA} + 0.75rem)` }}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="text-[15.5px] font-bold text-fg">Mais opções</h2>
              <button
                type="button"
                onClick={() => setMaisAberto(false)}
                aria-label="Fechar"
                className="-mr-1.5 flex h-11 w-11 items-center justify-center rounded-full text-muted active:bg-accent-soft"
              >
                <X className="h-5 w-5" strokeWidth={2} />
              </button>
            </div>

            <div className="flex flex-col gap-5 p-5">
              <div className="grid grid-cols-2 gap-3">
                {ITENS_MAIS.map((item) => {
                  const active = pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMaisAberto(false)}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-2xl border p-4 text-center transition-colors ${
                        active
                          ? "border-accent bg-accent-soft"
                          : "border-border bg-sidebar/40 active:bg-accent-soft"
                      }`}
                    >
                      <item.Icon className="h-6 w-6 text-accent" strokeWidth={2} />
                      <span className="text-[12.5px] font-bold text-fg">{item.label}</span>
                    </Link>
                  );
                })}
              </div>

              <Link
                href="/configuracoes"
                onClick={() => setMaisAberto(false)}
                className="flex min-w-0 items-center gap-3 rounded-xl border border-border/40 bg-accent-soft/70 px-3 py-3 active:bg-accent-soft"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-[13px] font-extrabold text-white">
                  {iniciais(profissional.nome)}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[15px] font-bold text-fg" title={profissional.nome}>
                    {profissional.nome}
                  </span>
                  <span className="truncate text-[12px] text-muted">
                    {profissional.crp ? `CRP ${profissional.crp}` : "Ver configurações"}
                  </span>
                </span>
              </Link>

              <div className="flex flex-col gap-3 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-[15px] font-semibold text-muted transition-colors active:bg-accent-soft"
                >
                  <LogOut className="h-[19px] w-[19px] shrink-0" strokeWidth={2} />
                  Sair
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
