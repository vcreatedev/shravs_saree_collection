"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

/** A dropdown in the site's own theme, in place of the browser's grey menu.
 * Works by tap, mouse and keyboard (arrows, Home, End, Enter, Escape). */
export function SortMenu<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  /** What the menu is, for screen readers and the menu's own heading */
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const selected = Math.max(0, options.findIndex((o) => o.value === value));

  useEffect(() => {
    if (!open) return;
    list.current?.focus({ preventScroll: true });
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const show = () => {
    setActive(selected);
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  };

  const pick = (index: number) => {
    close();
    if (options[index].value !== value) onChange(options[index].value);
  };

  const onListKey = (e: React.KeyboardEvent) => {
    const last = options.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(last, active + 1),
      ArrowUp: Math.max(0, active - 1),
      Home: 0,
      End: last,
    };
    if (e.key in moves) setActive(moves[e.key]);
    else if (e.key === "Enter" || e.key === " ") pick(active);
    else if (e.key === "Escape") close();
    else return;
    e.preventDefault();
  };

  return (
    <div
      ref={root}
      className="relative flex-shrink-0"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${options[selected].label}`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          show();
        }}
        className={`flex h-9 items-center gap-2 rounded-full border bg-cream pl-4 pr-3 text-sm text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal ${
          open ? "border-gold" : "hairline hover:border-gold/60"
        }`}
      >
        {options[selected].label}
        <ChevronDown aria-hidden className={`h-4 w-4 text-gold transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-60 animate-[search-in_160ms_ease-out] overflow-hidden rounded-2xl border border-gold/40 bg-paper shadow-[0_18px_40px_rgb(0_0_0/0.35)] motion-reduce:animate-none">
          <p aria-hidden className="border-b hairline px-4 py-2.5 text-xs font-semibold uppercase tracking-widest text-gold">
            {label}
          </p>
          <ul
            ref={list}
            role="listbox"
            tabIndex={-1}
            aria-label={label}
            aria-activedescendant={`${id}-${active}`}
            onKeyDown={onListKey}
            className="p-1.5 focus:outline-none"
          >
            {options.map((o, i) => (
              <li
                key={o.value}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === selected}
                onPointerMove={() => setActive(i)}
                onClick={() => pick(i)}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 text-sm text-ink transition-colors ${
                  i === active ? "bg-surface" : ""
                } ${i === selected ? "font-semibold text-signal" : ""}`}
              >
                {o.label}
                {i === selected && <Check aria-hidden className="h-4 w-4 shrink-0" />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
