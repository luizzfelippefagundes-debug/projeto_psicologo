import { normalizarWhatsapp } from "./whatsapp";

export type ErrosFormulario = Partial<
  Record<"nome" | "whatsapp" | "email" | "consentimento", string>
>;

export function validarFormulario(v: {
  nome: string;
  whatsapp: string;
  email: string;
  consentimento: boolean;
}): ErrosFormulario {
  const e: ErrosFormulario = {};
  if (v.nome.trim().length < 2) e.nome = "Informe seu nome";
  if (!normalizarWhatsapp(v.whatsapp)) {
    e.whatsapp = "Informe um WhatsApp com DDD, por exemplo (11) 91234-5678";
  }
  const email = v.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = "E-mail inválido";
  if (!v.consentimento) e.consentimento = "Autorize o contato para enviar";
  return e;
}
