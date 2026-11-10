import { AFIRMACOES } from "@/content/protecao";
import { Icone, type NomeIcone } from "./Icone";

const ICONES: NomeIcone[] = ["usuarios", "escudo", "folha"];

export function Protecao() {
  return (
    <section aria-labelledby="titulo-protecao" className="bg-acao-forte py-20 text-white sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 id="titulo-protecao" className="text-3xl font-extrabold tracking-tight sm:text-5xl">
          Seus pacientes protegidos
        </h2>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {AFIRMACOES.map((a, i) => (
            <li key={a.titulo} className="rounded-3xl bg-white/10 p-6">
              <span className="grid size-11 place-items-center rounded-2xl bg-white/15">
                <Icone nome={ICONES[i % ICONES.length]} className="size-5" />
              </span>
              <p className="mt-4 text-lg font-bold">{a.titulo}</p>
              <p className="mt-2 text-apoio">{a.texto}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
