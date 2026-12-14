import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AlertaCrise } from "@/components/AlertaCrise";
import { CalendarioMes } from "@/components/CalendarioMes";
import { DashboardCharts } from "@/components/DashboardCharts";
import { LinkAgendamentoCopiar } from "@/components/LinkAgendamentoCopiar";
import {
  getConversasEscalonadas,
  getDashboardAnalytics,
  getDashboardStats,
  getMe,
  getSessoesHoje,
} from "@/lib/api";
import { formatHoraBrasilia } from "@/lib/format";

export default async function DashboardPage() {
  const [stats, sessoes, profissional, conversasEscalonadas, analytics] = await Promise.all([
    getDashboardStats(),
    getSessoesHoje(),
    getMe(),
    getConversasEscalonadas(),
    getDashboardAnalytics(),
  ]);
  const primeiroNome = profissional.nome.split(" ")[0];

  return (
    <div>
      <div className="mb-7 flex items-center justify-between gap-5">
        <div>
          <h1 className="text-2xl font-extrabold">Olá, {primeiroNome}</h1>
          <p className="mt-1 text-[14.5px] text-muted">Aqui está um resumo do seu dia</p>
        </div>
        <ThemeToggle />
      </div>

      <AlertaCrise conversas={conversasEscalonadas} />

      <div className="mb-7 rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]">
        <h2 className="mb-1 text-[15px] font-bold">Link de agendamento pro paciente</h2>
        <p className="mb-3 text-[13.5px] text-muted">
          Compartilhe pra o paciente marcar a própria consulta, mesmo com o bot do WhatsApp fora do ar.
        </p>
        <LinkAgendamentoCopiar slug={profissional.slug} />
      </div>

      <div className="mb-7 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]">
          <div className="text-[13px] font-semibold text-muted">Consultas hoje</div>
          <div className="mt-2 text-[26px] font-extrabold">{stats.consultas_hoje}</div>
        </div>
        <Link
          href="/pacientes?status=ativo"
          className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)] transition hover:border-emerald-500/40"
        >
          <div className="text-[13px] font-semibold text-muted">Pacientes ativos</div>
          <div className="mt-2 text-[26px] font-extrabold">{stats.pacientes_ativos}</div>
        </Link>
        <Link
          href="/pacientes?status=inativo"
          className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)] transition hover:border-amber-500/40"
        >
          <div className="text-[13px] font-semibold text-muted">Pacientes inativos</div>
          <div className="mt-2 text-[26px] font-extrabold text-amber-600 dark:text-amber-400">
            {stats.pacientes_inativos ?? 0}
          </div>
        </Link>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]">
          <div className="text-[13px] font-semibold text-muted">Novos pacientes (30 dias)</div>
          <div className="mt-2 text-[26px] font-extrabold">{stats.novos_pacientes_30d}</div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_var(--color-shadow)]">
          <div className="text-[13px] font-semibold text-muted">Sessões neste mês</div>
          <div className="mt-2 text-[26px] font-extrabold">{stats.sessoes_mes}</div>
        </div>
      </div>

      <DashboardCharts analytics={analytics} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)] lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[16px] font-bold">Agenda de hoje</h2>
            <Link
              href="/agenda"
              className="flex items-center gap-1 text-[13.5px] font-semibold text-accent"
            >
              Ver agenda
              <ChevronRight className="h-[15px] w-[15px]" strokeWidth={2.5} />
            </Link>
          </div>
          {sessoes.length === 0 ? (
            <p className="text-[13.5px] text-muted">Nenhuma sessão marcada para hoje.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {sessoes.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-4 border-b border-border pb-3 last:border-0 last:pb-0"
                >
                  <div className="w-12 shrink-0 text-[13px] font-bold text-muted">
                    {formatHoraBrasilia(item.data_hora)}
                  </div>
                  <div className="flex-1">
                    <div className="text-[14.5px] font-bold">{item.paciente_nome}</div>
                    <div className="text-[13px] text-muted">
                      {item.local_nome} · {item.modalidade === "teleconsulta" ? "Teleconsulta" : "Presencial"}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-[11.5px] font-bold text-accent-dark">
                    {item.status === "confirmada" ? "Confirmada" : "Concluída"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <CalendarioMes />
      </div>
    </div>
  );
}
