import { NextResponse } from "next/server";
import { z } from "zod";
import { findOrderForTracking } from "@/lib/orders";
import { rateLimit } from "@/lib/rate-limit";

/* Track Order (app/(site)/orders/track), as on Mayuri: the order number and the mobile number used
   at checkout, both required. Anything that doesn't match both gives the same "not found", so the
   page can't be used to test whether an order number or a phone number exists. */
const bodySchema = z.object({
  orderNumber: z.string().trim().min(1).max(40),
  phone: z.string().trim().min(10).max(20),
});

export async function POST(request: Request) {
  const limited = rateLimit(request, { name: "orders-lookup", max: 15 });
  if (limited) return limited;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter your order number and the mobile number you gave at checkout." }, { status: 400 });
  }

  const order = await findOrderForTracking(parsed.data.orderNumber, parsed.data.phone);
  if (!order) return NextResponse.json({ error: "No matching order found." }, { status: 404 });
  return NextResponse.json({ success: true, order });
}
