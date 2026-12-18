/* How many pieces of a product are left, as the shop counts them (lib/catalog toProduct): by its sizes when it
   has them, else by its colours, each by its own sizes when it has them. */

type Counted = { stockQuantity?: number; sizes?: { stockQuantity?: number }[] };

export const stockOf = (colour: Counted): number =>
  colour.sizes?.length ? colour.sizes.reduce((sum, s) => sum + stockOf(s), 0) : Math.max(0, colour.stockQuantity ?? 0);

/** A size as it is saved, in a product or a colour. Its name is its key, so a size taken away and written again
 *  stays the same one to shoppers' bags and unpaid orders. */
export const sizeEntry = (size: string, stockQuantity: number) => ({
  _type: "sizeOption",
  _key: size.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  size,
  stockQuantity,
});

/** The same for a product, in GROQ */
export const PIECES = `select(
  count(sizes) > 0 => math::sum(sizes[].stockQuantity),
  count(variants) > 0 => math::sum(variants[].sizes[].stockQuantity) + math::sum(variants[!defined(sizes[0])].stockQuantity),
  coalesce(stockQuantity, 0)
)`;
