/**
 * Texto de exibição a partir dos dígitos do número (formato 55 + DDD + número).
 * 13 dígitos (celular): (DD) 9XXXX-XXXX. 12 dígitos (fixo): (DD) XXXX-XXXX.
 * Outro formato: devolve os dígitos como vieram, para não exibir algo inventado.
 */
export function formatarWhatsapp(digitos: string): string {
  const d = digitos.replace(/\D/g, "");
  const m13 = /^55(\d{2})(9\d{4})(\d{4})$/.exec(d);
  if (m13) return `(${m13[1]}) ${m13[2]}-${m13[3]}`;
  const m12 = /^55(\d{2})(\d{4})(\d{4})$/.exec(d);
  if (m12) return `(${m12[1]}) ${m12[2]}-${m12[3]}`;
  return d;
}
