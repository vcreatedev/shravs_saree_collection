/* Names for colours picked with a colour picker (Studio: a product colour's swatch colour). The
   words match the colour swatches (lib/color-swatches.ts). */

const NAMED: [string, string][] = [
  ["Red", "#C0392B"],
  ["Maroon", "#800020"],
  ["Wine", "#722F37"],
  ["Crimson", "#DC143C"],
  ["Pink", "#E91E63"],
  ["Rose Pink", "#E8A0B4"],
  ["Blush Pink", "#F4C2C2"],
  ["Magenta", "#C2185B"],
  ["Orange", "#F57C00"],
  ["Peach", "#FFCBA4"],
  ["Rust", "#B7410E"],
  ["Coral", "#FF7F50"],
  ["Yellow", "#FBC02D"],
  ["Mustard", "#D4A017"],
  ["Lemon Yellow", "#FFF44F"],
  ["Green", "#2E7D32"],
  ["Olive Green", "#808000"],
  ["Mint Green", "#98D7C2"],
  ["Emerald Green", "#046307"],
  ["Bottle Green", "#006A4E"],
  ["Sage Green", "#9CAF88"],
  ["Lime Green", "#9ACD32"],
  ["Pistachio Green", "#93C572"],
  ["Blue", "#1E63B5"],
  ["Navy Blue", "#1B2A49"],
  ["Teal", "#008080"],
  ["Sky Blue", "#87CEEB"],
  ["Royal Blue", "#4169E1"],
  ["Purple", "#6A1B9A"],
  ["Lavender", "#B39DDB"],
  ["Lilac", "#C8A2C8"],
  ["Violet", "#8F00FF"],
  ["Mauve", "#B784A7"],
  ["Black", "#111111"],
  ["Grey", "#8E8E8E"],
  ["White", "#FAFAFA"],
  ["Ivory", "#FFFFF0"],
  ["Cream", "#F5EBD7"],
  ["Beige", "#D9C7A7"],
  ["Gold", "#C9A96A"],
  ["Silver", "#C0C0C0"],
  ["Brown", "#6D4C41"],
  ["Copper", "#B87333"],
];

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
