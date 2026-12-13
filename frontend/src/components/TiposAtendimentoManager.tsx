"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Clock, Eye, EyeOff, Pencil, Plus, Tag, Trash2, X } from "lucide-react";
import type { TipoAtendimento } from "@/lib/api";
import { Select } from "@/components/Select";

const API_URL = "/api";

type Rascunho = {
  nome: string;
  cobranca: "sessao" | "fechado";
  valor: string;
  sessoes_previstas: string;
  duracao_minutos: string;
  publico: boolean;
  descricao: string;
};

const VAZIO: Rascunho = {
  nome: "",
  cobranca: "sessao",
  valor: "",
  sessoes_previstas: "",
  duracao_minutos: "50",
  publico: true,
  descricao: "",
};

function paraRascunho(t: TipoAtendimento): Rascunho {
  return {
    nome: t.nome,
    cobranca: t.cobranca,
    valor: t.valor ? String(t.valor) : "",
    sessoes_previstas: t.sessoes_previstas != null ? String(t.sessoes_previstas) : "",
    duracao_minutos: String(t.duracao_minutos),
    publico: t.publico,
    descricao: t.descricao ?? "",
  };
}

function corpoDoRascunho(r: Rascunho) {
  return {
    nome: r.nome.trim(),
    cobranca: r.cobranca,
    valor: Number(r.valor.replace(",", ".")) || 0,
    sessoes_previstas:
      r.cobranca === "fechado" && r.sessoes_previstas.trim()
        ? Number(r.sessoes_previstas)
        : null,
    duracao_minutos: Number(r.duracao_minutos) || 50,
    publico: r.publico,
    descricao: r.descricao.trim() || null,
  };
}

