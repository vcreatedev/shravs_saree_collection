"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartLine } from "@/types";
import type { SearchItem } from "@/app/api/search/route";

type CartState = {
  items: CartLine[];
  isOpen: boolean;
  open: () => void;
  close: () => void;
  addItem: (item: CartLine) => void;
  removeItem: (line: CartLine) => void;
  updateQuantity: (line: CartLine, quantity: number) => void;
  clear: () => void;
};

function sameLine(a: CartLine, b: CartLine) {
  return a.productId === b.productId && a.color === b.color && a.size === b.size && a.variantKey === b.variantKey;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),
      addItem: (item) => {
        const existing = get().items.find((i) => sameLine(i, item));
        if (existing) {
          set({
            items: get().items.map((i) =>
              sameLine(i, item)
                ? { ...i, quantity: Math.min(i.quantity + item.quantity, i.stock) }
                : i
            ),
          });
        } else {
          set({ items: [...get().items, item] });
        }
        set({ isOpen: true });
      },
      removeItem: (line) => {
        set({ items: get().items.filter((i) => !sameLine(i, line)) });
      },
      updateQuantity: (line, quantity) => {
        set({
          items: get()
            .items.map((i) =>
              sameLine(i, line)
                ? { ...i, quantity: Math.max(1, Math.min(quantity, i.stock)) }
                : i
            )
            .filter((i) => i.quantity > 0),
        });
      },
      clear: () => set({ items: [] }),
    }),
    // Only the bag's pieces are kept: a saved "drawer open" would pop the drawer open on every later visit.
    {
      name: "shravs-cart",
      partialize: (state) => ({ items: state.items }),
      // Older saves also hold isOpen: read back only the pieces.
      merge: (saved, current) => ({ ...current, items: (saved as { items?: CartState["items"] } | undefined)?.items ?? current.items }),
    }
  )
);

/** Brings the bag's saved prices up to date, so a piece added before a price change doesn't show its old price
 * (the server always charges the current one). Uses the site search's product index: cached, refreshed on Publish. */
export async function refreshCartPrices(): Promise<void> {
  if (useCartStore.getState().items.length === 0) return;
  const data: { items?: SearchItem[] } | null = await fetch("/api/search")
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null);
  if (!data?.items) return;
  const products = new Map(data.items.map((p) => [p.slug, p]));
  const priceNow = (i: CartLine) => {
    const product = products.get(i.slug);
    // The line's colour, found as checkout finds it (lib/orders pieceFor)
    const colour = product?.colours?.find((c) => (i.variantKey ? c.key === i.variantKey : c.name === i.color) && (!c.size || c.size === i.size));
    return colour?.price ?? product?.price ?? i.price;
  };
  const { items } = useCartStore.getState();
  if (items.some((i) => priceNow(i) !== i.price)) {
    useCartStore.setState({ items: items.map((i) => ({ ...i, price: priceNow(i) })) });
  }
}

export function cartSubtotal(items: CartLine[]): number {
  return items.reduce((sum, i) => sum + i.price * i.quantity, 0);
}

export function cartCount(items: CartLine[]): number {
  return items.reduce((sum, i) => sum + i.quantity, 0);
}
