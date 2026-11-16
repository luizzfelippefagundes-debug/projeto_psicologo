import { PortalPacienteRespiracao } from "@/components/PortalPacienteRespiracao";

export default async function AgendarRespiracaoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <PortalPacienteRespiracao slug={slug} />;
}
