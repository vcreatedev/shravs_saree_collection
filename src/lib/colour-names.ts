import { SHOP_COLOURS } from "./color-swatches";

/* Names for colours picked with a colour picker (Studio: a product colour's swatch). They are the
   shop's own colours (lib/color-swatches.ts), so a picked shade is named as the shop lists it. */
const NAMED: [string, string][] = SHOP_COLOURS.filter((c) => c.bg.startsWith("#")).map((c) => [c.name, c.bg]);

const rgb = (hex: unknown): [number, number, number] | null => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/* The closest name to a #rrggbb colour (weighted for how eyes see colour), or '' */
export function colourName(hex: string): string {
  const c = rgb(hex);
  if (!c) return "";
  let best = "";
  let bestDistance = Infinity;
  for (const [name, value] of NAMED) {
    const [r, g, b] = rgb(value)!;
    const mean = (c[0] + r) / 2;
    const d = (2 + mean / 256) * (c[0] - r) ** 2 + 4 * (c[1] - g) ** 2 + (2 + (255 - mean) / 256) * (c[2] - b) ** 2;
    if (d < bestDistance) {
      bestDistance = d;
      best = name;
    }
  }
  return best;
}

/* Black or white, whichever reads better on top of `hex` */
export function textOn(hex: string): string {
  const c = rgb(hex);
  if (!c) return "#1F2A24";
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#1F2A24" : "#FFFFFF";
}

export const isHex = (value: unknown): boolean => Boolean(rgb(value));
