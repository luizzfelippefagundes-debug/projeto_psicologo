import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextFetchEvent, NextRequest } from "next/server";

const LANDING_ORIGIN = "https://noroeste-landing.vercel.app";
const ROTAS_LANDING = new Set(["/privacidade", "/termos", "/imagem-og", "/api/lead", "/api/evento"]);

// Páginas abertas: entrada/cadastro do profissional, aviso de sem acesso, agendamento, anamnese,
// diário emocional, contratos e portal do paciente. /api/* roda pelo clerkMiddleware (o route handler precisa do auth()),
// mas nunca redireciona: sem sessão, quem responde é o backend (401).
const ABERTAS = ["/entrar", "/cadastro", "/sem-acesso", "/agendar", "/anamnese", "/validar", "/diario", "/contrato", "/paciente", "/api", "/logos", "/icons", "/manifest-jt.webmanifest"];

function proxyDoProfissional(request: NextRequest, userId: string | null) {
  const { pathname, search } = request.nextUrl;
  // Rotas públicas da landing page (privacidade, termos, OG e formulário de contato)
  if (ROTAS_LANDING.has(pathname)) {
    return NextResponse.rewrite(new URL(`${LANDING_ORIGIN}${pathname}${search}`));
  }
  // Visitante não logado na raiz vê a landing page de vendas em noroesteclinic.com.br;
  // quem já está logado (ex.: PWA instalado da profissional) entra direto no painel.
  if (!userId && pathname === "/") {
    return NextResponse.rewrite(new URL(`${LANDING_ORIGIN}/${search}`));
  }
  if (ABERTAS.some((p) => pathname.startsWith(p))) return NextResponse.next();
  if (!userId) return NextResponse.redirect(new URL("/entrar", request.url));
  return NextResponse.next();
}

// Só as páginas de agendamento em si exigem sessão Clerk do paciente — /entrar e
// /cadastro (as próprias telas de login/cadastro) ficam de fora, senão ninguém
// conseguiria nem abrir o login. Retorna o slug pra montar o redirect certo: cada
// profissional tem seu próprio link/tela de login, não existe um "/entrar" global.
function ehRotaAgendarProtegida(pathname: string): string | null {
  if (!pathname.startsWith("/agendar/")) return null;
  const [slug, sub] = pathname.slice("/agendar/".length).split("/");
  if (!slug) return null;
  if (sub === "entrar" || sub === "cadastro") return null;
  return slug;
}

const clerkHandler = clerkMiddleware(async (auth, request) => {
  const slug = ehRotaAgendarProtegida(request.nextUrl.pathname);
  if (slug) {
    await auth.protect({
      unauthenticatedUrl: new URL(`/agendar/${slug}/entrar`, request.url).toString(),
    });
  }
  const { userId } = await auth();
  return proxyDoProfissional(request, userId);
});

// O Clerk pode falhar ao validar o handshake de uma sessão antiga (cookie assinado
// antes de uma rotação de chaves, por exemplo) e lançar um erro em vez de tratar como
// deslogado — isso derrubava a página inteira com 500. Aqui tratamos o erro como
// "sem sessão válida", preservando a proteção das rotas que exigem login.
export default async function proxy(request: NextRequest, event: NextFetchEvent) {
  try {
    return await clerkHandler(request, event);
  } catch (error) {
    console.error("Clerk: erro no middleware, tratando como deslogado:", error);
    const slug = ehRotaAgendarProtegida(request.nextUrl.pathname);
    if (slug) {
      return NextResponse.redirect(new URL(`/agendar/${slug}/entrar`, request.url));
    }
    return proxyDoProfissional(request, null);
  }
}

export const config = {
  // /api/* NÃO fica de fora: o route handler (app/api/[...caminho]) usa auth() do Clerk, que
  // exige o middleware. proxyDoProfissional deixa /api passar sem redirect (401 vem do backend).
  // manifest/sw/ícones do PWA também ficam de fora — o navegador busca isso direto
  // (às vezes sem cookie) pra checar instalabilidade, e um redirect pro /entrar quebra isso.
  matcher: [
    "/((?!_next/static|_next/image|_vercel|favicon.ico|manifest.webmanifest|manifest-jt.webmanifest|sw.js|logos|icons|icon-.*\\.png|apple-touch-icon.png|.*\\.(?:png|jpg|jpeg|svg|webp|ico)).*)",
  ],
};
