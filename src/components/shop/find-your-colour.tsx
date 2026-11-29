"use client";

import Link from "next/link";
import { useState } from "react";
import type { Product } from "@/types";
import type { ShopColour } from "@/lib/color-swatches";
import { fillText } from "@/lib/site-text";
import { ProductCard } from "./product-card";
import { ColourDot } from "./colour-dot";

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
  const group = groups.find((g) => g.colour.id === picked) ?? groups[0];
  if (!group) return null;

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-12 lg:py-16">
      <div className="text-center">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-wider text-signal">{eyebrow}</p>}
        <h2 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">{heading}</h2>
      </div>

      <div role="radiogroup" aria-label="Colour" className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-5 lg:gap-x-9">
        {groups.map(({ colour }) => (
          <button
            key={colour.id}
            type="button"
            role="radio"
            aria-checked={colour.id === group.colour.id}
            onClick={() => setPicked(colour.id)}
            className="group flex flex-col items-center gap-2 tap-highlight-none"
          >
            <ColourDot colour={colour} active={colour.id === group.colour.id} size={44} />
            <span className={`text-xs transition-colors ${colour.id === group.colour.id ? "font-semibold text-ink" : "text-ink-soft"}`}>{colour.name}</span>
          </button>
        ))}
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
