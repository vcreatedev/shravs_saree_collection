import "server-only";
import { randomUUID } from "crypto";
import { client } from "@/sanity/client";
import { dataset } from "@/sanity/env";
import { writeClient } from "@/sanity/write-client";
import { generateOrderNumber } from "./utils";
import { COLOUR_SIZES, colourPieces, getSiteSettings, priceOf } from "./catalog";
import { shippingFor } from "./shipping";
import { bookShipment, cancelShipment, STAGE_FOR_COURIER_STATUS } from './shiprocket';
import { sendOrderCancelledEmail } from './email';
import { getRazorpayClient } from './razorpay';
import type { CartLine, CheckoutAddress, Order, OrderLine, OrderStatus, ProductSize, Shipment, ShipmentEvent } from "@/types";

/* Orders are private Sanity documents, id "orders.<id>": Sanity never lets
   anyone without a login or token read a document whose id has a dot, so
   they stay private although the dataset is public. The site reads and
   writes them with SANITY_API_WRITE_TOKEN; the Studio's Orders tool with the
   editor's own login. */

export class OrderValidationError extends Error {}

const docId = (id: string) => `orders.${id}`;

const ORDER_PROJECTION = `{
  ...,
  "id": string::split(_id, "orders.")[1]
}`;

type ProductForOrder = {
  _id: string;
  title: string;
  slug: string;
  productCode: string | null;
  price: number;
  inStock: boolean | null;
  stockQuantity: number | null;
  weightKg: number | null;
  packageCm: OrderLine["packageCm"] | null;
  image: string | null;
  sizes: { _key: string; size: string; stockQuantity: number | null }[] | null;
  variants: { key: string; name: string; price: number | null; image: string | null; stock: number; sizes: ProductSize[] | null }[] | null;
};

/** Where an order line's stock is counted: the product's size, the colour, and the colour's own size */
type StockKeys = { sizeKey?: string; variantKey?: string; colourSizeKey?: string };

/** The colour and size a bag line asks for, and how many of it can be bought: the size's and the colour's
 *  own stock when it has them (with both, whichever is lower), else the product's. */
function pieceFor(product: ProductForOrder, line: CartLine) {
  const variants = colourPieces(product.variants);
  // By its own key, as two dresses can share a colour name (by name for bags saved before keys). In a
  // colour with its own sizes, it must also be the size the shopper chose.
  const variant = variants.find(
    (v) => (line.variantKey ? v.key === line.variantKey : v.name === line.color) && (!v.size || v.size === line.size)
  );
  const sizes = variants.some((v) => v.size) ? [] : (product.sizes ?? []);
  const size = sizes.find((s) => s.size === line.size);
  const available = Math.min(
    sizes.length > 0 ? (size?.stockQuantity ?? 0) : Infinity,
    variants.length > 0 ? (variant?.stock ?? 0) : Infinity
  );
  return {
    variant,
    size,
    available: product.inStock === false ? 0 : Math.max(0, available === Infinity ? (product.stockQuantity ?? 0) : available),
  };
}

/** Prices the bag from Sanity's published products - never from what the
 * browser sent - and checks stock: the order to save (savePendingOrder) as PENDING until paid. */
