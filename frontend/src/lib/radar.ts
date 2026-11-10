export type Area = { nome: string; valor: number }; // valor de 0 a 10

/** Pontos do polígono: primeiro eixo no topo, seguindo o sentido horário. Valores de 0 a 1. */
export function pontosRadar(
  valores: number[],
  raio: number,
  cx = 0,
  cy = 0,
): [number, number][] {
  const n = valores.length;
  return valores.map((v, i) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + raio * v * Math.cos(ang), cy + raio * v * Math.sin(ang)];
  });
}

export function paraSvg(pontos: [number, number][]): string {
  return pontos.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}
