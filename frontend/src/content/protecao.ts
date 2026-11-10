/**
 * Só entra aqui o que é verdade e tem fonte conferida (spec §8).
 * Afirmações sobre segurança do PRODUTO só entram depois que o Ambiente 2 existir
 * e o dono confirmar (spec §15): acrescente com `fonte` apontando a evidência.
 */
export type Afirmacao = { titulo: string; texto: string; fonte: string; verificadaEm: string };

export const AFIRMACOES: Afirmacao[] = [
  {
    titulo: "Dados de exemplo, nunca de pacientes",
    texto:
      "Tudo que você vê nesta página usa pacientes e conversas inventados. Nenhum dado real foi copiado.",
    fonte: "spec 2026-10-27, seção 5",
    verificadaEm: "2026-10-27",
  },
  {
    titulo: "Coletamos o mínimo",
    texto:
      "Na lista de espera pedimos só o necessário para chamar você para a demonstração, e você pode pedir a exclusão a qualquer momento.",
    fonte: "spec 2026-10-27, seção 9",
    verificadaEm: "2026-10-27",
  },
  {
    titulo: "Sem rastreamento de anúncios",
    texto:
      "Esta página não usa cookies de terceiros nem pixels de anúncio. A medição de uso é anônima.",
    fonte: "spec 2026-10-27, seções 10 e 11",
    verificadaEm: "2026-10-27",
  },
];
