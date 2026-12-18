import { draftMode } from "next/headers";
import { client } from "@/sanity/client";
import { dataset } from "@/sanity/env";
import { STORE_EMAIL, STORE_LOCATION, STORE_PHONE, WHATSAPP_NUMBER } from "./contact";
import { resolveHomeLayout, type HomeSection, type StudioHomeSection } from "./home-layout";
import {
  FOOTER_CONTACT_TITLE,
  FOOTER_POLICY_LINKS,
  FOOTER_POLICY_TITLE,
  FOOTER_QUICK_LINKS,
  FOOTER_QUICK_TITLE,
  MENU_LINKS,
  type SiteLink,
} from "./site-links";
import { SITE_TEXT, TEXT_GROUPS, textDocId, textField, fillText, siteText as wordingFor, type SiteTextValues } from "./site-text";
import { testPrice } from "./test-mode";
import { coloursOf, designKey } from "./color-swatches";
import { PRODUCT_ORDER } from "./product-order";

/** A product or collection is in the shop unless "Show in shop" is turned off (the Studio's eye) */
const SHOWN = "showInShop != false";
import { DEFAULT_THEME, isThemeId, type ThemeId } from "./theme";
import type { Category, Product, ProductFilters, ProductSize, ProductSort } from "@/types";

/* The storefront's products, collections and page content, all read from
   Sanity (published versions only, except for an editor previewing from the
   Studio's Presentation tab, who sees drafts).

   The live site keeps what it fetched until something is published: Sanity's
   webhook calls /api/revalidate, which marks this tag outdated, and each page
   fetches fresh content on its next visit. Local development, which the
   webhook can't reach, refreshes at most once a minute. */
export const CONTENT_TAG = "sanity";

const CACHE =
  dataset === "production"
    ? { next: { revalidate: false as const, tags: [CONTENT_TAG] } }
    : { next: { revalidate: 60, tags: [CONTENT_TAG] } };

/* Pages read Sanity's API, not its CDN: right after a publish the CDN can
   still hold the old copy, and a page rebuilt from it would keep showing it
   until the next publish. Pages are cached above, so Sanity is only asked
   when one is rebuilt. As on VSN Vastraa. */
const FRESH = { useCdn: false };

/* Preview (app/api/draft-mode): drafts, fetched fresh for that editor only */
const PREVIEW = { token: process.env.SANITY_API_READ_TOKEN, useCdn: false, perspective: "drafts" as const };

async function isPreview(): Promise<boolean> {
  try {
    return (await draftMode()).isEnabled;
  } catch {
    return false; // outside a request (sitemap, build-time page lists)
  }
}

/* The dev site and local development read the live shop's content and lay
   their own dataset over it, so the dev dataset only stores what was added or
   changed on dev and nothing on dev can alter the live shop. Whatever is in it is deleted an hour after
   it last changed (api/cron/clear-test-data), so otherwise the dev site shows the live shop as it is. The
   live site reads only live. */
async function fetchContent<T>(query: string, params: Record<string, unknown> = {}): Promise<T> {
  const preview = await isPreview();
  const fetchFrom = (from: string) =>
    client
      .withConfig({ dataset: from, ...(preview ? PREVIEW : FRESH) })
      .fetch<T>(query, params, preview ? { cache: "no-store" } : CACHE);
  if (dataset === "production") return fetchFrom("production");
  const [live, dev] = await Promise.all([fetchFrom("production"), fetchFrom(dataset)]);
  return overlay(live, dev) as T;
}

const isRecord = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const hasId = (v: unknown): v is { id: unknown } => isRecord(v) && Boolean(v.id);

/* Dev values win where they are filled in; empty ones fall back to live.
   Lists of entries with an `id` (products, collections) are matched by id,
   with dev-only entries listed first; any other list is replaced whole by
   dev's. */
