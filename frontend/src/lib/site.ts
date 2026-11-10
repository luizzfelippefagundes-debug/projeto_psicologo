import { BASE_PATH, comBase } from "./base-path";

/** URL pública do site: variável explícita, depois a da Vercel, depois o endereço local. */
export const SITE_URL: string =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3100");

/** URL pública das páginas: origem + base path (o site pode ficar sob um subcaminho). */
export function urlPublica(caminho: string): string {
  return `${SITE_URL}${caminho === "/" ? BASE_PATH : comBase(caminho)}`;
}
