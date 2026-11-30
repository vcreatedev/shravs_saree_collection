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

  /* Sections in the Studio's order (Homepage → Layout); headings it leaves empty use the
     site's own wording (lib/home-layout.ts). */
  const render = (section: HomeSection) => {
    switch (section.kind) {
      case "hero":
        return <HeroCarousel slides={heroSlides} />;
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
            tone="cream"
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
