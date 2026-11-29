import type { Metadata } from "next";
import { getSiteSettings } from "@/lib/catalog";
import { siteText } from "@/lib/site-text";

/* Studio → Wording: SEO. A shopper's own saved list, so never indexed. */
export async function generateMetadata(): Promise<Metadata> {
  const { text } = await getSiteSettings();
  return { title: siteText(text, "seo.wishlistTitle"), robots: { index: false, follow: false } };
}

export default function WishlistLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
