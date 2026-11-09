"use client";

import { SignOutButton } from "@clerk/nextjs";

export default function SemAcessoPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-6 text-center text-foreground">
      <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">Acesso ainda não liberado</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Este e-mail ainda não foi convidado. Peça o seu convite e entre de novo. Se entrou com a conta errada, saia e tente com a certa.
      </p>
      <SignOutButton redirectUrl="/entrar">
        <button className="cursor-pointer rounded-full bg-zinc-900 dark:bg-zinc-100 px-5 py-2 text-sm font-medium text-white dark:text-zinc-900 hover:opacity-90 transition">
          Sair da conta
        </button>
      </SignOutButton>
    </main>
  );
}