function overlay(live: unknown, dev: unknown): unknown {
  if (dev == null || dev === "" || (Array.isArray(dev) && !dev.length)) return live;
  if (Array.isArray(live) && Array.isArray(dev) && dev.every(hasId)) {
    const devById = new Map(dev.map((x) => [x.id, x]));
    const liveIds = new Set(live.map((x) => (hasId(x) ? x.id : undefined)));
    return [
      ...dev.filter((x) => !liveIds.has(x.id)),
      ...live.map((x) => (hasId(x) && devById.has(x.id) ? overlay(x, devById.get(x.id)) : x)),
    ];
  }
  if (isRecord(live) && isRecord(dev)) {
    const merged: Record<string, unknown> = { ...live };
    for (const [key, value] of Object.entries(dev)) merged[key] = overlay(live[key], value);
    return merged;
  }
  return dev;
}

/* ── Products ── */

/** A colour's own sizes, when the sizes differ by colour (GROQ, inside a colour) */
export const COLOUR_SIZES = `"sizes": sizes[defined(size)]{ "key": _key, size, "stock": coalesce(stockQuantity, 0) }`;

/** The colours as they are sold: one with its own sizes once for each size, with that size's stock. A colour
 *  without any keeps its own key, which shoppers' bags already hold. */
export function colourPieces<C extends { key: string; stock: number; sizes: ProductSize[] | null }>(colours: C[] | null) {
  type Piece = Omit<C, "sizes"> & { colourKey: string; sizeKey?: string; size: string | null };
  return (colours ?? []).flatMap(({ sizes, ...colour }): Piece[] =>
    sizes?.length
      ? sizes.map((s) => ({ ...colour, key: `${colour.key}.${s.key}`, colourKey: colour.key, sizeKey: s.key, size: s.size, stock: s.stock }))
      : [{ ...colour, colourKey: colour.key, size: null }]
  );
}

const PRODUCT_PROJECTION = `{
  "id": _id,
  "slug": slug.current,
  "name": title,
  "code": coalesce(productCode, ""),
  "description": coalesce(description, ""),
  price,
  "compareAtPrice": originalPrice,
  "images": images[].asset->url,
  "videoUrl": coalesce(videoUrl, null),
  "videoFirst": videoFirst == true,
  color,
  "variants": variants[defined(name)]{ "key": _key, name, price, hex, "images": coalesce(images[].asset->url, []), "stock": coalesce(stockQuantity, 0), ${COLOUR_SIZES} },
  "sizes": sizes[]{ "key": _key, size, "stock": coalesce(stockQuantity, 0) },
  "available": coalesce(inStock, true),
  "stockQuantity": coalesce(stockQuantity, 0),
  "isNew": coalesce(isNewArrival, false),
  "isBestSeller": coalesce(isBestSeller, false),
  fabric, craft, blousePiece, washCare, occasion,
  "category": category->{ "id": _id, "name": title, "slug": slug.current, "image": image.asset->url },
  "createdAt": _createdAt,
  "place": ${PRODUCT_ORDER}
}`;

type RawProduct = Omit<Product, "stock" | "details" | "variants" | "sizes" | "images" | "category" | "priceFrom"> & {
  images: string[] | null;
  variants: (Omit<Product["variants"][number], "price" | "size"> & { price: number | null; sizes: ProductSize[] | null })[] | null;
  sizes: Product["sizes"] | null;
  available: boolean;
  stockQuantity: number;
  category: Category | null;
  fabric?: string | null;
  craft?: string | null;
  blousePiece?: string | null;
  washCare?: string | null;
  occasion?: string | null;
};

const DETAIL_LABELS = [
  ["fabric", "Fabric"],
  ["craft", "Work"],
  ["color", "Colour"],
  ["blousePiece", "Blouse piece"],
  ["occasion", "Occasion"],
  ["washCare", "Care"],
] as const;

const NO_CATEGORY: Category = { id: "", name: "", slug: "", image: null };

/** What a piece sells for: its colour's own price, or the product's when the colour has none. Orders charge by it too. */
export const priceOf = (price: number, colour?: { price?: number | null }) => testPrice ?? (colour?.price || price);