export async function pricePendingOrder(lines: CartLine[], address: CheckoutAddress): Promise<Order> {
  if (lines.length === 0) throw new OrderValidationError("Your bag is empty.");

  const ids = [...new Set(lines.map((l) => l.productId))];
  const query = `*[_type == "product" && _id in $ids && showInShop != false]{
    _id, title, "slug": slug.current, productCode, price, inStock, stockQuantity, weightKg, packageCm,
    "image": images[0].asset->url,
    sizes[]{ _key, size, stockQuantity },
    variants[]{ "key": _key, name, price, "image": images[0].asset->url, "stock": coalesce(stockQuantity, 0), ${COLOUR_SIZES} }
  }`;
  const [products, settings] = await Promise.all([writeClient.fetch<ProductForOrder[]>(query, { ids }), getSiteSettings()]);
  // The dev site also sells the live products it shows (lib/catalog.ts): it
  // reads their published prices from the live shop and never writes to them.
  const missing = ids.filter((id) => !products.some((p) => p._id === id));
  if (dataset !== "production" && missing.length) {
    const live = client.withConfig({ dataset: "production", useCdn: false, perspective: "published" });
    products.push(...(await live.fetch<ProductForOrder[]>(query, { ids: missing })));
  }
  const byId = new Map(products.map((p) => [p._id, p]));

  const items: (OrderLine & StockKeys)[] = lines.map((line, i) => {
    const product = byId.get(line.productId);
    if (!product) throw new OrderValidationError(`${line.name} is no longer available.`);
    const { variant, size, available } = pieceFor(product, line);
    if (available < line.quantity) {
      const sizeNote = [line.color && ` in ${line.color}`, line.size && ` in size ${line.size}`].filter(Boolean).join("");
      throw new OrderValidationError(
        available === 0
          ? `${product.title}${sizeNote} has just sold out.`
          : `Only ${available} left of ${product.title}${sizeNote}.`
      );
    }
    return {
      _key: `line${i}`,
      productId: product._id,
      slug: product.slug,
      code: product.productCode ?? "",
      name: product.title,
      image: variant?.image || product.image || "",
      price: priceOf(product.price, variant),
      quantity: line.quantity,
      ...(variant ? { color: variant.name } : {}),
      ...(line.size ? { size: line.size } : {}),
      ...(size ? { sizeKey: size._key } : {}),
      ...(variant ? { variantKey: variant.colourKey } : {}),
      ...(variant?.sizeKey ? { colourSizeKey: variant.sizeKey } : {}),
      weightKg: product.weightKg ?? 0.5,
      ...(product.packageCm ? { packageCm: product.packageCm } : {}),
    };
  });

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const pieces = items.reduce((sum, item) => sum + item.quantity, 0);
  const shipping = shippingFor(pieces, settings);
  const now = new Date().toISOString();
  const id = randomUUID();

  const doc = {
    _id: docId(id),
    _type: "order",
    orderNumber: generateOrderNumber(),
    status: "PENDING" as const,
    paymentStatus: "PENDING" as const,
    customer: {
      name: address.customerName.trim(),
      email: address.email.trim().toLowerCase(),
      phone: address.phone.trim(),
      /* digits only, so My Orders finds the order however the number is typed */
      phoneDigits: address.phone.replace(/\D/g, "").slice(-10),
    },
    shippingAddress: {
      address: address.address.trim(),
      city: address.city.trim(),
      state: address.state.trim(),
      pincode: address.pincode.trim(),
    },
    items,
    subtotal,
    shipping,
    total: subtotal + shipping,
    payment: { provider: "razorpay" as const },
    stockDeducted: false,
    createdAt: now,
    updatedAt: now,
  };
  return { ...doc, id } as Order;
}

/** Saves a priced order as PENDING, with the Razorpay order it is paid through: one write, as each takes a second or more */
export async function savePendingOrder(order: Order, razorpayOrderId: string) {
  // id is worked out from _id when read, so it isn't saved
  await writeClient.create({ ...order, _type: "order", id: undefined, payment: { ...order.payment, razorpayOrderId } });
}

export function getOrderById(id: string): Promise<Order | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Promise.resolve(null);
  return writeClient.fetch<Order | null>(`*[_id == $id][0] ${ORDER_PROJECTION}`, { id: docId(id) });
}

export function getOrderByRazorpayOrderId(razorpayOrderId: string): Promise<Order | null> {
  return writeClient.fetch<Order | null>(
    `*[_type == "order" && _id in path("orders.*") && payment.razorpayOrderId == $rid][0] ${ORDER_PROJECTION}`,
    { rid: razorpayOrderId }
  );
}

/** A shopper's orders, found by the email and phone number they checked out
 * with - both must match. Unpaid and failed checkouts are left out. */
export function findOrdersByContact(email: string, phone: string): Promise<Order[]> {
  return writeClient.fetch<Order[]>(
    `*[_type == "order" && _id in path("orders.*") && paymentStatus in ["PAID", "REFUNDED"]
        && customer.email == $email && customer.phoneDigits == $digits] | order(createdAt desc) ${ORDER_PROJECTION}`,
    { email: email.trim().toLowerCase(), digits: phone.replace(/\D/g, "").slice(-10) }
  );
}

