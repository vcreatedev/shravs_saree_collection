"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Product } from "@/types";
import type { ShopColour } from "@/lib/color-swatches";
import { fillText } from "@/lib/site-text";
import { ProductCard } from "./product-card";
import { ColourDot } from "./colour-dot";

const ARROW =
  "absolute top-[22px] z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border hairline bg-paper text-ink shadow-sm transition-colors hover:border-signal hover:text-signal lg:hidden";

/** The homepage's Find your colour, as on Mayuri: a row of colour swatches (the colours the shop's pieces
 *  come in); picking one shows up to 4 pieces in it, with a link to all of them in the Shop. Headings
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
  const row = useRef<HTMLDivElement>(null);
  const group = groups.find((g) => g.colour.id === picked) ?? groups[0];
  if (!group) return null;

  // Picks a colour and slides the row so it is in view (on phones, where the row scrolls)
  const pick = (id: string) => {
    setPicked(id);
    const box = row.current;
    const button = box?.querySelector<HTMLElement>(`[data-colour="${id}"]`);
    if (box && button && box.scrollWidth > box.clientWidth) {
      box.scrollTo({ left: button.offsetLeft + button.offsetWidth / 2 - box.clientWidth / 2, behavior: "smooth" });
    }
  };
  // ‹ ›: the previous / next colour, round from the last to the first
  const step = (by: number) => {
    const i = groups.findIndex((g) => g.colour.id === group.colour.id);
    pick(groups[(i + by + groups.length) % groups.length].colour.id);
  };

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-12 lg:py-16">
      <div className="text-center">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-wider text-signal">{eyebrow}</p>}
        <h2 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">{heading}</h2>
      </div>

      {/* Phones and tablets: one row to swipe, with ‹ › to step to the previous / next colour. Computers:
          the colours wrap, centred. A row narrower than the screen stays centred (w-max mx-auto). */}
      <div className="relative mt-8">
        {groups.length > 1 && (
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
          <div role="radiogroup" aria-label="Colour" className="mx-auto flex w-max gap-x-6 px-1 py-1 lg:w-auto lg:flex-wrap lg:justify-center lg:gap-x-9 lg:gap-y-5">
            {groups.map(({ colour }) => (
              <button
                key={colour.id}
                type="button"
                role="radio"
                data-colour={colour.id}
                aria-checked={colour.id === group.colour.id}
                onClick={() => pick(colour.id)}
                className="group flex snap-center flex-col items-center gap-2 tap-highlight-none"
              >
                <ColourDot colour={colour} active={colour.id === group.colour.id} size={44} />
                <span className={`text-xs transition-colors ${colour.id === group.colour.id ? "font-semibold text-ink" : "text-ink-soft"}`}>{colour.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Keyed by colour, so the new pieces fade in (CSS, colour-swap in globals.css); a colour with
          fewer than 4 pieces keeps them centred */}
      <div key={group.colour.id} className="colour-swap mt-10 flex flex-wrap justify-center gap-2 md:gap-3">
        {group.products.map((product) => (
          <div key={product.id} className="w-[calc(50%-4px)] lg:w-[calc(25%-9px)]">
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
    </section>
  );
}
