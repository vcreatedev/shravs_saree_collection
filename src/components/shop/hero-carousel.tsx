"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { HeroSlide as Slide } from "@/lib/catalog";

// How long one photo takes to dissolve into the next (the duration-[600ms] below)
const FADE_MS = 600;
// Each photo holds for 2 seconds once it has fully faded in
const FRAME_MS = FADE_MS + 2000;

// A swipe has to travel at least this far, and clearly more sideways than
// up/down, to change photo - anything else is left to the browser as a
// normal vertical page scroll.
const SWIPE_MIN_PX = 45;

type Frame = { key: string; slide: Slide; src: string };

/** Sanity writes a photo's size into its address (...-959x1280.jpg) */
function isWide(src: string) {
  const size = src.match(/-(\d+)x(\d+)\.\w+/);
  return size !== null && Number(size[1]) > Number(size[2]) * 1.3;
}

/** One photo with its words over it. Phones: words at the top, button near the
 * bottom. The photo starts below the header and fades in, so the words never
 * cover a face; a slide's own phone photo fills the whole hero instead. lg and
 * up: words on the left; a wide photo fills the hero, a tall one the right side. */
function HeroFrame({ frame, first }: { frame: Frame; first: boolean }) {
  const { slide, src } = frame;
  const [lead, ...rest] = slide.heading.split("\n");
  const HeadingTag = first ? "h1" : "h2";
  const phoneSrc = slide.mobileImage;
  const loading = { loading: first ? "eager" : "lazy", fetchPriority: first ? "high" : undefined } as const;
  const wide = isWide(src);

  return (
    <div className="relative h-full w-full overflow-hidden bg-band">
      {phoneSrc && (
        <div className="absolute inset-0 lg:hidden">
          <Image src={phoneSrc} alt={slide.tagline} fill sizes="100vw" {...loading} className="object-cover" />
        </div>
      )}
      {src && (
        <div
          className={`absolute inset-x-0 bottom-0 top-44 md:top-64 [mask-image:linear-gradient(to_bottom,transparent,#000_22%)] ${
            phoneSrc ? "max-lg:hidden" : ""
          } ${
            wide
              ? "lg:top-0 lg:[mask-image:none]"
              : "lg:left-auto lg:top-0 lg:w-[52%] lg:[mask-image:linear-gradient(to_right,transparent,#000_35%)]"
          }`}
        >
          <Image
            src={src}
            alt={slide.tagline}
            fill
            sizes={wide ? "100vw" : "(min-width: 1024px) 52vw, 100vw"}
            {...loading}
            className={`object-cover object-top ${wide ? "lg:object-center" : "lg:object-[50%_15%]"}`}
          />
        </div>
      )}
      {/* Darker where the words and the button sit */}
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(0_0_0/0.45),transparent_45%,transparent_70%,rgb(0_0_0/0.55))] lg:bg-[linear-gradient(to_bottom,rgb(0_0_0/0.6),transparent_28%),linear-gradient(to_right,rgb(0_0_0/0.55),transparent_60%)]"
      />
      {slide.productHref && <Link href={slide.productHref} aria-label={`View ${slide.tagline}`} className="absolute inset-0" />}

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center px-5 pb-9 pt-[73px] text-center text-band-fg md:pt-24 lg:w-[56%] lg:items-start lg:justify-center lg:pb-10 lg:pl-24 lg:pr-0 lg:pt-[77px] lg:text-left">
        {slide.tagline && <p className="mb-2 text-[13px] tracking-wide text-champagne lg:mb-4 lg:text-lg">{slide.tagline}</p>}
        <HeadingTag className="font-hero-display uppercase leading-[1.05] [text-shadow:0_1px_12px_rgb(0_0_0/0.45)]">
          <span className="block text-[clamp(2rem,10.5vw,4rem)] lg:text-[clamp(3.5rem,5.6vw,6rem)]">{lead}</span>
          {rest.length > 0 && (
            <span className="block text-[clamp(1.5rem,7.6vw,3rem)] lg:mt-1 lg:text-[clamp(2.5rem,3.8vw,4rem)]">{rest.join(" ")}</span>
          )}
        </HeadingTag>
        {slide.description && (
          <p className="mt-2.5 line-clamp-2 max-w-[19rem] text-[15px] leading-snug [text-shadow:0_1px_8px_rgb(0_0_0/0.6)] md:max-w-md md:text-lg lg:mt-6 lg:line-clamp-none lg:text-2xl lg:font-light">
            {slide.description}
          </p>
        )}
        <div className="pointer-events-auto mt-auto flex gap-4 lg:mt-9">
          <HeroButton href={slide.primaryHref} label={slide.primaryLabel} />
          {slide.secondaryLabel && slide.secondaryHref && (
            <span className="hidden lg:block">
              <HeroButton href={slide.secondaryHref} label={slide.secondaryLabel} />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function HeroButton({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex h-11 items-center justify-center rounded-xl border-2 border-band-fg bg-black/25 px-7 text-sm font-semibold uppercase tracking-wide text-band-fg transition-colors hover:bg-band-fg hover:text-band focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold lg:h-14 lg:px-11 lg:text-lg"
    >
      {label}
    </Link>
  );
}

/** The homepage hero: one full-width photo at a time, from the Studio's hero
 * slides. `underHeader`: it is the page's first section, so it reaches up behind
 * the header, which turns see-through over it (.site-header in globals.css). */
export function HeroCarousel({ slides, underHeader }: { slides: Slide[]; underHeader: boolean }) {
  // Every photo of every section is a frame of its own, in order.
  const frames: Frame[] = slides.flatMap((slide) =>
    (slide.images.length > 0 ? slide.images : [""]).map((src, i) => ({ key: `${slide.id}-${i}`, slide, src }))
  );
  const count = frames.length;
  const [{ index, leaving }, setView] = useState<{ index: number; leaving: number | null }>({ index: 0, leaving: null });
  const [held, setHeld] = useState(false);
  const active = count > 0 ? index % count : 0;

  /** One photo on or back; ignored while a photo is still fading in */
  const go = (by: 1 | -1) =>
    setView((v) => (v.leaving !== null || count <= 1 ? v : { index: (v.index + by + count) % count, leaving: v.index }));

  // Once the new photo fully covers it, the old one is hidden
  useEffect(() => {
    if (leaving === null) return;
    const timeout = setTimeout(() => setView((v) => ({ ...v, leaving: null })), FADE_MS + 50);
    return () => clearTimeout(timeout);
  }, [leaving]);

  // Restarts from a full turn whenever the photo changes. Waits while a
  // keyboard user is on it, and stays put for anyone who asked for less motion.
  useEffect(() => {
    if (count <= 1 || held || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timeout = setTimeout(
      () => setView((v) => ({ index: (v.index + 1) % count, leaving: v.index % count })),
      FRAME_MS
    );
    return () => clearTimeout(timeout);
  }, [index, count, held]);

  // Touch/pen swipes only. A vertical drag makes the browser scroll the
  // page and fire pointercancel instead, which just discards the gesture.
  const swipeStart = useRef<{ x: number; y: number; id: number } | null>(null);

  function handlePointerDown(e: React.PointerEvent) {
    if (e.pointerType === "mouse") return;
    swipeStart.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  }

  function handlePointerUp(e: React.PointerEvent) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || start.id !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    go(dx < 0 ? 1 : -1);
  }

  if (count === 0) return null;

  const arrow =
    "absolute z-30 grid h-11 w-11 place-items-center text-band-fg focus-visible:outline-2 focus-visible:outline-gold [&>span]:grid [&>span]:h-8 [&>span]:w-8 [&>span]:place-items-center [&>span]:rounded-full [&>span]:border-2 [&>span]:border-band-fg/60 [&>span]:bg-black/20 lg:[&>span]:h-11 lg:[&>span]:w-11";

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Highlights"
      data-under-header={underHeader ? "" : undefined}
      // Phones: fills the screen down to the tab bar. The negative margins are the header's height.
      className={`relative isolate h-[calc(100svh-5.25rem)] max-h-[860px] min-h-[540px] w-full overflow-hidden bg-band lg:h-[43vw] lg:max-h-[820px] ${
        underHeader ? "-mt-[57px] md:-mt-[61px] lg:-mt-[77px]" : ""
      }`}
      style={{ touchAction: "pan-y pinch-zoom" }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        swipeStart.current = null;
      }}
      // A tap's or click's focus doesn't count, only a keyboard's
      onFocus={(e) => setHeld(e.target.matches(":focus-visible"))}
      onBlur={() => setHeld(false)}
    >
      {/* A cross-fade: the new photo fades in over the old one, which stays put underneath, so the
          hero never dims or moves in between. Only opacity changes, which the browser runs on its
          compositor thread, so it stays smooth however busy the page is. */}
      {frames.map((frame, i) => {
        const place =
          i === active
            ? "z-10 transition-opacity duration-[600ms] ease-in-out motion-reduce:transition-none"
            : i === leaving
              ? "z-0"
              : "z-0 opacity-0";
        return (
          <div key={frame.key} inert={i !== active} className={`absolute inset-0 will-change-[opacity] ${place}`}>
            <HeroFrame frame={frame} first={i === 0} />
          </div>
        );
      })}

      {count > 1 && (
        <>
          <button type="button" onClick={() => go(-1)} aria-label="Previous slide" className={`${arrow} left-1 top-1/2 lg:bottom-9 lg:left-auto lg:right-40 lg:top-auto`}>
            <span>
              <ChevronLeft aria-hidden className="h-4 w-4" />
            </span>
          </button>
          <button type="button" onClick={() => go(1)} aria-label="Next slide" className={`${arrow} right-1 top-1/2 lg:bottom-9 lg:right-24 lg:top-auto`}>
            <span>
              <ChevronRight aria-hidden className="h-4 w-4" />
            </span>
          </button>
        </>
      )}
    </section>
  );
}
