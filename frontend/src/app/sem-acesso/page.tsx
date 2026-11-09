"use client";

import { SignOutButton } from "@clerk/nextjs";

export default function SemAcessoPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold">Acesso ainda não liberado</h1>
      <p className="text-sm text-zinc-600">
        Este e-mail ainda não foi convidado. Peça o seu convite e entre de novo. Se entrou com a conta errada, saia e tente com a certa.
      </p>
      <SignOutButton redirectUrl="/entrar">
        <button className="rounded-full bg-zinc-900 px-5 py-2 text-sm font-medium text-white">Sair da conta</button>
      </SignOutButton>
    </main>
  );
}
