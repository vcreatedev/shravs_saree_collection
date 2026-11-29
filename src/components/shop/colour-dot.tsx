import type { ShopColour } from "@/lib/color-swatches";

/** A colour swatch, as Mayuri's stone chips: a round dot of the colour, ringed and a touch larger when
 *  chosen. Put it inside a button with the class "group" for the hover lift. */
export function ColourDot({ colour, active, size = 28 }: { colour: ShopColour; active?: boolean; size?: number }) {
  return (
    <span
      aria-hidden
      className={`block rounded-full transition-transform duration-300 ease-out ${active ? "scale-110" : "group-hover:scale-105"}`}
      style={{
        width: size,
        height: size,
        background: colour.bg,
        boxShadow: active ? "0 0 0 2px var(--color-cream), 0 0 0 3.5px var(--color-ink)" : "inset 0 0 0 1px rgb(0 0 0 / 0.14)",
      }}
    />
  );
}
