/** Texto seguro para log: só a mensagem de um Error, nunca objetos (que podem conter dados pessoais). */
export function mensagemSegura(e: unknown): string {
  return e instanceof Error ? e.message : "erro desconhecido";
}
