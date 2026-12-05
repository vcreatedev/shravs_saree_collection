/* Which Sanity project and dataset the site reads. "production" is the live
   shop. Local development uses "development" (set in .env.local), and so does
   every Vercel deployment other than the live site (the dev site) unless
   NEXT_PUBLIC_SANITY_DATASET says otherwise, so test orders and test products
   never reach the live shop. It keeps nothing for more than an hour (api/cron/clear-test-data). */
const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV;
export const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || "l6u3st01";
export const dataset =
  process.env.NEXT_PUBLIC_SANITY_DATASET || (vercelEnv && vercelEnv !== "production" ? "development" : "production");
export const apiVersion = process.env.NEXT_PUBLIC_SANITY_API_VERSION || "2026-02-01";