function toProduct(raw: RawProduct): Product {
  const variants = colourPieces(raw.variants).map((v) => ({
    ...v,
    price: priceOf(raw.price, v),
    images: v.images.filter(Boolean),
    stock: Math.max(0, v.stock),
  }));
  const left = variants.filter((v) => v.stock > 0);
  const prices = (left.length > 0 ? left : variants).map((v) => v.price);
  // When the colours have their own sizes, the product's size list doesn't apply
  const sizes = variants.some((v) => v.size) ? [] : (raw.sizes ?? []).filter((s) => s.size);
  // Each size's or colour's own stock when it has them (with both, whichever runs out first)
  const bySize = sizes.length > 0 ? sizes.reduce((sum, s) => sum + Math.max(0, s.stock), 0) : null;
  const byColour = variants.length > 0 ? variants.reduce((sum, v) => sum + v.stock, 0) : null;
  const pieces = bySize === null && byColour === null ? raw.stockQuantity : Math.min(bySize ?? Infinity, byColour ?? Infinity);
  return {
    ...raw,
    price: prices.length > 0 ? Math.min(...prices) : priceOf(raw.price),
    priceFrom: new Set(prices).size > 1,
    images: (raw.images ?? []).filter(Boolean),
    variants,
    sizes: sizes.map((s) => ({ ...s, stock: Math.max(0, s.stock) })),
    stock: raw.available ? Math.max(0, pieces) : 0,
    details: DETAIL_LABELS.flatMap(([key, label]) => {
      const value = raw[key];
      return value ? [{ label, value }] : [];
    }),
    category: raw.category ?? NO_CATEGORY,
  };
}

async function fetchProducts(query: string, params: Record<string, unknown> = {}): Promise<Product[]> {
  const [raw, designs] = await Promise.all([fetchContent<RawProduct[]>(query, params), getDesignColours()]);
  return raw.map(toProduct).map((p) => ({
    ...p,
    swatches: [...new Set([...coloursOf(p), ...(designs.get(`${p.category.id}|${designKey(p.name)}`) ?? [])])],
  }));
}

/** The colours each design comes in, counted as the product page does: pieces in one collection whose
 *  names differ only by colour are one design, each piece adding its colour (lib/color-swatches). */
async function getDesignColours(): Promise<Map<string, string[]>> {
  const pieces = await fetchContent<{ name: string; color: string | null; variants: { name: string }[] | null; category: string | null }[]>(
    `*[_type == "product" && defined(slug.current) && ${SHOWN}] {
      "id": _id, "name": title, color, "variants": variants[defined(name)]{ name }, "category": category._ref
    }`
  );
  const designs = new Map<string, string[]>();
  for (const piece of pieces) {
    const [colour] = coloursOf({ ...piece, variants: piece.variants ?? [] });
    if (!colour) continue;
    const key = `${piece.category ?? ""}|${designKey(piece.name)}`;
    designs.set(key, [...(designs.get(key) ?? []), colour]);
  }
  return designs;
}

/** How each collections sort orders the catalog. "featured" is the order set by
 * dragging in the Studio (lib/product-order); "rating" (the Best Sellers sort, a
 * name kept for existing ?sort=rating links) the ones marked Best Seller, then newest. */
const ORDER: Record<ProductSort, string> = {
  featured: `${PRODUCT_ORDER} asc`,
  "price-asc": "price asc",
  "price-desc": "price desc",
  newest: "_createdAt desc",
  "name-asc": "lower(title) asc",
  "name-desc": "lower(title) desc",
  rating: "isBestSeller desc, _createdAt desc",
};

export async function getProducts(filters: ProductFilters): Promise<Product[]> {
  const conditions = ['_type == "product"', "defined(slug.current)", SHOWN];
  const params: Record<string, unknown> = {};

  // Every word of the search has to appear somewhere - title, description,
  // code, colour, fabric or category - in any order, matching word starts
  // (so "sare" finds "saree").
  const words = (filters.q ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 8);
  words.forEach((word, i) => {
    params[`w${i}`] = `${word.replace(/[*"\\]/g, "")}*`;
    conditions.push(
      `(title match $w${i} || description match $w${i} || productCode match $w${i} || color match $w${i} || fabric match $w${i} || category->title match $w${i})`
    );
  });

  if (filters.category) {
    conditions.push("category->slug.current == $category");
    params.category = filters.category;
  }

  const sort = filters.sort && filters.sort in ORDER ? filters.sort : "newest";
  // The New Arrivals view lists the products marked New first, without hiding the rest.
  const order = filters.tag?.toLowerCase() === "new" ? `isNewArrival desc, ${ORDER[sort]}` : ORDER[sort];

  return fetchProducts(`*[${conditions.join(" && ")}] | order(${order}) ${PRODUCT_PROJECTION}`, params);
}

