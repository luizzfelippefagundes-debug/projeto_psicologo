import type { ReactNode } from "react";

export function Balao({ de, children }: { de: "paciente" | "bot"; children: ReactNode }) {
  const proprio = de === "paciente";
  return (
    <div className={`flex ${proprio ? "justify-start" : "justify-end"}`}>
      <p
        className={`animate-aparecer max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
          proprio ? "rounded-bl-sm bg-white" : "rounded-br-sm bg-apoio-forte"
        }`}
      >
        {children}
      </p>
    </div>
  );
}
