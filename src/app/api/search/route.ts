import { NextResponse } from "next/server";
import { getProducts } from "@/lib/catalog";

/* The site search's product index: every product with just what the overlay shows and searches. The
   overlay (components/search-overlay.tsx) loads it once and filters as the shopper types, so typing
   costs no Sanity requests. Cached, and refreshed with the rest of the content on Publish. */
export const revalidate = 300;

export type SearchItem = {
  slug: string;
  name: string;
  price: number;
  priceFrom: boolean;
  /** Only when a colour has its own price, for the bag's saved prices (store/cart-store) */
  colours?: { key: string; name: string; size?: string | null; price: number }[];
  compareAtPrice: number | null;
  image: string | null;
  soldOut: boolean;
  category: string;
  /** Everything a search matches: name, code, collection, colour, details, description */
  text: string;
};

export async function GET() {
  const products = await getProducts({});
  const items: SearchItem[] = products.map((p) => ({
    slug: p.slug,
    name: p.name,
    price: p.price,
    priceFrom: p.priceFrom,
    colours: p.variants.some((v) => v.price !== p.price)
      ? p.variants.map(({ key, name, size, price }) => ({ key, name, size, price }))
      : undefined,
    compareAtPrice: p.compareAtPrice,
    image: p.images[0] ?? null,
    soldOut: p.stock === 0,
    category: p.category?.name ?? "",
    text: [p.name, p.code, p.category?.name, p.color, ...p.details.map((d) => d.value), p.description].filter(Boolean).join(" "),
  }));
  return NextResponse.json({ items });
}
