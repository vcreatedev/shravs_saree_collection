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
    compareAtPrice: p.compareAtPrice,
    image: p.images[0] ?? null,
    soldOut: p.stock === 0,
    category: p.category?.name ?? "",
    text: [p.name, p.code, p.category?.name, p.color, ...p.details.map((d) => d.value), p.description].filter(Boolean).join(" "),
  }));
  return NextResponse.json({ items });
}
