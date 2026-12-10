"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Category } from "@/types";
import { SECTION_CLASS, SECTION_INNER_CLASS, SectionHeading } from "./home-sections";

type CategoryTile = Pick<Category, "id" | "name" | "slug" | "image">;

const AUTOPLAY_MS = 4000;

/** How far one screenful of cards scrolls. */
const pageWidth = (el: HTMLElement) => el.clientWidth + parseFloat(getComputedStyle(el).columnGap || "0");

const scrollToPage = (el: HTMLElement | null, index: number) =>
  el?.scrollTo({ left: index * pageWidth(el), behavior: "smooth" });

/** The homepage's "Shop by category" slider: tall photo cards with the name
 * on the photo, two to a screen on phones and up to five on desktop, with a dot
 * per screenful. Swipes by hand and moves on by itself, except while it is being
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
        <SectionHeading title={title} subtitle={subtitle} />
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
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto py-1 [scrollbar-width:none] md:gap-5 [&::-webkit-scrollbar]:hidden"
        >
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/shop?category=${cat.slug}`}
              className="group relative block aspect-[3/4] shrink-0 basis-[calc((100%-0.75rem)/2)] snap-start overflow-hidden rounded-3xl bg-cream md:basis-[calc((100%-2.5rem)/3)] lg:basis-[calc((100%-3.75rem)/4)] xl:basis-[calc((100%-5rem)/5)]"
            >
              {cat.image && (
                <Image
                  src={cat.image}
                  alt=""
                  fill
                  sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                  className="object-cover object-center transition-transform duration-500 group-hover:scale-105"
                />
              )}
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/75 to-transparent" />
              <span className="absolute inset-x-3 bottom-6 flex justify-center">
                <span className="border-b border-white pb-1 text-center text-base font-medium tracking-wide text-white md:text-lg">
                  {cat.name}
                </span>
              </span>
            </Link>
          ))}
        </div>
        {pages > 1 && (
          <div className="mt-4 flex justify-center">
            {Array.from({ length: pages }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => scrollToPage(track.current, i)}
                aria-label={`Show categories page ${i + 1} of ${pages}`}
                aria-current={i === page}
                className="grid h-8 w-7 place-items-center"
              >
                <span className={`rounded-full transition-all ${i === page ? "h-3 w-3 bg-ink" : "h-2.5 w-2.5 bg-ink/20"}`} />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
