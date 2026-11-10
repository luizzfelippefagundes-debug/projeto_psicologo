import { formatarWhatsapp } from "./formatar-whatsapp";

/** Contatos e flags vindos do ambiente. O dono define os valores (spec §15). */
const WHATSAPP_PADRAO = "5527997506203";
const whatsappEnv = (process.env.NEXT_PUBLIC_WHATSAPP_DONO ?? "").replace(/\D/g, "");

const numero = whatsappEnv || WHATSAPP_PADRAO;

export const contato = {
  email: process.env.NEXT_PUBLIC_EMAIL_CONTATO ?? "",
  whatsapp: numero,
  whatsappExibicao: formatarWhatsapp(numero),
  instagram: "noroestesistemas",
  controlador: process.env.NEXT_PUBLIC_CONTROLADOR ?? "",
};

/** Só vira true depois que o jurídico revisar Privacidade e Termos. */
export const REVISADO_JURIDICAMENTE = process.env.NEXT_PUBLIC_REVISAO_JURIDICA_OK === "true";

export function linkWhatsapp(texto: string): string {
  return `https://wa.me/${contato.whatsapp}?text=${encodeURIComponent(texto)}`;
}

export function linkInstagram(): string {
  return `https://www.instagram.com/${contato.instagram}/`;
}
