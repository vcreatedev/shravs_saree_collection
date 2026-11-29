/* The order of things in the shop, set by dragging in the Studio (studio/OrderedListPane), as on Mayuri.
 *
 * Products: a product's place is its "orderRank" once it has been dragged; until then it is placed by
 * when it was added, newest first. So a new product starts at the very top, and no product needs a
 * number before anyone drags it. The shop's Featured order (lib/catalog, collection-view) goes by the
 * same key. Collections: by their Display Order number (orderRank).
 *
 * Dragging gives the moved item a number between its new neighbours, so only that item changes. */

const EPOCH = Date.parse("2000-01-01T00:00:00Z");

/** GROQ for a product's place (keep in step with productKey) */
export const PRODUCT_ORDER = `coalesce(orderRank, -(dateTime(_createdAt) - dateTime("2000-01-01T00:00:00Z")))`;

/** A product's place: its dragged rank, or minus the seconds since 2000 it was added (newest smallest) */
export function productKey(orderRank: number | null | undefined, added: string | undefined): number {
  if (typeof orderRank === "number") return orderRank;
  const t = added ? Date.parse(added) : NaN;
  return Number.isFinite(t) ? -(t - EPOCH) / 1000 : 0;
}

/** The rank for the item moved from index `from` to index `to` of a list (keys in display order):
 *  between its new neighbours, one less than the first or one more than the last. */
export function rankForMove(keys: number[], from: number, to: number): number {
  const rest = keys.filter((_, i) => i !== from);
  const before = rest[to - 1];
  const after = rest[to];
  if (before === undefined && after === undefined) return keys[from] ?? 0;
  if (before === undefined) return after - 1;
  if (after === undefined) return before + 1;
  return (before + after) / 2;
}
