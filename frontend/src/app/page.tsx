import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import dynamic from "next/dynamic";
import { Header } from "@/components/landing/Header";
import { Hero } from "@/components/landing/Hero";
import { Protecao } from "@/components/landing/Protecao";
import { Planos } from "@/components/landing/Planos";
import { Footer } from "@/components/landing/Footer";
import { BotaoFixo } from "@/components/landing/BotaoFixo";

const DiaDeConsultorio = dynamic(() =>
  import("@/components/landing/DiaDeConsultorio").then((m) => m.DiaDeConsultorio),
);

const MonteConsultorio = dynamic(() =>
  import("@/components/landing/MonteConsultorio").then((m) => m.MonteConsultorio),
);

const ParaQuem = dynamic(() => import("@/components/landing/ParaQuem").then((m) => m.ParaQuem));
const Faq = dynamic(() => import("@/components/landing/Faq").then((m) => m.Faq));
const ListaEspera = dynamic(() => import("@/components/landing/ListaEspera").then((m) => m.ListaEspera));

export default async function HomePage() {
  const { userId } = await auth();
  if (userId) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <main id="conteudo">
        <Hero />
        <DiaDeConsultorio />
        <MonteConsultorio />
        <Protecao />
        <Planos />
        <ParaQuem />
        <Faq />
        <ListaEspera />
      </main>
      <Footer />
      <BotaoFixo />
    </div>
  );
}
