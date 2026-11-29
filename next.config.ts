import type { NextConfig } from "next";
import { IS_PRODUCTION_DEPLOY } from "./src/lib/site-url";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [{ protocol: "https", hostname: "cdn.sanity.io" }],
    // Product photos are Sanity image URLs - Sanity's image CDN resizes and
    // converts them itself (src/lib/image-loader.ts) instead of them also
    // going through Next's built-in image optimizer.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    // Each distinct width is a separate transformation the CDN generates cold
    // on its first-ever request. The defaults (8 device sizes up to 3840px, 7
    // thumbnail sizes) are overkill for a gallery that only renders at
    // ~50vw/100vw or small fixed thumbnails - trimmed to the sizes this app
    // uses, so real traffic concentrates on fewer variants that stay warm.
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [64, 96, 128],
  },
  // Basic hardening, as on Mayuri: only this site may frame its pages (the
  // Studio's Presentation preview at /admin is same-origin), no MIME sniffing,
  // and no full URLs leaked to other sites.
  async headers() {
    // Search engines stay out everywhere but the live shop at its own domain (robots.ts says the same).
    const noindex =
      IS_PRODUCTION_DEPLOY
        ? []
        : [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
    return [
      ...noindex,
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/sitemaps.xml",
        destination: "/sitemap.xml",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
