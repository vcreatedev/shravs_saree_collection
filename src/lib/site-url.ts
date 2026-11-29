/* The site's addresses, with no key needed on Vercel. Vercel sets its NEXT_PUBLIC_VERCEL_* variables
   on every deployment (server and browser), so they fill in whatever NEXT_PUBLIC_SITE_URL leaves out.

   SITE_URL: the public shop, for canonical links, the sitemap and share cards. NEXT_PUBLIC_SITE_URL,
   else the project's production domain, else the live domain.

   APP_URL: this deployment, for links in emails and WhatsApp messages, so a test order on the
   preview (dev) site links back to the preview, where it exists. NEXT_PUBLIC_SITE_URL, else the
   preview's branch address, else SITE_URL; http://localhost:3000 in local development. */

const env = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
const https = (host?: string) => (host ? `https://${host}` : undefined);
// The plain VERCEL_* forms too, for next.config.ts at build time
const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV;

export const SITE_URL =
  (env && !env.includes("localhost") ? env : undefined) ??
  https(process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_PROJECT_PRODUCTION_URL) ??
  "https://www.sravsboutique.com";

export const APP_URL =
  env ??
  (vercelEnv === "preview"
    ? https(process.env.NEXT_PUBLIC_VERCEL_BRANCH_URL ?? process.env.NEXT_PUBLIC_VERCEL_URL)
    : undefined) ??
  (vercelEnv ? SITE_URL : "http://localhost:3000");

/** True on the live shop's deployment: Vercel production at the shop's own domain. False on previews,
 *  locally, and on a production copy of the project served at a *.vercel.app address (search engines
 *  would otherwise index a duplicate of the shop). */
export const IS_PRODUCTION_DEPLOY = vercelEnv === "production" && !new URL(SITE_URL).hostname.endsWith(".vercel.app");