export function getProductBySlug(slug: string): Promise<Product | null> {
  return fetchContent<RawProduct | null>(`*[_type == "product" && slug.current == $slug && ${SHOWN}][0] ${PRODUCT_PROJECTION}`, {
    slug,
  }).then((raw) => (raw ? toProduct(raw) : null));
}

export function getAllProductSlugs(): Promise<string[]> {
  return fetchContent<string[]>(`*[_type == "product" && defined(slug.current) && ${SHOWN}].slug.current`);
}

/** Up to 8 products tagged New for the homepage, in the shop's order (dragged in the Studio, else newest first). */
export function getNewArrivals(): Promise<Product[]> {
  return fetchProducts(
    `*[_type == "product" && defined(slug.current) && ${SHOWN} && isNewArrival == true] | order(${PRODUCT_ORDER} asc) [0...8] ${PRODUCT_PROJECTION}`
  );
}

/** Up to 8 products for the homepage's Best Sellers: those marked Best
 * Seller first, then the rest, each in the shop's order (dragged in the Studio, else newest first). */
export function getBestSellers(): Promise<Product[]> {
  return fetchProducts(
    `*[_type == "product" && defined(slug.current) && ${SHOWN}] | order(isBestSeller desc, ${PRODUCT_ORDER} asc) [0...8] ${PRODUCT_PROJECTION}`
  );
}

const RELATED_LIMIT = 8;

/** "Similar products" for a product page: up to 8 others, newest first from
 * its own category, then topped up with the newest from the rest of the
 * catalog so a small category still fills the row. */
export function getRelatedProducts(categoryId: string, excludeId: string): Promise<Product[]> {
  return fetchProducts(
    `*[_type == "product" && defined(slug.current) && ${SHOWN} && _id != $excludeId]
      | order(select(category._ref == $categoryId => 0, 1) asc, _createdAt desc) [0...${RELATED_LIMIT}] ${PRODUCT_PROJECTION}`,
    { categoryId, excludeId }
  );
}

/* ── Collections ── */

export function getCategories(): Promise<Category[]> {
  return fetchContent<Category[]>(
    `*[_type == "category" && defined(slug.current) && ${SHOWN}] | order(coalesce(orderRank, 0) asc, lower(title) asc) {
      "id": _id, "name": title, "slug": slug.current, "image": image.asset->url, "description": coalesce(description, "")
    }`
  );
}

/* ── Homepage ── */

export type HeroSlide = {
  id: string;
  tagline: string;
  heading: string;
  description: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  productHref: string;
  images: string[];
  /** A taller crop shown on phones instead, when the slide has one. */
  mobileImage: string;
};

/** The homepage hero's slides, each one photo, in slide order. */
export function getHeroSlides(): Promise<HeroSlide[]> {
  return fetchContent<HeroSlide[]>(
    `*[_type == "heroBanner" && isActive != false && defined(image.asset)] | order(coalesce(order, 0) asc, _createdAt asc) {
      "id": _id,
      "tagline": coalesce(subtitle, ""),
      "heading": coalesce(title, ""),
      "description": coalesce(description, ""),
      "primaryLabel": coalesce(ctaText, "Shop the collection"),
      "primaryHref": coalesce(ctaLink, "/shop"),
      "secondaryLabel": coalesce(secondaryCtaText, ""),
      "secondaryHref": coalesce(secondaryCtaLink, ""),
      "productHref": coalesce(productLink, ""),
      "images": [image.asset->url],
      "mobileImage": coalesce(mobileImage.asset->url, "")
    }`
  );
}

/** The homepage's sections in the Studio's order (Homepage Layout), with their headings. */
export async function getHomeLayout(): Promise<HomeSection[]> {
  const layout = await fetchContent<StudioHomeSection[] | null>(
    `*[_id == "homePage"][0].sections[]{ kind, hidden, eyebrow, heading, subtitle, linkLabel }`
  );
  return resolveHomeLayout(layout);
}

