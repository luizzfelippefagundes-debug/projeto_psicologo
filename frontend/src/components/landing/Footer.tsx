import Link from "next/link";
import { contato, linkInstagram, linkWhatsapp } from "@/lib/contato";

export function Footer() {
  return (
    <footer className="bg-acao-forte text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm sm:px-6 md:flex-row md:items-center md:justify-between">
        <p className="text-lg font-extrabold">Noroeste Clinic</p>
        <ul className="flex flex-col text-apoio sm:flex-row sm:flex-wrap sm:gap-x-6">
          {contato.email && (
            <li>
              <a className="inline-flex min-h-11 items-center underline decoration-white/40 hover:decoration-white" href={`mailto:${contato.email}`}>
                {contato.email}
              </a>
            </li>
          )}
          <li>
            <a className="inline-flex min-h-11 items-center underline decoration-white/40 hover:decoration-white" href={linkWhatsapp("Oi! Quero conhecer a Noroeste Clinic.")}>
              WhatsApp {contato.whatsappExibicao}
            </a>
          </li>
          <li>
            <a
              className="inline-flex min-h-11 items-center underline decoration-white/40 hover:decoration-white"
              href={linkInstagram()}
              target="_blank"
              rel="noopener noreferrer"
            >
              Instagram @{contato.instagram}
            </a>
          </li>
          <li>
            <Link className="inline-flex min-h-11 items-center underline decoration-white/40 hover:decoration-white" href="/privacidade">
              Política de privacidade
            </Link>
          </li>
          <li>
            <Link className="inline-flex min-h-11 items-center underline decoration-white/40 hover:decoration-white" href="/termos">
              Termos
            </Link>
          </li>
        </ul>
      </div>
    </footer>
  );
}
