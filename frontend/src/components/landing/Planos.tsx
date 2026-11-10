import { LINKS_APP } from "@/lib/app-links";

const PLANOS = [
  {
    nome: "Consultório Starter",
    preco: "89",
    periodo: "/mês",
    descricao: "Ideal para psicólogos autônomos que querem organizar agenda e prontuário sem estresse.",
    destaque: false,
    beneficios: [
      "Agenda semanal inteligente e bloqueios",
      "Página pública de agendamento (/agendar/seunome)",
      "Prontuário com evolução e histórico",
      "Formulários digitais de Anamnese (Adulto/Infantil)",
      "Sync com Google Calendar e iCloud",
      "Suporte humanizado por WhatsApp",
    ],
    cta: "Começar teste grátis",
    href: LINKS_APP.cadastro,
  },
  {
    nome: "Profissional Pro (IA + WhatsApp)",
    preco: "179",
    periodo: "/mês",
    descricao: "A solução completa: secretária 24/7 no seu WhatsApp e transcrição clínica com IA.",
    destaque: true,
    tag: "Mais escolhido",
    beneficios: [
      "Tudo do plano Starter",
      "Secretária Virtual 24/7 no seu número de WhatsApp",
      "Detecção automática de mensagens de crise emocional (CVV)",
      "IA para redação de evolução clínica padrão CFP",
      "Integração com gravador Plaud e áudio do navegador",
      "Cobrança automática via Pix para evitar faltas (no-show)",
    ],
    cta: "Experimentar 7 dias grátis",
    href: LINKS_APP.cadastro,
  },
  {
    nome: "Clínicas & Equipes",
    preco: "349",
    periodo: "/mês",
    descricao: "Para clínicas com múltiplos psicólogos e recepção compartilhada.",
    destaque: false,
    beneficios: [
      "Até 5 psicólogos com dados 100% isolados (RLS)",
      "Acesso especial para Secretária / Recepcionista",
      "Sigilo total: recepção não acessa prontuários",
      "Relatórios de repasses e faturamento por profissional",
      "Configuração assistida e treinamento da equipe",
    ],
    cta: "Falar com consultor",
    href: "https://wa.me/5527997506203?text=Ol%C3%A1!%20Gostaria%20de%20saber%20mais%20sobre%20o%20plano%20Cl%C3%ADnicas%20do%20Noroeste%20Clinic.",
  },
];

export function Planos() {
  return (
    <section id="planos" className="bg-apoio py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="text-center">
          <p className="mx-auto w-fit rounded-full bg-superficie px-4 py-1.5 text-sm font-medium text-acao shadow-sm">
            Investimento transparente
          </p>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Planos sob medida para o seu momento
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-texto-suave">
            Sem fidelidade, sem taxas escondidas e com 7 dias grátis para você testar no seu ritmo.
          </p>
        </div>

        <div className="mt-14 grid gap-8 lg:grid-cols-3">
          {PLANOS.map((p) => (
            <div
              key={p.nome}
              className={`relative flex flex-col justify-between rounded-3xl border p-8 transition-all duration-300 ${
                p.destaque
                  ? "border-acao bg-superficie shadow-xl scale-[1.02]"
                  : "border-texto/10 bg-superficie/80 shadow-sm hover:border-texto/20"
              }`}
            >
              {p.tag && (
                <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-acao px-4 py-1 text-xs font-semibold uppercase tracking-wider text-white shadow">
                  {p.tag}
                </span>
              )}
              <div>
                <h3 className="text-xl font-bold tracking-tight">{p.nome}</h3>
                <p className="mt-2 text-sm text-texto-suave min-h-[40px]">{p.descricao}</p>
                <div className="mt-6 flex items-baseline gap-1">
                  <span className="text-sm font-semibold text-texto-suave">R$</span>
                  <span className="text-4xl font-extrabold tracking-tight">{p.preco}</span>
                  <span className="text-sm font-medium text-texto-suave">{p.periodo}</span>
                </div>

                <ul className="mt-8 space-y-3 border-t border-texto/10 pt-6 text-sm text-texto-suave">
                  {p.beneficios.map((b) => (
                    <li key={b} className="flex items-start gap-2.5">
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        className="size-5 shrink-0 text-acao"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-4">
                <a
                  href={p.href}
                  className={`inline-flex min-h-12 w-full items-center justify-center rounded-full px-6 py-3 font-semibold transition ${
                    p.destaque
                      ? "bg-acao text-white shadow hover:bg-acao-forte"
                      : "border border-texto/20 bg-apoio text-texto hover:bg-apoio-forte"
                  }`}
                >
                  {p.cta}
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
