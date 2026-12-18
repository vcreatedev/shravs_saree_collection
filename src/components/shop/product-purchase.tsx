"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Truck, ShieldCheck, MessageCircle, Minus, Plus, Heart, CirclePlay } from "lucide-react";
import toast from "react-hot-toast";
import { useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import { formatPrice } from "@/lib/utils";
import { buildWhatsAppLink, productInquiryMessage } from "@/lib/whatsapp";
import { useSiteSettings, useText } from "@/components/site-settings";
import { fillText } from "@/lib/site-text";
import { APP_URL } from "@/lib/site-url";
import { DeliveryCheck } from "./delivery-check";
import { preconnectReels } from "./instagram-reels";
import { ColourDot } from "./colour-dot";
import { ProductGallery } from "./product-gallery";
import { SHOP_COLOURS, coloursOf, getSwatchColor, type ShopColour } from "@/lib/color-swatches";
import type { Reel } from "@/lib/reels";
import type { Product } from "@/types";

/** One colour of this design: its own piece, linked from the colour swatches */
export type ColourSibling = { slug: string; colour: ShopColour; soldOut: boolean };

/** `video`: the product's video link when it plays on the site; it then plays from a thumbnail after the photos,
 *  or first, as the main photo, when the product is set to show it first */
export function ProductPurchase({ product, family = [], video }: { product: Product; family?: ColourSibling[]; video?: Reel }) {
  const t = useText();
  const settings = useSiteSettings();
  const { variants, sizes } = product;
  const colours = SHOP_COLOURS.filter((c) => coloursOf(product).includes(c.id));

  const [variantKey, setVariantKey] = useState(variants.find((v) => v.stock > 0)?.key ?? variants[0]?.key);
  const variant = variants.find((v) => v.key === variantKey);
  const [sizeKey, setSizeKey] = useState(sizes.find((s) => s.stock > 0)?.key ?? sizes[0]?.key);
  const size = sizes.find((s) => s.key === sizeKey);
  // The chosen size: the colour's own when each colour is one dress in one size, else the one picked from the list
  const sizeName = variant?.size ?? size?.size;
  // Dresses told apart by photo, not by colour: each is in its own size, or a colour name is used twice
  const byPhoto = variants.some((v) => v.size) || new Set(variants.map((v) => v.name)).size < variants.length;
  const [quantity, setQuantity] = useState(1);
  const videoFirst = Boolean(video && product.videoFirst);
  if (video) preconnectReels([video]);

  // The chosen colour's own photos, as on Mayuri; a colour without photos shows the product's
  const images = variant?.images.length ? variant.images : product.images;
  // The colour's and the size's own stock when it has them (with both, whichever is lower)
  const availableStock = Math.min(product.stock, variant ? variant.stock : Infinity, size ? size.stock : Infinity);
  const outOfStock = availableStock === 0;
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(100 - (product.price / product.compareAtPrice) * 100)
      : null;

  const addItem = useCartStore((s) => s.addItem);
  const openCart = useCartStore((s) => s.open);
  const isWished = useWishlistStore((s) => s.hasItem(product.id));
  const toggleWishlist = useWishlistStore((s) => s.toggleItem);
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  function handleToggleWishlist() {
    const added = toggleWishlist(product);
    if (added) {
      toast.success(fillText(t("msg.savedToWishlist"), { name: product.name }));
    } else {
      toast(t("msg.removedWishlist"), { icon: "🤍" });
    }
  }

  function selectVariant(key: string) {
    setVariantKey(key);
    setQuantity(1);
  }

  function selectSize(key: string) {
    setSizeKey(key);
    setQuantity(1);
  }

  function buildLine() {
    return {
      productId: product.id,
      name: product.name,
      slug: product.slug,
      image: images[0] ?? "",
      price: product.price,
      quantity: Math.min(quantity, availableStock),
      color: variant?.name,
      size: sizeName,
      variantKey: variant?.key,
      stock: availableStock,
    };
  }

  function handleAdd() {
    if (busy) return;
    setBusy(true);
    addItem(buildLine());
    openCart();
    toast.success(fillText(t("msg.addedToBag"), { name: product.name }));
    setTimeout(() => setBusy(false), 600);
  }

  function handleBuyNow() {
    if (busy) return;
    setBusy(true);
    addItem(buildLine());
    // Straight to checkout: adding opens the bag drawer, which would sit over the checkout page.
    useCartStore.getState().close();
    router.push("/checkout");
  }

  const whatsappHref = buildWhatsAppLink(
    settings.whatsappNumber,
    productInquiryMessage(`${product.name}${product.code ? ` (${product.code})` : ""}`, `${APP_URL}/product/${product.slug}`)
  );
  const badges = [product.isNew && t("shop.newBadge"), product.isBestSeller && t("shop.bestSeller")].filter(Boolean) as string[];

  return (
    <>
      <ProductGallery name={product.name} images={images} video={video} videoFirst={videoFirst} />

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-signal">{product.category.name}</p>
        <h1 className="mt-2 font-display text-3xl !normal-case leading-tight sm:text-4xl">{product.name}</h1>
        {product.code && <p className="mt-1 text-xs text-ink-soft">Code: {product.code}</p>}

        <div className="mt-3 flex flex-wrap items-center gap-4">
          {badges.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {badges.map((t) => (
                <span key={t} className="rounded-full bg-signal/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-signal">
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-baseline gap-3">
          <span className="text-3xl font-semibold">{formatPrice(product.price)}</span>
          {discount && product.compareAtPrice && (
            <>
              <span className="text-lg text-ink-soft line-through">{formatPrice(product.compareAtPrice)}</span>
              <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-semibold">{discount}% OFF</span>
            </>
          )}
        </div>

        {product.description && <p className="mt-5 whitespace-pre-line leading-relaxed text-ink-soft">{product.description}</p>}

        <div className="mt-8 space-y-6">
          {variants.length > 1 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                Color: <span className="text-ink">{variant?.name}</span>
              </p>
              {/* A swatch per colour with its name, as on Mayuri: the chosen one ringed, a sold-out one faded.
                  Dresses told apart by photo show the photo and their size instead. */}
              <div className="mt-3 flex flex-wrap gap-4" role="radiogroup" aria-label="Color">
                {variants.map((v) => {
                  const here = v.key === variantKey;
                  const out = v.stock === 0;
                  const photo = v.images[0] ?? product.images[0];
                  return (
                    <button
                      key={v.key}
                      type="button"
                      role="radio"
                      aria-checked={here}
                      onClick={() => selectVariant(v.key)}
                      aria-label={`${v.name}${v.size ? `, size ${v.size}` : ""}${out ? " (sold out)" : ""}`}
                      className="group flex w-14 flex-col items-center gap-2 tap-highlight-none"
                    >
                      {byPhoto && photo ? (
                        <span className={`relative block h-[70px] w-14 overflow-hidden rounded-md border-2 ${here ? "border-ink" : "border-transparent"} ${out ? "opacity-40" : ""}`}>
                          <Image src={photo} alt="" fill sizes="56px" className="object-cover" />
                        </span>
                      ) : (
                        <span className={out ? "opacity-40" : ""}>
                          <ColourDot colour={{ id: v.key, name: v.name, bg: v.hex || SHOP_COLOURS.find((c) => c.name === v.name)?.bg || getSwatchColor(v.name) }} active={here} size={32} />
                        </span>
                      )}
                      <span className={`text-[11px] leading-none ${here ? "font-semibold text-ink" : "text-ink-soft"} ${out ? "line-through" : ""}`}>{v.name}</span>
                      {v.size && <span className={`text-xs font-semibold leading-none ${here ? "text-ink" : "text-ink-soft"} ${out ? "line-through" : ""}`}>{v.size}</span>}
                      {out && <span className="text-[10px] leading-none text-signal">Sold out</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Colours, as on Mayuri: in one colour, the same design's other colours as swatches
              (each its own piece, this one ringed), or else the colours this piece comes in */}
          {variants.length <= 1 &&
            (family.length > 1 ? (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  Colour: <span className="text-ink">{family.find((f) => f.slug === product.slug)?.colour.name}</span>
                </p>
                <div className="mt-3 flex flex-wrap gap-4">
                  {family.map((f) => {
                    const here = f.slug === product.slug;
                    return (
                      <Link
                        key={f.slug}
                        href={`/product/${f.slug}`}
                        replace
                        aria-current={here ? "true" : undefined}
                        aria-label={`${f.colour.name}${f.soldOut ? " (sold out)" : ""}`}
                        className="group flex w-14 flex-col items-center gap-2 tap-highlight-none"
                      >
                        <span className={f.soldOut ? "opacity-40" : ""}>
                          <ColourDot colour={f.colour} active={here} size={32} />
                        </span>
                        <span className={`text-[11px] leading-none ${here ? "font-semibold text-ink" : "text-ink-soft"} ${f.soldOut ? "line-through" : ""}`}>
                          {f.colour.name}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ) : (
              colours.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{colours.length === 1 ? "Colour" : "Colours"}</p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {colours.map((c) => (
                      <li key={c.id} className="flex items-center gap-2 rounded-full border border-line py-1.5 pl-1.5 pr-4 text-xs">
                        <ColourDot colour={c} size={20} />
                        {c.name}
                      </li>
                    ))}
                  </ul>
                </div>
              )
            ))}

          {variant?.size && (
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
              Size: <span className="text-ink">{variant.size}</span>
            </p>
          )}

          {sizes.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                Size: <span className="text-ink">{size?.size}</span>
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {sizes.map((s) => (
                  <button
                    key={s.key}
                    onClick={() => selectSize(s.key)}
                    disabled={s.stock === 0}
                    aria-pressed={s.key === sizeKey}
                    className={`h-10 min-w-10 rounded-full border px-3 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      s.key === sizeKey ? "border-ink bg-ink text-cream" : "hairline hover:border-ink"
                    }`}
                  >
                    {s.size}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1 rounded-full border hairline px-1 py-0.5">
              <button
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="flex h-8 w-8 items-center justify-center hover:text-signal"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-5 text-center text-sm">{quantity}</span>
              <button
                onClick={() => setQuantity((q) => Math.min(availableStock, q + 1))}
                aria-label="Increase quantity"
                className="flex h-8 w-8 items-center justify-center hover:text-signal"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-ink-soft">
              {outOfStock
                ? t("shop.soldOut")
                : `${fillText(t("product.inStock"), { count: availableStock })}${sizeName ? ` ${fillText(t("product.inSize"), { size: sizeName })}` : ""}`}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row items-center">
            <button
              onClick={handleAdd}
              disabled={outOfStock || busy}
              className="flex-1 w-full rounded-full border-2 border-ink py-3.5 text-sm font-semibold uppercase tracking-wide transition-colors hover:bg-ink hover:text-cream disabled:cursor-not-allowed disabled:opacity-40"
            >
              {outOfStock ? t("shop.soldOut") : t("product.addToBag")}
            </button>
            <button
              onClick={handleBuyNow}
              disabled={outOfStock || busy}
              className="flex-1 w-full rounded-full bg-signal py-3.5 text-sm font-semibold uppercase tracking-wide text-paper transition-colors hover:bg-signal-dark disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t("product.buyNow")}
            </button>
            <button
              type="button"
              onClick={handleToggleWishlist}
              title={isWished ? "Remove from wishlist" : "Save to wishlist"}
              aria-label={isWished ? "Remove from wishlist" : "Save to wishlist"}
              className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                isWished
                  ? "border-signal bg-signal/10 text-signal"
                  : "border-line bg-paper text-ink-soft hover:border-signal hover:text-signal"
              }`}
            >
              <Heart className={`h-5 w-5 ${isWished ? "fill-signal text-signal" : ""}`} />
            </button>
          </div>
        </div>

        {settings.whatsappNumber && (
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex items-center justify-center gap-2 rounded-full border hairline py-3 text-sm font-medium text-forest transition-colors hover:border-forest"
          >
            <MessageCircle className="h-4 w-4" /> Ask about this product on WhatsApp
          </a>
        )}

        {/* A video link that can't play here (a Facebook link, an Instagram-app-only reel) opens in a new tab */}
        {product.videoUrl && !video && (
          <a
            href={product.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex items-center justify-center gap-2 rounded-full border hairline py-3 text-sm font-medium text-forest transition-colors hover:border-forest"
          >
            <CirclePlay className="h-4 w-4" /> Watch the video of this saree ↗
          </a>
        )}

        <div className="mt-6">
          <DeliveryCheck />
        </div>

        {product.details.length > 0 && (
          <dl className="mt-6 divide-y divide-line rounded-lg border border-line bg-paper text-sm">
            {product.details.map((d) => (
              <div key={d.label} className="grid grid-cols-[7.5rem_1fr] gap-3 px-4 py-2.5">
                <dt className="text-ink-soft">{d.label}</dt>
                <dd>{d.value}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-8 grid grid-cols-2 gap-4 border-t hairline pt-6 text-center text-xs text-ink-soft">
          <div className="flex flex-col items-center gap-2">
            <Truck className="h-5 w-5" strokeWidth={1.5} />
            {t("product.fastShipping")}
          </div>
          <div className="flex flex-col items-center gap-2">
            <ShieldCheck className="h-5 w-5" strokeWidth={1.5} />
            {t("product.secure")}
          </div>
        </div>
      </div>
    </>
  );
}
