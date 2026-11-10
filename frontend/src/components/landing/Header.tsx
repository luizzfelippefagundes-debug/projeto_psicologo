"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LINKS_APP } from "@/lib/app-links";
import { useHidratado } from "@/lib/useHidratado";

const links = [
  { href: "#como-funciona", rotulo: "Como funciona" },
  { href: "#modulos", rotulo: "Módulos" },
  { href: "#planos", rotulo: "Planos" },
  { href: "#perguntas", rotulo: "Perguntas" },
];

export function Header() {
  const hidratado = useHidratado();
  const [aberto, setAberto] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    function aoTeclar(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setAberto(false);
      botao.current?.focus();
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  return (
    <header
      id="topo"
      data-hidratado={hidratado}
      className="sticky top-0 z-40 border-b border-texto/10 bg-fundo/90 backdrop-blur"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="inline-flex min-h-11 items-center text-xl font-extrabold tracking-tight">
          Noroeste Clinic
        </Link>
        <nav aria-label="Principal" className="hidden items-center gap-6 text-sm md:flex">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="text-texto-suave transition hover:text-texto">
              {l.rotulo}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <a
            href={LINKS_APP.entrar}
            className="hidden text-sm font-medium text-texto-suave transition hover:text-texto sm:inline-flex"
          >
            Entrar
          </a>
          <a
            href={LINKS_APP.cadastro}
            className="inline-flex min-h-10 items-center justify-center rounded-full bg-acao px-4 text-sm font-medium text-white shadow-sm transition hover:bg-acao-forte"
          >
            Experimentar grátis
          </a>
          <button
            ref={botao}
            type="button"
            aria-expanded={aberto}
            aria-controls="menu-celular"
            aria-label={aberto ? "Fechar menu" : "Abrir menu"}
            onClick={() => setAberto((a) => !a)}
            className="grid size-11 place-items-center rounded-full border border-texto/20 text-texto hover:bg-apoio md:hidden"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              {aberto ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>
      <nav
        id="menu-celular"
        aria-label="Menu do celular"
        hidden={!aberto}
        className="animate-aparecer absolute inset-x-0 top-full border-b border-texto/10 bg-fundo shadow-lg md:hidden"
      >
        <ul className="mx-auto flex max-w-6xl flex-col px-4 py-2 sm:px-6">
          {links.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                onClick={() => setAberto(false)}
                className="flex min-h-12 items-center text-base font-medium"
              >
                {l.rotulo}
              </a>
            </li>
          ))}
          <li className="flex flex-col gap-2 pt-2 pb-3 border-t border-texto/10">
            <a
              href={LINKS_APP.entrar}
              className="flex min-h-12 items-center justify-center rounded-full border border-texto/20 px-4 text-base font-medium"
            >
              Já tenho conta (Entrar)
            </a>
            <a
              href={LINKS_APP.cadastro}
              className="flex min-h-12 items-center justify-center rounded-full bg-acao px-4 text-base font-medium text-white hover:bg-acao-forte"
            >
              Experimentar grátis
            </a>
          </li>
        </ul>
      </nav>
    </header>
  );
}
