"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export type SelectOption = {
  value: string;
  label: string;
  badge?: string;
  desc?: string;
  icon?: React.ReactNode;
};

export function Select({
  id,
  value,
  onChange,
  options,
  placeholder,
  disabled,
  className,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [aberto, setAberto] = useState(false);
  const selecionada = options.find((o) => o.value === value);

  useEffect(() => {
    if (!aberto) return;
    function aoClicarFora(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setAberto(false);
      }
    }
    document.addEventListener("mousedown", aoClicarFora);
    return () => document.removeEventListener("mousedown", aoClicarFora);
  }, [aberto]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setAberto((v) => !v)}
        className={
          className ??
          "flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-input px-3.5 py-2.5 text-left text-sm outline-none transition-colors hover:border-primary/50 focus:border-primary disabled:opacity-60"
        }
      >
        <div className="flex min-w-0 items-center gap-2 truncate">
          <span className={selecionada ? "font-medium text-fg truncate" : "text-muted truncate"}>
            {selecionada?.label ?? placeholder ?? "Selecione"}
          </span>
          {selecionada?.badge && (
            <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
              {selecionada.badge}
            </span>
          )}
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${aberto ? "rotate-180" : ""}`}
          strokeWidth={2}
        />
      </button>

      {aberto && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-[999] max-h-72 w-full min-w-[240px] overflow-y-auto rounded-xl border border-border bg-card p-1.5 shadow-[0_10px_35px_rgba(0,0,0,0.2)] backdrop-blur-md">
          {options.length === 0 ? (
            <p className="px-3 py-2 text-xs text-muted">Nenhuma opção disponível</p>
          ) : (
            options.map((opcao) => {
              const ativa = opcao.value === value;
              return (
                <button
                  key={opcao.value}
                  type="button"
                  onClick={() => {
                    onChange(opcao.value);
                    setAberto(false);
                  }}
                  className={`group flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-all ${
                    ativa
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-fg hover:bg-card-hover"
                  }`}
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span className={`text-[13.5px] truncate ${ativa ? "font-semibold text-primary" : "font-medium text-fg"}`}>
                        {opcao.label}
                      </span>
                      {opcao.badge && (
                        <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10.5px] font-medium ${
                          ativa ? "bg-primary/20 text-primary" : "bg-muted/15 text-muted-foreground"
                        }`}>
                          {opcao.badge}
                        </span>
                      )}
                    </div>
                    {opcao.desc && (
                      <span className="text-[11.5px] text-muted line-clamp-1">{opcao.desc}</span>
                    )}
                  </div>
                  {ativa && <Check className="h-4 w-4 shrink-0 text-primary" strokeWidth={2.5} />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
