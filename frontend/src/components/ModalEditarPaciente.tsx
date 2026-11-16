"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { Modal } from "@/components/Modal";
import { PROCEDIMENTOS, type Paciente } from "@/lib/format";

const API_URL = "/api";

export function ModalEditarPaciente({
  paciente,
  aberto,
  onFechar,
  onSalvo,
}: {
  paciente: Paciente;
  aberto: boolean;
  onFechar: () => void;
  onSalvo?: (pacienteAtualizado: Paciente) => void;
}) {
  const router = useRouter();
  const [nome, setNome] = useState(paciente.nome);
  const [telefone, setTelefone] = useState(paciente.telefone);
  const [email, setEmail] = useState(paciente.email ?? "");
  const [cpf, setCpf] = useState(paciente.cpf ?? "");
  const [dataNascimento, setDataNascimento] = useState(paciente.data_nascimento ?? "");
  const [tipoAtendimento, setTipoAtendimento] = useState<"individual" | "casal">(
    paciente.tipo_atendimento ?? "individual"
  );
  const [tipoProcedimento, setTipoProcedimento] = useState<string>(
    paciente.tipo_procedimento ?? "consulta_psicologica"
  );
  const [status, setStatus] = useState<"ativo" | "inativo">(paciente.status ?? "ativo");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim() || !telefone.trim()) {
      setErro("Nome e telefone são obrigatórios.");
      return;
    }

    setSalvando(true);
    setErro(null);

    try {
      const res = await fetch(`${API_URL}/pacientes/${paciente.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          nome: nome.trim(),
          telefone: telefone.trim(),
          email: email.trim() || null,
          cpf: cpf.trim() || null,
          data_nascimento: dataNascimento || null,
          tipo_atendimento: tipoAtendimento,
          tipo_procedimento: tipoProcedimento || null,
          status,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail ?? "Erro ao salvar alterações");
      }

      const atualizado: Paciente = {
        ...paciente,
        nome: nome.trim(),
        telefone: telefone.trim(),
        email: email.trim() || null,
        cpf: cpf.trim() || null,
        data_nascimento: dataNascimento || null,
        tipo_atendimento: tipoAtendimento,
        tipo_procedimento: tipoProcedimento || null,
        status,
      };

      if (onSalvo) onSalvo(atualizado);
      onFechar();
      router.refresh();
    } catch (err: any) {
      setErro(err.message || "Não foi possível salvar os dados do paciente.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal open={aberto} onClose={onFechar} title="Editar Dados do Paciente">
      <form onSubmit={handleSalvar} className="space-y-4">
        {erro && (
          <div className="rounded-lg bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400">
            {erro}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-muted">Nome Completo *</label>
          <input
            type="text"
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className="w-full rounded-lg border border-border bg-input px-3.5 py-2.5 text-sm outline-none focus:border-primary"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Telefone (WhatsApp) *</label>
            <input
              type="text"
              required
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              className="w-full rounded-lg border border-border bg-input px-3.5 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">E-mail</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-border bg-input px-3.5 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Data de Nascimento</label>
            <input
              type="date"
              value={dataNascimento}
              onChange={(e) => setDataNascimento(e.target.value)}
              className="w-full rounded-lg border border-border bg-input px-3.5 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">CPF</label>
            <input
              type="text"
              placeholder="000.000.000-00"
              value={cpf}
              onChange={(e) => setCpf(e.target.value)}
              className="w-full rounded-lg border border-border bg-input px-3.5 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Tipo de Atendimento</label>
            <select
              value={tipoAtendimento}
              onChange={(e) => setTipoAtendimento(e.target.value as "individual" | "casal")}
              className="w-full rounded-lg border border-border bg-input px-3.5 py-2.5 text-sm outline-none focus:border-primary"
            >
              <option value="individual">Individual</option>
              <option value="casal">Casal</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as "ativo" | "inativo")}
              className="w-full rounded-lg border border-border bg-input px-3.5 py-2.5 text-sm outline-none focus:border-primary"
            >
              <option value="ativo">Ativo</option>
              <option value="inativo">Inativo</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-muted">Procedimento Principal</label>
          <select
            value={tipoProcedimento}
            onChange={(e) => setTipoProcedimento(e.target.value)}
            className="w-full rounded-lg border border-border bg-input px-3.5 py-2.5 text-sm outline-none focus:border-primary"
          >
            {PROCEDIMENTOS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex justify-end gap-3 pt-3">
          <button
            type="button"
            onClick={onFechar}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-card-hover"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={salvando}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-fg shadow hover:opacity-90 disabled:opacity-50"
          >
            {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Salvar Alterações
          </button>
        </div>
      </form>
    </Modal>
  );
}
