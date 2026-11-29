"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import type { ProductSort, Product } from "@/types";
import { formatPrice, matchesWords } from "@/lib/utils";
import { SHOP_COLOURS, coloursOf } from "@/lib/color-swatches";
import { ALL_SIZES } from "@/lib/product-defaults";
import { getSmoothScroller } from "@/lib/smooth-scroll";
import { setPageScrollLocked } from "@/lib/scroll-lock";
import { isBackNavigation } from "@/lib/back-nav";
import { fillText, type TextKey } from "@/lib/site-text";
import { useText } from "@/components/site-settings";
import { ProductCard, type ProductCollection } from "./product-card";
import { ColourDot } from "./colour-dot";

const SORT_OPTIONS: { value: ProductSort; label: TextKey }[] = [
  { value: "featured", label: "shop.sortFeatured" },
  { value: "newest", label: "shop.sortNewest" },
  { value: "price-asc", label: "shop.sortPriceAsc" },
  { value: "price-desc", label: "shop.sortPriceDesc" },
  { value: "rating", label: "shop.sortBest" },
  { value: "name-asc", label: "shop.sortNameAsc" },
  { value: "name-desc", label: "shop.sortNameDesc" },
];
// Featured: the order set by dragging in the Studio (lib/product-order)
const DEFAULT_SORT: ProductSort = "featured";

const newest = (a: Product, b: Product) => b.createdAt.localeCompare(a.createdAt);
const first = (key: "isBestSeller" | "isNew") => (a: Product, b: Product) => Number(b[key]) - Number(a[key]);
const ORDER: Record<ProductSort, (a: Product, b: Product) => number> = {
  featured: (a, b) => a.place - b.place || newest(a, b),
  newest,
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  rating: (a, b) => first("isBestSeller")(a, b) || newest(a, b),
  "name-asc": (a, b) => a.name.localeCompare(b.name),
  "name-desc": (a, b) => b.name.localeCompare(a.name),
};

const PRICES = [
  { id: "under-2000", label: `Under ${formatPrice(2000)}`, test: (p: number) => p < 2000 },
  { id: "2000-4000", label: `${formatPrice(2000)} to ${formatPrice(4000)}`, test: (p: number) => p >= 2000 && p <= 4000 },
  { id: "4000-6000", label: `${formatPrice(4000)} to ${formatPrice(6000)}`, test: (p: number) => p > 4000 && p <= 6000 },
  { id: "over-6000", label: `Over ${formatPrice(6000)}`, test: (p: number) => p > 6000 },
];

// Products shown at first, and added by each "Show more".
const PAGE_SIZE = 24;
// The bar's height (h-12), for the filter panel's place under it.
const BAR_HEIGHT = 48;

type ListKey = "category" | "colour" | "fabric" | "size" | "price";
type Filters = Record<ListKey, string[]> & { inStock: boolean; onSale: boolean };
const EMPTY: Filters = { category: [], colour: [], fabric: [], size: [], price: [], inStock: false, onSale: false };

export type ShopStart = { category?: string; colour?: string; q?: string; tag?: string; sort?: string };

/** How the shop was left, kept per address in this tab (sessionStorage) for Back */
type Saved = { filters: Filters; q: string; sort: ProductSort; shown: number; panel: boolean };
const savedKey = () => `shop:${location.pathname}${location.search}`;
function readSaved(): Saved | null {
  try {
    return JSON.parse(sessionStorage.getItem(savedKey()) ?? "null") as Saved | null;
  } catch {
    return null;
  }
}
function writeSaved(state: Saved) {
  try {
    sessionStorage.setItem(savedKey(), JSON.stringify(state));
  } catch {
    // Storage full or blocked: Back simply starts afresh
  }
}

/** One collapsible group of the filters (native <details>: opens and closes without JavaScript). */
function Group({ title, count, open, children }: { title: string; count: number; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group/f border-b hairline py-1">
      <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <span>
          {title}
          {count > 0 && <span className="ml-2 rounded-full bg-signal px-1.5 py-0.5 text-[10px] text-cream">{count}</span>}
        </span>
        <ChevronDown className="h-4 w-4 text-ink-soft transition-transform duration-200 group-open/f:rotate-180" />
      </summary>
      <div className="pb-3">{children}</div>
    </details>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm text-ink">
      <input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 accent-[var(--color-signal)]" />
      {label}
    </label>
  );
}

/** The collections page, as on Mayuri: a bar that stays under the header (filters, the count, sort) while
 *  the products scroll below it; beside the products on computers the filters (collection, colour as
 *  swatches, fabric, size, price, availability), on phones the same in a sheet from the bottom. The
 *  chosen filters show as chips above the products. A link can start it filtered: ?category=, ?colour=
 *  (Find your colour), ?q= (the search's "View all"), ?tag=new, ?sort=. */
