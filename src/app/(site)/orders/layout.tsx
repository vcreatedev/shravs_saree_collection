import type { Metadata } from "next";
import { getSiteSettings } from "@/lib/catalog";
import { siteText } from "@/lib/site-text";

/* Studio → Wording: SEO */
export async function generateMetadata(): Promise<Metadata> {
  const { text } = await getSiteSettings();
  return { title: siteText(text, "seo.ordersTitle"), robots: { index: false, follow: false } };
}

export default function OrdersLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
