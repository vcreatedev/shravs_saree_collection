import { NextResponse } from "next/server";
import { z } from "zod";
import { OrderValidationError, pricePendingOrder, savePendingOrder } from "@/lib/orders";
import { getRazorpayClient, isRazorpayConfigured } from "@/lib/razorpay";
import { getCourierQuote, isShiprocketConfigured } from "@/lib/shiprocket";
import { rateLimit } from "@/lib/rate-limit";
import { hasWriteToken } from "@/sanity/write-client";

const addressSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(10).max(20),
  address: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit pincode."),
});

const lineSchema = z.object({
  productId: z.string(),
  name: z.string(),
  slug: z.string(),
  image: z.string(),
  price: z.number().nonnegative(),
  quantity: z.number().int().positive().max(50),
  color: z.string().optional(),
  size: z.string().optional(),
  variantKey: z.string().optional(),
  stock: z.number().int().nonnegative(),
});

const bodySchema = z.object({
  items: z.array(lineSchema).min(1),
  address: addressSchema,
  paymentMethod: z.literal("RAZORPAY"),
});

export async function POST(request: Request) {
  const limited = rateLimit(request, { name: "checkout-create", max: 10 });
  if (limited) return limited;
  let body;
  try {
    body = bodySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Please check your details and try again." }, { status: 400 });
  }

  // Without Razorpay keys no order could be paid, and without the Sanity write token none could be saved.
  if (!isRazorpayConfigured() || !hasWriteToken) {
    return NextResponse.json(
      { error: "Online payments aren't switched on yet. Please message us on WhatsApp to place your order." },
      { status: 503 }
    );
  }

  try {
    // Refuse a pincode no courier delivers to before taking payment for it: checked while the bag is priced
    const [quote, order] = await Promise.all([
      isShiprocketConfigured() ? getCourierQuote(body.address.pincode, 0.5).catch(() => null) : null,
      pricePendingOrder(body.items, body.address),
    ]);
    if (quote && !quote.serviceable) {
      return NextResponse.json(
        { error: `Sorry, we can't deliver to pincode ${body.address.pincode} yet. Please contact us on WhatsApp.` },
        { status: 422 }
      );
    }

    // The Razorpay order first, so the order is saved once with it (a Razorpay order left unsaved can't be paid)
    const razorpayOrder = await getRazorpayClient().orders.create({
      amount: Math.round(order.total * 100),
      currency: "INR",
      receipt: order.orderNumber,
      // Lets Razorpay's webhook find this order if the shopper closes the tab
      // right after paying.
      notes: { orderId: order.id, orderNumber: order.orderNumber },
    });
    await savePendingOrder(order, razorpayOrder.id);

    return NextResponse.json({
      method: "RAZORPAY",
      orderId: order.id,
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
      customerName: body.address.customerName,
      email: body.address.email,
      phone: body.address.phone,
    });
  } catch (error) {
    if (error instanceof OrderValidationError) {
      return NextResponse.json({ error: error.message }, { status: 422 });
    }
    console.error("checkout/create-order failed", error);
    return NextResponse.json({ error: "Could not create your order. Please try again." }, { status: 500 });
  }
}
