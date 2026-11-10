import { Fragment } from "react";
import { AGENDA_BASE, DIAS, HORAS } from "@/lib/agenda-demo";

type Props = { contexto: string; novo?: { dia: number; hora: string } };

export function AgendaSemana({ contexto, novo }: Props) {
  return (
    <div
      role="group"
      aria-label={`Agenda — ${contexto}`}
      className="rounded-2xl bg-white p-4 text-xs sm:text-sm shadow-sm"
    >
      <div className="grid grid-cols-[3rem_repeat(5,1fr)] gap-1">
        <span />
        {DIAS.map((d) => (
          <span key={d} className="text-center font-medium text-texto-suave">
            {d.slice(0, 3)}
          </span>
        ))}
        {HORAS.map((h) => (
          <Fragment key={h}>
            <span className="py-2.5 text-texto-suave">{h}</span>
            {DIAS.map((d, di) => {
              const ocupado = AGENDA_BASE.find((a) => a.dia === di && a.hora === h);
              const eNovo = novo?.dia === di && novo.hora === h;
              if (eNovo) {
                return (
                  <span
                    key={d}
                    aria-label={`Nova consulta: ${d} ${h}`}
                    className="animate-aparecer rounded-lg bg-acao py-2.5 text-center font-medium text-white"
                  >
                    Nova
                  </span>
                );
              }
              return ocupado ? (
                <span key={d} className="rounded-lg bg-apoio-forte py-2.5 text-center">
                  {ocupado.nome}
                </span>
              ) : (
                <span key={d} className="rounded-lg border border-dashed border-texto/20 py-2.5" />
              );
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
