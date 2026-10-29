"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, CirclePlay } from "lucide-react";

const ARROW_CLASS =
  "absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md border-2 border-line bg-paper/95 text-signal shadow-lg transition-colors hover:bg-paper tap-highlight-none";

/** Instagram reels side by side, sharing the row's width and scrolling
 * sideways once there are more than fit. Instagram's player is a heavy
 * cross-origin iframe, so the players only load once the row is close to the
 * screen; until then each card is a quiet placeholder.
 *
 * The player can't be styled, so it is sized and offset to leave only the
 * video inside the card: Instagram draws a 54px header, then a 4:5 box the
 * iframe's full width with the 9:16 reel letterboxed in it at 70.3% of that
 * width. An iframe 142.22% as wide as the card makes the video exactly
 * card-width, and the card clips the rest. */
export function InstagramReels({ codes, title }: { codes: string[]; title: string }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setReady(true);
          observer.disconnect();
        }
      },
      { rootMargin: "400px" }
    );
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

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
        {codes.map((code) => (
          <div
            key={code}
            className="relative aspect-[9/16] min-w-[210px] flex-1 basis-0 snap-start overflow-hidden rounded-lg border border-line bg-ink shadow-md"
          >
            {ready ? (
              <iframe
                src={`https://www.instagram.com/reel/${code}/embed`}
                title={title}
                loading="lazy"
                allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                allowFullScreen
                scrolling="no"
                className="absolute -top-[54px] left-[-21.11%] h-[calc(100%+280px)] w-[142.22%] border-0"
              />
            ) : (
              <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-gold">
                <CirclePlay className="h-12 w-12" strokeWidth={1} />
              </div>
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
