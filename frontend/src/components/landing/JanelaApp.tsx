import type { ReactNode } from "react";
import { Icone, type NomeIcone } from "./Icone";

export type ItemMenu = "agenda" | "whatsapp" | "anamnese" | "prontuario" | "cobranca" | "plaud";

const ITENS: { id: ItemMenu; rotulo: string; icone: NomeIcone }[] = [
  { id: "agenda", rotulo: "Agenda", icone: "agenda" },
  { id: "whatsapp", rotulo: "WhatsApp", icone: "whatsapp" },
  { id: "anamnese", rotulo: "Anamnese", icone: "anamnese" },
  { id: "prontuario", rotulo: "Prontuário", icone: "prontuario" },
  { id: "cobranca", rotulo: "Financeiro Pix", icone: "cobranca" },
  { id: "plaud", rotulo: "Plaud (opcional)", icone: "plaud" },
];

type Props = {
  ativo?: ItemMenu;
  /** Quais itens aparecem no menu lateral. */
  modulos?: ItemMenu[];
  titulo?: string;
  className?: string;
  children: ReactNode;
};

/**
 * Moldura de aplicativo compartilhada por topo, história do dia e módulos.
 * Só apresentação: barra superior e menu são decorativos (aria-hidden) e não usam `li`.
 */
export function JanelaApp({
  ativo = "agenda",
  modulos = ["agenda", "whatsapp", "anamnese", "prontuario"],
  titulo = "Noroeste Clinic",
  className = "",
  children,
}: Props) {
  const itens = ITENS.filter((i) => modulos.includes(i.id));
  return (
    <div
      className={`overflow-hidden rounded-3xl border border-texto/10 bg-superficie shadow-[0_24px_60px_-24px_rgba(31,45,51,0.35)] ${className}`}
    >
      <div aria-hidden="true" className="flex items-center gap-2 border-b border-texto/10 bg-apoio px-4 py-3">
        <span className="size-3 rounded-full bg-apoio-forte" />
        <span className="size-3 rounded-full bg-apoio-forte" />
        <span className="size-3 rounded-full bg-apoio-forte" />
        <span className="ml-3 truncate text-sm font-medium text-texto-suave">{titulo}</span>
      </div>
      <div className="flex flex-col sm:flex-row">
        <div
          aria-hidden="true"
          className="flex flex-wrap gap-1 border-b border-texto/10 p-2 sm:w-44 sm:shrink-0 sm:flex-col sm:flex-nowrap sm:border-b-0 sm:border-r sm:p-3"
        >
          {itens.map((i) => (
            <div
              key={i.id}
              className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                i.id === ativo ? "bg-acao text-white" : "text-texto-suave"
              }`}
            >
              <Icone nome={i.icone} className="size-4" />
              {i.rotulo}
            </div>
          ))}
        </div>
        <div className="min-w-0 flex-1 p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}
