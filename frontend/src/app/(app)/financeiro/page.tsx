import { ThemeToggle } from "@/components/ThemeToggle";
import { FinanceiroLock } from "@/components/FinanceiroLock";

export default function FinanceiroPage() {
  return (
    <div>
      <div className="mb-7 flex items-center justify-between gap-5">
        <div>
          <h1 className="text-2xl font-extrabold">Instrumentos</h1>
          <p className="mt-1 text-[14.5px] text-muted">
            Faturamento, controle de recebimentos e histórico de recibos emitidos
          </p>
        </div>
        <ThemeToggle />
      </div>

      <FinanceiroLock />
    </div>
  );
}
