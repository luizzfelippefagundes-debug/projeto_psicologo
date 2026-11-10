/** Prefixo de URL sob o qual o site é servido ("" na raiz). Embutido no build. */
export const BASE_PATH: string = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Prefixa um caminho absoluto interno (ex.: "/api/lead") com o base path. */
export function comBase(caminho: string, base: string = BASE_PATH): string {
  if (!caminho.startsWith("/")) throw new Error(`comBase espera caminho iniciado por "/": ${caminho}`);
  return `${base}${caminho}`;
}

/** Valida o valor de NEXT_PUBLIC_BASE_PATH: vazio, ou começa com "/" e não termina com "/". */
export function validarBasePath(valor: string): string {
  if (valor === "") return "";
  if (!valor.startsWith("/") || valor.endsWith("/") || /\s/.test(valor)) {
    throw new Error(
      `NEXT_PUBLIC_BASE_PATH inválido: "${valor}". Use vazio ou um caminho que comece com "/" e não termine com "/" (ex.: /noroesteclinic).`,
    );
  }
  return valor;
}
