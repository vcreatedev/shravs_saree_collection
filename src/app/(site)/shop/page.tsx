import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site-url";
import { getCategories, getProducts, getSiteSettings } from "@/lib/catalog";
import { siteText } from "@/lib/site-text";
import { logoShareImages } from "@/sanity/image";
import { CollectionView } from "@/components/shop/collection-view";
import type { ProductFilters } from "@/types";

type SearchParams = { [key: string]: string | string[] | undefined };

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const resolved = await searchParams;
  const categorySlug = Array.isArray(resolved.category) ? resolved.category[0] : resolved.category;
  const tag = Array.isArray(resolved.tag) ? resolved.tag[0] : resolved.tag;

  // Titles and descriptions: Studio → Wording: SEO; the layout adds the store name after each title.
  const settings = await getSiteSettings();
  const { logo, storeName } = settings;
  let title = siteText(settings.text, "seo.shopTitle");
  let description = siteText(settings.text, "seo.shopDescription");
  let canonical = `${SITE_URL}/shop`;

  if (categorySlug) {
    const categories = await getCategories();
    const cat = categories.find((c) => c.slug === categorySlug);
    if (cat) {
      title = `${cat.name} Online — Handpicked Collection`;
      description =
        cat.description ||
        `Explore handpicked ${cat.name.toLowerCase()} at ${storeName}. Premium fabrics and timeless craftsmanship for festive and wedding celebrations.`;
      canonical = `${SITE_URL}/shop?category=${cat.slug}`;
    }
  } else if (tag === "new") {
    title = siteText(settings.text, "seo.newTitle");
    description = siteText(settings.text, "seo.newDescription");
    canonical = `${SITE_URL}/shop?tag=new`;
  }

  return {
    title,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      title,
      description,
      url: canonical,
      type: "website",
      images: logoShareImages(logo, storeName),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

function parseFilters(searchParams: SearchParams): ProductFilters {
  const get = (key: string) => {
    const v = searchParams[key];
    return Array.isArray(v) ? v[0] : v;
  };
  return {
    q: get("q"),
    category: get("category"),
    tag: get("tag"),
    sort: (get("sort") as ProductFilters["sort"]) ?? "newest",
  };
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const filters = parseFilters(await searchParams);
  const [products, categories] = await Promise.all([getProducts(filters), getCategories()]);

  return (
    <div className="w-full px-4 py-10 lg:py-12">
      <h1 className="sr-only">Collections</h1>
      <CollectionView products={products} categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} />
    </div>
  );
}
