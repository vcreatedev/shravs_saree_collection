import { Fragment } from "react";
import {
  getCategories,
  getBestSellers,
  getNewArrivals,
  getHeroSlides,
  getHomeLayout,
  getInstagramSection,
  getProducts,
  getSiteSettings,
} from "@/lib/catalog";
import type { HomeSection } from "@/lib/home-layout";
import { SHOP_COLOURS, coloursOf } from "@/lib/color-swatches";
import { FindYourColour } from "@/components/shop/find-your-colour";
import { HeroCarousel } from "@/components/shop/hero-carousel";
import { HeroShowcase } from "@/components/shop/hero-showcase";
import { CategoryTiles } from "@/components/shop/category-tiles";
import { FollowInstagram } from "@/components/shop/follow-instagram";
import { ProductRailSection } from "@/components/shop/home-sections";

// Refreshes when content is published in the Studio (app/api/revalidate), and
// at least every 5 minutes as a safety net.
export const revalidate = 300;

export default async function Home() {
  const [layout, bestRated, newArrivals, categories, heroSlides, instagram, settings, all] = await Promise.all([
    getHomeLayout(),
    getBestSellers(),
    getNewArrivals(),
    getCategories(),
    getHeroSlides(),
    getInstagramSection(),
    getSiteSettings(),
    getProducts({}),
  ]);
  // Find your colour: each colour the pieces in stock come in, with up to 5 of them (newest first), as many as a Best Sellers row
  const inStock = all.filter((p) => p.stock > 0);
  const colourGroups = SHOP_COLOURS.map((colour) => ({
    colour,
    products: inStock.filter((p) => coloursOf(p).includes(colour.id)).slice(0, 5),
  })).filter((g) => g.products.length > 0);
  /* Local preview only (`npm run dev`): copies fill each colour's row to 5, to judge the layout.
     Never on the built site, where a shopper could order a saree that doesn't exist. */
  if (process.env.NODE_ENV === "development") {
    for (const group of colourGroups) {
      const real = group.products;
      group.products = Array.from({ length: 5 }, (_, i) => {
        const p = real[i % real.length];
        return i < real.length ? p : { ...p, id: `${p.id}-sample-${i}`, name: `${p.name} (sample ${i + 1})` };
      });
    }
  }

  /* The hero shows the newest pieces in stock (then the rest, if there are few new ones); with
     fewer than 3 to show, the Studio's hero photos take its place. */
  const showcase = [...new Map([...newArrivals, ...inStock].map((p) => [p.id, p])).values()]
    .filter((p) => p.stock > 0 && p.images[0])
    .slice(0, 6);

  /* Sections in the Studio's order (Homepage → Layout); headings it leaves empty use the
     site's own wording (lib/home-layout.ts). */
  const render = (section: HomeSection) => {
    switch (section.kind) {
      case "hero":
        return showcase.length >= 3 && heroSlides[0] ? (
          <HeroShowcase words={heroSlides[0]} products={showcase} instagramUrl={settings.instagramUrl} />
        ) : (
          <HeroCarousel slides={heroSlides} />
        );
      case "newArrivals":
        return (
          <ProductRailSection
            eyebrow={section.eyebrow ?? ""}
            title={section.heading ?? ""}
            products={newArrivals}
            badges="new"
            href="/shop?tag=new"
            linkLabel={section.linkLabel ?? ""}
          />
        );
      case "bestSellers":
        return (
          <ProductRailSection
            eyebrow={section.eyebrow ?? ""}
            highlight
            title={section.heading ?? ""}
            products={bestRated}
            badges="bestseller"
            layoutSwitch
            href="/shop?sort=rating"
            linkLabel={section.linkLabel ?? ""}
          />
        );
      case "categories":
        return <CategoryTiles categories={categories} title={section.heading} subtitle={section.subtitle} />;
      case "colours":
        return (
          <FindYourColour eyebrow={section.eyebrow} heading={section.heading ?? ""} linkLabel={section.linkLabel ?? ""} groups={colourGroups} />
        );
      case "instagram":
        return <FollowInstagram section={instagram} fallbackProfileUrl={settings.instagramUrl} />;
    }
  };

  return (
    <div>
      {layout.map((section) => (
        <Fragment key={section.kind}>{render(section)}</Fragment>
      ))}
    </div>
  );
}
