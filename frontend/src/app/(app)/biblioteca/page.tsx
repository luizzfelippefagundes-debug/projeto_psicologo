import { BibliotecaView } from "@/components/BibliotecaView";
import { getPacientes } from "@/lib/api";

export default async function BibliotecaPage() {
  const pacientes = await getPacientes();
  return <BibliotecaView pacientes={pacientes} />;
}
