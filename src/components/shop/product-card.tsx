"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ShoppingBag, Heart } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { SHOP_COLOURS, coloursOf } from "@/lib/color-swatches";
import { ColourDot } from "./colour-dot";
import { usePriceText, useText } from "@/components/site-settings";
import { fillText } from "@/lib/site-text";
import type { Product } from "@/types";
import { useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import toast from "react-hot-toast";

/** The homepage row a card sits in: "new" pins a "NEW" tag to the photo's
 * top-left corner; "bestseller" adds no tag, only the row's tighter text. */
export type CardBadge = { type: "new" } | { type: "bestseller" };

/** The homepage collection a product was opened from. It rides along in the
 * product link (?from=...) so the product page's Similar Products can show
 * more from that same collection. */
export type ProductCollection = "new" | "bestsellers";
export const COLLECTION_PARAM = "from";

export function productHref(slug: string, from?: ProductCollection | null) {
  return from ? `/product/${slug}?${COLLECTION_PARAM}=${from}` : `/product/${slug}`;
}

/** The most colour dots a card shows before "+N" */
const MAX_DOTS = 4;

const BADGE_CLASS = "absolute left-3 top-3 z-10 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold";

/** A card's quick "add to bag" button: adds one of the product (in its first
 * colour and photo) without leaving the page, ignoring repeat taps for a moment. The
 * button sits inside the card's link, so the click stops there - except for a product
 * in sizes, or at prices that differ by colour, where it goes on to the product page to choose. */
export function useQuickAdd(product: Product, image: string) {
  const t = useText();
  const addItem = useCartStore((s) => s.addItem);
  const openCart = useCartStore((s) => s.open);
  const [busy, setBusy] = useState(false);

  const inSizes = product.sizes.length > 0 || product.variants.some((v) => v.size);
  const choose = inSizes ? "Choose a size" : product.priceFrom ? "Choose a color" : null;

  function quickAdd(e: React.MouseEvent) {
    if (choose) return;
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    // The colour the product page starts on: checkout counts stock by colour
    const variant = product.variants.find((v) => v.stock > 0) ?? product.variants[0];
    addItem({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      image: variant?.images[0] || image,
      price: variant?.price ?? product.price,
      quantity: 1,
      color: variant?.name,
      variantKey: variant?.key,
      stock: variant ? Math.min(product.stock, variant.stock) : product.stock,
    });
    openCart();
    toast.success(fillText(t("msg.addedToBag"), { name: product.name }));
    setTimeout(() => setBusy(false), 600);
  }

  return { busy, quickAdd, label: choose ?? "Quick add to bag" };
}

/** `from` is the collection the card is shown in, carried into its link;
 * without it, a badge implies one ("new" - new, "bestseller" - best sellers). */
export function ProductCard({
  product,
  badge,
  from,
}: {
  product: Product;
  badge?: CardBadge;
  from?: ProductCollection | null;
}) {
  const t = useText();
  const priceText = usePriceText();
  const images = product.images;
  const hoverImage = images[1];
  const { busy, quickAdd, label } = useQuickAdd(product, images[0] ?? "");
  const compareAt =
    product.compareAtPrice && product.compareAtPrice > product.price ? product.compareAtPrice : null;
  const discount = compareAt ? Math.round(100 - (product.price / compareAt) * 100) : null;
  const compact = badge?.type === "bestseller";
  // A card saved to the wishlist before swatches existed falls back to its own colours
  const ids = product.swatches ?? coloursOf(product);
  const colours = ids.flatMap((id) => SHOP_COLOURS.find((c) => c.id === id) ?? []);
  const isWished = useWishlistStore((s) => s.hasItem(product.id));
  const toggleWishlist = useWishlistStore((s) => s.toggleItem);

  function handleHeart(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const added = toggleWishlist(product);
    if (added) {
      toast.success(t("msg.saved"));
    } else {
      toast(t("msg.removedWishlist"), { icon: "🤍" });
    }
  }

  return (
    <div className="group relative h-full overflow-hidden rounded-lg border border-line bg-paper shadow-sm hover:shadow-md">
      <Link
        href={productHref(product.slug, from ?? (badge ? (badge.type === "new" ? "new" : "bestsellers") : null))}
        className="flex h-full flex-col"
      >
        <div className="relative aspect-[4/5] w-full overflow-hidden bg-surface">
          {images[0] && (
            <Image
              src={images[0]}
              alt={product.name}
              fill
              sizes="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw"
              className={`object-cover object-center transition-opacity duration-500 ${hoverImage ? "group-hover:opacity-0" : ""}`}
            />
          )}
          {hoverImage && (
            <Image
              src={hoverImage}
              alt={`${product.name} alternate view`}
              fill
              sizes="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw"
              className="object-cover object-center opacity-0 transition-opacity duration-500 group-hover:opacity-100"
            />
          )}

          {product.stock === 0 ? (
            <span className={`${BADGE_CLASS} bg-ink/80 text-cream`}>{t("shop.soldOut")}</span>
          ) : badge?.type === "new" ? (
            <span className={`${BADGE_CLASS} bg-signal text-band-fg`}>{t("shop.newBadge")}</span>
          ) : null}

          {discount && (
            <span className="absolute bottom-2.5 left-2.5 z-10 rounded-full bg-paper/90 px-2 py-0.5 text-[11px] font-semibold text-ink shadow-sm">
              {discount}% OFF
            </span>
          )}

          <div className="absolute right-2.5 top-2.5 z-10 flex flex-col gap-1.5">
            <button
              onClick={handleHeart}
              aria-label={isWished ? "Remove from wishlist" : "Save to wishlist"}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-paper/90 text-ink-soft shadow-sm transition-colors hover:text-signal tap-highlight-none"
            >
              <Heart className={`h-4 w-4 ${isWished ? "fill-signal text-signal" : ""}`} />
            </button>
            <button
              onClick={quickAdd}
              disabled={product.stock === 0 || busy}
              aria-label={label}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-paper/90 text-ink-soft shadow-sm transition-colors hover:text-signal disabled:pointer-events-none disabled:opacity-0 tap-highlight-none"
            >
              <ShoppingBag className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className={compact ? "p-2 md:p-3" : "p-3 md:p-4"}>
          {/* Name, price and colours each keep their room, so cards side by side line up */}
          <h3 className={`line-clamp-2 min-h-[2lh] font-medium ${compact ? "text-xs leading-snug md:text-sm" : "text-sm leading-snug"} mb-1`}>
            {product.name}
          </h3>
          <div className="flex h-6 items-center gap-1.5 overflow-hidden whitespace-nowrap">
            <span className={`font-semibold ${compact ? "text-sm" : ""}`}>{priceText(product)}</span>
            {compareAt && (
              <>
                <span className="text-[10px] text-ink-soft line-through">{formatPrice(compareAt)}</span>
              </>
            )}
          </div>
          <div className="mt-1.5 flex h-[18px] items-center gap-1.5">
            {colours.length > 0 && <span className="sr-only">Colours: {colours.map((c) => c.name).join(", ")}</span>}
            {colours.slice(0, MAX_DOTS).map((c) => (
              <span key={c.id} title={c.name} className="rounded-full p-0.5 ring-1 ring-ink/20">
                <ColourDot colour={c} size={compact ? 12 : 14} />
              </span>
            ))}
            {colours.length > MAX_DOTS && (
              <span aria-hidden className="text-xs text-ink-soft">
                {colours.length - MAX_DOTS}+
              </span>
            )}
          </div>
        </div>
      </Link>
    </div>
  );
}
