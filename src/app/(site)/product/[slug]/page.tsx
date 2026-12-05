import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site-url";
import { notFound } from "next/navigation";
import {
  getProductBySlug,
  getRelatedProducts,
  getAllProductSlugs,
  getNewArrivals,
  getBestSellers,
  getSiteSettings,
  getProducts,
} from "@/lib/catalog";
import { SHOP_COLOURS, coloursOf, designKey } from "@/lib/color-swatches";
import { squareImage } from "@/sanity/image";
import { ProductPurchase } from "@/components/shop/product-purchase";
import { playsHere, toReel } from "@/lib/reels";
import { SimilarProductsFor } from "@/components/shop/similar-products";

// Pages refresh when content is published in the Studio (app/api/revalidate),
// and at least every 5 minutes as a safety net.
export const revalidate = 300;


// Prerenders every product as static HTML at build time, so even a first-ever
// visit is served straight from the CDN - new products just render on-demand
// once and get cached from then on.
export async function generateStaticParams() {
  const slugs = await getAllProductSlugs();
  return slugs.map((slug) => ({ slug }));
}

/** Structured data for search engines. Product text comes from the Studio, so
 * "<" is escaped - "</script>" in a description can't end the tag early. */
function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    return {
      title: "Product Not Found",
      robots: { index: false, follow: false },
    };
  }

  const canonicalUrl = `${SITE_URL}/product/${product.slug}`;
  const { logo, storeName } = await getSiteSettings();
  const mainImage = product.images[0] || (logo && squareImage(logo, 800, "jpg"));
  // The layout adds the store name after the title, so it isn't repeated here.
  const title = `${product.name} | Buy Online`;
  const rawDesc = product.description.replace(/\s+/g, " ").trim();
  const description =
    rawDesc.length > 155 ? `${rawDesc.slice(0, 152).trim()}...` : rawDesc || `Buy ${product.name} online at ${storeName}.`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: "website",
      images: [
        {
          url: mainImage,
          alt: product.name,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [mainImage],
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  // The video link plays in the photo gallery when it is a reel or YouTube video that plays off Instagram's app
  const reel = product.videoUrl ? toReel(product.videoUrl) : null;
  const [related, newArrivals, bestSellers, all, reelPlays] = await Promise.all([
    getRelatedProducts(product.category.id, product.id),
    getNewArrivals(),
    getBestSellers(),
    getProducts({}),
    reel ? playsHere(reel) : false,
  ]);
  const others = (list: typeof related) => list.filter((p) => p.id !== product.id);

  // The same design in its other colours (this piece included), each with the colour it comes in
  const key = designKey(product.name);
  const family = all
    .filter((p) => p.category.id === product.category.id && designKey(p.name) === key)
    .flatMap((p) => {
      const colour = SHOP_COLOURS.find((c) => c.id === coloursOf(p)[0]);
      return colour ? [{ slug: p.slug, colour, soldOut: p.stock === 0 }] : [];
    });

  // The collection this product belongs to, for a visit that didn't come from
  // a collection (and so has no ?from=): Best Sellers first, then New.
  const ownCollection = product.isBestSeller ? "bestsellers" : product.isNew ? "new" : null;
  const images = product.images;
  const { logo, storeName } = await getSiteSettings();

  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: images.length > 0 ? images : logo ? [logo] : [],
    sku: product.code || product.id,
    category: product.category?.name,
    brand: {
      "@type": "Brand",
      name: storeName,
    },
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/product/${product.slug}`,
      priceCurrency: "INR",
      price: product.price,
      priceValidUntil: new Date(new Date().setFullYear(new Date().getFullYear() + 1))
        .toISOString()
        .split("T")[0],
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: product.category?.name || "Shop",
        item: `${SITE_URL}/shop?category=${product.category?.slug || ""}`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: product.name,
        item: `${SITE_URL}/product/${product.slug}`,
      },
    ],
  };

  return (
    // One centred 1400px column for the details and Similar Products alike,
    // so both line up and the row's side gaps match.
    <div className="mx-auto w-full max-w-[1400px] px-4 py-10 lg:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(productSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }}
      />
      <div className="grid gap-12 lg:grid-cols-2">
        <ProductPurchase product={product} family={family.length > 1 ? family : []} video={reel && reelPlays ? reel : undefined} />
      </div>

      <SimilarProductsFor
        lists={{ new: others(newArrivals), bestsellers: others(bestSellers), related }}
        fallback={ownCollection}
      />
    </div>
  );
}
