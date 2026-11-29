"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Palette, X } from "lucide-react";
import { THEME_STORAGE_KEY } from "@/lib/theme";

/* "current" is the site's own palette (globals.css :root); the others are the
   earlier themes from commit be9a596, as <html data-theme="..."> */
const THEMES = [
  { id: "current", name: "Current (Royal Wine)", swatch: ["#64132f", "#c99a3b", "#fff8ec"] },
  { id: "sravs", name: "Sravs Gold (earlier default)", swatch: ["#5a062f", "#8b104e", "#c99738"] },
  { id: "wine", name: "Wine & Gold", swatch: ["#7a1f3d", "#c8a24a", "#1c1210"] },
  { id: "peacock", name: "Royal Peacock", swatch: ["#0d3a40", "#d4af5a", "#fbf8f1"] },
  { id: "aubergine", name: "Imperial Aubergine", swatch: ["#2e0f36", "#d6ad55", "#fbf7f3"] },
  { id: "navy", name: "Navy & Zari Gold", swatch: ["#101a3a", "#d4af55", "#faf7f0"] },
  { id: "kanchi", name: "Kanchi Temple", swatch: ["#3d0b16", "#e0b44f", "#f8f0e1"] },
  { id: "heritage", name: "Heritage", swatch: ["#ff4b1f", "#b8862e", "#1f5a45"] },
  { id: "emerald", name: "Emerald & Gold", swatch: ["#14532d", "#bd9b4f", "#1f5a45"] },
  { id: "blush", name: "Rose & Gold", swatch: ["#b76e79", "#d4a373", "#7d4f5c"] },
  { id: "terracotta", name: "Terracotta & Bronze", swatch: ["#c1440e", "#b8783a", "#4a3728"] },
  { id: "charcoal", name: "Charcoal & Champagne", swatch: ["#8a6d3f", "#cbab55", "#171614"] },
  { id: "midnight", name: "Midnight Wine", swatch: ["#e0536f", "#e0b563", "#1c1214"] },
  { id: "onyx", name: "Onyx & Gold", swatch: ["#e8b64a", "#4a5a4a", "#14120f"] },
] as const;

const emptySubscribe = () => () => {};

function readSavedTheme(): string {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved && THEMES.some((t) => t.id === saved) ? saved : "current";
  } catch {
    return "current";
  }
}

/** Floating theme picker, as on the earlier site: swaps the colour tokens
 * every utility reads (globals.css), so the whole shop re-colours. The pick is
 * this browser's only (localStorage). Shown on the dev site and local runs. */
export function ThemeSwitcher() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const theme = useSyncExternalStore(emptySubscribe, readSavedTheme, () => "current");

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  function selectTheme(id: string) {
    setOpen(false);
    if (id === "current") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", id);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, id);
    } catch {
      // Storage disabled: the pick still applies to this page view.
    }
  }

  return (
    <div ref={rootRef} className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] left-4 z-40 lg:bottom-20">
      {open && (
        <div
          data-lenis-prevent
          className="absolute bottom-14 left-0 max-h-[70vh] w-64 overflow-y-auto rounded-2xl border hairline bg-paper p-3 shadow-xl"
        >
          <p className="px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">Choose a theme</p>
          <div className="space-y-1">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => selectTheme(t.id)}
                aria-pressed={theme === t.id}
                className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm text-ink transition-colors hover:bg-ink/5 ${
                  theme === t.id ? "bg-ink/5 font-semibold" : ""
                }`}
              >
                <span className="flex -space-x-1.5">
                  {t.swatch.map((c) => (
                    <span key={c} className="h-4 w-4 rounded-full border-2 border-paper" style={{ backgroundColor: c }} />
                  ))}
                </span>
                {t.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Change colour theme"
        aria-expanded={open}
        className="flex h-12 w-12 items-center justify-center rounded-full bg-ink text-cream shadow-lg ring-2 ring-gold transition-transform hover:scale-105 active:scale-95"
      >
        {open ? <X className="h-5 w-5" /> : <Palette className="h-5 w-5" />}
      </button>
    </div>
  );
}