/* ── Site settings and shared sections ── */

export type TrustBadge = { title: string; subtitle: string; icon: string };

export type SiteSettings = {
  storeName: string;
  tagline: string;
  /** The logo's Sanity image address, "" until one is uploaded. */
  logo: string;
  whatsappNumber: string;
  whatsappDefaultMessage: string;
  displayPhone: string;
  phoneLink: string;
  supportEmail: string;
  location: string;
  supportHours: string;
  footerAbout: string;
  instagramUrl: string;
  facebookUrl: string;
  youtubeUrl: string;
  shippingFee: number;
  /** Pieces in one order that make its delivery free (lib/shipping.ts) */
  freeShippingItems: number;
  autoBookShipment: boolean;
  courierChoice: "recommended" | "cheapest" | "fastest" | "rated";
  announcements: string[];
  trustBadges: TrustBadge[];
  menuLinks: SiteLink[];
  footerQuickTitle: string;
  footerQuickLinks: SiteLink[];
  footerPolicyTitle: string;
  footerPolicyLinks: SiteLink[];
  footerContactTitle: string;
  /** The colours every visitor sees (lib/theme.ts), set in the Studio's Theme */
  siteTheme: ThemeId;
  /** Site Text from the Studio, by key (lib/site-text.ts); missing keys show the site's own wording. */
  text: SiteTextValues;
};

/** Used when a setting hasn't been filled in in the Studio yet. */
const DEFAULT_SETTINGS: SiteSettings = {
  storeName: process.env.NEXT_PUBLIC_STORE_NAME || "Shravs Saree Collection",
  tagline: "Handpicked sarees, for every occasion",
  logo: "",
  whatsappNumber: WHATSAPP_NUMBER,
  whatsappDefaultMessage: "",
  displayPhone: STORE_PHONE,
  phoneLink: "",
  supportEmail: STORE_EMAIL,
  location: STORE_LOCATION,
  supportHours: "Mon–Sat, 10am–7pm IST",
  footerAbout: "Small-batch, thoughtfully sourced goods. Every order is packed by hand and shipped with care.",
  instagramUrl: "",
  facebookUrl: "",
  youtubeUrl: "",
  shippingFee: 99,
  freeShippingItems: 2,
  autoBookShipment: true,
  courierChoice: "recommended",
  announcements: [],
  trustBadges: [],
  menuLinks: MENU_LINKS,
  footerQuickTitle: FOOTER_QUICK_TITLE,
  footerQuickLinks: FOOTER_QUICK_LINKS,
  footerPolicyTitle: FOOTER_POLICY_TITLE,
  footerPolicyLinks: FOOTER_POLICY_LINKS,
  footerContactTitle: FOOTER_CONTACT_TITLE,
  siteTheme: DEFAULT_THEME,
  text: {},
};

type RawSettings = Partial<Record<keyof SiteSettings | "siteText", unknown>>;

/* Site Text, one entry per page (lib/site-text.ts), laid over the older single entry */
const SITE_TEXT_QUERY = `{...*[_id == "siteText"][0], ${TEXT_GROUPS.map((g) => `...*[_id == "${textDocId(g.name)}"][0]`).join(", ")}}`;

