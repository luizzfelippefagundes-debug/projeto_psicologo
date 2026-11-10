import { paraSvg, pontosRadar, type Area } from "@/lib/radar";

export function RadarClinico({ areas }: { areas: Area[] }) {
  const R = 90;
  const C = 120;
  const dados = pontosRadar(areas.map((a) => a.valor / 10), R, C, C);
  const aneis = [0.25, 0.5, 0.75, 1].map((k) => paraSvg(pontosRadar(areas.map(() => k), R, C, C)));
  const rotulos = pontosRadar(areas.map(() => 1.22), R, C, C);
  const descricao = areas.map((a) => `${a.nome} ${a.valor} de 10`).join(", ");

  return (
    <div className="grid items-center gap-4 sm:grid-cols-2">
      <svg
        viewBox="-20 0 280 240"
        role="img"
        aria-label={`Radar com ${areas.length} áreas: ${descricao}`}
        className="mx-auto w-full max-w-[280px]"
      >
        {aneis.map((p) => (
          <polygon key={p} points={p} fill="none" stroke="#1f2d33" strokeOpacity={0.15} />
        ))}
        <polygon points={paraSvg(dados)} fill="#8a7fb8" fillOpacity={0.25} stroke="#8a7fb8" strokeWidth={2} />
        {rotulos.map(([x, y], i) => (
          <text
            key={areas[i].nome}
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="10"
            fill="#1f2d33"
          >
            {areas[i].nome}
          </text>
        ))}
      </svg>
      <ul className="space-y-2 text-sm">
        {areas.map((a) => (
          <li key={a.nome}>
            <div className="flex justify-between">
              <span>{a.nome}</span>
              <span>{a.valor}/10</span>
            </div>
            <div className="h-2 rounded bg-texto/10">
              <div className="h-2 rounded bg-acao" style={{ width: `${a.valor * 10}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
