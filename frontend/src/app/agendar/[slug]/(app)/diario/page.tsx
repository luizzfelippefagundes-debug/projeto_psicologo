import { PortalPacienteDiario } from "@/components/PortalPacienteDiario";

export default async function AgendarDiarioPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <PortalPacienteDiario slug={slug} />;
}
