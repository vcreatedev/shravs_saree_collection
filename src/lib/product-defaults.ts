
/* Starting text for a new product's details, by collection; a collection not listed (a new one)
   starts empty and the product form's dropdowns fill it. Fabric is left to the editor: it differs
   piece to piece and must never be guessed. */

export const PRODUCT_DEFAULT_FIELDS = ["fabric", "craft", "blousePiece", "washCare", "occasion", "description"] as const;
export type ProductDefaultField = (typeof PRODUCT_DEFAULT_FIELDS)[number];
type Defaults = Partial<Record<ProductDefaultField, string>>;

const SAREE: Defaults = {
  blousePiece: "Unstitched blouse piece included",
  occasion: "Festive days, weddings and celebrations",
};

const BY_COLLECTION: Record<string, Defaults> = {
  sarees: {
    ...SAREE,
    washCare: "Dry clean or gentle hand wash",
    description:
      "A graceful saree chosen for its colour, fall and finish, with an unstitched blouse piece ready to be tailored to your fit.",
  },
  "silk-sarees": {
    ...SAREE,
    washCare: "Dry clean only",
    description: "A silk saree with a rich drape and sheen, with an unstitched blouse piece ready to be tailored to your fit.",
  },
  "printed-sarees": {
    ...SAREE,
    washCare: "Gentle hand wash in cold water",
    occasion: "Everyday, office and casual outings",
    description: "An easy, lightweight printed saree for everyday elegance, with an unstitched blouse piece.",
  },
  "anarkali-gowns": {
    washCare: "Dry clean recommended",
    occasion: "Festive days, weddings and parties",
    description: "A flowing ready-to-wear outfit made for celebrations, with a flattering fall and fit.",
  },
  dresses: {
    washCare: "Gentle hand wash or dry clean",
    occasion: "Festive and everyday wear",
    description: "A ready-to-wear dress with an easy, flattering fit, finished with care for comfort through the day.",
  },
  frocks: {
    washCare: "Gentle hand wash in cold water",
    occasion: "Parties, festivals and everyday wear",
    description: "A comfortable, pretty frock made for twirling through special days and everyday play.",
  },
  nightwear: {
    washCare: "Machine wash cold on a gentle cycle",
    occasion: "Comfortable night and lounge wear",
    description: "Soft, breathable nightwear made for easy comfort, night after night.",
  },
  "readymade-blouses": {
    washCare: "Gentle hand wash or dry clean",
    occasion: "Pairs with sarees for any occasion",
    description: "A ready-to-wear blouse, finished and ready to pair with your favourite sarees.",
  },
  shapewear: {
    washCare: "Hand wash in cold water",
    occasion: "Everyday wear under sarees and dresses",
    description: "Smooth, comfortable shapewear for a neat fit under sarees and dresses.",
  },
};

/** The details a new product in this collection starts with */
export function productDefaultsFor(category?: { slug?: string } | null): Defaults {
  return { ...BY_COLLECTION[category?.slug ?? ""] };
}

/* ── Dropdown choices in the Studio (studio/ChoiceInput) ──
   The product form's dropdowns offer these, plus anything already used on another product; "+ Add new
   or edit" types one that isn't listed. */

const ADULT_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
const BLOUSE_SIZES = ["32", "34", "36", "38", "40", "42", "44"];
const KIDS_SIZES = ["1-2 Y", "2-3 Y", "3-4 Y", "4-5 Y", "5-6 Y", "6-7 Y", "7-8 Y", "8-9 Y", "9-10 Y", "10-12 Y"];
export const ALL_SIZES = [...ADULT_SIZES, "Free Size", ...BLOUSE_SIZES, ...KIDS_SIZES];
/** Each size once, smallest first, any not listed above last */
export const inSizeOrder = (sizes: string[]) => [...new Set([...ALL_SIZES, ...sizes])].filter((s) => sizes.includes(s));
/** The collection form's size chips, in rows */
export const SIZE_GROUPS: [string, string[]][] = [
  ["Clothing", [...ADULT_SIZES, "Free Size"]],
  ["Blouse", BLOUSE_SIZES],
  ["Kids", KIDS_SIZES],
];

/** The sizes each ready-to-wear collection comes in; sarees have none. Written into those collections
 *  once; from then on each collection's own Sizes ticks (category schema) are what counts. */
export const COLLECTION_SIZES: Record<string, string[]> = {
  "anarkali-gowns": ["S", "M", "L", "XL", "XXL"],
  dresses: ["S", "M", "L", "XL", "XXL"],
  frocks: KIDS_SIZES,
  nightwear: ["M", "L", "XL", "XXL"],
  "readymade-blouses": BLOUSE_SIZES,
  shapewear: ["S", "M", "L", "XL", "XXL"],
};

const usedIn = (field: ProductDefaultField) =>
  [...new Set(Object.values(BY_COLLECTION).flatMap((d) => (d[field] ? [d[field]] : [])))];

export const CHOICES = {
  fabric: [
    "Pure Silk", "Soft Silk", "Art Silk", "Kanjivaram Silk", "Banarasi Silk", "Mysore Silk", "Tussar Silk",
    "Organza", "Georgette", "Chiffon", "Crepe", "Satin", "Net", "Velvet", "Chanderi", "Cotton", "Linen", "Rayon",
  ],
  craft: [
    "Zari Border", "Zari Weave", "Embroidered", "Hand Embroidery", "Sequin Work", "Stone Work", "Mirror Work",
    "Thread Work", "Lace Border", "Printed", "Digital Print", "Block Print", "Plain",
  ],
  blousePiece: ["Unstitched blouse piece included", "Stitched blouse included", "Running blouse piece", "No blouse piece"],
  washCare: [...new Set([...usedIn("washCare"), "Dry clean only", "Hand wash in cold water"])],
  occasion: [...new Set([...usedIn("occasion"), "Wedding guest", "Party wear", "Office wear"])],
  size: ALL_SIZES,
};

/** Ready-made product descriptions (the product form's "Start from a ready description"): each
 *  collection's usual one, and a few more */
export const DESCRIPTIONS = [
  ...usedIn("description"),
  "A handpicked saree with a graceful drape and a rich border, finished with care and ready for every celebration.",
  "Elegant and easy to carry, this piece pairs comfort with a touch of festive charm.",
  "Woven with a delicate zari border and a soft fall, made to be treasured for years.",
];
