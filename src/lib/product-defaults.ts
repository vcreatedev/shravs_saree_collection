/* Starting text for a new product's details, by collection. A collection's own "New product
   defaults" in the Studio (category schema) take precedence over these. Fabric is left to the
   editor: it differs piece to piece and must never be guessed. */

export const PRODUCT_DEFAULT_FIELDS = [
  "fabric",
  "craft",
  "blousePiece",
  "length",
  "washCare",
  "occasion",
  "description",
] as const;
export type ProductDefaultField = (typeof PRODUCT_DEFAULT_FIELDS)[number];
type Defaults = Partial<Record<ProductDefaultField, string>>;

const SAREE: Defaults = {
  blousePiece: "Unstitched blouse piece included",
  length: "5.5 m saree + 0.8 m blouse piece",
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
    length: "Ready to wear",
    washCare: "Dry clean recommended",
    occasion: "Festive days, weddings and parties",
    description: "A flowing ready-to-wear outfit made for celebrations, with a flattering fall and fit.",
  },
  dresses: {
    length: "Ready to wear",
    washCare: "Gentle hand wash or dry clean",
    occasion: "Festive and everyday wear",
    description: "A ready-to-wear dress with an easy, flattering fit, finished with care for comfort through the day.",
  },
  frocks: {
    length: "Ready to wear",
    washCare: "Gentle hand wash in cold water",
    occasion: "Parties, festivals and everyday wear",
    description: "A comfortable, pretty frock made for twirling through special days and everyday play.",
  },
  nightwear: {
    length: "Ready to wear",
    washCare: "Machine wash cold on a gentle cycle",
    occasion: "Comfortable night and lounge wear",
    description: "Soft, breathable nightwear made for easy comfort, night after night.",
  },
  "readymade-blouses": {
    length: "Ready-to-wear blouse",
    washCare: "Gentle hand wash or dry clean",
    occasion: "Pairs with sarees for any occasion",
    description: "A ready-to-wear blouse, finished and ready to pair with your favourite sarees.",
  },
  shapewear: {
    length: "Ready to wear",
    washCare: "Hand wash in cold water",
    occasion: "Everyday wear under sarees and dresses",
    description: "Smooth, comfortable shapewear for a neat fit under sarees and dresses.",
  },
};

/* The details a new product in this collection starts with: the collection's own Studio defaults
   over the built-in ones; fields neither fills are left out */
export function productDefaultsFor(category?: { slug?: string; defaults?: Defaults } | null): Defaults {
  const own = category?.defaults ?? {};
  const builtIn = BY_COLLECTION[category?.slug ?? ""] ?? {};
  const out: Defaults = {};
  for (const field of PRODUCT_DEFAULT_FIELDS) {
    const value = own[field] || builtIn[field];
    if (value) out[field] = value;
  }
  return out;
}
