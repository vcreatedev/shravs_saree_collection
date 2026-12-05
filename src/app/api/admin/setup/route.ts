import { NextResponse } from "next/server";
import { studioUser } from "@/lib/studio-auth";
import { dataset, projectId } from "@/sanity/env";
import { APP_URL, SITE_URL } from "@/lib/site-url";
import { testPrice } from "@/lib/test-mode";

/* The Studio's Setup tool: which of the site's integrations have their keys, on this deployment.
   Only editors of this Sanity project get through (lib/studio-auth), and only "set / not set"
   ever leaves here - never a key's value. Following Mayuri's Setup check. */

type Check = {
  name: string;
  /** What it powers on the site */
  purpose: string;
  /** "ok", "missing" (needed for that feature), "optional" (not set, works without), "warn" */
  status: "ok" | "missing" | "optional" | "warn";
  /** The environment variables it reads, as Vercel names them */
  keys: { name: string; set: boolean }[];
  detail?: string;
};

const has = (name: string) => Boolean(process.env[name]?.trim());
const keys = (...names: string[]) => names.map((name) => ({ name, set: has(name) }));
const allSet = (...names: string[]) => names.every(has);

export async function GET(request: Request) {
  if (!(await studioUser(request))) return NextResponse.json({ error: "Not allowed." }, { status: 401 });

  const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV ?? "local";
  const live = dataset === "production";
  const keyId = process.env.RAZORPAY_KEY_ID ?? "";
  const razorpayMode = keyId.startsWith("rzp_live_") ? "live" : keyId.startsWith("rzp_test_") ? "test" : "";
  const emailFrom = process.env.EMAIL_FROM || "onboarding@resend.dev";

  const checks: Check[] = [
    {
      name: "Orders saved in Sanity",
      purpose: "Saves each order and reduces stock; the Orders tool, My Orders and Track Order read them.",
      status: has("SANITY_API_WRITE_TOKEN") ? "ok" : "missing",
      keys: keys("SANITY_API_WRITE_TOKEN"),
      detail: "An Editor token: sanity.io/manage → API → Tokens.",
    },
    {
      name: "Online payments (Razorpay)",
      purpose:
        "Checkout: live keys (real money) on the live shop, test keys on the dev site. Without the right keys checkout tells shoppers to order on WhatsApp instead.",
      status:
        !allSet("RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET") || (live && razorpayMode !== "live") || (!live && razorpayMode !== "test")
          ? "missing"
          : "ok",
      keys: keys("RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"),
      detail: razorpayMode
        ? `${razorpayMode === "live" ? "Live" : "Test"} keys${
            live && razorpayMode === "test" ? " on the live shop: checkout is off until live keys (rzp_live_…) are set here." : ""
          }${!live && razorpayMode === "live" ? " on a test site: checkout is off, so no real money is taken. Use test keys (rzp_test_…) here." : ""}`
        : "From dashboard.razorpay.com → Account & Settings → API Keys.",
    },
    {
      name: "Payment confirmations (Razorpay webhook)",
      purpose: "Confirms an order even if the shopper closes the tab right after paying.",
      status: has("RAZORPAY_WEBHOOK_SECRET") ? "ok" : "missing",
      keys: keys("RAZORPAY_WEBHOOK_SECRET"),
      detail: `Razorpay → Webhooks: ${APP_URL}/api/razorpay/webhook, events payment.captured, order.paid, payment.failed.`,
    },
    {
      name: "Emails (Resend)",
      purpose: "Order confirmations with the invoice, shipping updates, the store's order alerts, contact and newsletter messages.",
      status: !has("RESEND_API_KEY") ? "missing" : emailFrom.endsWith("@resend.dev") ? "warn" : "ok",
      keys: keys("RESEND_API_KEY", "EMAIL_FROM"),
      detail: emailFrom.endsWith("@resend.dev")
        ? "Sending from onboarding@resend.dev reaches only your own Resend address. Verify the shop's domain in Resend and set EMAIL_FROM to an address on it."
        : `Sending from ${emailFrom}.`,
    },
    {
      name: "Courier booking (Shiprocket)",
      purpose: "Books couriers, labels and pickups from the Orders tool, and the pincode delivery check.",
      status: allSet("SHIPROCKET_EMAIL", "SHIPROCKET_PASSWORD", "SHIPROCKET_PICKUP_LOCATION", "SHIPROCKET_PICKUP_PINCODE")
        ? "ok"
        : "missing",
      keys: keys("SHIPROCKET_EMAIL", "SHIPROCKET_PASSWORD", "SHIPROCKET_PICKUP_LOCATION", "SHIPROCKET_PICKUP_PINCODE"),
      detail: "A Shiprocket API user (Settings → API) and the pickup address's nickname and pincode. Without it, orders are shipped by hand.",
    },
    {
      name: "Delivery updates (Shiprocket webhook)",
      purpose: "Moves orders to Shipped, Out for delivery and Delivered, and emails the customer.",
      status: has("SHIPROCKET_WEBHOOK_TOKEN") ? "ok" : "missing",
      keys: keys("SHIPROCKET_WEBHOOK_TOKEN"),
      // Shiprocket refuses webhook addresses containing "sr", so not sravsboutique.com.
      detail: "Shiprocket → Settings → API → Webhooks: https://shravs-saree-collection.vercel.app/api/delivery/updates, with this token.",
    },
    {
      name: "Refresh on publish",
      purpose: "Shows Studio changes on the live site right after Publish.",
      status: has("SANITY_REVALIDATE_SECRET") ? "ok" : live ? "missing" : "optional",
      keys: keys("SANITY_REVALIDATE_SECRET"),
      detail: `Sanity → API → Webhooks: ${SITE_URL}/api/revalidate with the same secret (README lists the filter). Test sites refresh every minute anyway.`,
    },
    {
      name: "Live preview (Presentation)",
      purpose: "Edit beside the page and see unpublished changes before publishing.",
      status: has("SANITY_API_READ_TOKEN") ? "ok" : "optional",
      keys: keys("SANITY_API_READ_TOKEN"),
      detail: "A Viewer token: sanity.io/manage → API → Tokens.",
    },
    {
      name: "Google Drive import (Uploads)",
      purpose: "Imports photos from a shared Google Drive folder link in Uploads.",
      status: has("NEXT_PUBLIC_GOOGLE_DRIVE_API_KEY") || has("SANITY_STUDIO_GOOGLE_API_KEY") ? "ok" : "optional",
      keys: keys("NEXT_PUBLIC_GOOGLE_DRIVE_API_KEY"),
      detail: "A Google API key with the Drive API enabled. Uploading files works without it.",
    },
    {
      name: "Site address",
      purpose: "Links in emails, WhatsApp messages, the sitemap and search results.",
      status: "ok",
      keys: keys("NEXT_PUBLIC_SITE_URL"),
      detail: `Public address ${SITE_URL}; this deployment's links go to ${APP_URL}.${
        has("NEXT_PUBLIC_SITE_URL") ? "" : " Taken from Vercel automatically; set NEXT_PUBLIC_SITE_URL to your own domain once it's connected."
      }`,
    },
  ];

  if (testPrice) {
    checks.push({
      name: "₹1 test prices are ON",
      purpose: "Every piece costs ₹1 with free shipping, for a real payment test.",
      status: "warn",
      keys: keys(live ? "LIVE_TEST_PRICE" : "TEST_PRICE"),
      detail: live ? "Every visitor to the live shop sees ₹1 prices. Remove LIVE_TEST_PRICE and redeploy now the test is done." : "Remove TEST_PRICE and redeploy when done.",
    });
  }

  return NextResponse.json(
    { environment: { vercel: vercelEnv, dataset, projectId, siteUrl: SITE_URL, appUrl: APP_URL }, checks },
    { headers: { "Cache-Control": "no-store" } }
  );
}
