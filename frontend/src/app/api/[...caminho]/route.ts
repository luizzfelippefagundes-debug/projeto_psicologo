import { auth } from "@clerk/nextjs/server";
import type { NextRequest } from "next/server";

const API_URL = process.env.API_URL ?? "http://localhost:8000";
const SEM_CORPO = new Set(["GET", "HEAD"]);

async function repassar(req: NextRequest, { params }: { params: Promise<{ caminho: string[] }> }) {
  const { caminho } = await params;
  const destino = `${API_URL}/${caminho.join("/")}${req.nextUrl.search}`;

  const cabecalhos = new Headers(req.headers);
  cabecalhos.delete("host");
  cabecalhos.delete("cookie"); // o backend não usa cookie; só Bearer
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
