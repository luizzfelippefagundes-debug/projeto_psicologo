import { HeroDemo } from "./HeroDemo";
import { LINKS_APP } from "@/lib/app-links";

export function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-apoio to-fundo pt-16 sm:pt-24">
      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
        <p className="mx-auto w-fit rounded-full bg-superficie px-4 py-1.5 text-sm font-medium text-acao shadow-sm">
          SaaS para psicólogos e clínicas
        </p>
        <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
          Seu consultório inteiro num só lugar.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-texto-suave sm:text-xl">
          Agenda inteligente, secretária no WhatsApp, prontuário com IA e cobrança automática.
          Para você cuidar de pessoas, não de tarefas burocráticas.
        </p>
        <div className="mx-auto mt-8 flex max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:flex-wrap sm:justify-center">
          <a
            href={LINKS_APP.cadastro}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-acao px-7 py-3 font-semibold text-white shadow-md transition hover:bg-acao-forte"
          >
            Começar 7 dias grátis
          </a>
          <a
            href="#como-funciona"
            className="inline-flex min-h-12 items-center justify-center rounded-full border border-texto/20 bg-superficie px-6 py-3 font-semibold text-texto transition hover:bg-apoio"
          >
            Ver demonstração
          </a>
        </div>
        <p className="mt-3 text-xs text-texto-suave">
          Sem compromisso • Ativação imediata • 100% conforme com CFP e LGPD
        </p>
      </div>
      <div className="relative mx-auto mt-14 max-w-5xl px-4 sm:px-6">
        <div className="max-h-[520px] overflow-hidden [mask-image:linear-gradient(to_bottom,black_75%,transparent)]">
          <HeroDemo />
        </div>
      </div>
    </section>
  );
}
