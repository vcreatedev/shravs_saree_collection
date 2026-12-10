"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { ChevronLeft, ChevronRight, CirclePlay, Maximize2 } from "lucide-react";
import { ReelPlayer } from "./instagram-reels";
import { PhotoLightbox } from "./photo-lightbox";
import type { Reel } from "@/lib/reels";

const ARROW =
  "absolute top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-paper/80 text-ink shadow-lg ring-1 ring-gold/40 backdrop-blur transition-opacity hover:bg-paper disabled:pointer-events-none disabled:opacity-0";

/** Space between two slides, seen while they move */
const GAP = 12;

/** A long, soft landing: quick to leave, slow to arrive */
const GLIDE = { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const };

/** A drag this far (as a share of the photo), or a flick this fast (px/s), moves on a photo */
const DRAG_SHARE = 0.18;
const FLICK = 400;

/** The product page's photos as a slider: swipe, drag or use the arrows, with a photo
 * counter and a row of thumbnails that follows along. The video, when there is
 * one, is a slide too: after the photos, or first when `videoFirst`. */
export function ProductGallery({
  name,
  images,
  video,
  videoFirst,
}: {
  name: string;
  images: string[];
  video?: Reel;
  videoFirst: boolean;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const thumbs = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [width, setWidth] = useState(0);
  const still = useReducedMotion();
  const x = useMotionValue(0);
  const step = width + GAP;
  // The slider line follows the photos exactly, mid-drag too
  const lineX = useTransform(x, (v) => `${width ? Math.max(0, -v / step) * 100 : 0}%`);

  const photos = images.map((src) => ({ key: src, src, isVideo: false }));
  const clip = video ? [{ key: "video", src: images[0], isVideo: true }] : [];
  const slides = videoFirst ? [...clip, ...photos] : [...photos, ...clip];

  const count = slides.length;

  // The photo open full screen (its place in `images`), and whether the last press was a swipe rather than a tap
  const [zoomed, setZoomed] = useState<number | null>(null);
  const swiped = useRef(false);
  const open = (src: string) => setZoomed(Math.max(0, images.indexOf(src)));

  const goTo = useCallback(
    (index: number, velocity = 0) => {
      const next = Math.max(0, Math.min(count - 1, index));
      setActive(next);
      animate(x, -next * step, still ? { duration: 0 } : { ...GLIDE, velocity });
    },
    [count, step, still, x]
  );

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // A resize must not leave the slider between two photos
  const current = useRef(0);
  useEffect(() => {
    current.current = active;
  }, [active]);
  useEffect(() => {
    x.jump(-current.current * step);
  }, [step, x]);

  // Another colour was picked: start again at its first photo
  const shown = useRef(images.join());
  useEffect(() => {
    if (shown.current === images.join()) return;
    shown.current = images.join();
    const first = videoFirst && video ? 1 : 0;
    setActive(first);
    x.jump(-first * step);
  }, [images, video, videoFirst, step, x]);

  // A two-finger sideways swipe on a trackpad moves one photo
  const locked = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const el = frame.current;
    if (!el || count < 2) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      // Stay locked until the swipe's momentum has died down
      const busy = locked.current !== undefined;
      if (!busy && Math.abs(e.deltaX) < 8) return;
      clearTimeout(locked.current);
      locked.current = setTimeout(() => (locked.current = undefined), 180);
      if (!busy) goTo(current.current + Math.sign(e.deltaX));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [count, goTo]);

  // Keep the current thumbnail in view, without moving the page
  useEffect(() => {
    const row = thumbs.current;
    const thumb = row?.children[active] as HTMLElement | undefined;
    if (!row || !thumb) return;
    // A row on phones, a column beside the photo on laptops: centre it whichever way it runs
    const left = thumb.offsetLeft - (row.clientWidth - thumb.offsetWidth) / 2;
    const top = thumb.offsetTop - (row.clientHeight - thumb.offsetHeight) / 2;
    row.scrollTo({ left, top, behavior: "smooth" });
  }, [active]);

  return (
    // On laptops the photo is sized by the screen's height, so all of it shows at once and stays while the details scroll
    <div className="min-w-0 lg:sticky lg:top-24 lg:flex lg:items-start lg:justify-center lg:gap-3 lg:self-start">
      <div className="min-w-0 lg:w-[max(18rem,calc((100svh-13rem)*0.8))]">
      <div className="relative mx-auto w-full max-w-md lg:max-w-none">
        <div
          ref={frame}
          tabIndex={0}
          role="region"
          aria-label={`${name}: photos`}
          onKeyDown={(e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            goTo(active + (e.key === "ArrowRight" ? 1 : -1));
          }}
          className="aspect-[4/5] w-full overflow-hidden rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
        >
          <motion.div
            drag={count > 1 ? "x" : false}
            dragDirectionLock
            dragConstraints={{ left: -(count - 1) * step, right: 0 }}
            dragElastic={0.12}
            dragMomentum={false}
            onPointerDown={() => (swiped.current = false)}
            onDragStart={() => (swiped.current = true)}
            onDragEnd={(_, { offset, velocity }) => {
              const moved = Math.abs(offset.x) > width * DRAG_SHARE || Math.abs(velocity.x) > FLICK;
              goTo(active + (moved ? -Math.sign(offset.x) : 0), velocity.x);
            }}
            style={{ x, columnGap: GAP }}
            className={`flex h-full ${count > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
          >
            {slides.map((slide, i) => (
              <div
                key={slide.key}
                inert={i !== active}
                onClick={slide.isVideo ? undefined : () => !swiped.current && open(slide.src)}
                className={`relative h-full w-full shrink-0 overflow-hidden rounded-2xl bg-surface ${slide.isVideo ? "" : "cursor-zoom-in"}`}
              >
                {slide.src && (
                  <Image
                    src={slide.src}
                    alt={slide.isVideo ? "" : name}
                    fill
                    draggable={false}
                    preload={i === 0 && !slide.isVideo}
                    // The neighbours load ahead, so a swipe never lands on a blank slide
                    loading={i === 0 && !slide.isVideo ? undefined : Math.abs(i - active) <= 1 ? "eager" : "lazy"}
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    className={`select-none object-cover ${slide.isVideo ? "opacity-60" : ""}`}
                  />
                )}
                {/* Mounted only while on screen, so leaving it stops the video */}
                {slide.isVideo && video && i === active && <ReelPlayer reel={video} title={`${name}: video`} />}
              </div>
            ))}
          </motion.div>
        </div>

        {slides[active] && !slides[active].isVideo && slides[active].src && (
          <button
            type="button"
            aria-label="View photo full screen"
            onClick={() => open(slides[active].src)}
            className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-black/60 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
          >
            <Maximize2 aria-hidden className="h-4 w-4" />
          </button>
        )}

        {slides.length > 1 && (
          <>
            <button type="button" aria-label="Previous photo" disabled={active === 0} onClick={() => goTo(active - 1)} className={`${ARROW} left-3`}>
              <ChevronLeft aria-hidden className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              disabled={active === slides.length - 1}
              onClick={() => goTo(active + 1)}
              className={`${ARROW} right-3`}
            >
              <ChevronRight aria-hidden className="h-5 w-5" />
            </button>
            <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white">
              {active + 1} / {slides.length}
            </span>
          </>
        )}
      </div>

      {slides.length > 1 && (
        <div aria-hidden className="mx-auto mt-3 h-1 w-full max-w-md overflow-hidden rounded-full bg-ink/15 lg:max-w-none">
          <motion.div className="h-full rounded-full bg-gold" style={{ width: `${100 / slides.length}%`, x: lineX }} />
        </div>
      )}

      </div>

      {slides.length > 1 && (
        <div ref={thumbs} className="relative mt-3 flex shrink-0 gap-3 overflow-x-auto p-0.5 [scrollbar-width:none] lg:order-first lg:mt-0 lg:max-h-[calc(100svh-13rem)] lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden [&::-webkit-scrollbar]:hidden">
          {slides.map((slide, i) => (
            <button
              key={slide.key}
              type="button"
              onClick={() => goTo(i)}
              aria-label={slide.isVideo ? "Play the video" : `Show photo ${i + (videoFirst && video ? 0 : 1)}`}
              aria-current={i === active}
              className={`relative h-20 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal ${
                i === active ? "border-gold" : "border-transparent opacity-60 hover:opacity-100"
              } ${slide.isVideo ? "bg-ink" : ""}`}
            >
              {slide.src && <Image src={slide.src} alt="" fill sizes="64px" className="object-cover" />}
              {slide.isVideo && <CirclePlay aria-hidden className="absolute inset-0 m-auto h-7 w-7 text-white" strokeWidth={1.5} />}
            </button>
          ))}
        </div>
      )}

      {zoomed !== null && (
        <PhotoLightbox
          name={name}
          images={images}
          start={zoomed}
          onClose={(index) => {
            setZoomed(null);
            // The gallery stays on the photo last looked at
            goTo(slides.findIndex((slide) => !slide.isVideo && slide.src === images[index]));
          }}
        />
      )}
    </div>
  );
}
