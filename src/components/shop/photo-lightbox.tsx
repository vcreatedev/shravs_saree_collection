"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import { setPageScrollLocked } from "@/lib/scroll-lock";

const MAX_ZOOM = 4;
/** What a double tap or the zoom button goes to */
const TAP_ZOOM = 2.5;
const SWIPE_PX = 60;

const BUTTON =
  "grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:pointer-events-none disabled:opacity-30";

type View = { zoom: number; x: number; y: number };
const FITTED: View = { zoom: 1, x: 0, y: 0 };

/** One photo over the whole screen: pinch, scroll or double tap to zoom, drag to
 * look around, swipe (when not zoomed) or the arrows for the next one. */
export function PhotoLightbox({
  name,
  images,
  start,
  onClose,
}: {
  name: string;
  images: string[];
  start: number;
  onClose: (index: number) => void;
}) {
  const [index, setIndex] = useState(start);
  const [view, setView] = useState<View>(FITTED);
  const [moving, setMoving] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  // The photo's own shape, to know how far a zoomed one can be dragged
  const ratio = useRef(0.8);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ startX: 0, startY: 0, travelled: 0, pinched: false });
  const lastTap = useRef(0);

  /** Keeps the zoom in range, and the photo from being dragged off the screen */
  const fit = useCallback(({ zoom, x, y }: View): View => {
    const z = Math.max(1, Math.min(MAX_ZOOM, zoom));
    const el = stage.current;
    if (!el) return FITTED;
    const { clientWidth: w, clientHeight: h } = el;
    const shownW = Math.min(w, h * ratio.current);
    const shownH = shownW / ratio.current;
    const maxX = Math.max(0, (shownW * z - w) / 2);
    const maxY = Math.max(0, (shownH * z - h) / 2);
    return { zoom: z, x: Math.max(-maxX, Math.min(maxX, x)), y: Math.max(-maxY, Math.min(maxY, y)) };
  }, []);

  /** A screen position, measured from the middle of the stage */
  const fromMiddle = (clientX: number, clientY: number) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: clientX - r.left - r.width / 2, y: clientY - r.top - r.height / 2 };
  };

  /** Zoom so that what is under `at` stays under it */
  const zoomTo = useCallback(
    (next: (zoom: number) => number, at = { x: 0, y: 0 }) =>
      setView((v) => {
        const zoom = Math.max(1, Math.min(MAX_ZOOM, next(v.zoom)));
        const k = zoom / v.zoom;
        return fit({ zoom, x: at.x - (at.x - v.x) * k, y: at.y - (at.y - v.y) * k });
      }),
    [fit]
  );

  const show = useCallback(
    (next: number) => {
      if (next < 0 || next >= images.length) return;
      setIndex(next);
      setView(FITTED);
    },
    [images.length]
  );

  useEffect(() => {
    const returnFocus = document.activeElement as HTMLElement | null;
    setPageScrollLocked(true);
    dialog.current?.focus();
    return () => {
      setPageScrollLocked(false);
      returnFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(index);
      else if (e.key === "ArrowLeft") show(index - 1);
      else if (e.key === "ArrowRight") show(index + 1);
      else if (e.key === "+" || e.key === "=") zoomTo((z) => z * 1.4);
      else if (e.key === "-") zoomTo((z) => z / 1.4);
      else if (e.key === "Tab") {
        const buttons = [...dialog.current!.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
        const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
        e.preventDefault();
        buttons[(at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, onClose, show, zoomTo]);

  // Mouse wheel and trackpad pinch; added by hand because the page must not scroll or zoom instead
  useEffect(() => {
    const el = stage.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomTo((z) => z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), fromMiddle(e.clientX, e.clientY));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomTo]);

  const lift = (e: React.PointerEvent, cancelled: boolean) => {
    if (!pointers.current.delete(e.pointerId) || pointers.current.size) return;
    setMoving(false);
    const g = gesture.current;
    if (cancelled || g.pinched) return;
    const dx = e.clientX - g.startX;
    if (g.travelled < 10) {
      const now = Date.now();
      if (now - lastTap.current < 300) {
        const at = fromMiddle(e.clientX, e.clientY);
        zoomTo((z) => (z > 1 ? 1 : TAP_ZOOM), at);
        lastTap.current = 0;
      } else lastTap.current = now;
    } else if (view.zoom === 1 && Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - g.startY)) {
      show(index - Math.sign(dx));
    }
  };

  return createPortal(
    <div
      ref={dialog}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`${name}: full screen photo`}
      data-lenis-prevent
      className="fixed inset-0 z-[3000] bg-black/95 outline-none"
    >
      <div
        ref={stage}
        className={`absolute inset-0 touch-none select-none overflow-hidden ${view.zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          setMoving(true);
          if (pointers.current.size === 1) gesture.current = { startX: e.clientX, startY: e.clientY, travelled: 0, pinched: false };
          else gesture.current.pinched = true;
        }}
        onPointerMove={(e) => {
          const before = pointers.current.get(e.pointerId);
          if (!before) return;
          const now = { x: e.clientX, y: e.clientY };
          pointers.current.set(e.pointerId, now);
          const dx = now.x - before.x;
          const dy = now.y - before.y;
          gesture.current.travelled += Math.abs(dx) + Math.abs(dy);
          const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
          if (other) {
            const was = Math.hypot(before.x - other.x, before.y - other.y);
            const is = Math.hypot(now.x - other.x, now.y - other.y);
            if (was > 0) zoomTo((z) => z * (is / was), fromMiddle((now.x + other.x) / 2, (now.y + other.y) / 2));
          } else {
            setView((v) => (v.zoom > 1 ? fit({ ...v, x: v.x + dx, y: v.y + dy }) : v));
          }
        }}
        onPointerUp={(e) => lift(e, false)}
        onPointerCancel={(e) => lift(e, true)}
      >
        <div
          className={`relative h-full w-full ${moving ? "" : "transition-transform duration-200 motion-reduce:transition-none"}`}
          style={{ transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.zoom})` }}
        >
          <Image
            key={images[index]}
            src={images[index]}
            alt={name}
            fill
            // Asked for larger than the screen, so zooming in stays sharp
            sizes="250vw"
            loading="eager"
            draggable={false}
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalHeight) ratio.current = img.naturalWidth / img.naturalHeight;
            }}
            className="object-contain"
          />
        </div>
      </div>

      {images.length > 1 && (
        <>
          <span className="pointer-events-none absolute left-4 top-6 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white">
            {index + 1} / {images.length}
          </span>
          <button type="button" aria-label="Previous photo" disabled={index === 0} onClick={() => show(index - 1)} className={`${BUTTON} absolute left-3 top-1/2 -translate-y-1/2`}>
            <ChevronLeft aria-hidden className="h-5 w-5" />
          </button>
          <button type="button" aria-label="Next photo" disabled={index === images.length - 1} onClick={() => show(index + 1)} className={`${BUTTON} absolute right-3 top-1/2 -translate-y-1/2`}>
            <ChevronRight aria-hidden className="h-5 w-5" />
          </button>
        </>
      )}

      <button type="button" aria-label="Close" onClick={() => onClose(index)} className={`${BUTTON} absolute right-3 top-3`}>
        <X aria-hidden className="h-5 w-5" />
      </button>

      <div className="absolute inset-x-0 bottom-5 flex items-center justify-center gap-3 pb-[env(safe-area-inset-bottom)]">
        <button type="button" aria-label="Zoom out" disabled={view.zoom <= 1} onClick={() => zoomTo((z) => z / 1.6)} className={BUTTON}>
          <ZoomOut aria-hidden className="h-5 w-5" />
        </button>
        <span className="w-14 text-center text-xs font-medium text-white" aria-live="polite">
          {Math.round(view.zoom * 100)}%
        </span>
        <button type="button" aria-label="Zoom in" disabled={view.zoom >= MAX_ZOOM} onClick={() => zoomTo((z) => z * 1.6)} className={BUTTON}>
          <ZoomIn aria-hidden className="h-5 w-5" />
        </button>
      </div>
    </div>,
    document.body
  );
}
