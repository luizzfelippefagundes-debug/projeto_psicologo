"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { comBase } from "@/lib/base-path";
import { contato, linkInstagram, linkWhatsapp } from "@/lib/contato";
import { validarFormulario, type ErrosFormulario } from "@/lib/form-validacao";
import { CONSENTIMENTO_TEXTO } from "@/lib/lead-schema";
import { registrar } from "@/lib/track";
import { useHidratado } from "@/lib/useHidratado";

const VOLUMES = [
  ["ate_10", "Até 10"],
  ["11_25", "11 a 25"],
  ["26_40", "26 a 40"],
  ["mais_40", "Mais de 40"],
] as const;
const GRAVACOES = [
  ["sim", "Sim"],
  ["nao", "Não"],
  ["quero_comecar", "Quero começar"],
] as const;

function lerUtm(): Record<string, string> {
  const q = new URLSearchParams(window.location.search);
  const saida: Record<string, string> = {};
  for (const k of ["utm_source", "utm_medium", "utm_campaign"]) {
    const v = q.get(k);
    if (v) saida[k] = v.slice(0, 100);
  }
  return saida;
}

export function ListaEspera() {
  const hidratado = useHidratado();
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [volume, setVolume] = useState("");
  const [gravacao, setGravacao] = useState("");
  const [consentimento, setConsentimento] = useState(false);
  const [isca, setIsca] = useState("");
  const [erros, setErros] = useState<ErrosFormulario>({});
  const [erroGeral, setErroGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  const tituloSucesso = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (enviado) tituloSucesso.current?.focus();
  }, [enviado]);

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    const locais = validarFormulario({ nome, whatsapp, email, consentimento });
    setErros(locais);
    setErroGeral("");
    if (Object.keys(locais).length > 0) {
      const primeiro = (["nome", "whatsapp", "email", "consentimento"] as const).find((k) => locais[k]);
      if (primeiro) document.getElementById(primeiro)?.focus();
      return;
    }

    setEnviando(true);
    try {
      const resp = await fetch(comBase("/api/lead"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          nome,
          whatsapp,
          email,
          volume_semanal: volume,
          usa_gravacao: gravacao,
          consentimento,
          empresa_site: isca,
          ...lerUtm(),
        }),
      });
      if (resp.status === 201) {
        registrar("form_enviado");
        setEnviado(true);
      } else if (resp.status === 400) {
        const j = (await resp.json().catch(() => null)) as { erros?: ErrosFormulario } | null;
        setErros(j?.erros ?? {});
        if (!j?.erros) setErroGeral("Confira os dados e tente de novo.");
      } else if (resp.status === 429) {
        setErroGeral(
          "Muitas tentativas por aqui. Tente de novo mais tarde ou fale com a gente pelo WhatsApp.",
        );
      } else {
        setErroGeral("Não conseguimos enviar agora. Tente de novo em instantes.");
      }
    } catch {
      setErroGeral("Sem conexão no momento. Tente de novo em instantes.");
    } finally {
      setEnviando(false);
    }
  }

  const campo = "mt-1 min-h-12 w-full rounded-xl border border-texto/55 bg-white px-4 py-3 text-base";
  const msgErro = "mt-1 text-sm text-acao";

  return (
    <section
      id="lista-de-espera"
      data-hidratado={hidratado}
      aria-labelledby="titulo-lista"
      className="mx-auto max-w-2xl px-4 py-20 sm:px-6 sm:py-28"
    >
      {enviado ? (
        <div role="status" className="rounded-3xl border border-texto/10 bg-superficie p-8 text-center shadow-[0_24px_60px_-30px_rgba(31,45,51,0.35)]">
          <h2
            id="titulo-lista"
            ref={tituloSucesso}
            tabIndex={-1}
            className="text-3xl font-extrabold tracking-tight outline-none sm:text-4xl"
          >
            Recebemos seu contato!
          </h2>
          <p className="mt-3 text-texto-suave">
            Vamos falar com você para combinar a demonstração.
          </p>
          <a
            className="mt-6 inline-flex min-h-12 items-center rounded-full bg-acao px-6 py-3 font-medium text-white hover:bg-acao-forte"
            href={linkWhatsapp("Oi! Acabei de entrar na lista de espera da Noroeste Clinic.")}
          >
            Falar agora no WhatsApp
          </a>
        </div>
      ) : (
        <form
          noValidate
          onSubmit={enviar}
          onFocus={() => registrar("form_iniciado", undefined, true)}
          className="relative rounded-3xl border border-texto/10 bg-superficie p-5 shadow-[0_24px_60px_-30px_rgba(31,45,51,0.35)] sm:p-10"
        >
          <h2 id="titulo-lista" className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Entre na lista de espera
          </h2>
          <p className="mt-2 text-texto-suave">
            Deixe seu contato e a gente chama você para uma demonstração.
          </p>

          <div
            onFocus={(e) => e.stopPropagation()}
            className="mt-6 rounded-2xl border border-texto/10 bg-fundo p-4"
          >
            <p className="font-medium">Prefere falar direto?</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <a
                className="inline-flex min-h-11 items-center rounded-full bg-acao px-5 py-2 text-sm font-medium text-white hover:bg-acao-forte"
                href={linkWhatsapp("Oi! Quero conhecer a Noroeste Clinic.")}
              >
                Falar no WhatsApp
              </a>
              <a
                className="inline-flex min-h-11 items-center rounded-full border border-acao px-5 py-2 text-sm font-medium text-acao hover:bg-apoio/40"
                href={linkInstagram()}
                target="_blank"
                rel="noopener noreferrer"
              >
                Instagram @{contato.instagram}
              </a>
              <span className="text-sm text-texto-suave">{contato.whatsappExibicao}</span>
            </div>
          </div>

          <div className="mt-6 space-y-5">
            <div>
              <label htmlFor="nome" className="font-medium">
                Nome
              </label>
              <input
                id="nome"
                autoComplete="name"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                aria-invalid={!!erros.nome}
                aria-describedby={erros.nome ? "erro-nome" : undefined}
                className={campo}
              />
              {erros.nome && (
                <p id="erro-nome" className={msgErro}>
                  {erros.nome}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="whatsapp" className="font-medium">
                WhatsApp
              </label>
              <input
                id="whatsapp"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                aria-invalid={!!erros.whatsapp}
                aria-describedby={erros.whatsapp ? "erro-whatsapp" : undefined}
                className={campo}
              />
              {erros.whatsapp && (
                <p id="erro-whatsapp" className={msgErro}>
                  {erros.whatsapp}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="email" className="font-medium">
                E-mail (opcional)
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={!!erros.email}
                aria-describedby={erros.email ? "erro-email" : undefined}
                className={campo}
              />
              {erros.email && (
                <p id="erro-email" className={msgErro}>
                  {erros.email}
                </p>
              )}
            </div>

            <fieldset>
              <legend className="font-medium">Quantos pacientes você atende por semana?</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {VOLUMES.map(([valor, rotulo]) => (
                  <label key={valor} className="flex min-h-11 items-center gap-2 rounded-full border border-texto/55 px-4 py-2 text-base">
                    <input
                      type="radio"
                      name="volume"
                      value={valor}
                      checked={volume === valor}
                      onChange={() => setVolume(valor)}
                    />
                    {rotulo}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="font-medium">Você grava as sessões?</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {GRAVACOES.map(([valor, rotulo]) => (
                  <label key={valor} className="flex min-h-11 items-center gap-2 rounded-full border border-texto/55 px-4 py-2 text-base">
                    <input
                      type="radio"
                      name="gravacao"
                      value={valor}
                      checked={gravacao === valor}
                      onChange={() => setGravacao(valor)}
                    />
                    {rotulo}
                  </label>
                ))}
              </div>
            </fieldset>

            {/* Campo-isca: humanos não veem. Robôs que preenchem são descartados no servidor. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label>
                Site da empresa
                <input
                  name="empresa_site"
                  tabIndex={-1}
                  autoComplete="off"
                  value={isca}
                  onChange={(e) => setIsca(e.target.value)}
                />
              </label>
            </div>

            <div>
              <label className="flex items-start gap-3 text-sm">
                <input
                  id="consentimento"
                  type="checkbox"
                  className="mt-1 size-5 shrink-0"
                  checked={consentimento}
                  onChange={(e) => setConsentimento(e.target.checked)}
                  aria-invalid={!!erros.consentimento}
                  aria-describedby={erros.consentimento ? "erro-consentimento" : undefined}
                />
                <span>{CONSENTIMENTO_TEXTO}</span>
              </label>
              {erros.consentimento && (
                <p id="erro-consentimento" className={msgErro}>
                  {erros.consentimento}
                </p>
              )}
              <p className="mt-2 text-xs text-texto-suave">
                Saiba como tratamos seus dados na{" "}
                <Link className="underline" href="/privacidade">
                  página de privacidade
                </Link>
                .
              </p>
            </div>
          </div>

          {erroGeral && (
            <p role="alert" className="mt-5 rounded-xl bg-acao/10 p-3 text-sm text-texto">
              {erroGeral}
            </p>
          )}

          <button
            type="submit"
            disabled={enviando}
            className="mt-6 min-h-12 w-full rounded-full bg-acao px-6 py-3 font-medium text-white hover:bg-acao-forte disabled:opacity-60"
          >
            {enviando ? "Enviando…" : "Entrar na lista de espera"}
          </button>
        </form>
      )}
    </section>
  );
}
