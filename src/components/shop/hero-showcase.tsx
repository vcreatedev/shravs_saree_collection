"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Pause, Play } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import type { HeroSlide } from "@/lib/catalog";
import type { Product } from "@/types";

/** How long the wheel takes to turn by one photo */
const STEP_MS = 2400;
const SWIPE_MIN_PX = 8;

/** Where an arch stands, 0, 1, 2 and 3 places from the middle: its size and how
 * far it sits from the centre, as shares of the stage. In between, it blends. */
const WIDTHS = [54, 34, 24, 18];
const HEIGHTS = [100, 80, 62, 48];
const SHIFTS = [0, 31, 39, 42];

const blend = (stops: number[], at: number) => {
  const i = Math.min(stops.length - 2, Math.floor(at));
  return stops[i] + (stops[i + 1] - stops[i]) * Math.min(1, at - i);
};

/** Arch `i`'s place when the wheel has turned `turn` photos: how it is drawn, and how dim it is */
function place(i: number, turn: number, count: number) {
  // The shortest way round from the middle: negative is to the left
  const from = ((((i - turn) % count) + count * 1.5) % count) - count / 2;
  const away = Math.abs(from);
  // Faded out before it crosses from one side to the other, so the jump is never seen
  const opacity = Math.max(0, Math.min(1, (Math.min(count / 2, 2.5) - away) * 2));
  return {
    style: {
      left: `${50 + Math.sign(from) * blend(SHIFTS, away)}%`,
      width: `${blend(WIDTHS, away)}%`,
      height: `${blend(HEIGHTS, away)}%`,
      zIndex: Math.round(100 - away * 20),
      opacity,
      pointerEvents: opacity < 0.5 ? ("none" as const) : ("auto" as const),
    },
    dim: Math.min(1, away) * 0.35,
  };
}

/** The homepage hero: the newest pieces in arched windows on a slowly turning
 * wheel, the one in the middle named and priced. It never stops on a photo; drag
 * to spin it, tap a side arch to bring it round, tap the middle one to open it.
 * The words come from the Studio's first hero slide. */
