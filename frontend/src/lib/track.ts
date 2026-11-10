import { comBase } from "./base-path";
import type { TipoEvento } from "./evento-schema";

const jaRegistrados = new Set<string>();

function idVisita(): string {
  try {
    let v = sessionStorage.getItem("visita");
    if (!v) {
      v = crypto.randomUUID();
      sessionStorage.setItem("visita", v);
    }
    return v;
  } catch {
    return `sem-storage-${Math.random().toString(36).slice(2, 12)}`;
  }
}

/** Registra um evento anônimo. Com `unico`, só uma vez por visita para o mesmo tipo+detalhe. */
export function registrar(tipo: TipoEvento, detalhe?: string, unico = false): void {
  if (typeof window === "undefined") return;
  const chave = `${tipo}:${detalhe ?? ""}`;
  if (unico) {
    if (jaRegistrados.has(chave)) return;
    jaRegistrados.add(chave);
  }
  try {
    void fetch(comBase("/api/evento"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ visita: idVisita(), tipo, detalhe }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* medição nunca pode quebrar a página */
  }
}
