import type { Metadata } from "next";
import { Playfair_Display, Inter, Italiana, Jost } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { STORE_EMAIL, STORE_PHONE_LINK } from "@/lib/contact";
import { getSiteSettings, type SiteSettings } from "@/lib/catalog";
import { siteText, type TextKey } from "@/lib/site-text";
import { IS_PRODUCTION_DEPLOY, SITE_URL } from "@/lib/site-url";
import { logoShareImages, squareImage } from "@/sanity/image";
import { BACK_NAV_SCRIPT } from "@/lib/back-nav";

// The Studio's own fonts (studio/theme.ts): not preloaded, so shoppers never download them
const playfairDisplay = Playfair_Display({
  preload: false,
  variable: "--font-playfair",
  subsets: ["latin"],
  style: ["normal", "italic"],
  weight: ["400", "500", "600", "700"],
});

const inter = Inter({
  preload: false,
  variable: "--font-inter",
  subsets: ["latin"],
});

// The whole storefront is set in Jost; only the homepage hero's headline is in Italiana
const jost = Jost({ variable: "--font-jost", subsets: ["latin"] });
const italiana = Italiana({ variable: "--font-italiana", subsets: ["latin"], weight: "400" });

/* Titles and descriptions come from the Studio (Wording: SEO); the store name from Storefront
   Settings. Search engines may index only the live shop (previews: robots.ts and a noindex header). */
export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const { logo, storeName } = settings;
  const t = (key: TextKey) => siteText(settings.text, key);
  const title = t("seo.homeTitle");
  const description = t("seo.homeDescription");
  const shareImages = logoShareImages(logo, storeName);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s · ${storeName}` },
    description,
    keywords: [
      "sarees online",
      "silk sarees",
      "printed georgette sarees",
      "anarkali gowns",
      "designer sarees India",
      "wedding sarees",
      "festive wear sarees",
      storeName,
      "Sravs Boutique",
    ],
    authors: [{ name: storeName }],
    creator: storeName,
    publisher: storeName,
    alternates: { canonical: "/" },
    robots: IS_PRODUCTION_DEPLOY
      ? {
          index: true,
          follow: true,
          googleBot: { index: true, follow: true, "max-video-preview": -1, "max-image-preview": "large", "max-snippet": -1 },
        }
      : { index: false, follow: false },
    verification: { google: "google4229f39518f79c9b" },
    openGraph: {
      title,
      description,
      url: SITE_URL,
      siteName: storeName,
      locale: "en_IN",
      type: "website",
      images: shareImages,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: shareImages.map((image) => image.url),
    },
    icons: logo
      ? {
          icon: [
            { url: squareImage(logo, 32), sizes: "32x32", type: "image/png" },
            { url: squareImage(logo, 192), sizes: "192x192", type: "image/png" },
          ],
          apple: [{ url: squareImage(logo, 180), sizes: "180x180", type: "image/png" }],
        }
      : undefined,
  };
}

const jsonLd = ({ logo, storeName, phoneLink, supportEmail }: SiteSettings) => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: storeName,
      url: SITE_URL,
      ...(logo ? { logo } : {}),
      address: {
        "@type": "PostalAddress",
        addressLocality: "Hyderabad",
        addressRegion: "Telangana",
        addressCountry: "IN",
      },
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer service",
        telephone: (phoneLink || STORE_PHONE_LINK).replace("tel:", ""),
        email: supportEmail || STORE_EMAIL,
        areaServed: "IN",
        availableLanguage: ["en", "te", "hi"],
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: storeName,
      publisher: {
        "@id": `${SITE_URL}/#organization`,
      },
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_URL}/shop?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ],
});

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const settings = await getSiteSettings();
  return (
    // The Site Theme, set in the Studio (Theme): every visitor sees it.
    <html
      lang="en"
      className={`${playfairDisplay.variable} ${inter.variable} ${italiana.variable} ${jost.variable} h-full`}
      data-theme={settings.siteTheme === "current" ? undefined : settings.siteTheme}
      suppressHydrationWarning
    >
      <head>
        {/* Notes Back / Forward before Next.js draws the page, so the shop can come back as it was left (lib/back-nav) */}
        <script dangerouslySetInnerHTML={{ __html: BACK_NAV_SCRIPT }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(settings)).replace(/</g, "\\u003c") }}
        />
      </head>
      <body className="flex flex-col overflow-x-hidden bg-cream text-ink antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
