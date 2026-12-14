"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";

export type SelectOption = {
  value: string;
  label: string;
  badge?: string;
  desc?: string;
  icon?: React.ReactNode;
};

type MenuPos = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  acima: boolean;
};

function normalizar(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function Select({
  id,
  value,
  onChange,
  options,
  placeholder,
  disabled,
  className,
  searchable,
  searchPlaceholder,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
}) {
  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [focoIdx, setFocoIdx] = useState(-1);
  const [pos, setPos] = useState<MenuPos | null>(null);

  const usarBusca = searchable ?? options.length >= 8;

  const opcoesFiltradas = useMemo(() => {
    const q = normalizar(busca.trim());
    if (!q) return options;
    return options.filter(
      (o) =>
        normalizar(o.label).includes(q) ||
        (o.desc && normalizar(o.desc).includes(q)) ||
        (o.badge && normalizar(o.badge).includes(q))
    );
  }, [options, busca]);

  const selecionadaIdx = options.findIndex((o) => o.value === value);
  const selecionada = selecionadaIdx >= 0 ? options[selecionadaIdx] : undefined;

  const atualizarPosicao = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const margem = 8;
    const gap = 6;
    const espacoAbaixo = window.innerHeight - rect.bottom - margem - gap;
    const espacoAcima = rect.top - margem - gap;
    const alturaExtraBusca = usarBusca ? 52 : 0;
    const alturaDesejada = Math.min(320, Math.max(110, options.length * 42 + 16 + alturaExtraBusca));
    const acima = espacoAbaixo < Math.min(220, alturaDesejada) && espacoAcima > espacoAbaixo;
    const maxHeight = Math.max(150, Math.min(320, acima ? espacoAcima : espacoAbaixo));
    const width = Math.max(rect.width, 200);
    const left = Math.min(Math.max(margem, rect.left), Math.max(margem, window.innerWidth - width - margem));

    setPos({
      top: acima ? rect.top - gap : rect.bottom + gap,
      left,
      width,
      maxHeight,
      acima,
    });
  }, [options.length, usarBusca]);

  useLayoutEffect(() => {
    if (!aberto) return;
    atualizarPosicao();
    window.addEventListener("resize", atualizarPosicao);
    window.addEventListener("scroll", atualizarPosicao, true);
    return () => {
      window.removeEventListener("resize", atualizarPosicao);
      window.removeEventListener("scroll", atualizarPosicao, true);
    };
  }, [aberto, atualizarPosicao]);

  useEffect(() => {
    if (!aberto) {
      setBusca("");
      return;
    }
    if (usarBusca) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
    function aoClicarFora(e: MouseEvent) {
      const alvo = e.target as Node;
      if (
        triggerRef.current?.contains(alvo) ||
        menuRef.current?.contains(alvo)
      ) {
        return;
      }
      setAberto(false);
    }
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setAberto(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", aoClicarFora);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("mousedown", aoClicarFora);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [aberto, usarBusca]);

  function abrirOuFechar() {
    if (disabled) return;
    setAberto((prev) => {
      const proximo = !prev;
      if (proximo) {
        setFocoIdx(selecionadaIdx >= 0 ? selecionadaIdx : 0);
      }
      return proximo;
    });
  }

  function escolher(val: string) {
    onChange(val);
    setAberto(false);
    setBusca("");
    triggerRef.current?.focus();
  }

  function aoKeyDownNavegacao(e: React.KeyboardEvent) {
    if (disabled) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!aberto) {
        setAberto(true);
        setFocoIdx(0);
      } else {
        setFocoIdx((i) => (opcoesFiltradas.length ? (i + 1) % opcoesFiltradas.length : -1));
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!aberto) {
        setAberto(true);
        setFocoIdx(Math.max(0, opcoesFiltradas.length - 1));
      } else {
        setFocoIdx((i) =>
          opcoesFiltradas.length ? (i - 1 + opcoesFiltradas.length) % opcoesFiltradas.length : -1
        );
      }
    } else if (e.key === "Enter" && aberto) {
      const alvo = opcoesFiltradas[focoIdx >= 0 ? focoIdx : 0];
      if (alvo) {
        e.preventDefault();
        escolher(alvo.value);
      }
    }
  }

  const baseTrigger =
    className ??
    "flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-border bg-sidebar px-3.5 py-2 text-left text-[13.5px] text-fg outline-none transition-all duration-150 hover:border-muted/60 focus:border-accent-dark focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-55";

  return (
    <div className="relative w-full">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-controls={aberto ? listboxId : undefined}
        disabled={disabled}
        onClick={abrirOuFechar}
        onKeyDown={aoKeyDownNavegacao}
        className={`${baseTrigger} ${aberto ? "border-accent-dark ring-2 ring-accent/20" : ""} cursor-pointer`}
      >
        <div className="flex min-w-0 items-center gap-2 truncate">
          {selecionada?.icon && <span className="shrink-0">{selecionada.icon}</span>}
          <span className={selecionada ? "truncate font-medium text-fg" : "truncate text-muted"}>
            {selecionada?.label ?? placeholder ?? "Selecione"}
          </span>
          {selecionada?.badge && (
            <span className="shrink-0 rounded-md bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-dark">
              {selecionada.badge}
            </span>
          )}
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${
            aberto ? "rotate-180 text-fg" : ""
          }`}
          strokeWidth={2}
        />
      </button>

      {aberto &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: pos.width,
              maxHeight: pos.maxHeight,
              transform: pos.acima ? "translateY(-100%)" : undefined,
            }}
            className="rolagem-contida z-[9999] flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[0_14px_40px_rgba(11,37,69,0.18)] ring-1 ring-black/5 dark:shadow-[0_18px_48px_rgba(0,0,0,0.75)] dark:ring-white/[0.06]"
          >
            {usarBusca && (
              <div className="shrink-0 border-b border-border/80 bg-card p-2">
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={busca}
                    onChange={(e) => {
                      setBusca(e.target.value);
                      setFocoIdx(0);
                    }}
                    onKeyDown={aoKeyDownNavegacao}
                    placeholder={searchPlaceholder ?? "Digite para buscar..."}
                    className="h-9 w-full rounded-lg border border-border bg-sidebar pl-8 pr-7 text-[13px] text-fg placeholder:text-muted/70 outline-none focus:border-accent-dark"
                  />
                  {busca && (
                    <button
                      type="button"
                      onClick={() => {
                        setBusca("");
                        searchInputRef.current?.focus();
                      }}
                      className="absolute right-2 cursor-pointer text-muted hover:text-fg"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="rolagem-contida flex-1 overflow-y-auto p-1.5">
              {opcoesFiltradas.length === 0 ? (
                <p className="px-3 py-3 text-center text-xs text-muted">
                  Nenhum resultado para &ldquo;{busca}&rdquo;
                </p>
              ) : (
                opcoesFiltradas.map((opcao, idx) => {
                  const ativa = opcao.value === value;
                  const destacada = idx === focoIdx;
                  return (
                    <button
                      key={opcao.value}
                      type="button"
                      role="option"
                      aria-selected={ativa}
                      onMouseEnter={() => setFocoIdx(idx)}
                      onClick={() => escolher(opcao.value)}
                      className={`group flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-[13.5px] transition-colors duration-100 ${
                        ativa
                          ? "bg-accent-soft font-semibold text-fg dark:bg-white/[0.09]"
                          : destacada
                            ? "bg-sidebar text-fg dark:bg-white/[0.05]"
                            : "text-fg/90 hover:bg-sidebar dark:hover:bg-white/[0.05]"
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        {opcao.icon && <span className="shrink-0">{opcao.icon}</span>}
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`truncate ${
                                ativa ? "font-semibold text-fg" : "font-medium text-fg/90"
                              }`}
                            >
                              {opcao.label}
                            </span>
                            {opcao.badge && (
                              <span
                                className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                                  ativa
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                                    : "bg-sidebar text-muted dark:bg-white/[0.06]"
                                }`}
                              >
                                {opcao.badge}
                              </span>
                            )}
                          </div>
                          {opcao.desc && (
                            <span className="line-clamp-1 text-[11.5px] text-muted">{opcao.desc}</span>
                          )}
                        </div>
                      </div>
                      {ativa && (
                        <Check
                          className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                          strokeWidth={2.5}
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
