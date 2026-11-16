"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const [isDark, setIsDark] = useState<boolean | null>(null);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
    // O tema aqui é classe no html, não a preferência do sistema. Sem mexer na
    // meta theme-color, a barra de status do celular fica na cor do tema do
    // aparelho e briga com a tela (branca em cima de app escuro, por exemplo).
    document
      .querySelectorAll('meta[name="theme-color"]')
      .forEach((m) => m.setAttribute("content", next ? "#111111" : "#ffffff"));
    setIsDark(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Alternar tema"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-border bg-card active:bg-accent-soft"
    >
      {isDark === null ? null : isDark ? (
        <Sun className="h-[18px] w-[18px]" strokeWidth={2} />
      ) : (
        <Moon className="h-[18px] w-[18px]" strokeWidth={2} />
      )}
    </button>
  );
}
