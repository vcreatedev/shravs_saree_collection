"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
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
import { ReelPlayer, preconnectReels } from "./instagram-reels";
import { ColourDot } from "./colour-dot";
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
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const videoFirst = Boolean(video && product.videoFirst);
  const [videoOn, setVideoOn] = useState(videoFirst);
  if (video) preconnectReels([video]);

  // The chosen colour's own photos, as on Mayuri; a colour without photos shows the product's
  const images = variant?.images.length ? variant.images : product.images;
  // Every photo - all options' too - mounted (invisibly) from the first
  // render, so switching photo or option is just a fade, not a fresh download.
  const allImages = useMemo(
    () => [...new Set([...product.images, ...variants.flatMap((v) => v.images)])],
    [product.images, variants]
  );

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

  function showPhoto(i: number) {
    setActiveImage(i);
    setVideoOn(false);
  }

  function selectVariant(key: string) {
    setVariantKey(key);
    showPhoto(0);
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
      size: size?.size,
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

  const videoThumb = video && (
    <button
      onClick={() => setVideoOn(true)}
      aria-label="Play the video"
      aria-pressed={videoOn}
      className={`relative h-20 w-16 overflow-hidden rounded-lg border-2 bg-ink transition-colors ${
        videoOn ? "border-signal" : "border-transparent"
      }`}
    >
      {images[0] && <Image src={images[0]} alt="" fill sizes="64px" className="object-cover opacity-60" />}
      <CirclePlay aria-hidden="true" className="absolute inset-0 m-auto h-7 w-7 text-paper" strokeWidth={1.5} />
    </button>
  );

  return (
    <>
      <div>
        <div className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-2xl bg-surface lg:max-w-none">
          {allImages.map((src) => (
            <Image
              key={src}
              src={src}
              alt={!videoOn && src === images[activeImage] ? product.name : ""}
              fill
              preload={!videoFirst && src === images[0]}
              sizes="(min-width: 1024px) 50vw, 100vw"
              className={`object-cover transition-opacity duration-300 ${
                !videoOn && src === images[activeImage] ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
            />
          ))}
          {/* Mounted only while picked, so leaving it stops the video */}
          {video && videoOn && <ReelPlayer reel={video} title={`${product.name}: video`} />}
        </div>
        {(images.length > 1 || video) && (
          <div className="mt-4 flex flex-wrap gap-3">
            {videoFirst && videoThumb}
            {images.map((img, i) => (
              <button
                key={img}
                onClick={() => showPhoto(i)}
                aria-label={`Show photo ${i + 1}`}
                className={`relative h-20 w-16 overflow-hidden rounded-lg border-2 transition-colors ${
                  !videoOn && activeImage === i ? "border-signal" : "border-transparent"
                }`}
              >
                <Image src={img} alt="" fill sizes="64px" className="object-cover" />
              </button>
            ))}
            {!videoFirst && videoThumb}
          </div>
        )}
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-signal">{product.category.name}</p>
        <h1 className="mt-2 font-display text-3xl font-bold leading-tight sm:text-4xl">{product.name}</h1>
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
          {variants.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                Color: <span className="text-ink">{variant?.name}</span>
              </p>
              {/* A swatch per colour with its name, as on Mayuri: the chosen one ringed, a sold-out one faded */}
              <div className="mt-3 flex flex-wrap gap-4" role="radiogroup" aria-label="Color">
                {variants.map((v) => {
                  const here = v.key === variantKey;
                  const out = v.stock === 0;
                  return (
                    <button
                      key={v.key}
                      type="button"
                      role="radio"
                      aria-checked={here}
                      onClick={() => selectVariant(v.key)}
                      aria-label={`${v.name}${out ? " (sold out)" : ""}`}
                      className="group flex w-14 flex-col items-center gap-2 tap-highlight-none"
                    >
                      <span className={out ? "opacity-40" : ""}>
                        <ColourDot colour={{ id: v.key, name: v.name, bg: v.hex || SHOP_COLOURS.find((c) => c.name === v.name)?.bg || getSwatchColor(v.name) }} active={here} size={32} />
                      </span>
                      <span className={`text-[11px] leading-none ${here ? "font-semibold text-ink" : "text-ink-soft"} ${out ? "line-through" : ""}`}>{v.name}</span>
                      {out && <span className="text-[10px] leading-none text-signal">Sold out</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Colours, as on Mayuri: without options of its own, the same design's other colours as swatches
              (each its own piece, this one ringed), or else the colours this piece comes in */}
          {variants.length === 0 &&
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
                : `${fillText(t("product.inStock"), { count: availableStock })}${size ? ` ${fillText(t("product.inSize"), { size: size.size })}` : ""}`}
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
