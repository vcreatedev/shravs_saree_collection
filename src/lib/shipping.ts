/** The delivery charge, for the bag, the checkout page and the order the server saves alike: free
 * from `freeItems` pieces in one order (any pieces, two of the same too), else the flat fee.
 * Both numbers are set in the Studio: Storefront Settings → Shipping & Delivery. */
export function shippingFor(pieces: number, { shippingFee, freeShippingItems }: { shippingFee: number; freeShippingItems: number }): number {
  return pieces >= freeShippingItems ? 0 : shippingFee;
}
