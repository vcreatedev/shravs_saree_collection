import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site-url";
import { getCategories, getProducts, getSiteSettings } from "@/lib/catalog";
import { siteText } from "@/lib/site-text";
import { logoShareImages } from "@/sanity/image";
import { CollectionView, type ShopStart } from "@/components/shop/collection-view";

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

function parseStart(searchParams: SearchParams): ShopStart {
  const get = (key: string) => {
    const v = searchParams[key];
    return Array.isArray(v) ? v[0] : v;
  };
  return { q: get("q"), category: get("category"), colour: get("colour") ?? get("color"), tag: get("tag"), sort: get("sort") };
}

/* Every product, filtered and sorted in the page itself (components/shop/collection-view), as on Mayuri;
   a link's ?category=, ?colour=, ?q=, ?tag= and ?sort= only set where it starts. */
export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const start = parseStart(params);
  const [products, categories] = await Promise.all([getProducts({}), getCategories()]);

  return (
    <div className="w-full px-4 pb-10 lg:pb-12">
      <h1 className="sr-only">Collections</h1>
      {/* A new link (another collection from the menu, say) starts the view afresh */}
      <CollectionView
        key={JSON.stringify(start)}
        products={products}
        categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
        start={start}
      />
    </div>
  );
}
