import { ThemeToggle } from "@/components/ThemeToggle";
import { FinanceiroView } from "@/components/FinanceiroView";
import { getResumoFinanceiro } from "@/lib/api";

export default async function FinanceiroPage() {
  const resumo = await getResumoFinanceiro();

  return (
    <div>
      <div className="mb-7 flex items-center justify-between gap-5">
        <div>
          <h1 className="text-2xl font-extrabold">Gestão Financeira</h1>
          <p className="mt-1 text-[14.5px] text-muted">
            Faturamento, controle de recebimentos e histórico de recibos emitidos
          </p>
        </div>
        <ThemeToggle />
      </div>

      <FinanceiroView resumoInicial={resumo} />
    </div>
  );
}
