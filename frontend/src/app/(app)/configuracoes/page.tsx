import { ThemeToggle } from "@/components/ThemeToggle";
import { NovoLocalForm } from "@/components/NovoLocalForm";
import { LocaisList } from "@/components/LocaisList";
import { RegrasHorarioManager } from "@/components/RegrasHorarioManager";
import { GoogleCalendarConexao } from "@/components/GoogleCalendarConexao";
import { IcloudCalendarConexao } from "@/components/IcloudCalendarConexao";
import { LinkAgendamentoCopiar } from "@/components/LinkAgendamentoCopiar";
import { PlaudConexao } from "@/components/PlaudConexao";
import { ConfigBot } from "@/components/ConfigBot";
import { WhatsappConexao } from "@/components/WhatsappConexao";
import { TiposAtendimentoManager } from "@/components/TiposAtendimentoManager";
import {
  getGoogleStatus,
  getIcloudStatus,
  getLocais,
  getMe,
  getRegrasHorario,
  getTiposAtendimento,
} from "@/lib/api";

export default async function ConfiguracoesPage() {
  const [locais, regras, googleStatus, icloudStatus, profissional, tiposAtendimento] =
    await Promise.all([
      getLocais(),
      getRegrasHorario(),
      getGoogleStatus(),
      getIcloudStatus(),
      getMe(),
      getTiposAtendimento(true),
    ]);

  return (
    <div>
      <div className="mb-7 flex items-center justify-between gap-5">
        <div>
          <h1 className="text-2xl font-extrabold">Configurações</h1>
          <p className="mt-1 text-[14.5px] text-muted">
            Locais de atendimento e grade de horários
          </p>
        </div>
        <ThemeToggle />
      </div>

      <div className="mb-6 rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)]">
        <h2 className="mb-4 text-[16px] font-bold">Locais de atendimento</h2>
        <NovoLocalForm />
        <LocaisList locais={locais} />
      </div>

      <div className="mb-6 rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)]">
        <h2 className="mb-1 text-[16px] font-bold">Tipos de atendimento</h2>
        <p className="mb-4 text-[14px] text-muted">
          Cada formato de atendimento com o seu valor e a sua duração. Um mesmo paciente pode usar
          todos eles — o tipo é escolhido em cada sessão, e o valor já entra preenchido na hora de
          dar baixa no pagamento.
        </p>
        <TiposAtendimentoManager tipos={tiposAtendimento} />
      </div>

      <div className="mb-6 rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)]">
        <h2 className="mb-4 text-[16px] font-bold">Link de agendamento pro paciente</h2>
        <p className="mb-4 text-[14px] text-muted">
          Compartilhe esse link — o paciente cria conta e marca a própria consulta, mesmo se o bot do
          WhatsApp estiver fora do ar.
        </p>
        <LinkAgendamentoCopiar slug={profissional.slug} />
      </div>

      <div className="mb-6 rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)]">
        <h2 className="mb-4 text-[16px] font-bold">Bot de agendamento (WhatsApp)</h2>
        <p className="mb-4 text-[14px] text-muted">
          O nome aparece quando o bot se apresenta na primeira mensagem de cada conversa. O valor da
          consulta é informado quando perguntarem o preço — deixe em branco se não quiser que o bot
          fale de valores.
        </p>
        <ConfigBot nomeSecretaria={profissional.nome_secretaria} valorConsulta={profissional.valor_consulta} />
      </div>

      <div className="mb-6 rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)]">
        <h2 className="mb-4 text-[16px] font-bold">Conexão WhatsApp</h2>
        <p className="mb-4 text-[14px] text-muted">
          Status da conexão do bot com o WhatsApp. Se desconectou, escaneie o QR code abaixo com o
          celular pra reconectar.
        </p>
        <WhatsappConexao />
      </div>

      <div className="mb-6 rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)]">
        <h2 className="mb-4 text-[16px] font-bold">Google Calendar</h2>
        <GoogleCalendarConexao conectado={googleStatus.conectado} />
      </div>

      <div className="mb-6 rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)]">
        <h2 className="mb-4 text-[16px] font-bold">Calendário Apple (iCloud)</h2>
        <IcloudCalendarConexao conectado={icloudStatus.conectado} />
      </div>

      <div className="mb-6 rounded-2xl border border-border bg-card p-6 shadow-[0_8px_24px_var(--color-shadow)]">
        <h2 className="mb-4 text-[16px] font-bold">Plaud</h2>
        <p className="mb-4 text-[14px] text-muted">
          Configure um fluxo no n8n pra mandar suas gravações da Plaud direto pra cá — depois você
          vincula cada gravação à sessão certa na tela de edição da sessão.
        </p>
        <PlaudConexao webhookToken={profissional.plaud_webhook_token} />
      </div>

      {locais.length === 0 ? (
        <p className="text-[14px] text-muted">
          Cadastre um local acima pra poder configurar a grade de horários.
        </p>
      ) : (
        <div>
          <h2 className="mb-4 text-[16px] font-bold">Grade de horários</h2>
          <RegrasHorarioManager locais={locais} regras={regras} />
        </div>
      )}
    </div>
  );
}
