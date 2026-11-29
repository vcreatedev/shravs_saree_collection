import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";

/* Drag to reorder a list, with a mouse, a finger or the keyboard (as on Mayuri).
 *   const sort = useDragSort(onMove, enabled)
 *   <div ref={sort.container}>
 *     {items.map((item, i) => <div key={item.id} data-drag-row style={sort.rowStyle(i)}>
 *       <span {...sort.handleProps(i, items.length)}>⋮⋮</span> …</div>)}
 * Press on the handle and drag; the other rows slide aside to show where it will go, and letting go
 * calls onMove(from, to). On the handle, ↑ and ↓ move the row one place. Near the top or bottom of the
 * scrolling pane it scrolls along. Only transforms move (smooth, no layout work while dragging). */

interface Drag {
  from: number;
  to: number;
  /** How far the row has moved, in the list's own coordinates (scrolling included) */
  dy: number;
  /** One row's height including the gap: how far the others slide */
  step: number;
}

function scrollParent(el: HTMLElement | null): HTMLElement {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p);
    if ((overflowY === "auto" || overflowY === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return (document.scrollingElement as HTMLElement) ?? document.documentElement;
}

export function useDragSort(onMove: (from: number, to: number) => void, enabled = true) {
  const container = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const stop = useRef<() => void>(() => undefined);
  useEffect(() => () => stop.current(), []);

  const start = (index: number, e: ReactPointerEvent<HTMLElement>) => {
    if (!enabled || e.button !== 0 || !container.current) return;
    e.preventDefault();
    const rows = [...container.current.querySelectorAll<HTMLElement>("[data-drag-row]")];
    if (rows.length < 2 || !rows[index]) return;
    const scroller = scrollParent(container.current);
    const top0 = scroller.scrollTop;
    // Row centres and the start point, in the list's coordinates (so scrolling does not upset them)
    const boxes = rows.map((r) => r.getBoundingClientRect());
    const centres = boxes.map((b) => b.top + top0 + b.height / 2);
    const step = index + 1 < boxes.length ? boxes[index + 1].top - boxes[index].top : boxes[index].top - boxes[index - 1].top;
    const startY = e.clientY + top0;
    let pointerY = e.clientY;
    let to = index;
    let frame = 0;

    // Where the row would land now: how many other rows' centres are above the dragged row's centre
    const place = () => {
      const dy = pointerY + scroller.scrollTop - startY;
      const centre = centres[index] + dy;
      to = centres.filter((c, i) => i !== index && c < centre).length;
      return dy;
    };
    // Once per frame: scroll along near the edges of the pane, and draw
    const update = () => {
      frame = 0;
      const edge = scroller === document.scrollingElement ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect();
      const nearEdge = pointerY < edge.top + 48 || pointerY > edge.bottom - 48;
      if (pointerY < edge.top + 48) scroller.scrollTop -= 10;
      else if (pointerY > edge.bottom - 48) scroller.scrollTop += 10;
      const dy = place();
      setDrag({ from: index, to, dy, step });
      if (nearEdge) frame = requestAnimationFrame(update);
    };
    const move = (ev: PointerEvent) => {
      pointerY = ev.clientY;
      place();
      if (!frame) frame = requestAnimationFrame(update);
    };
    const end = (commit: boolean) => {
      place();
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      stop.current = () => undefined;
      setDrag(null);
      if (commit && to !== index) onMove(index, to);
    };
    const up = () => end(true);
    const cancel = () => end(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    stop.current = () => end(false);
    setDrag({ from: index, to: index, dy: 0, step });
  };

  const handleProps = (index: number, count: number) => ({
    role: "button",
    tabIndex: enabled ? 0 : -1,
    "aria-label": "Drag to change the order, or use the arrow keys",
    title: enabled ? "Drag to change the order (or focus it and press ↑ / ↓)" : "Clear the search to change the order",
    "aria-disabled": !enabled,
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => start(index, e),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (!enabled) return;
      if (e.key === "ArrowUp" && index > 0) {
        e.preventDefault();
        onMove(index, index - 1);
      }
      if (e.key === "ArrowDown" && index < count - 1) {
        e.preventDefault();
        onMove(index, index + 1);
      }
    },
    style: { cursor: enabled ? (drag ? "grabbing" : "grab") : "not-allowed", touchAction: "none", userSelect: "none", opacity: enabled ? 1 : 0.35 } as CSSProperties,
  });

  /** Transforms for a row while a drag is on: the dragged row follows the pointer, the others slide aside */
  const rowStyle = (index: number): CSSProperties => {
    if (!drag) return {};
    if (index === drag.from)
      return { transform: `translateY(${drag.dy}px)`, position: "relative", zIndex: 3, boxShadow: "0 8px 24px rgba(58, 8, 12, 0.18)" };
    const shift =
      drag.from < drag.to && index > drag.from && index <= drag.to ? -drag.step : drag.from > drag.to && index >= drag.to && index < drag.from ? drag.step : 0;
    return { transform: shift ? `translateY(${shift}px)` : undefined, transition: "transform 150ms ease" };
  };

  return { container, handleProps, rowStyle, dragging: drag !== null };
}