function formatarReais(valor: number) {
  return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function TiposAtendimentoManager({ tipos }: { tipos: TipoAtendimento[] }) {
  const router = useRouter();
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [criando, setCriando] = useState(false);
  const [rascunho, setRascunho] = useState<Rascunho>(VAZIO);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(metodo: "POST" | "PATCH", caminho: string) {
    setErro(null);
    if (!rascunho.nome.trim()) {
      setErro("Dê um nome ao tipo de atendimento.");
      return;
    }
    setSalvando(true);
    try {
      const res = await fetch(`${API_URL}${caminho}`, {
        method: metodo,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(corpoDoRascunho(rascunho)),
      });
      const bruto = await res.text().catch(() => "");
      if (!res.ok) {
        let detalhe = "";
        try {
          detalhe = JSON.parse(bruto)?.detail ?? "";
        } catch {
          detalhe = "";
        }
        throw new Error(
          typeof detalhe === "string" && detalhe
            ? detalhe
            : `Não foi possível salvar (erro ${res.status}).`,
        );
      }
      setEditandoId(null);
      setCriando(false);
      setRascunho(VAZIO);
      router.refresh();
    } catch (e: any) {
      setErro(e instanceof TypeError ? "Sem conexão com o servidor." : e?.message ?? "Erro ao salvar.");
    } finally {
      setSalvando(false);
    }
  }

  async function remover(tipo: TipoAtendimento) {
    if (
      !confirm(
        `Remover "${tipo.nome}"? Se já houver sessões lançadas com ele, o tipo só é desativado — o histórico continua intacto.`,
      )
    )
      return;
    setErro(null);
    const res = await fetch(`${API_URL}/tipos-atendimento/${tipo.id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!res.ok) {
      setErro("Não deu pra remover esse tipo.");
      return;
    }
    router.refresh();
  }

  async function alternarAtivo(tipo: TipoAtendimento) {
    await fetch(`${API_URL}/tipos-atendimento/${tipo.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ativo: !tipo.ativo }),
    });
    router.refresh();
  }

  const formulario = (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-sidebar/50 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[12px] font-bold">Nome</label>
          <input
            value={rascunho.nome}
            onChange={(e) => setRascunho({ ...rascunho, nome: e.target.value })}
            placeholder="Ex: Avaliação Neuropsicológica"
            className="min-h-11 w-full rounded-xl border border-border bg-card px-3 text-[14px] outline-none focus:border-accent"
          />
        </div>
        <div>
          <label className="mb-1 block text-[12px] font-bold">Como cobra</label>
          <Select
            value={rascunho.cobranca}
            onChange={(v) =>
              setRascunho({ ...rascunho, cobranca: v as "sessao" | "fechado" })
            }
            options={[
              { value: "sessao", label: "Por sessão", desc: "Cobra a cada encontro realizado" },
              { value: "fechado", label: "Valor fechado do processo", desc: "Preço único pelo processo inteiro" },
            ]}
            className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-left text-[14px] text-fg outline-none transition-all duration-150 hover:border-muted/60 focus:border-accent-dark focus:ring-2 focus:ring-accent/20"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-[12px] font-bold">
            {rascunho.cobranca === "sessao" ? "Valor por sessão (R$)" : "Valor total (R$)"}
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            value={rascunho.valor}
            onChange={(e) => setRascunho({ ...rascunho, valor: e.target.value })}
            placeholder="0,00"
            className="min-h-11 w-full rounded-xl border border-border bg-card px-3 text-[14px] outline-none focus:border-accent"
          />
        </div>
        <div>
          <label className="mb-1 block text-[12px] font-bold">Duração (min)</label>
          <input
            type="number"
            min="10"
            max="480"
            step="5"
            value={rascunho.duracao_minutos}
            onChange={(e) => setRascunho({ ...rascunho, duracao_minutos: e.target.value })}
            className="min-h-11 w-full rounded-xl border border-border bg-card px-3 text-[14px] outline-none focus:border-accent"
          />
        </div>
        {rascunho.cobranca === "fechado" && (
          <div>
            <label className="mb-1 block text-[12px] font-bold">Encontros previstos</label>
            <input
              type="number"
              min="1"
              value={rascunho.sessoes_previstas}
              onChange={(e) => setRascunho({ ...rascunho, sessoes_previstas: e.target.value })}
              placeholder="Ex: 6"
              className="min-h-11 w-full rounded-xl border border-border bg-card px-3 text-[14px] outline-none focus:border-accent"
            />
          </div>
        )}
      </div>

      <label className="flex items-center gap-2 text-[13px] font-semibold">
        <input
          type="checkbox"
          checked={rascunho.publico}
          onChange={(e) => setRascunho({ ...rascunho, publico: e.target.checked })}
          className="h-4 w-4 accent-[var(--color-accent)]"
        />
        O paciente pode escolher este tipo no link público de agendamento
      </label>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={salvando}
          onClick={() =>
            editandoId
              ? enviar("PATCH", `/tipos-atendimento/${editandoId}`)
              : enviar("POST", "/tipos-atendimento")
          }
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-5 text-[14px] font-bold text-white transition-colors hover:bg-accent-dark disabled:opacity-60"
        >
          <Check className="h-4 w-4" />
          {salvando ? "Salvando..." : "Salvar"}
        </button>
        <button
          type="button"
          onClick={() => {
            setCriando(false);
            setEditandoId(null);
            setRascunho(VAZIO);
            setErro(null);
          }}
          className="min-h-11 rounded-xl border border-border px-4 text-[14px] font-semibold text-muted hover:text-fg"
        >
          Cancelar
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-2.5">
        {tipos.map((tipo) =>
          editandoId === tipo.id ? (
            <li key={tipo.id}>{formulario}</li>
          ) : (
            <li
              key={tipo.id}
              className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-sidebar/40 px-4 py-3 ${
                tipo.ativo ? "" : "opacity-55"
              }`}
            >
              <div className="min-w-[180px] flex-1">
                <div className="flex items-center gap-2 text-[14.5px] font-bold">
                  <Tag className="h-3.5 w-3.5 text-accent" />
                  {tipo.nome}
                  {!tipo.ativo && (
                    <span className="rounded-full bg-border px-2 py-0.5 text-[10.5px] font-bold uppercase text-muted">
                      inativo
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12.5px] text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {tipo.duracao_minutos} min
                  </span>
                  <span className="inline-flex items-center gap-1">
                    {tipo.publico ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                    {tipo.publico ? "no link público" : "só interno"}
                  </span>
                  {tipo.cobranca === "fechado" && (
                    <span>
                      processo fechado
                      {tipo.sessoes_previstas ? ` · ${tipo.sessoes_previstas} encontros` : ""}
                    </span>
                  )}
                </div>
              </div>

              <div className="text-right">
                {tipo.valor > 0 ? (
                  <>
                    <div className="text-[15px] font-extrabold text-emerald-500">
                      R$ {formatarReais(tipo.valor)}
                    </div>
                    <div className="text-[11.5px] text-muted">
                      {tipo.cobranca === "sessao" ? "por sessão" : "total"}
                    </div>
                  </>
                ) : (
                  <div className="text-[12.5px] font-bold text-amber-500">valor a definir</div>
                )}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={`Editar ${tipo.nome}`}
                  onClick={() => {
                    setCriando(false);
                    setEditandoId(tipo.id);
                    setRascunho(paraRascunho(tipo));
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-card hover:text-fg"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={tipo.ativo ? `Desativar ${tipo.nome}` : `Reativar ${tipo.nome}`}
                  onClick={() => alternarAtivo(tipo)}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-card hover:text-fg"
                >
                  {tipo.ativo ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  aria-label={`Remover ${tipo.nome}`}
                  onClick={() => remover(tipo)}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-card hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ),
        )}
      </ul>

      {criando ? (
        formulario
      ) : (
        <button
          type="button"
          onClick={() => {
            setEditandoId(null);
            setCriando(true);
            setRascunho(VAZIO);
          }}
          className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-xl border-[1.5px] border-dashed border-border px-4 text-[14px] font-bold text-muted transition-colors hover:border-accent hover:text-fg"
        >
          <Plus className="h-4 w-4" />
          Novo tipo de atendimento
        </button>
      )}

      {erro && (
        <p className="flex items-center gap-1.5 rounded-lg bg-red-500/10 px-3 py-2 text-[13px] font-semibold text-red-500">
          <X className="h-4 w-4" />
          {erro}
        </p>
      )}
    </div>
  );
}
