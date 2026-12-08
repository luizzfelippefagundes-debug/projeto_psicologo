import { TransmissoesView } from "@/components/TransmissoesView";
import { getMe, getTransmissoesResumo } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function TransmissoesPage() {
  const [resumo, profissional] = await Promise.all([
    getTransmissoesResumo(),
    getMe(),
  ]);

  return <TransmissoesView resumoInicial={resumo} profissional={profissional} />;
}