export function findOrderByNumberAndEmail(orderNumber: string, email: string): Promise<Order | null> {
  const cleanNum = orderNumber.trim().replace(/^#/, "").toUpperCase();
  return writeClient.fetch<Order | null>(
    `*[_type == "order" && _id in path("orders.*") && orderNumber == $number && customer.email == $email][0] ${ORDER_PROJECTION}`,
    { number: cleanNum, email: email.trim().toLowerCase() }
  );
}

/** Finds an order by its Order Number, Razorpay Order ID, Razorpay Payment ID,
 * Tracking Number (AWB), Email or Phone Number (like VSN Vastraa). */
/** Track Order, as on Mayuri: an order shows only to someone with both its order number and the
 * mobile number used at checkout, so neither a phone number nor an order number alone reveals a
 * customer's address. Orders saved before phoneDigits existed match on the phone as typed. */
export function findOrderForTracking(orderNumber: string, phone: string): Promise<Order | null> {
  const number = orderNumber.trim().replace(/^#/, "").toUpperCase();
  const digits = phone.replace(/\D/g, "").slice(-10);
  if (!number || digits.length !== 10) return Promise.resolve(null);
  return writeClient.fetch<Order | null>(
    `*[_type == "order" && _id in path("orders.*") && orderNumber == $number && (
      customer.phoneDigits == $digits || customer.phone in [$digits, "0" + $digits, "91" + $digits, "+91" + $digits, "+91 " + $digits]
    )][0] ${ORDER_PROJECTION}`,
    { number, digits }
  );
}

type StockPlaces = { _id: string; sizes: string[] | null; colours: { _key: string; sizes: string[] | null }[] | null };

/** The fields that count a bought piece's stock in one copy of its product: the size's and the colour's own
 *  when it has them, else the product's. A size or colour deleted since the order was placed is left out:
 *  Sanity refuses the whole payment if any field named isn't there. */
function stockFields({ sizeKey, variantKey, colourSizeKey }: StockKeys, product: StockPlaces): string[] {
  if (!sizeKey && !variantKey) return ["stockQuantity"];
  const fields: string[] = [];
  if (sizeKey && product.sizes?.includes(sizeKey)) fields.push(`sizes[_key=="${sizeKey}"].stockQuantity`);
  const colour = product.colours?.find((c) => c._key === variantKey);
  if (colour && !colourSizeKey) fields.push(`variants[_key=="${variantKey}"].stockQuantity`);
  if (colourSizeKey && colour?.sizes?.includes(colourSizeKey)) {
    fields.push(`variants[_key=="${variantKey}"].sizes[_key=="${colourSizeKey}"].stockQuantity`);
  }
  return fields;
}

/** Marks a PENDING order paid and takes its pieces out of stock, as one
 * Sanity transaction. The browser's confirmation and Razorpay's webhook can
 * both report the same payment, so it runs once: the order is changed only
 * if no one else changed it since it was read (ifRevisionId), and a paid
 * order is returned as it is. Returns the order and whether this call paid it. */
export async function confirmOrderPayment(
  razorpayOrderId: string,
  payment: { razorpayPaymentId: string; method?: string }
): Promise<{ order: Order; justPaid: boolean } | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const order = await getOrderByRazorpayOrderId(razorpayOrderId);
    if (!order) return null;
    if (order.paymentStatus === "PAID") return { order, justPaid: false };

    const now = new Date().toISOString();
    const tx = writeClient.transaction().patch(
      writeClient
        .patch(order._id)
        .ifRevisionId((order as Order & { _rev: string })._rev)
        .set({
          status: "CONFIRMED",
          paymentStatus: "PAID",
          "payment.razorpayPaymentId": payment.razorpayPaymentId,
          ...(payment.method ? { "payment.method": payment.method } : {}),
          "payment.paidAt": now,
          stockDeducted: true,
          updatedAt: now,
        })
    );

    // Take the pieces out of stock on the published product, and on its
    // unpublished draft too if there is one, so publishing the draft later
    // doesn't put the old count back. Only products in this site's own
    // dataset: a dev-site test order for a live product leaves its stock alone.
    const productIds = [...new Set(order.items.map((i) => i.productId))];
    const copies = await writeClient.fetch<StockPlaces[]>(
      `*[_id in $ids]{ _id, "sizes": sizes[]._key, "colours": variants[]{ _key, "sizes": sizes[]._key } }`,
      { ids: [...productIds, ...productIds.map((p) => `drafts.${p}`)] }
    );
    for (const item of order.items as (OrderLine & StockKeys)[]) {
      for (const copy of copies.filter((c) => c._id.replace("drafts.", "") === item.productId)) {
        for (const field of stockFields(item, copy)) {
          tx.patch(copy._id, (p) => p.setIfMissing({ [field]: 0 }).dec({ [field]: item.quantity }));
        }
      }
    }

    try {
      await tx.commit();
      const paid = await getOrderById(order.id);
      return paid ? { order: paid, justPaid: true } : null;
    } catch (error) {
      // Someone else changed the order between reading and writing it - read
      // it again: usually the other report has just marked it paid.
      if ((error as { statusCode?: number }).statusCode === 409) continue;
      throw error;
    }
  }
  throw new Error(`Could not confirm payment for ${razorpayOrderId} after 3 attempts.`);
}

