import { z } from "zod";

export const TIPOS_EVENTO = [
  "cena_vista",
  "chat_usado",
  "modulo_ligado",
  "faq_aberta",
  "form_iniciado",
  "form_enviado",
  "clinica_interesse",
] as const;
export type TipoEvento = (typeof TIPOS_EVENTO)[number];

const schema = z.object({
  visita: z.string().min(8).max(64),
  tipo: z.enum(TIPOS_EVENTO),
  detalhe: z.string().regex(/^[a-z0-9_-]{1,40}$/).optional(),
});

export type EventoValido = { visita: string; tipo: TipoEvento; detalhe?: string };

export function validarEvento(
  corpo: unknown,
): { ok: true; dado: EventoValido } | { ok: false } {
  const r = schema.safeParse(corpo);
  return r.success ? { ok: true, dado: r.data } : { ok: false };
}
