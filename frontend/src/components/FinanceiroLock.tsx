"use client";

import { useEffect, useState } from "react";
import { Lock, Wrench } from "lucide-react";
import type { ResumoFinanceiro } from "@/lib/api";
import { FinanceiroView } from "@/components/FinanceiroView";

const CHAVE_SESSAO = "instrumentos-desbloqueado";

type Etapa = "carregando" | "criar-senha" | "pedir-senha" | "liberado";

export function FinanceiroLock() {
  const [etapa, setEtapa] = useState<Etapa>("carregando");
  const [resumo, setResumo] = useState<ResumoFinanceiro | null>(null);
  const [senha, setSenha] = useState("");
  const [senhaConfirmacao, setSenhaConfirmacao] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function carregarResumo() {
    const r = await fetch("/api/financeiro/resumo");
    if (r.ok) setResumo(await r.json());
  }

  useEffect(() => {
    (async () => {
      if (sessionStorage.getItem(CHAVE_SESSAO) === "1") {
        await carregarResumo();
        setEtapa("liberado");
        return;
      }
      const statusRes = await fetch("/api/financeiro/senha/status");
      const status = await statusRes.json();
      setEtapa(status.configurada ? "pedir-senha" : "criar-senha");
    })();
  }, []);

  async function handleEntrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    try {
      const res = await fetch("/api/financeiro/verificar-senha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senha }),
      });
      if (!res.ok) {
        setErro("Senha incorreta.");
        return;
      }
      sessionStorage.setItem(CHAVE_SESSAO, "1");
      await carregarResumo();
      setEtapa("liberado");
    } finally {
      setEnviando(false);
    }
  }

  async function handleCriar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    if (senha.length < 4) {
      setErro("A senha precisa ter ao menos 4 caracteres.");
      return;
    }
    if (senha !== senhaConfirmacao) {
      setErro("As senhas não coincidem.");
      return;
    }
    setEnviando(true);
    try {
      const res = await fetch("/api/financeiro/senha", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senha }),
      });
      if (!res.ok) {
        setErro("Não foi possível salvar a senha.");
        return;
      }
      sessionStorage.setItem(CHAVE_SESSAO, "1");
      await carregarResumo();
      setEtapa("liberado");
    } finally {
      setEnviando(false);
    }
  }

  if (etapa === "carregando") {
    return <div className="flex min-h-[40vh] items-center justify-center text-muted">Carregando…</div>;
  }

  if (etapa === "liberado") {
    if (!resumo) {
      return <div className="flex min-h-[40vh] items-center justify-center text-muted">Carregando…</div>;
    }
    return <FinanceiroView resumoInicial={resumo} />;
  }

  const criando = etapa === "criar-senha";

  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <form
        onSubmit={criando ? handleCriar : handleEntrar}
        className="flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-border bg-card p-8 text-center shadow-[0_8px_24px_var(--color-shadow)]"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/10">
          <Wrench className="h-6 w-6 text-accent" />
        </div>
        <div>
          <h2 className="text-[16px] font-bold text-fg">
            {criando ? "Proteger Instrumentos" : "Área protegida"}
          </h2>
          <p className="mt-1 text-[13px] text-muted">
            {criando
              ? "Crie uma senha para proteger o acesso a essa área."
              : "Digite a senha para acessar Instrumentos."}
          </p>
        </div>
        <div className="relative w-full">
          <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            autoFocus
            className="min-h-11 w-full rounded-xl border border-border bg-sidebar py-2 pl-9 pr-3 text-[13.5px] text-fg focus:border-accent focus:outline-none"
            placeholder="Senha"
          />
        </div>
        {criando && (
          <div className="relative w-full">
            <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="password"
              value={senhaConfirmacao}
              onChange={(e) => setSenhaConfirmacao(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-border bg-sidebar py-2 pl-9 pr-3 text-[13.5px] text-fg focus:border-accent focus:outline-none"
              placeholder="Confirmar senha"
            />
          </div>
        )}
        {erro && <p className="text-[12.5px] font-semibold text-red-500">{erro}</p>}
        <button
          type="submit"
          disabled={enviando || !senha}
          className="min-h-11 w-full rounded-xl bg-accent px-4 text-[13.5px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {enviando ? "Salvando…" : criando ? "Criar senha" : "Entrar"}
        </button>
      </form>
    </div>
  );
}