export async function updateOrder(id: string, set: Record<string, unknown>) {
  await writeClient
    .patch(docId(id))
    .set({ ...set, updatedAt: new Date().toISOString() })
    .commit();
}

export async function markEmailSent(id: string, kind: keyof NonNullable<Order["emails"]>) {
  await updateOrder(id, { [`emails.${kind}`]: new Date().toISOString() });
}

/** Saves a shipment change: the fields given, any new tracking events (an
 * event already recorded is never added twice), and the order status. */
export async function updateShipment(
  id: string,
  shipment: Partial<Shipment>,
  options: { events?: Omit<ShipmentEvent, "_key">[]; status?: OrderStatus } = {}
) {
  const order = await getOrderById(id);
  if (!order) return null;
  const seen = new Set((order.shipment?.history ?? []).map((e) => `${e.date}|${e.activity}`));
  const fresh = (options.events ?? [])
    .filter((e) => !seen.has(`${e.date}|${e.activity}`))
    .map((e) => ({ ...e, _key: randomUUID().slice(0, 12) }));
  const now = new Date().toISOString();

  const patch = writeClient
    .patch(order._id)
    .setIfMissing({ shipment: { provider: "shiprocket" } })
    .set({
      ...Object.fromEntries(Object.entries(shipment).map(([k, v]) => [`shipment.${k}`, v])),
      "shipment.updatedAt": now,
      ...(options.status ? { status: options.status } : {}),
      updatedAt: now,
    });
  if (fresh.length > 0) {
    patch.setIfMissing({ "shipment.history": [] }).append("shipment.history", fresh);
  }
  await patch.commit();
  return getOrderById(id);
}

/** The order whose shipment has this AWB (tracking) number. */
export function getOrderByAwb(awb: string): Promise<Order | null> {
  return writeClient.fetch<Order | null>(
    `*[_type == "order" && _id in path("orders.*") && shipment.awb == $awb][0] ${ORDER_PROJECTION}`,
    { awb }
  );
}


