import { z } from "zod";

export const CONSENTIMENTO_VERSAO = "2026-10-27.v1";
/**
 * Texto exato exibido ao lado da caixa de consentimento. Mudar uma letra exige subir
 * CONSENTIMENTO_VERSAO e registrar o novo hash em tests/unit/consentimento.test.ts.
 */
export const CONSENTIMENTO_TEXTO =
  "Autorizo a Noroeste Clinic a usar meus dados apenas para entrar em contato sobre o produto. Não compartilhamos seus dados e você pode pedir a exclusão a qualquer momento.";
export const VOLUMES = ["ate_10", "11_25", "26_40", "mais_40"] as const;
export const GRAVACOES = ["sim", "nao", "quero_comecar"] as const;

export type LeadGravavel = {
  nome: string;
  whatsapp: string;
  email?: string;
  volume_semanal?: (typeof VOLUMES)[number];
  usa_gravacao?: (typeof GRAVACOES)[number];
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
};

const OPCIONAIS = [
  "email",
  "volume_semanal",
  "usa_gravacao",
  "utm_source",
  "utm_medium",
  "utm_campaign",
] as const;

const schema = z.object({
  nome: z.string().trim().min(2, "Informe seu nome").max(120, "Nome muito longo"),
  whatsapp: z.string().trim().min(1, "Informe seu WhatsApp").max(30, "WhatsApp inválido"),
  email: z.email("E-mail inválido").max(200, "E-mail muito longo").optional(),
  volume_semanal: z.enum(VOLUMES).optional(),
  usa_gravacao: z.enum(GRAVACOES).optional(),
  consentimento: z.boolean().refine((v) => v === true, "Autorize o contato para enviar"),
  utm_source: z.string().max(100).optional(),
  utm_medium: z.string().max(100).optional(),
  utm_campaign: z.string().max(100).optional(),
});

export type ResultadoLead =
  | { ok: true; dado: LeadGravavel }
  | { ok: false; erros: Record<string, string> };

/** Remove espaços e descarta campos opcionais vazios antes de validar. */
function limpar(corpo: Record<string, unknown>): Record<string, unknown> {
  const copia = { ...corpo };
  for (const chave of OPCIONAIS) {
    const v = copia[chave];
    if (typeof v === "string") {
      const t = v.trim();
      if (t === "") delete copia[chave];
      else copia[chave] = t;
    }
  }
  return copia;
}

export function validarLead(corpo: unknown): ResultadoLead {
  if (typeof corpo !== "object" || corpo === null || Array.isArray(corpo)) {
    return { ok: false, erros: { corpo: "Requisição inválida" } };
  }
  const r = schema.safeParse(limpar(corpo as Record<string, unknown>));
  if (r.success) {
    const { consentimento: _consentimento, ...dado } = r.data;
    return { ok: true, dado };
  }
  const erros: Record<string, string> = {};
  for (const issue of r.error.issues) {
    const campo = String(issue.path[0] ?? "corpo");
    if (!erros[campo]) erros[campo] = issue.message;
  }
  return { ok: false, erros };
}
