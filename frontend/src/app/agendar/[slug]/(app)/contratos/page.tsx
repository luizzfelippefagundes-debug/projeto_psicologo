import { PortalPacienteContratos } from "@/components/PortalPacienteContratos";

export default async function AgendarContratosPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <PortalPacienteContratos slug={slug} />;
}