export async function bookShipmentOnce(orderId: string, _dataset?: string, courierId?: number) {
  const order = await getOrderById(orderId);
  if (!order) return { status: 404, result: "not-found" };
  if (order.shipment?.awb) return { status: 200, result: "already-booked" };
  if (order.paymentStatus !== "PAID") return { status: 409, result: "not-paid" };

  try {
    const booked = await bookShipment(
      order,
      async (progress) => {
        await writeClient
          .patch(order._id)
          .set({ "shipment.state": "booking", "shipment.error": "", ...progress })
          .commit();
      },
      courierId
    );

    const now = new Date().toISOString();
    await writeClient
      .patch(order._id)
      .set({
        status: "READY_TO_SHIP",
        statusText: "Order Approved · Preparing for Dispatch",
        "shipment.state": "booked",
        "shipment.error": "",
        "shipment.bookedAt": now,
        "shipment.awb": booked.awb,
        "shipment.carrier": booked.courier,
        "shipment.labelUrl": booked.labelUrl,
        "shipment.pickupDate": booked.pickupDate,
        "shipment.srOrderId": booked.srOrderId,
        "shipment.shipmentId": booked.shipmentId,
        carrier: booked.courier,
        trackingNumber: booked.awb,
        updatedAt: now,
      })
      .commit();

    return { status: 200, result: "booked" };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[orders] Shiprocket booking for ${orderId} failed:`, message);
    await writeClient
      .patch(order._id)
      .set({
        "shipment.state": "failed",
        "shipment.error": message,
        updatedAt: new Date().toISOString(),
      })
      .commit();
    return { status: 200, result: "failed" };
  }
}

export async function finishRejection(orderId: string, reason = "") {
  const order = await getOrderById(orderId);
  if (!order) return { status: 404, result: "not-found" };
  // the apology goes out once
  if (order.status === "CANCELLED" && order.cancelEmail === "sent") return { status: 200, result: "already-sent" };
  const cancelReason = reason || order.cancelReason || "Out of stock";

  if (order.shipment?.srOrderId && order.shipment.state !== "cancelled") {
    try {
      await cancelShipment(order.shipment.srOrderId);
      await writeClient
        .patch(order._id)
        .set({ "shipment.state": "cancelled", "shipment.error": "" })
        .commit();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      await writeClient
        .patch(order._id)
        .set({ "shipment.error": `Could not cancel Shiprocket booking: ${message}` })
        .commit();
    }
  }

  // The full payment goes back to the shopper, once: before the email that says it's on its way
  let refund: "done" | "failed" | "none" = "none";
  let refundError = "";
  const paymentId = order.payment?.razorpayPaymentId;
  if (order.paymentStatus === "PAID" && paymentId && !order.payment.refundId) {
    try {
      const made = await getRazorpayClient().payments.refund(paymentId, {
        speed: "normal",
        receipt: order.orderNumber,
        notes: { orderNumber: order.orderNumber, reason: cancelReason.slice(0, 250) },
      });
      await writeClient
        .patch(order._id)
        .set({
          paymentStatus: "REFUNDED",
          "payment.refundId": made.id,
          "payment.refundStatus": made.status,
          "payment.refundedAt": new Date().toISOString(),
        })
        .unset(["payment.refundError"])
        .commit();
      refund = "done";
    } catch (err: unknown) {
      // Razorpay's errors are plain objects: { statusCode, error: { description } }, with no description on a 404
      const e = err as { statusCode?: number; error?: { description?: string } };
      refundError =
        e?.error?.description ||
        (err instanceof Error ? err.message : e?.statusCode === 404 ? "Razorpay couldn't find this payment." : `Razorpay answered ${e?.statusCode ?? "with an error"}.`);
      await writeClient.patch(order._id).set({ "payment.refundError": refundError }).commit();
      refund = "failed";
    }
  }

  const settings = await getSiteSettings();
  // "initiated" only when Razorpay took the refund, now or on an earlier try
  const sent = await sendOrderCancelledEmail(order, settings, cancelReason, refund === "done" || Boolean(order.payment?.refundId));
  const result = sent.sent ? "sent" : "failed";
  await writeClient
    .patch(order._id)
    .set({
      status: "CANCELLED",
      statusText: "Cancelled · Out of stock, full refund on its way",
      cancelReason,
      cancelEmail: result,
      cancelEmailNote: sent.reason || "",
      ...(sent.id ? { cancelEmailId: sent.id } : {}),
      updatedAt: new Date().toISOString(),
    })
    .commit();
  return { status: 200, result, refund, refundError };
}

export async function applyCourierUpdate(update: Record<string, unknown> | null | undefined) {
  if (!update) return "no-update";
  const awb = String(update.awb || "").trim();
  if (!awb) return "no-awb";
  const order = await getOrderByAwb(awb);
  if (!order) return "unknown-awb";

  const courierStatus = String(update.current_status || update.shipment_status || "").toUpperCase();
  const changes: Record<string, unknown> = {
    "shipment.courierStatus": courierStatus,
    "shipment.courierUpdatedAt": new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (update.etd) {
    const etd = new Date(String(update.etd).replace(" ", "T"));
    if (!Number.isNaN(etd.getTime())) {
      changes.estimatedDelivery = `Expected by ${etd.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`;
    }
  }

  const stage = STAGE_FOR_COURIER_STATUS[courierStatus];
  const STAGE_ORDER: OrderStatus[] = ["PENDING", "CONFIRMED", "READY_TO_SHIP", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"];
  const STAGE_TEXT: Partial<Record<OrderStatus, string>> = {
    SHIPPED: "Shipped · On its way to you",
    OUT_FOR_DELIVERY: "Out for Delivery",
    DELIVERED: "Delivered · Thank you for shopping with us",
  };

  if (stage && order.status !== "CANCELLED" && STAGE_ORDER.indexOf(stage) > STAGE_ORDER.indexOf(order.status)) {
    changes.status = stage;
    changes.statusText = STAGE_TEXT[stage as OrderStatus] || stage;
  }

  await writeClient.patch(order._id).set(changes).commit();
  return changes.status ? `moved to ${changes.status}` : "recorded";
}