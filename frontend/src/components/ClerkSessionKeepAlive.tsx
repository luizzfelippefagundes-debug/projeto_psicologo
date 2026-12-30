"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect } from "react";

/**
 * Mantém o cookie __session do Clerk sempre renovado em abas longas e PWAs instalados.
 * O JWT de sessão do Clerk expira em 60s; ao voltar de segundo plano no celular ou
 * deixar o consultório aberto o dia inteiro, renovar silenciosamente evita 401 falsos.
 */
export function ClerkSessionKeepAlive() {
  const { isSignedIn, getToken } = useAuth();

  useEffect(() => {
    if (!isSignedIn) return;

    let emAndamento = false;
    const renovar = () => {
      if (emAndamento || document.visibilityState !== "visible") return;
      emAndamento = true;
      getToken({ skipCache: true })
        .catch(() => {})
        .finally(() => {
          emAndamento = false;
        });
    };

    const aoFocar = () => renovar();
    const aoMudarVisibilidade = () => {
      if (document.visibilityState === "visible") renovar();
    };

    window.addEventListener("focus", aoFocar);
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    const timer = window.setInterval(renovar, 45_000);

    return () => {
      window.removeEventListener("focus", aoFocar);
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      window.clearInterval(timer);
    };
  }, [isSignedIn, getToken]);

  return null;
}
