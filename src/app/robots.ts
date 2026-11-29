import type { MetadataRoute } from "next";
import { IS_PRODUCTION_DEPLOY, SITE_URL } from "@/lib/site-url";

/* Only the live shop is open to search engines; preview (dev) deployments and local runs ask them
   to stay out entirely (next.config.ts also sends them a noindex header). */
export default function robots(): MetadataRoute.Robots {
  if (!IS_PRODUCTION_DEPLOY) return { rules: [{ userAgent: "*", disallow: "/" }] };

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin/*", "/api/*", "/checkout", "/orders/*", "/preview/*"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
