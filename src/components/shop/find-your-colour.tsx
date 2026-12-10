"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import type { Product } from "@/types";
import type { ShopColour } from "@/lib/color-swatches";
import { fillText } from "@/lib/site-text";
import { ProductCard } from "./product-card";
import { ColourDot } from "./colour-dot";
import { EYEBROW_CLASS, SECTION_CLASS, SECTION_INNER_CLASS, SectionOrnament, TITLE_CLASS } from "./home-sections";

const ARROW =
  "absolute top-[26px] z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border hairline bg-paper text-ink shadow-sm transition-colors hover:border-signal hover:text-signal lg:hidden";

/** The homepage's Find your colour, as on Mayuri: a row of colour swatches (the colours the shop's pieces
 *  come in); picking one shows up to 5 pieces in it (5 across on a computer, like Best Sellers), with a link to all of them in the Shop. Headings
 *  from the Studio's Homepage Layout; "{colour}" in the button stands for the colour picked. */
export function FindYourColour({
  eyebrow,
  heading,
  linkLabel,
  groups,
}: {
  eyebrow?: string;
  heading: string;
  linkLabel: string;
  groups: { colour: ShopColour; products: Product[] }[];
}) {
  const [picked, setPicked] = useState(groups[0]?.colour.id);
  // The small search after the heading: typing narrows the swatches to colours named like it
  const [searching, setSearching] = useState(false);
  const [term, setTerm] = useState("");
  const row = useRef<HTMLDivElement>(null);
  const group = groups.find((g) => g.colour.id === picked) ?? groups[0];
  if (!group) return null;
  const shown = term.trim() ? groups.filter((g) => g.colour.name.toLowerCase().includes(term.trim().toLowerCase())) : groups;

  // Picks a colour and slides the row so it is in view (on phones, where the row scrolls)
  const pick = (id: string) => {
    setPicked(id);
    const box = row.current;
    const button = box?.querySelector<HTMLElement>(`[data-colour="${id}"]`);
    if (box && button && box.scrollWidth > box.clientWidth) {
      box.scrollTo({ left: button.offsetLeft + button.offsetWidth / 2 - box.clientWidth / 2, behavior: "smooth" });
    }
  };
  // ‹ ›: the previous / next colour of those showing, round from the last to the first
  const step = (by: number) => {
    const i = shown.findIndex((g) => g.colour.id === group.colour.id);
    pick(shown[(i + by + shown.length) % shown.length].colour.id);
  };
  // Typing picks the first matching colour, unless the picked one still matches
  const search = (value: string) => {
    setTerm(value);
    const matches = groups.filter((g) => g.colour.name.toLowerCase().includes(value.trim().toLowerCase()));
    if (value.trim() && matches.length && !matches.some((g) => g.colour.id === group.colour.id)) setPicked(matches[0].colour.id);
  };
  const closeSearch = () => {
    setSearching(false);
    setTerm("");
  };

  return (
    <section className={`${SECTION_CLASS} ${SECTION_INNER_CLASS}`}>
      <div className="text-center">
        {eyebrow && <p className={EYEBROW_CLASS}>{eyebrow}</p>}
        <div className="mt-1 flex items-center justify-center gap-2">
          <h2 className={TITLE_CLASS}>{heading}</h2>
          <button
            type="button"
            onClick={() => (searching ? closeSearch() : setSearching(true))}
            aria-label={searching ? "Close colour search" : "Search colours"}
            aria-expanded={searching}
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-ink/5 hover:text-signal"
          >
            {searching ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>
        </div>
        <SectionOrnament />
        {searching && (
          <label className="mx-auto mt-4 flex max-w-xs items-center gap-2 rounded-full border hairline bg-paper px-4 focus-within:border-signal">
            <Search className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden />
            <span className="sr-only">Search colours</span>
            <input
              autoFocus
              type="search"
              value={term}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && closeSearch()}
              placeholder="Search a colour, e.g. wine"
              className="h-10 w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-ink-soft/70 focus:outline-none"
            />
          </label>
        )}
      </div>

      {/* Phones and tablets: one row to swipe, with ‹ › to step to the previous / next colour. Computers:
          the colours wrap, centred. A row narrower than the screen stays centred (w-max mx-auto). */}
      {shown.length === 0 && (
        <div className="mx-auto mt-8 max-w-md rounded-lg border hairline bg-paper px-6 py-10 text-center" aria-live="polite">
          <p className="font-display text-lg font-bold text-ink">{`No products in “${term.trim()}” yet`}</p>
          <p className="mt-1 text-sm text-ink-soft">Try another colour, or clear the search to see them all.</p>
          <button type="button" onClick={closeSearch} className="mt-4 text-xs font-semibold uppercase tracking-wider text-signal underline underline-offset-4">
            Clear search
          </button>
        </div>
      )}
      <div className={`relative mt-8 ${shown.length === 0 ? "hidden" : ""}`}>
        {shown.length > 1 && (
          <>
            <button type="button" onClick={() => step(-1)} aria-label="Previous colour" className={`left-0 ${ARROW}`}>
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => step(1)} aria-label="Next colour" className={`right-0 ${ARROW}`}>
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
        <div ref={row} className="scrollbar-hide mx-9 snap-x snap-mandatory overflow-x-auto scroll-smooth lg:mx-0 lg:overflow-visible">
          <div role="radiogroup" aria-label="Colour" className="mx-auto flex w-max gap-x-4 p-2 lg:w-auto lg:flex-wrap lg:justify-center lg:gap-x-9 lg:gap-y-5">
            {shown.map(({ colour }) => (
              <button
                key={colour.id}
                type="button"
                role="radio"
                data-colour={colour.id}
                aria-checked={colour.id === group.colour.id}
                onClick={() => pick(colour.id)}
                className="group flex snap-center flex-col items-center gap-2 rounded-xl px-1.5 py-1 tap-highlight-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold"
              >
                <ColourDot colour={colour} active={colour.id === group.colour.id} size={36} />
                <span className={`text-xs transition-colors ${colour.id === group.colour.id ? "font-semibold text-ink" : "text-ink-soft"}`}>{colour.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* The searched colour has no pieces: just the message above, no other colour's pieces */}
      {shown.length > 0 && (
        <>
          {/* Keyed by colour, so the new pieces fade in (CSS, colour-swap in globals.css); a colour with
              fewer than 4 pieces keeps them centred */}
          <div key={group.colour.id} className="colour-swap mx-auto mt-10 flex max-w-6xl flex-wrap justify-start gap-4 sm:justify-center">
            {group.products.map((product) => (
              <div key={product.id} className="w-[calc(50%-8px)] sm:w-[calc(33.333%-11px)] md:w-[calc(25%-12px)] lg:w-[calc(20%-13px)]">
                <ProductCard product={product} />
              </div>
            ))}
          </div>

          <div className="mt-10 text-center">
            <Link
              href={`/shop?colour=${group.colour.id}`}
              className="inline-flex rounded-full border hairline px-6 py-3 text-xs font-semibold uppercase tracking-wider text-ink transition-colors hover:border-signal hover:text-signal"
            >
              {fillText(linkLabel, { colour: group.colour.name.toLowerCase() })}
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