export async function getSiteSettings(): Promise<SiteSettings> {
  const raw = await fetchContent<RawSettings | null>(
    `{
      ...*[_id == "siteSettings"][0]{
        storeName, tagline, "logo": logo.asset->url, whatsappNumber, whatsappDefaultMessage, displayPhone, supportEmail,
        location, supportHours, footerAbout, instagramUrl, facebookUrl, youtubeUrl,
        shippingFee, freeShippingItems, autoBookShipment, courierChoice,
        "menuLinks": menuLinks[defined(label) && defined(href)]{ label, href },
        footerQuickTitle, "footerQuickLinks": footerQuickLinks[defined(label) && defined(href)]{ label, href },
        footerPolicyTitle, "footerPolicyLinks": footerPolicyLinks[defined(label) && defined(href)]{ label, href },
        footerContactTitle, siteTheme
      },
      "announcements": *[_id == "marqueeSection"][0].items,
      "trustBadges": *[_id == "trustBadgesSection"][0].badges[]{ "title": coalesce(title, ""), "subtitle": coalesce(subtitle, ""), "icon": coalesce(icon, "sparkles") },
      "siteText": ${SITE_TEXT_QUERY}
    }`
  );
  const { siteText, ...values } = raw ?? {};
  const settings = { ...DEFAULT_SETTINGS };
  for (const [key, value] of Object.entries(values)) {
    if (value !== null && value !== undefined && value !== "" && !(Array.isArray(value) && !value.length)) {
      (settings as Record<string, unknown>)[key] = value;
    }
  }
  /* Site Text's fields are named after the keys, with "__" for the dots (lib/site-text.ts) */
  const text: SiteTextValues = {};
  for (const key of Object.keys(SITE_TEXT)) {
    const value = (siteText as Record<string, unknown> | null | undefined)?.[textField(key)];
    if (typeof value === "string" && value.trim()) text[key] = value;
  }
  settings.text = text;
  if (!isThemeId(settings.siteTheme)) settings.siteTheme = DEFAULT_THEME;
  if (testPrice) settings.freeShippingItems = 1;
  // The delivery offer leads the announcement strip, worded from the setting so the two always agree
  if (settings.freeShippingItems > 1) {
    const offer = fillText(wordingFor(text, "header.freeDelivery"), { count: settings.freeShippingItems });
    settings.announcements = [offer, ...settings.announcements];
  }
  const phoneDigits = settings.displayPhone.replace(/[^\d+]/g, "");
  settings.phoneLink = phoneDigits ? `tel:${phoneDigits}` : "";
  return settings;
}

/* ── Pages ── */

export type PageSection = { title: string; content: string };

export type PolicyPageContent = {
  title: string;
  intro: string;
  updatedDate: string;
  sections: PageSection[];
};

export function getPolicyPage(slug: string): Promise<PolicyPageContent | null> {
  return fetchContent<PolicyPageContent | null>(
    `*[_type == "policyPage" && slug.current == $slug][0]{
      title, "intro": coalesce(intro, ""), "updatedDate": coalesce(updatedDate, ""),
      "sections": coalesce(sections[]{ "title": coalesce(title, ""), "content": coalesce(content, "") }, [])
    }`,
    { slug }
  );
}

export type ContactPageContent = PolicyPageContent & { whatsappButtonText: string; mapsUrl: string };

export function getContactPage(): Promise<ContactPageContent | null> {
  return fetchContent<ContactPageContent | null>(
    `*[_id == "contactPage"][0]{
      title, "intro": coalesce(intro, ""), "updatedDate": coalesce(updatedDate, ""),
      "whatsappButtonText": coalesce(whatsappButtonText, "Chat with us on WhatsApp"),
      "mapsUrl": coalesce(mapsUrl, ""),
      "sections": coalesce(sections[]{ "title": coalesce(title, ""), "content": coalesce(content, "") }, [])
    }`
  );
}

/* ── Follow on Instagram (homepage) ── */

export type InstagramSection = {
  eyebrow: string;
  heading: string;
  handle: string;
  profileUrl: string;
  /** Instagram reel or post links, or YouTube links; the videos stream from there. */
  reels: string[];
  /** "one": starting a video stops the one already playing; "many": several can play at once. */
  playback: "one" | "many";
  photos: { url: string; alt: string; postUrl: string }[];
};

export function getInstagramSection(): Promise<InstagramSection | null> {
  return fetchContent<InstagramSection | null>(
    `*[_id == "instagramSection"][0]{
      "eyebrow": coalesce(eyebrow, ""), "heading": coalesce(heading, ""), "handle": coalesce(handle, ""),
      "profileUrl": coalesce(profileUrl, ""),
      "reels": coalesce(reels, []),
      "playback": coalesce(playback, "one"),
      "photos": coalesce(photos[defined(asset)]{ "url": asset->url, "alt": coalesce(alt, ""), "postUrl": coalesce(postUrl, "") }, [])
    }`
  );
}