export function HeroShowcase({
  words,
  products,
  instagramUrl,
}: {
  words: Pick<HeroSlide, "tagline" | "heading" | "description" | "primaryLabel" | "primaryHref">;
  products: Product[];
  instagramUrl: string;
}) {
  const count = products.length;
  const [active, setActive] = useState(0);
  const [stopped, setStopped] = useState(false);
  const arches = useRef<(HTMLAnchorElement | null)[]>([]);
  // The wheel's turn in photos (it keeps counting up), and where a tap is sending it
  const turn = useRef(0);
  const target = useRef<number | null>(null);
  const drag = useRef<{ x: number; turn: number; width: number } | null>(null);
  const dragged = useRef(false);
  const focused = useRef(false);
  const shown = products[active] ?? products[0];
  const handle = instagramUrl.match(/instagram\.com\/([\w.]+)/)?.[1];

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let last = performance.now();
    const spin = (now: number) => {
      // A long gap (a hidden tab) must not fling the wheel round
      const passed = Math.min(now - last, 100);
      last = now;
      if (target.current !== null) {
        const gap = target.current - turn.current;
        turn.current += still ? gap : gap * Math.min(1, passed / 140);
        if (Math.abs(target.current - turn.current) < 0.005) {
          turn.current = target.current;
          target.current = null;
        }
      } else if (!still && !stopped && !drag.current && !focused.current) {
        turn.current += passed / STEP_MS;
      }
      arches.current.forEach((arch, i) => {
        if (!arch) return;
        const { style, dim } = place(i, turn.current, count);
        Object.assign(arch.style, style);
        arch.style.setProperty("--dim", String(dim));
      });
      setActive(((Math.round(turn.current) % count) + count) % count);
      frame = requestAnimationFrame(spin);
    };
    frame = requestAnimationFrame(spin);
    return () => cancelAnimationFrame(frame);
  }, [count, stopped]);

  /** Turn to a photo, the shortest way round */
  const bring = (i: number) => {
    const from = ((((i - turn.current) % count) + count * 1.5) % count) - count / 2;
    target.current = Math.round(turn.current + from);
  };

  const release = () => {
    drag.current = null;
  };

  return (
    <section className="relative w-full overflow-hidden bg-gradient-to-b from-surface/70 to-cream">
      <div className="mx-auto grid w-full max-w-7xl items-center gap-5 px-4 pb-6 pt-6 lg:grid-cols-[2fr_3fr] lg:gap-10 lg:px-8 lg:py-12">
        <div className="text-center lg:text-left">
          <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-gold sm:tracking-[0.25em]">
            <span aria-hidden className="h-px w-6 bg-gold" />
            {words.tagline}
            <span aria-hidden className="h-px w-6 bg-gold lg:hidden" />
          </p>
          <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl xl:text-6xl">
            {words.heading.replace(/\n/g, " ")}
          </h1>
          {words.description && <p className="mx-auto mt-3 max-w-md text-sm text-ink-soft lg:mx-0 lg:text-base">{words.description}</p>}
          <div className="mt-5 hidden flex-wrap items-center gap-4 lg:flex">
            <HeroButton href={words.primaryHref} label={words.primaryLabel} />
            {handle && (
              <a href={instagramUrl} target="_blank" rel="noopener noreferrer" className="text-sm tracking-wide text-ink-soft hover:text-signal">
                @{handle}
              </a>
            )}
          </div>
        </div>

        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="New pieces"
          // Holds still for a keyboard user choosing a photo; a tap or click's focus is ignored
          onFocus={(e) => (focused.current = e.target.matches(":focus-visible"))}
          onBlur={() => (focused.current = false)}
          className="min-w-0"
        >
          <div
            className="relative isolate mx-auto h-[330px] w-full max-w-md select-none sm:h-[420px] lg:h-[500px] lg:max-w-2xl"
            style={{ touchAction: "pan-y pinch-zoom" }}
            onPointerDown={(e) => {
              drag.current = { x: e.clientX, turn: turn.current, width: e.currentTarget.clientWidth };
              dragged.current = false;
              target.current = null;
            }}
            onPointerMove={(e) => {
              const start = drag.current;
              if (!start) return;
              const dx = e.clientX - start.x;
              if (Math.abs(dx) > SWIPE_MIN_PX) dragged.current = true;
              if (dragged.current) turn.current = start.turn - dx / (start.width * 0.31);
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onPointerLeave={release}
          >
            {products.map((product, i) => {
              const middle = i === active;
              return (
                <Link
                  key={product.id}
                  ref={(el) => {
                    arches.current[i] = el;
                  }}
                  href={`/product/${product.slug}`}
                  aria-label={middle ? `View ${product.name}` : `Show ${product.name}`}
                  draggable={false}
                  onClick={(e) => {
                    if (!middle || dragged.current) e.preventDefault();
                    if (!middle && !dragged.current) bring(i);
                  }}
                  className={`absolute bottom-0 block -translate-x-1/2 rounded-b-2xl rounded-t-full border bg-paper p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal ${
                    middle ? "border-gold shadow-[0_20px_45px_rgb(0_0_0/0.35)]" : "border-gold/40"
                  }`}
                  // The first drawing only: from then on the wheel moves them itself
                  style={{ ...place(i, 0, count).style, "--dim": place(i, 0, count).dim } as React.CSSProperties}
                >
                  <span className="relative block h-full w-full overflow-hidden rounded-b-xl rounded-t-full bg-surface">
                    <Image
                      src={product.images[0]}
                      alt=""
                      fill
                      draggable={false}
                      preload={i === 0}
                      // All load up front, so no arch turns up empty
                      loading={i === 0 ? undefined : "eager"}
                      sizes="(min-width: 1024px) 30vw, 60vw"
                      className="object-cover object-top"
                    />
                    <span aria-hidden className="absolute inset-0 bg-black opacity-[var(--dim)]" />
                  </span>
                </Link>
              );
            })}
          </div>

          <Link href={`/product/${shown.slug}`} className="mx-auto mt-3 flex max-w-md items-baseline justify-center gap-2 text-sm hover:text-signal">
            <span className="truncate font-medium">{shown.name}</span>
            <span className="shrink-0 font-semibold text-gold">{formatPrice(shown.price)}</span>
          </Link>
          <div className="mt-1 flex items-center justify-center">
            {products.map((product, i) => (
              <button
                key={product.id}
                type="button"
                onClick={() => bring(i)}
                aria-label={`Show ${product.name}`}
                aria-current={i === active}
                className="grid h-6 w-5 place-items-center"
              >
                <span className={`h-1.5 rounded-full transition-all duration-500 ${i === active ? "w-4 bg-gold" : "w-1.5 bg-ink/25"}`} />
              </button>
            ))}
            <button
              type="button"
              onClick={() => setStopped((v) => !v)}
              aria-label={stopped ? "Start the wheel" : "Stop the wheel"}
              className="ml-2 grid h-6 w-6 place-items-center text-ink-soft hover:text-gold"
            >
              {stopped ? <Play aria-hidden className="h-3 w-3 fill-current" /> : <Pause aria-hidden className="h-3 w-3 fill-current" />}
            </button>
          </div>
        </div>

        <div className="flex justify-center lg:hidden">
          <HeroButton href={words.primaryHref} label={words.primaryLabel} />
        </div>
      </div>
    </section>
  );
}

function HeroButton({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-signal px-8 text-sm font-semibold text-band-fg shadow-lg ring-1 ring-gold/50 transition-transform hover:scale-[1.03] active:scale-95"
    >
      {label}
      <ArrowRight aria-hidden className="h-4 w-4" />
    </Link>
  );
}
