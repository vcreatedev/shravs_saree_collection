"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Category } from "@/types";
import { SECTION_CLASS, SECTION_INNER_CLASS } from "./home-sections";

type CategoryTile = Pick<Category, "id" | "name" | "slug" | "image">;

const AUTOPLAY_MS = 4000;

/** How far one screenful of cards scrolls. */
const pageWidth = (el: HTMLElement) => el.clientWidth + parseFloat(getComputedStyle(el).columnGap || "0");

const scrollToPage = (el: HTMLElement | null, index: number) =>
  el?.scrollTo({ left: index * pageWidth(el), behavior: "smooth" });

/** The homepage's "Shop by category" slider: round photos with the name below,
 * three to a screen on phones and seven on desktop, where arrows turn the pages.
 * The title is the small line; the subtitle is set large under it. Swipes by hand and moves on by itself, except while it is being
 * touched, hovered or focused, or when the shopper prefers reduced motion. */
export function CategoryTiles({
  categories,
  title = "Shop by Category",
  subtitle = "Explore our handpicked sarees and ethnic wear, for every occasion.",
}: {
  categories: CategoryTile[];
  /** Homepage Layout headings; the site default otherwise */
  title?: string;
  subtitle?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(0);

  const measure = useCallback(() => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    const width = pageWidth(el);
    const gap = width - el.clientWidth;
    const count = Math.max(1, Math.ceil((el.scrollWidth + gap) / width - 0.05));
    const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 2;
    setPages(count);
    setPage(atEnd ? count - 1 : Math.min(count - 1, Math.round(el.scrollLeft / width)));
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure, categories.length]);

  useEffect(() => {
    if (paused || pages < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => scrollToPage(track.current, (page + 1) % pages), AUTOPLAY_MS);
    return () => clearTimeout(timer);
  }, [page, pages, paused]);

  if (categories.length === 0) return null;

  const pause = () => setPaused(true);
  const resume = () => setPaused(false);

  return (
    <section className={SECTION_CLASS}>
      <div className={SECTION_INNER_CLASS}>
        <div className="mb-5 text-center lg:mb-7">
          <p className="text-sm text-ink-soft lg:text-base">{title}</p>
          <h2 className="mx-auto mt-1.5 max-w-5xl text-balance font-display text-[19px] leading-snug md:text-2xl lg:mt-2 lg:text-[28px]">
            {subtitle}
          </h2>
        </div>
        <div className="relative">
          <div
            ref={track}
            role="region"
            aria-label="Categories"
            onScroll={measure}
            onPointerEnter={pause}
            onPointerLeave={resume}
            onPointerCancel={resume}
            onFocus={pause}
            onBlur={resume}
            className="flex snap-x snap-mandatory gap-2 overflow-x-auto py-1 [scrollbar-width:none] md:gap-4 [&::-webkit-scrollbar]:hidden"
          >
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/shop?category=${cat.slug}`}
                // The outer auto margins centre the row when it doesn't fill the width
                className="group block shrink-0 basis-[calc((100%-1rem)/3)] snap-start first:ml-auto last:mr-auto focus-visible:outline-none md:basis-[calc((100%-4rem)/5)] lg:basis-[calc((100%-6rem)/7)]"
              >
                <span className="relative block aspect-square overflow-hidden rounded-full bg-surface group-focus-visible:ring-2 group-focus-visible:ring-inset group-focus-visible:ring-gold">
                  {cat.image && (
                    <Image
                      src={cat.image}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 170px, (min-width: 768px) 20vw, 33vw"
                      className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                </span>
                <span className="mt-3 block text-balance text-center text-[15px] leading-tight transition-colors group-hover:text-signal lg:mt-5 lg:text-base">
                  {cat.name}
                </span>
              </Link>
            ))}
          </div>
          {pages > 1 &&
            ([-1, 1] as const).map((by) => {
              const Icon = by === 1 ? ChevronRight : ChevronLeft;
              return (
                <button
                  key={by}
                  type="button"
                  onClick={() => scrollToPage(track.current, (page + by + pages) % pages)}
                  aria-label={by === 1 ? "More categories" : "Previous categories"}
                  // Level with the middle of the circles, in the page's side margin
                  className={`absolute top-[calc((100%-2.5rem)/2)] hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-ink/30 bg-cream text-ink transition-colors hover:border-gold hover:text-gold lg:grid ${
                    by === 1 ? "-right-5" : "-left-5"
                  }`}
                >
                  <Icon aria-hidden className="h-4 w-4" />
                </button>
              );
            })}
        </div>
      </div>
    </section>
  );
}
