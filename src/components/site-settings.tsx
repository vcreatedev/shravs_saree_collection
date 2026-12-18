"use client";

import { createContext, useContext } from "react";
import type { SiteSettings } from "@/lib/catalog";
import { fillText, siteText, type TextKey } from "@/lib/site-text";
import { formatPrice } from "@/lib/utils";

/* Storefront Settings from the Studio - WhatsApp number, contact details,
   announcements, shipping fee - for every component on the page. The site
   layout reads them once per page and hands them down here. */
const SiteSettingsContext = createContext<SiteSettings | null>(null);

export function SiteSettingsProvider({ settings, children }: { settings: SiteSettings; children: React.ReactNode }) {
  return <SiteSettingsContext.Provider value={settings}>{children}</SiteSettingsContext.Provider>;
}

/** The page wording from the Studio's Site Text, or the site's own (lib/site-text.ts) */
export function useText(): (key: TextKey) => string {
  const { text } = useSiteSettings();
  return (key) => siteText(text, key);
}

/** A product's price for cards and lists: "From ₹599" when its colours differ in price */
export function usePriceText(): (product: { price: number; priceFrom?: boolean }) => string {
  const t = useText();
  return ({ price, priceFrom }) => (priceFrom ? fillText(t("shop.priceFrom"), { price: formatPrice(price) }) : formatPrice(price));
}

export function useSiteSettings(): SiteSettings {
  const settings = useContext(SiteSettingsContext);
  if (!settings) throw new Error("useSiteSettings must be used inside SiteSettingsProvider.");
  return settings;
}
