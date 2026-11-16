"use client";

import { useAuth, useUser } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  cancelarSessaoPublica,
  getMeuPerfil,
  getMinhasSessoes,
  type PerfilPublico,
  type SessaoPublica,
} from "@/lib/apiPublico";
import { iniciais, formatDataHoraBrasilia } from "@/lib/format";
import {
  Calendar,
  Clock,
  MapPin,
  X,
  User,
  Heart,
  CalendarClock,
  ArrowLeft,
  Copy,
  Check,
  ShieldCheck,
  Phone,
  Mail,
} from "lucide-react";

export function PerfilPaciente({ slug }: { slug: string }) {
  const { getToken } = useAuth();
  const { user } = useUser();
  const [perfil, setPerfil] = useState<PerfilPublico | null>(null);
  const [sessoes, setSessoes] = useState<SessaoPublica[]>([]);
  const [carregado, setCarregado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [cancelandoId, setCancelandoId] = useState<number | null>(null);
  const [linkCopiado, setLinkCopiado] = useState(false);

  async function recarregar() {
    const token = await getToken();
    if (!token) {
      setErro("Sessão expirada. Recarregue a página e faça login de novo.");
      return;
    }
    try {
      const [dadosPerfil, dadosSessoes] = await Promise.all([
        getMeuPerfil(slug, token),
        getMinhasSessoes(slug, token),
      ]);
      setPerfil(dadosPerfil);
      setSessoes(dadosSessoes);
    } catch (e: any) {
      setErro(e.message || "Erro ao carregar dados do perfil.");
    } finally {
      setCarregado(true);
    }
  }

  useEffect(() => {
    recarregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  async function cancelar(id: number) {
    if (!confirm("Tem certeza que deseja cancelar esta consulta?")) return;
    setCancelandoId(id);
    try {
      const token = await getToken();
      if (!token) return;
      await cancelarSessaoPublica(id, slug, token);
      await recarregar();
    } catch {
      alert("Não foi possível cancelar a consulta.");
    } finally {
      setCancelandoId(null);
    }
  }

  const nome = perfil?.nome ?? user?.fullName ?? "Paciente";
  const email = perfil?.email ?? user?.primaryEmailAddress?.emailAddress ?? "";
  const telefone = perfil?.telefone ?? "";
  const proximasSessoes = sessoes.filter((s) => s.status === "confirmada" || s.status === "agendada");
  const sessoesPassadas = sessoes.filter((s) => s.status !== "confirmada" && s.status !== "agendada");

  return (
    <div className="space-y-6">
      {/* Top Banner de Perfil */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-2xl font-black text-accent-dark shadow-xs">
              {iniciais(nome)}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-xl sm:text-2xl font-black text-fg">{nome}</h1>
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-500 border border-emerald-500/30">
                  Paciente Ativo
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                {telefone && (
                  <span className="flex items-center gap-1">
                    <Phone className="h-3 w-3" /> {telefone}
                  </span>
                )}
                {email && (
                  <span className="flex items-center gap-1">
                    <Mail className="h-3 w-3" /> {email}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/agendar/${slug}/novo`}
              className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-95 transition"
            >
              <CalendarClock className="h-4 w-4" />
              Nova Consulta
            </Link>
          </div>
        </div>
      </div>

      {erro && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs font-semibold text-red-500">
          {erro}
        </div>
      )}

      {/* Grid de Consultas: Próximas e Histórico */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Próximas Consultas (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] space-y-4">
            <h2 className="text-sm font-extrabold text-fg flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-accent" />
                Próximas Consultas ({proximasSessoes.length})
              </span>
            </h2>

            {!carregado ? null : proximasSessoes.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <p className="text-xs text-muted">Nenhuma consulta marcada no momento.</p>
                <Link
                  href={`/agendar/${slug}/novo`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-accent-soft px-3.5 py-2 text-xs font-bold text-accent-dark hover:bg-accent hover:text-white transition"
                >
                  Agendar agora
                </Link>
              </div>
            ) : (
              <ul className="flex flex-col gap-3">
                {proximasSessoes.map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border bg-hover/20 p-4 transition hover:border-border/80"
                  >
                    <div className="space-y-1">
                      <div className="text-sm font-black text-fg flex items-center gap-2">
                        <Clock className="h-4 w-4 text-accent" />
                        {formatDataHoraBrasilia(s.data_hora)}
                      </div>
                      <div className="text-xs text-muted flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5" />
                        {s.local_nome} ({s.modalidade})
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={cancelandoId === s.id}
                      onClick={() => cancelar(s.id)}
                      className="w-fit rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-500/20 active:scale-95 transition cursor-pointer"
                    >
                      {cancelandoId === s.id ? "Cancelando..." : "Cancelar Sessão"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Histórico Anterior */}
          {carregado && sessoesPassadas.length > 0 && (
            <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] space-y-4">
              <h2 className="text-sm font-extrabold text-fg flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted" />
                Histórico Anterior ({sessoesPassadas.length})
              </h2>

              <ul className="flex flex-col gap-2.5">
                {sessoesPassadas.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between rounded-xl border border-border bg-card/50 px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-fg">
                        {formatDataHoraBrasilia(s.data_hora)}
                      </div>
                      <div className="text-[11px] text-muted">{s.local_nome}</div>
                    </div>
                    <span className="rounded-lg bg-hover px-2 py-0.5 text-[11px] font-bold text-muted capitalize">
                      {s.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Coluna Lateral: Atalhos e Segurança (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] space-y-4">
            <h3 className="text-sm font-extrabold text-fg flex items-center gap-2">
              <Heart className="h-4 w-4 text-accent" />
              Suas Ferramentas Terapêuticas
            </h3>

            <div className="space-y-2">
              <Link
                href={`/agendar/${slug}/diario`}
                className="flex items-center justify-between rounded-xl border border-border bg-hover/20 p-3.5 hover:bg-hover/40 transition"
              >
                <div>
                  <h4 className="text-xs font-bold text-fg">Diário de Humor</h4>
                  <p className="text-[11px] text-muted">Acompanhe seus registros diários</p>
                </div>
                <span className="text-xs font-bold text-accent">Abrir →</span>
              </Link>

              <Link
                href={`/agendar/${slug}/respiracao`}
                className="flex items-center justify-between rounded-xl border border-border bg-hover/20 p-3.5 hover:bg-hover/40 transition"
              >
                <div>
                  <h4 className="text-xs font-bold text-fg">SOS Respiração 4-7-8</h4>
                  <p className="text-[11px] text-muted">Controle momentos de ansiedade</p>
                </div>
                <span className="text-xs font-bold text-teal-600">Abrir →</span>
              </Link>

              <Link
                href={`/agendar/${slug}/contratos`}
                className="flex items-center justify-between rounded-xl border border-border bg-hover/20 p-3.5 hover:bg-hover/40 transition"
              >
                <div>
                  <h4 className="text-xs font-bold text-fg">Contratos & Termos</h4>
                  <p className="text-[11px] text-muted">Consulte seus documentos assinados</p>
                </div>
                <span className="text-xs font-bold text-indigo-500">Abrir →</span>
              </Link>
            </div>

            <div className="pt-3 border-t border-border flex items-center gap-2 text-[11px] text-muted">
              <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
              <span>Ambiente seguro certificado e criptografado.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
