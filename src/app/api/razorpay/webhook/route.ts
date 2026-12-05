import { NextResponse, after } from "next/server";
import { confirmOrderPayment, getOrderByRazorpayOrderId, updateOrder } from "@/lib/orders";
import { verifyRazorpayWebhook } from "@/lib/razorpay";
import { afterPayment } from "@/lib/fulfilment";

/* Razorpay calls this for payment events, signed with RAZORPAY_WEBHOOK_SECRET
   (Razorpay dashboard → Settings → Webhooks, events payment.captured,
   order.paid, payment.failed, refund.created, refund.processed and refund.failed).
   It confirms an order the shopper's browser didn't - e.g. the tab was closed
   right after paying - and marks an order refunded when its payment is refunded
   in full, including by hand in the Razorpay Dashboard. */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!signature || !verifyRazorpayWebhook(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  let event: {
    event?: string;
    payload?: {
      payment?: { entity?: Record<string, unknown> };
      order?: { entity?: Record<string, unknown> };
      refund?: { entity?: Record<string, unknown> };
    };
  };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const payment = event.payload?.payment?.entity ?? {};
  const razorpayOrderId = String(event.payload?.order?.entity?.id ?? payment.order_id ?? "");
  if (!razorpayOrderId) return NextResponse.json({ received: true });

  if (event.event === "payment.captured" || event.event === "order.paid") {
    const result = await confirmOrderPayment(razorpayOrderId, {
      razorpayPaymentId: String(payment.id ?? ""),
      method: payment.method ? String(payment.method) : undefined,
    });
    if (result?.justPaid) after(() => afterPayment(result.order.id));
  } else if (event.event === "payment.failed") {
    const order = await getOrderByRazorpayOrderId(razorpayOrderId);
    if (order && order.paymentStatus === "PENDING") await updateOrder(order.id, { paymentStatus: "FAILED" });
  } else if (event.event === "refund.created" || event.event === "refund.processed") {
    // A part refund leaves the order PAID; a refund the shop already recorded (Reject Order) is left as it is
    const refund = event.payload?.refund?.entity ?? {};
    const order = await getOrderByRazorpayOrderId(razorpayOrderId);
    if (order && order.paymentStatus === "PAID" && Number(payment.amount_refunded) >= Number(payment.amount)) {
      await updateOrder(order.id, {
        paymentStatus: "REFUNDED",
        "payment.refundId": String(refund.id ?? ""),
        "payment.refundStatus": String(refund.status ?? ""),
        "payment.refundedAt": new Date(Number(refund.created_at) * 1000 || Date.now()).toISOString(),
      });
    }
  } else if (event.event === "refund.failed") {
    // Only the refund this order recorded: it shows as paid again, with the Studio's "refund it by hand" note
    const refund = event.payload?.refund?.entity ?? {};
    const order = await getOrderByRazorpayOrderId(razorpayOrderId);
    if (order && order.paymentStatus === "REFUNDED" && order.payment?.refundId === refund.id) {
      await updateOrder(order.id, {
        paymentStatus: "PAID",
        "payment.refundStatus": "failed",
        "payment.refundError": "Razorpay couldn't complete the refund.",
      });
    }
  }

  return NextResponse.json({ received: true });
}
