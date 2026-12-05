const COLOR_SWATCHES: Record<string, string> = {
  black: "#17140f",
  white: "#ffffff",
  red: "#dc2626",
  maroon: "#7f1d1d",
  wine: "#722f37",
  purple: "#7e22ce",
  violet: "#5b21b6",
  pink: "#ec4899",
  gold: "#b8862e",
  green: "#16a34a",
  blue: "#2563eb",
  navy: "#1e3a5f",
  beige: "#e8dcc8",
  cream: "#f5f0e1",
  yellow: "#eab308",
  orange: "#ea580c",
  grey: "#9ca3af",
  gray: "#9ca3af",
  silver: "#c0c0c0",
  charcoal: "#36454f",
  olive: "#6b7d3d",
  teal: "#0f766e",
  indigo: "#4338ca",
  rust: "#b7410e",
  mustard: "#d4a017",
  coral: "#ff6f61",
  peach: "#ffcba4",
  mint: "#a8e6cf",
  sand: "#c2b280",
  brown: "#7b4a2f",
  tan: "#d2b48c",
};

const FALLBACK_SWATCH = "#d4d4d8";

export type ShopColour = { id: string; name: string; /** CSS background for its swatch */ bg: string };

/** The shop's colours, as on Mayuri: the product form's Colour dropdown, the shop's Colour filter and the
 *  homepage's Find your colour. A product is in a colour when its Colour or one of its options names it. */
export const SHOP_COLOURS: ShopColour[] = (
  [
    ["Red", "#c8102e"], ["Maroon", "#7f1d1d"], ["Wine", "#722f37"], ["Pink", "#e75480"], ["Rose", "#d9738a"],
    ["Peach", "#f4b183"], ["Orange", "#ea580c"], ["Mustard", "#d4a017"], ["Yellow", "#eab308"], ["Green", "#16a34a"],
    ["Bottle Green", "#0b4f2c"], ["Mint", "#98d8b9"], ["Teal", "#0f766e"], ["Blue", "#2563eb"], ["Navy", "#1e3a5f"],
    ["Sky Blue", "#7cc0ea"], ["Purple", "#7e22ce"], ["Violet", "#5b21b6"], ["Lavender", "#b57edc"], ["Black", "#17140f"],
    ["White", "#ffffff"], ["Off White", "#f6f1e4"], ["Cream", "#f2e6c9"], ["Beige", "#e2d3b5"], ["Gold", "#b8862e"],
    ["Silver", "#c0c0c0"], ["Grey", "#9ca3af"], ["Brown", "#7b4a2f"],
    ["Multicolour", "conic-gradient(#c8102e, #eab308, #16a34a, #2563eb, #7e22ce, #c8102e)"],
  ] as const
).map(([name, bg]) => ({ id: name.toLowerCase().replace(/\s+/g, "-"), name, bg }));

/** A shop colour's own shade as #RRGGBB, or "" for one without (Multicolour) or a name not in the list */
export function shadeOf(name: string): string {
  const bg = SHOP_COLOURS.find((c) => c.name === name)?.bg ?? "";
  return bg.startsWith("#") ? bg.toUpperCase() : "";
}

/** The shop colours a product comes in: its title, Colour and options' names, matched by whole words
 *  ("Maroon Silk Saree" is Maroon, "Rose Print" is Rose, "Off White" is also White). */
export function coloursOf(product: { name: string; color: string | null; variants: { name: string }[] }): string[] {
  const names = [product.name, product.color, ...product.variants.map((v) => v.name)].filter(Boolean).join(" | ").toLowerCase();
  return SHOP_COLOURS.filter((c) => new RegExp(`\\b${c.name.toLowerCase()}\\b`).test(names)).map((c) => c.id);
}

const COLOUR_WORDS = new RegExp(`\\b(${SHOP_COLOURS.map((c) => c.name).sort((a, b) => b.length - a.length).join("|")})\\b`, "gi");

/** A title without its colour words ("Maroon Silk Saree" is "silk saree"): pieces in one collection with
 *  the same key are one design in several colours (the product page's colour swatches, as on Mayuri).
 *  shortcut: matched by title, so name each colour of a design alike; add a design field if titles drift apart. */
export function designKey(name: string): string {
  return name.replace(COLOUR_WORDS, " ").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Best-effort hex for a free-text color name; falls back to a neutral grey (e.g. for print/pattern names). */
export function getSwatchColor(name: string): string {
  const key = name.trim().toLowerCase();
  if (COLOR_SWATCHES[key]) return COLOR_SWATCHES[key];
  // Fall back to letting the browser try the raw name as a CSS color keyword
  // (covers names we haven't curated, like "Teal" variants); if invalid, the
  // caller's inline style will just be ignored by the browser -- acceptable,
  // but we still hand back something so the swatch isn't literally empty.
  return key.replace(/\s+/g, "") || FALLBACK_SWATCH;
}

export function isLightSwatch(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.85;
}
