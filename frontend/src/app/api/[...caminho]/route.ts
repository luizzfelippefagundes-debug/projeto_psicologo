import { auth } from "@clerk/nextjs/server";
import type { NextRequest } from "next/server";

const API_URL = process.env.API_URL ?? "http://localhost:8000";
const SEM_CORPO = new Set(["GET", "HEAD"]);

// O backend fala com um Postgres que dorme por inatividade (scale to zero):
// a primeira chamada depois de um tempo parado pode levar vários segundos.
// Com o limite padrão da função, o proxy estoura antes e devolve um erro de
// gateway em HTML, que o front não consegue ler.
export const maxDuration = 60;

async function repassar(req: NextRequest, { params }: { params: Promise<{ caminho: string[] }> }) {
  const { caminho } = await params;
  const destino = `${API_URL}/${caminho.join("/")}${req.nextUrl.search}`;

  const cabecalhos = new Headers(req.headers);
  const adminAlvo = req.cookies.get("nc_admin_profissional_id")?.value;
  cabecalhos.delete("host");
  cabecalhos.delete("cookie"); // o backend não usa cookie; só Bearer
  if (adminAlvo && /^\d+$/.test(adminAlvo)) {
    cabecalhos.set("X-Admin-Profissional-Id", adminAlvo);
  }
  if (!cabecalhos.has("authorization")) {
    const { getToken } = await auth();
    const token = await getToken();
    if (token) cabecalhos.set("authorization", `Bearer ${token}`);
  }

  const resposta = await fetch(destino, {
    method: req.method,
    headers: cabecalhos,
    body: SEM_CORPO.has(req.method) ? undefined : await req.arrayBuffer(),
    cache: "no-store",
    redirect: "manual",
  });
  const saida = new Headers(resposta.headers);
  saida.delete("content-encoding");
  saida.delete("content-length");
  return new Response(resposta.body, { status: resposta.status, headers: saida });
}

export { repassar as GET, repassar as POST, repassar as PUT, repassar as PATCH, repassar as DELETE };
