"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { useSearchStore } from "@/store/search-store";
import { useText } from "@/components/site-settings";
import { productHref } from "@/components/shop/product-card";
import { setPageScrollLocked } from "@/lib/scroll-lock";
import { fillText } from "@/lib/site-text";
import { formatPrice } from "@/lib/utils";
import type { SearchItem } from "@/app/api/search/route";

const MAX_RESULTS = 8;

// The product index, fetched once per visit, the first time search opens.
let indexRequest: Promise<SearchItem[]> | null = null;
function loadIndex(): Promise<SearchItem[]> {
  indexRequest ??= fetch("/api/search")
    .then((res) => (res.ok ? res.json() : { items: [] }))
    .then((data: { items?: SearchItem[] }) => data.items ?? [])
    .catch(() => {
      indexRequest = null;
      return [];
    });
  return indexRequest;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** As the Shop page's search: every word has to start a word somewhere (so "sare" finds "saree"). */
function matches(item: SearchItem, words: string[]) {
  const text = item.text.toLowerCase();
  return words.every((w) => new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(w)}`, "u").test(text));
}

/** The site search, as on Mayuri: a full-screen overlay over whatever page the shopper is on, with
 * results as they type (up to 8, then a link to the rest in the Shop), and the collections as quick
 * suggestions. Opened from the header's search icon and the 404 page; Escape or X closes it. */
export function SearchOverlay() {
  const open = useSearchStore((s) => s.open);
  const close = useSearchStore((s) => s.close);
  const t = useText();
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<SearchItem[] | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const returnFocus = document.activeElement as HTMLElement | null;
    setPageScrollLocked(true);
    input.current?.focus();
    let live = true;
    loadIndex().then((list) => live && setItems(list));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      live = false;
      window.removeEventListener("keydown", onKey);
      setPageScrollLocked(false);
      setQuery("");
      returnFocus?.focus?.();
    };
  }, [open, close]);

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
  const found = items && words.length ? items.filter((item) => matches(item, words)) : [];
  const suggestions = [...new Set((items ?? []).map((i) => i.category).filter(Boolean))].slice(0, 10);

  if (!open) return null;
  const typed = words.length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("search.label")}
      data-lenis-prevent
      className="search-overlay fixed inset-0 z-[90] overflow-y-auto bg-cream"
    >
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-4 sm:pt-6">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={close}
            aria-label={t("search.close")}
            className="flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/5"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <label className="mt-4 flex items-center gap-3 border-b border-ink/25 pb-3 focus-within:border-signal sm:mt-8 sm:gap-4 sm:pb-4">
          <Search className="h-6 w-6 shrink-0 text-ink-soft" aria-hidden />
          <span className="sr-only">{t("search.label")}</span>
          <input
            ref={input}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("search.placeholder")}
            autoComplete="off"
            enterKeyHint="search"
            className="w-full min-w-0 bg-transparent font-display text-3xl text-ink placeholder:text-ink-soft/50 focus:outline-none sm:text-5xl"
          />
        </label>

        {!typed && suggestions.length > 0 && (
          <div className="mt-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-gold">{t("search.suggestions")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {suggestions.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    setQuery(name);
                    input.current?.focus();
                  }}
                  className="rounded-full border hairline bg-paper px-4 py-2 text-sm text-ink transition-colors hover:border-signal hover:text-signal"
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div aria-live="polite">
          {typed && items === null && <p className="mt-10 text-sm text-ink-soft">{t("search.loading")}</p>}
          {typed && items !== null && found.length === 0 && (
            <p className="mt-10 text-sm text-ink-soft">{fillText(t("search.empty"), { q: query.trim() })}</p>
          )}
        </div>

        {found.length > 0 && (
          <>
            <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
              {found.slice(0, MAX_RESULTS).map((p) => (
                <li key={p.slug}>
                  <Link href={productHref(p.slug)} onClick={close} className="group block">
                    <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-paper">
                      {p.image && (
                        <Image
                          src={p.image}
                          alt={p.name}
                          fill
                          sizes="(min-width: 768px) 25vw, 50vw"
                          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      )}
                      {p.soldOut && (
                        <span className="absolute left-2 top-2 rounded-full bg-ink/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-cream">
                          {t("shop.soldOut")}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm font-medium text-ink">{p.name}</p>
                    <p className="text-sm text-ink-soft">
                      {formatPrice(p.price)}
                      {p.compareAtPrice && p.compareAtPrice > p.price && (
                        <span className="ml-2 line-through opacity-70">{formatPrice(p.compareAtPrice)}</span>
                      )}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
            {found.length > MAX_RESULTS && (
              <div className="mt-10 text-center">
                <Link
                  href={`/shop?q=${encodeURIComponent(query.trim())}`}
                  onClick={close}
                  className="inline-flex rounded-full border hairline px-6 py-3 text-xs font-semibold uppercase tracking-wider text-ink transition-colors hover:border-signal hover:text-signal"
                >
                  {fillText(t("search.viewAll"), { count: found.length })}
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Opens the search overlay: the header's search icon, and the 404 page's "Search the collection". */
export function SearchButton({ label, className, children }: { label?: string; className?: string; children: React.ReactNode }) {
  const show = useSearchStore((s) => s.show);
  return (
    <button type="button" onClick={show} aria-label={label} className={className}>
      {children}
    </button>
  );
}
