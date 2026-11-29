import { dataset } from "@/sanity/env";

/*
 * Testing real payments for ₹1, as on Mayuri. Remove the setting (and redeploy) to go back to
 * normal; the products' real prices in Sanity are never changed.
 *
 *   TEST_PRICE=1       dev site and local runs only: every piece costs ₹1 (the MRP stays, struck
 *                      through) and shipping is free, so a real Razorpay payment and Shiprocket
 *                      booking can be tried for ₹1.
 *   LIVE_TEST_PRICE=1  the LIVE site: the same ₹1 prices. Every visitor sees and can pay them while
 *                      it is set, so set it only for the test, then remove it and redeploy.
 */

const rupees = (value?: string) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : undefined;
};

/** Every piece's price while testing, or undefined (real prices). */
export const testPrice =
  dataset === "production" ? rupees(process.env.LIVE_TEST_PRICE) : rupees(process.env.TEST_PRICE);
