"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Palette, X } from "lucide-react";
import { THEMES, THEME_STORAGE_KEY, isThemeId, type ThemeId } from "@/lib/theme";

const emptySubscribe = () => () => {};

function readSavedTheme(fallback: ThemeId): string {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeId(saved) ? saved : fallback;
  } catch {
    return fallback;
  }
}

/** Floating theme picker, as on the earlier site: swaps the colour tokens
 * every utility reads (globals.css), so the whole shop re-colours. The pick is
 * this browser's only (localStorage); until then the Studio's Site Theme shows.
 * Shown while Storefront Settings → Brand → "Show theme button" is on. */
export function ThemeSwitcher({ siteTheme }: { siteTheme: ThemeId }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const theme = useSyncExternalStore(emptySubscribe, () => readSavedTheme(siteTheme), () => siteTheme);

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
