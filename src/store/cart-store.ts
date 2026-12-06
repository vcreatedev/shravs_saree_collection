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
  removeItem: (productId: string, color?: string, size?: string) => void;
  updateQuantity: (productId: string, quantity: number, color?: string, size?: string) => void;
  clear: () => void;
};

function sameLine(a: CartLine, productId: string, color?: string, size?: string) {
  return a.productId === productId && a.color === color && a.size === size;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),
      addItem: (item) => {
        const existing = get().items.find((i) => sameLine(i, item.productId, item.color, item.size));
        if (existing) {
          set({
            items: get().items.map((i) =>
              sameLine(i, item.productId, item.color, item.size)
                ? { ...i, quantity: Math.min(i.quantity + item.quantity, i.stock) }
                : i
            ),
          });
        } else {
          set({ items: [...get().items, item] });
        }
        set({ isOpen: true });
      },
      removeItem: (productId, color, size) => {
        set({ items: get().items.filter((i) => !sameLine(i, productId, color, size)) });
      },
      updateQuantity: (productId, quantity, color, size) => {
        set({
          items: get()
            .items.map((i) =>
              sameLine(i, productId, color, size)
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
  const data: { items?: Pick<SearchItem, "slug" | "price">[] } | null = await fetch("/api/search")
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null);
  if (!data?.items) return;
  const prices = new Map(data.items.map((p) => [p.slug, p.price]));
  const { items } = useCartStore.getState();
  if (items.some((i) => prices.has(i.slug) && prices.get(i.slug) !== i.price)) {
    useCartStore.setState({ items: items.map((i) => ({ ...i, price: prices.get(i.slug) ?? i.price })) });
  }
}

export function cartSubtotal(items: CartLine[]): number {
  return items.reduce((sum, i) => sum + i.price * i.quantity, 0);
}

export function cartCount(items: CartLine[]): number {
  return items.reduce((sum, i) => sum + i.quantity, 0);
}
