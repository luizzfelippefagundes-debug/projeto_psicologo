import Link from "next/link";
import { notFound } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeToggle";
import { PacienteDetalhe } from "@/components/PacienteDetalhe";
import { getAnamnesePaciente, getGravacoesPlaudPaciente, getLaudosPaciente, getPaciente, getSessoesPaciente, getEvolucoesPaciente, getDocumentosPaciente, getRecibosPaciente, getPacotesPaciente, getMe } from "@/lib/api";

export default async function PacienteDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const pacienteId = Number(id);

  let paciente;
  let sessoes;
  let anamnese;
  let gravacoesPlaud;
  let laudos;
  let evolucoes = [];
  let documentos = [];
  let recibos = [];
  let pacotes = [];
  let profissional = null;
  try {
    [paciente, sessoes, anamnese, gravacoesPlaud, evolucoes, documentos, recibos, pacotes, profissional] = await Promise.all([
      getPaciente(pacienteId),
      getSessoesPaciente(pacienteId),
      getAnamnesePaciente(pacienteId),
      getGravacoesPlaudPaciente(pacienteId),
      getEvolucoesPaciente(pacienteId).catch(() => []),
      getDocumentosPaciente(pacienteId).catch(() => []),
      getRecibosPaciente(pacienteId).catch(() => []),
      getPacotesPaciente(pacienteId).catch(() => []),
      getMe().catch(() => null),
    ]);
  } catch {
    notFound();
  }
  laudos = await getLaudosPaciente(pacienteId).catch(() => []);

  return (
    <div>
      <div className="mb-5 flex items-center justify-between gap-5">
        <Link href="/pacientes" className="text-[13.5px] font-semibold text-muted hover:text-fg">
          ← Voltar pra Pacientes
        </Link>
        <ThemeToggle />
      </div>

      <PacienteDetalhe
        paciente={paciente}
        sessoes={sessoes}
        anamnese={anamnese}
        gravacoesPlaud={gravacoesPlaud}
        laudos={laudos}
        evolucoes={evolucoes}
        documentos={documentos}
        recibos={recibos}
        pacotes={pacotes}
        profissional={profissional}
      />
    </div>
  );
}
