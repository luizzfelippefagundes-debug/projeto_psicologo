"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Loader2, MessageCircle, ShieldCheck } from "lucide-react";

export default function RedirecionarOuEntrarPacientePage() {
  const router = useRouter();
  const [checando, setChecando] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const salvo = localStorage.getItem("espaco_paciente_token");
      if (salvo) {
        router.replace(`/paciente/${salvo}`);
        return;
      }
    }
    setChecando(false);
  }, [router]);

  if (checando) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white p-4">
        <div className="flex items-center gap-3 rounded-2xl bg-slate-900 p-6 border border-slate-800">
          <Loader2 className="h-6 w-6 animate-spin text-teal-400" />
          <span className="text-sm font-semibold">Carregando seu portal...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100 p-4">
      <div className="max-w-md w-full rounded-3xl border border-slate-800 bg-slate-900 p-8 text-center shadow-2xl space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-500/20 text-teal-400 border border-teal-500/30">
          <Heart className="h-7 w-7" />
        </div>
        <div>
          <h1 className="text-lg font-black text-white">Espaço do Paciente</h1>
          <p className="mt-2 text-xs text-slate-400 leading-relaxed">
            Para acessar seu acompanhamento terapêutico, histórico de consultas e diário de humor, abra o link exclusivo enviado pela sua psicóloga no WhatsApp.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-xs text-slate-400 flex items-center justify-center gap-2">
          <ShieldCheck className="h-4 w-4 text-teal-400" />
          <span>Acesso seguro e sem senhas complicadas</span>
        </div>
      </div>
    </div>
  );
}
