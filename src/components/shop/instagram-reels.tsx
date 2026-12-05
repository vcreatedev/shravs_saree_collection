"use client";

import { useEffect, useRef, useState, type CSSProperties, type Ref } from "react";
import { preconnect } from "react-dom";
import { ChevronLeft, ChevronRight, CirclePlay } from "lucide-react";
import type { Reel } from "@/lib/reels";
import { useMounted } from "@/lib/use-mounted";

const ARROW_CLASS =
  "absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border-2 border-line bg-paper/95 text-signal shadow-lg transition-colors hover:bg-paper tap-highlight-none";

/** The players may run and play, but not open Instagram or YouTube in a new tab or take over the page:
 * a click on a video plays it here, never sends the shopper away. */
const PLAY_HERE = "allow-scripts allow-same-origin allow-presentation";

/** Opens the players' connections early, while the rest of the page loads */
export function preconnectReels(reels: Reel[]) {
  if (reels.some((r) => r.kind === "instagram")) {
    preconnect("https://www.instagram.com");
    preconnect("https://static.cdninstagram.com");
  }
  if (reels.some((r) => r.kind === "youtube")) preconnect("https://www.youtube-nocookie.com");
}

/** A reel's player, filling a 9:16 box (positioned, clipping) with the video alone.
 *
 * Instagram's player can't be styled, so it is sized and offset to leave only the
 * video inside the box: Instagram draws a 54px header, then a 4:5 box the
 * iframe's full width with the 9:16 reel letterboxed in it at 70.3% of that
 * width. An iframe 142.22% as wide as the box makes the video exactly
 * box-width, and the box clips the rest. */
export function ReelFrame({
  reel,
  title,
  ref,
  onLoad,
  style,
}: {
  reel: Reel;
  title: string;
  ref?: Ref<HTMLIFrameElement>;
  onLoad?: () => void;
  style?: CSSProperties;
}) {
  const common = {
    ref,
    title,
    onLoad,
    style,
    allow: "autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share",
    allowFullScreen: true,
    sandbox: PLAY_HERE,
  };
  return reel.kind === "youtube" ? (
    <iframe
      {...common}
      src={`https://www.youtube-nocookie.com/embed/${reel.id}?playsinline=1&rel=0&modestbranding=1`}
      className="absolute inset-0 h-full w-full border-0"
    />
  ) : (
    <iframe
      {...common}
      src={`https://www.instagram.com/reel/${reel.id}/embed`}
      scrolling="no"
      className="absolute -top-[54px] left-[-21.11%] h-[calc(100%+280px)] w-[142.22%] border-0"
    />
  );
}

/** One video filling its (positioned) box: a 9:16 player centred on black, fading in over a play icon
 *  once loaded. The product page's gallery mounts it when the video's thumbnail is picked, or at once
 *  when the video is the main photo. */
export function ReelPlayer({ reel, title }: { reel: Reel; title: string }) {
  const [loaded, setLoaded] = useState(false);
  // After hydration only: a player loaded before it would never report onLoad and stay invisible
  const mounted = useMounted();
  return (
    <div className="absolute inset-0 flex justify-center bg-ink">
      <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-gold">
        <CirclePlay className="h-12 w-12" strokeWidth={1} />
      </div>
      <div className="relative aspect-[9/16] h-full overflow-hidden">
        {mounted && (
          <ReelFrame
            reel={reel}
            title={title}
            onLoad={() => setLoaded(true)}
            style={{ opacity: loaded ? 1 : 0, transition: "opacity 400ms ease-out" }}
          />
        )}
      </div>
    </div>
  );
}

/** Instagram reels side by side, sharing the row's width and scrolling
 * sideways once there are more than fit. The players load in the background as soon as the page has
 * loaded (sooner if the row comes near), every card at once, so they are ready before the shopper
 * scrolls to them; each fades in over its placeholder only once loaded, so the cards never jump. */
export function InstagramReels({ reels, onlyOne, title }: { reels: Reel[]; onlyOne: boolean; title: string }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  preconnectReels(reels);

  /* Playback (Studio: Follow on Instagram, Playback). The players are
     cross-origin, so the only sign a shopper started one is that clicking
     into it takes the page's focus. With "one at a time", the players started
     before it are reloaded, which stops them; the page then takes focus back
     so the next click into a player is noticed too. */
  const frames = useRef(new Map<string, HTMLIFrameElement>());
  const started = useRef(new Set<string>());
  const [reloads, setReloads] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!onlyOne) return;
    const onBlur = () =>
      setTimeout(() => {
        const active = [...frames.current].find(([, el]) => el === document.activeElement)?.[0];
        if (!active) return;
        const others = [...started.current].filter((key) => key !== active);
        started.current = new Set([active]);
        if (others.length) {
          setReloads((r) => ({ ...r, ...Object.fromEntries(others.map((key) => [key, (r[key] || 0) + 1])) }));
        }
        setTimeout(() => window.focus(), 400);
      }, 0);
    window.addEventListener("blur", onBlur);
    return () => window.removeEventListener("blur", onBlur);
  }, [onlyOne]);
  const frameRef = (key: string) => (el: HTMLIFrameElement | null) => {
    if (el) frames.current.set(key, el);
    else frames.current.delete(key);
  };

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const start = () => setReady(true);
    // In the background once the page has loaded and the browser is idle, or when the row comes near
    let cancel = () => {};
    const whenIdle = () => {
      if (window.requestIdleCallback) {
        const id = window.requestIdleCallback(start, { timeout: 2000 });
        cancel = () => window.cancelIdleCallback(id);
      } else {
        const id = window.setTimeout(start, 500);
        cancel = () => window.clearTimeout(id);
      }
    };
    if (document.readyState === "complete") whenIdle();
    else window.addEventListener("load", whenIdle, { once: true });
    const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && start(), { rootMargin: "800px" });
    observer.observe(row);
    return () => {
      window.removeEventListener("load", whenIdle);
      cancel();
      observer.disconnect();
    };
  }, []);
  const shown = (key: string) => ({
    onLoad: () => setLoaded((l) => (l[key] ? l : { ...l, [key]: true })),
    // opacity only, so the fade stays on the compositor
    style: { opacity: loaded[key] ? 1 : 0, transition: "opacity 400ms ease-out" },
  });

  const page = (direction: 1 | -1) => {
    const row = rowRef.current;
    row?.scrollBy({ left: direction * row.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div className="relative">
      <button type="button" onClick={() => page(-1)} aria-label="Previous reels" className={`${ARROW_CLASS} left-0 sm:-left-3`}>
        <ChevronLeft className="h-5 w-5" />
      </button>
      <div
        ref={rowRef}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {reels.map((reel) => (
          <div
            key={reel.key}
            className="relative aspect-[9/16] min-w-[210px] flex-1 basis-0 snap-start overflow-hidden rounded-lg border border-line bg-ink shadow-md"
          >
            <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-gold">
              <CirclePlay className="h-12 w-12" strokeWidth={1} />
            </div>
            {ready && (
              <ReelFrame
                key={`${reel.key}-${reloads[reel.key] || 0}`}
                ref={frameRef(reel.key)}
                reel={reel}
                title={title}
                {...shown(reel.key)}
              />
            )}
          </div>
        ))}
      </div>
      <button type="button" onClick={() => page(1)} aria-label="Next reels" className={`${ARROW_CLASS} right-0 sm:-right-3`}>
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}
