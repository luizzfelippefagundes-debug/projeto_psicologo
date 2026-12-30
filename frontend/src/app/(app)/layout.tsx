import { Sidebar } from "@/components/Sidebar";
import { BottomNavMobile } from "@/components/BottomNavMobile";
import { NotificacaoPwa } from "@/components/BotaoInstalarPwa";
import { TenantBrandIcons } from "@/components/TenantBrandIcons";
import { AdminImpersonationBanner } from "@/components/AdminContaSwitcher";
import { ClerkSessionKeepAlive } from "@/components/ClerkSessionKeepAlive";
import { getMe } from "@/lib/api";

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const profissional = await getMe();

  return (
    <div
      className="flex h-dvh flex-1 overflow-hidden md:h-auto md:min-h-dvh md:overflow-visible"
      data-tema={profissional.tema === "landing" ? "landing" : undefined}
    >
      <TenantBrandIcons slug={profissional.slug} />
      <ClerkSessionKeepAlive />
      <Sidebar profissional={profissional} />
      {/*
        Sem barra de cima no celular: o pt é só o notch + um respiro. O pb é a
        barra de baixo + a barra de gestos + folga, senão o último cartão da
        página fica escondido atrás dela.
      */}
      <main className="rolagem-contida h-full flex-1 overflow-y-auto px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+1.25rem)] md:h-auto md:overflow-visible md:px-10 md:py-8 md:pb-8 md:pt-8">
        <AdminImpersonationBanner profissional={profissional} />
        {children}
      </main>
      <BottomNavMobile profissional={profissional} />
      <NotificacaoPwa />
    </div>
  );
}
