/** Devolve o número no formato 55 + DDD + número (só dígitos), ou null se inválido. */
export function normalizarWhatsapp(entrada: string): string | null {
  let d = entrada.replace(/\D/g, "");
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return null;
  if (d[0] === "0") return null;
  if (d.length === 11 && d[2] !== "9") return null;
  return "55" + d;
}
