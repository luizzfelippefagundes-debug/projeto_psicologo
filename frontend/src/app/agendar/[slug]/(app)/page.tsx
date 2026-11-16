import { getProfissionalPublicoServer } from "@/lib/apiPublicoServer";
import { PortalPacienteDashboard } from "@/components/PortalPacienteDashboard";

export default async function AgendarHomePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const profissional = await getProfissionalPublicoServer(slug);

  return <PortalPacienteDashboard slug={slug} profissional={profissional} />;
}