export function CollectionView({
  products,
  categories,
  start,
}: {
  products: Product[];
  categories: { slug: string; name: string }[];
  start: ShopStart;
}) {
  const t = useText();
  // Back from a product page: the shop as the shopper left it (filters, sort, how many shown), so the
  // browser can put the scroll back on the same product. Opened afresh, it starts from the link.
  const [saved] = useState(() => (isBackNavigation() ? readSaved() : null));
  const [filters, setFilters] = useState<Filters>(
    () =>
      saved?.filters ?? {
        ...EMPTY,
        category: categories.some((c) => c.slug === start.category) ? [start.category!] : [],
        colour: SHOP_COLOURS.some((c) => c.id === start.colour) ? [start.colour!] : [],
      }
  );
  const [q, setQ] = useState(saved?.q ?? start.q?.trim() ?? "");
  const [sort, setSort] = useState<ProductSort>(
    () => saved?.sort ?? (SORT_OPTIONS.some((o) => o.value === start.sort) ? (start.sort as ProductSort) : DEFAULT_SORT)
  );
  const [panel, setPanel] = useState(saved?.panel ?? true);
  const [sheet, setSheet] = useState(false);
  const [shown, setShown] = useState(saved?.shown ?? PAGE_SIZE);
  useEffect(() => writeSaved({ filters, q, sort, shown, panel }), [filters, q, sort, shown, panel]);
  const newFirst = start.tag?.toLowerCase() === "new";
  // The Best Sellers and New Arrivals views pass that collection on to the product page, for its Similar Products.
  const from: ProductCollection | null = sort === "rating" ? "bestsellers" : newFirst ? "new" : null;

  // The bar sits right under the sticky header, whatever its height on this screen: the exact (often
  // fractional) height, less 1px so it tucks under the header's edge (the header is drawn on top) and
  // no sliver of the page shows between them.
  const [headerHeight, setHeaderHeight] = useState(0);
  useEffect(() => {
    const header = document.querySelector("header");
    if (!header) return;
    const observer = new ResizeObserver(() => setHeaderHeight(Math.max(0, header.getBoundingClientRect().height - 1)));
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  // The phone sheet: the page behind stays put, Escape closes it.
  useEffect(() => {
    if (!sheet) return;
    setPageScrollLocked(true);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      setPageScrollLocked(false);
    };
  }, [sheet]);

  // The choices, from the products themselves
  const colourIds = new Map(products.map((p) => [p.id, coloursOf(p)]));
  const colourOptions = SHOP_COLOURS.filter((c) => products.some((p) => colourIds.get(p.id)?.includes(c.id)));
  const fabricOptions = [...new Set(products.flatMap((p) => (p.fabric ? [p.fabric] : [])))].sort();
  const sizeOptions = ALL_SIZES.filter((s) => products.some((p) => p.sizes.some((x) => x.size === s)));

  const f = filters;
  const result = products
    .filter(
      (p) =>
        (!q || matchesWords([p.name, p.code, p.category.name, p.color, p.fabric, p.description, ...p.details.map((d) => d.value)].filter(Boolean).join(" "), q)) &&
        (!f.category.length || f.category.includes(p.category.slug)) &&
        (!f.colour.length || f.colour.some((c) => colourIds.get(p.id)?.includes(c))) &&
        (!f.fabric.length || f.fabric.includes(p.fabric ?? "")) &&
        (!f.size.length || p.sizes.some((s) => s.stock > 0 && f.size.includes(s.size))) &&
        (!f.price.length || f.price.some((id) => PRICES.find((x) => x.id === id)?.test(p.price))) &&
        (!f.inStock || p.stock > 0) &&
        (!f.onSale || (p.compareAtPrice ?? 0) > p.price)
    )
    .sort((a, b) => (newFirst ? first("isNew")(a, b) : 0) || ORDER[sort](a, b));

  /* A change while the shopper is down in the products: back to the top of the products first, so the
     page doesn't drop to the footer as the list gets shorter. The bar stays where it is. */
  const top = useRef<HTMLDivElement>(null);
  const toResults = () => {
    setShown(PAGE_SIZE);
    const el = top.current;
    if (!el) return;
    const y = Math.max(0, el.getBoundingClientRect().top + window.scrollY - headerHeight - BAR_HEIGHT - 16);
    if (window.scrollY <= y + 1) return;
    const lenis = getSmoothScroller();
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
  };
  const toggle = (key: ListKey, value: string) => {
    toResults();
    setFilters((cur) => ({ ...cur, [key]: cur[key].includes(value) ? cur[key].filter((v) => v !== value) : [...cur[key], value] }));
  };
  const flag = (key: "inStock" | "onSale") => {
    toResults();
    setFilters((cur) => ({ ...cur, [key]: !cur[key] }));
  };
  const clearAll = () => {
    toResults();
    setFilters(EMPTY);
    setQ("");
  };

  type Chip = { key: string; label: string; list?: ListKey; value?: string; flag?: "inStock" | "onSale" };
  const chips: Chip[] = [
    ...(q ? [{ key: "q", label: `“${q}”` }] : []),
    ...(["category", "colour", "fabric", "size", "price"] as const).flatMap((list) =>
      f[list].map((value) => ({
        key: `${list}-${value}`,
        list,
        value,
        label:
          list === "category"
            ? categories.find((c) => c.slug === value)?.name ?? value
            : list === "colour"
              ? SHOP_COLOURS.find((c) => c.id === value)?.name ?? value
              : list === "price"
                ? PRICES.find((x) => x.id === value)?.label ?? value
                : value,
      }))
    ),
    ...(f.inStock ? [{ key: "in", label: t("shop.inStock"), flag: "inStock" as const }] : []),
    ...(f.onSale ? [{ key: "sale", label: t("shop.onOffer"), flag: "onSale" as const }] : []),
  ];
  const chosen = chips.length;
  const removeChip = (chip: Chip) => {
    if (chip.list && chip.value) toggle(chip.list, chip.value);
    else if (chip.flag) flag(chip.flag);
    else {
      toResults();
      setQ("");
    }
  };

  const filterBody = (
    <div className="border-t hairline">
      <Group title={t("shop.filterCollection")} count={f.category.length} open>
        {categories.map((c) => (
          <Check key={c.slug} label={c.name} checked={f.category.includes(c.slug)} onChange={() => toggle("category", c.slug)} />
        ))}
      </Group>
      {colourOptions.length > 0 && (
        <Group title={t("shop.filterColour")} count={f.colour.length} open>
          {/* About three rows show; more colours scroll inside the group, the one scrollbar in the filters */}
          <div data-lenis-prevent className="flex max-h-[13.5rem] flex-wrap gap-x-4 gap-y-3 overflow-y-auto overscroll-contain p-1 [scrollbar-width:thin]">
            {colourOptions.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={f.colour.includes(c.id)}
                onClick={() => toggle("colour", c.id)}
                className="group flex w-14 flex-col items-center gap-1.5 tap-highlight-none"
              >
                <ColourDot colour={c} active={f.colour.includes(c.id)} />
                <span className="text-center text-[11px] leading-tight text-ink-soft">{c.name}</span>
              </button>
            ))}
          </div>
        </Group>
      )}
      {fabricOptions.length > 0 && (
        <Group title={t("shop.filterFabric")} count={f.fabric.length}>
          {fabricOptions.map((v) => (
            <Check key={v} label={v} checked={f.fabric.includes(v)} onChange={() => toggle("fabric", v)} />
          ))}
        </Group>
      )}
      {sizeOptions.length > 0 && (
        <Group title={t("shop.filterSize")} count={f.size.length}>
          <div className="flex flex-wrap gap-2 pt-1">
            {sizeOptions.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={f.size.includes(s)}
                onClick={() => toggle("size", s)}
                className={`min-w-10 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                  f.size.includes(s) ? "border-signal bg-signal text-cream" : "hairline text-ink hover:border-signal"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </Group>
      )}
      <Group title={t("shop.filterPrice")} count={f.price.length}>
        {PRICES.map((p) => (
          <Check key={p.id} label={p.label} checked={f.price.includes(p.id)} onChange={() => toggle("price", p.id)} />
        ))}
      </Group>
      <Group title={t("shop.filterAvailability")} count={Number(f.inStock) + Number(f.onSale)}>
        <Check label={t("shop.inStock")} checked={f.inStock} onChange={() => flag("inStock")} />
        <Check label={t("shop.onOffer")} checked={f.onSale} onChange={() => flag("onSale")} />
      </Group>
    </div>
  );

  return (
    <div>
      <div
        style={{ top: headerHeight }}
        className="sticky z-20 -mx-4 flex h-12 items-center justify-between gap-3 border-b hairline bg-cream px-4"
      >
        <div className="flex min-w-0 items-center gap-4">
          <button
            type="button"
            onClick={() => setPanel((v) => !v)}
            aria-expanded={panel}
            aria-controls="shop-filters"
            className="hidden items-center gap-2 text-sm font-medium text-ink lg:flex"
          >
            <SlidersHorizontal className="h-4 w-4" /> {panel ? t("shop.hideFilters") : t("shop.showFilters")}
          </button>
          <button type="button" onClick={() => setSheet(true)} className="flex items-center gap-2 text-sm font-medium text-ink lg:hidden">
            <SlidersHorizontal className="h-4 w-4" /> {t("shop.filters")}
            {chosen > 0 && ` (${chosen})`}
          </button>
          <span className="truncate text-sm text-ink-soft">
            {result.length} {result.length === 1 ? t("shop.itemOne") : t("shop.itemMany")}
          </span>
        </div>
        <div className="relative flex-shrink-0">
          <select
            aria-label="Sort by"
            value={sort}
            onChange={(e) => {
              toResults();
              setSort(e.target.value as ProductSort);
            }}
            className="h-8 appearance-none rounded-md border hairline bg-cream pl-3 pr-9 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.label)}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50" />
        </div>
      </div>

      <div className="flex gap-8 pt-6">
        {panel && (
          <aside id="shop-filters" aria-label={t("shop.filters")} className="hidden w-[240px] shrink-0 lg:block">
            <div
              data-lenis-prevent
              style={{ top: headerHeight + BAR_HEIGHT + 16, maxHeight: `calc(100svh - ${headerHeight + BAR_HEIGHT + 32}px)` }}
              className="scrollbar-hide sticky overflow-y-auto overscroll-contain pb-4"
            >
              {filterBody}
            </div>
          </aside>
        )}

        <div ref={top} className="min-w-0 flex-1">
          {/* The chosen filters, above the products (not above the filters, so choosing one never moves them) */}
          {chosen > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {chips.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => removeChip(c)}
                  className="flex items-center gap-1.5 rounded-full border border-gold/60 px-3 py-1 text-xs text-ink transition-colors hover:border-ink"
                >
                  {c.label} <X className="h-3 w-3" />
                </button>
              ))}
              <button type="button" onClick={clearAll} className="ml-1 text-xs text-ink-soft underline underline-offset-4">
                {t("shop.clearAll")}
              </button>
            </div>
          )}

          {result.length === 0 ? (
            <div className="rounded-lg border hairline bg-paper py-24 text-center">
              <p className="text-xl font-semibold">{t("shop.noMatch")}</p>
              <p className="mt-2 text-sm text-ink-soft">{t("shop.noMatchHint")}</p>
              {chosen > 0 && (
                <button type="button" onClick={clearAll} className="mt-6 rounded-full border border-signal px-6 py-2.5 text-sm font-medium text-signal hover:bg-signal hover:text-cream">
                  {t("shop.clearAll")}
                </button>
              )}
            </div>
          ) : (
            <>
              <div className={`grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 ${panel ? "lg:grid-cols-3 xl:grid-cols-4" : "lg:grid-cols-4 xl:grid-cols-5"}`}>
                {result.slice(0, shown).map((product) => (
                  <ProductCard key={product.id} product={product} from={from} />
                ))}
              </div>
              {shown < result.length && (
                <div className="mt-10 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShown((n) => n + PAGE_SIZE)}
                    className="h-11 min-w-[200px] rounded-md border border-signal bg-cream px-8 text-sm font-medium text-signal transition-colors hover:bg-signal hover:text-paper"
                  >
                    {t("shop.more")}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {sheet && (
        <div className="fixed inset-0 z-[85] lg:hidden" role="dialog" aria-modal="true" aria-label={t("shop.filters")}>
          <button type="button" aria-label="Close filters" onClick={() => setSheet(false)} className="sheet-fade absolute inset-0 bg-black/40" />
          <div className="sheet-up absolute inset-x-0 bottom-0 flex max-h-[85svh] flex-col rounded-t-2xl bg-cream">
            <div className="flex h-14 items-center justify-between px-4">
              <p className="font-display text-xl font-bold text-ink">{t("shop.filters")}</p>
              <button type="button" onClick={() => setSheet(false)} aria-label="Close filters" className="p-2 text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div data-lenis-prevent className="scrollbar-hide flex-1 overflow-y-auto overscroll-contain px-4">
              {filterBody}
            </div>
            <div className="flex gap-3 p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
              <button type="button" onClick={clearAll} className="h-11 flex-1 rounded-md border border-signal text-sm font-medium text-signal">
                {t("shop.clear")}
              </button>
              <button type="button" onClick={() => setSheet(false)} className="h-11 flex-1 rounded-md bg-signal text-sm font-medium text-cream">
                {fillText(t("shop.showCount"), { count: result.length })}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
