"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import { Package, Truck, FileText, ArrowRight, MessageCircle } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import type { Order, OrderStatus } from "@/types";
import { useSiteSettings, useText } from "@/components/site-settings";
import { fillText, refundText, statusText } from "@/lib/site-text";
import { buildWhatsAppLink } from "@/lib/whatsapp";

const STEPS: OrderStatus[] = ["CONFIRMED", "READY_TO_SHIP", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"];

const courierTrackingUrl = (carrier?: string, tracking?: string) => {
  if (!tracking) return null;
  const c = String(carrier || "").toLowerCase();
  const t = encodeURIComponent(String(tracking).trim());
  if (c.includes("delhivery")) return `https://www.delhivery.com/track/package/${t}`;
  if (c.includes("blue dart") || c.includes("bluedart")) return `https://www.bluedart.com/tracking?trackFor=0&trackNo=${t}`;
  if (c.includes("dtdc")) return "https://www.dtdc.in/";
  if (c.includes("post")) return "https://www.indiapost.gov.in/";
  if (c.includes("shadowfax")) return `https://tracker.shadowfax.in/#/track/${t}`;
  if (c.includes("shiprocket")) return `https://shiprocket.co/tracking/${t}`;
  return null;
};

const FIELD =
  "h-12 w-full rounded-lg border hairline bg-cream/50 px-4 text-sm focus:border-signal focus:outline-none";

/* Track Order, as on Mayuri: the order number and the mobile number used at checkout show where the
   order is, the courier once booked, and the invoice. When nothing matches (a typo, or an order not
   yet saved) the shopper gets a friendly "getting packed" note with a WhatsApp link, not an error.
   Linked from the top strip, the footer, the order page and emails (?order=...). */
function TrackOrderContent() {
  const t = useText();
  const settings = useSiteSettings();
  const searchParams = useSearchParams();
  const fromLink = searchParams.get("order") || searchParams.get("orderId") || searchParams.get("id") || "";

  // No order number in the link: this device's last order, saved at checkout. Read once when the form
  // first draws; it only ever draws in the browser (useSearchParams under Suspense), so it never differs
  // from a server copy.
  const [number, setNumber] = useState(() => {
    if (fromLink) return fromLink.toUpperCase();
    try {
      return (localStorage.getItem("shravs_recent_order_id") ?? "").toUpperCase();
    } catch {
      return "";
    }
  });
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  /** The order number for the "getting packed" note, once a lookup matched nothing */
  const [packed, setPacked] = useState<string | null>(null);

  async function lookUp(e: React.FormEvent) {
    e.preventDefault();
    const orderNumber = number.trim().replace(/^#/, "").toUpperCase();
    const mobile = phone.replace(/\D/g, "").slice(-10);
    setPacked(null);
    if (!orderNumber || mobile.length !== 10) {
      toast.error(t("msg.trackEmpty"));
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/orders/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, phone: mobile }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) {
        toast.error(data.error || t("msg.genericError"));
        return;
      }
      if (!res.ok || !data.order) {
        setOrder(null);
        setPacked(orderNumber);
        return;
      }
      setOrder(data.order);
      try {
        localStorage.setItem("shravs_recent_order_id", data.order.orderNumber);
        localStorage.setItem("shravs_recent_order_ref", data.order.id);
      } catch {}
    } catch {
      toast.error(t("msg.networkError"));
      setOrder(null);
    } finally {
      setLoading(false);
    }
  }

  const shipment = order?.shipment;
  const reached = order ? STEPS.indexOf(order.status) : -1;
  const directCourierLink = shipment?.trackingUrl || courierTrackingUrl(shipment?.courierName, shipment?.awb);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 lg:py-12">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-signal">{t("track.eyebrow")}</p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-ink">{t("track.title")}</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">{t("track.intro")}</p>
      </div>

      <form
        onSubmit={lookUp}
        noValidate
        className="mx-auto mt-8 grid max-w-2xl gap-4 rounded-2xl border hairline bg-paper p-5 shadow-sm sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:p-6"
      >
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gold">{t("track.orderLabel")}</span>
          <input
            name="order"
            value={number}
            onChange={(e) => setNumber(e.target.value.toUpperCase())}
            placeholder={t("track.orderPlaceholder")}
            autoComplete="off"
            className={FIELD}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gold">{t("track.phoneLabel")}</span>
          <div className="flex h-12 items-stretch overflow-hidden rounded-lg border hairline bg-cream/50 focus-within:border-signal">
            <span className="flex items-center border-r hairline px-3 text-sm text-ink-soft">+91</span>
            <input
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={14}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t("track.phonePlaceholder")}
              className="min-w-0 flex-1 bg-transparent px-3 text-sm focus:outline-none"
            />
          </div>
        </label>
        <button
          type="submit"
          disabled={loading}
          className="h-12 rounded-full bg-signal px-6 text-xs font-semibold uppercase tracking-wider text-cream shadow-sm transition-colors hover:bg-signal-dark disabled:cursor-wait disabled:opacity-60"
        >
          {loading ? t("track.loading") : t("track.button")}
        </button>
      </form>

      {packed !== null && !order && (
        <section role="status" className="mx-auto mt-10 max-w-2xl rounded-2xl border hairline bg-paper p-8 text-center shadow-sm">
          <Package className="mx-auto h-10 w-10 text-gold/70" />
          {packed && (
            <p className="mt-3 text-xs font-bold uppercase tracking-wider text-gold">
              {fillText(t("track.packedOrder"), { number: packed })}
            </p>
          )}
          <h2 className="mt-2 font-display text-2xl font-bold text-ink">{t("track.packedTitle")}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">{t("track.packedText")}</p>
          {settings.whatsappNumber && (
            <a
              href={buildWhatsAppLink(settings.whatsappNumber, fillText(t("track.whatsappMessage"), { number: packed }))}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-signal px-6 py-3 text-xs font-semibold uppercase tracking-wider text-cream transition-colors hover:bg-signal-dark"
            >
              <MessageCircle className="h-4 w-4" /> {t("track.askWhatsApp")}
            </a>
          )}
        </section>
      )}

      {order && (
        <div className="mt-10 rounded-2xl border hairline bg-paper p-6 sm:p-8 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b hairline pb-5">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-gold">{t("order.reference")}</span>
              <h2 className="text-xl sm:text-2xl font-bold font-display text-ink mt-0.5">#{order.orderNumber}</h2>
              <p className="text-xs text-ink-soft mt-1">
                {t("track.placedOn")} {new Date(order.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })} · {formatPrice(order.total)}
              </p>
              {refundText(t, order) && <p className="mt-1 text-xs font-semibold text-signal">{refundText(t, order)}</p>}
            </div>
            <span className="rounded-full border border-forest/30 bg-forest/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-forest">
              {statusText(t, order.status)}
            </span>
          </div>

          {/* Delivery Tracker */}
          <div className="mt-6">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold">
              <Truck className="h-4 w-4" /> {t("track.timeline")}
            </h3>

            <ol className="mt-4 grid grid-cols-5 gap-1 text-center text-[10px] sm:text-xs">
              {STEPS.map((step, i) => (
                <li key={step} className="flex flex-col items-center gap-2">
                  <span className={`h-1.5 w-full rounded-full ${i <= reached ? "bg-signal" : "bg-line"}`} />
                  <span className={i <= reached ? "font-semibold text-ink" : "text-ink-soft"}>{statusText(t, step)}</span>
                </li>
              ))}
            </ol>

            {shipment?.awb ? (
              <div className="mt-6 rounded-xl border border-line bg-cream/40 p-4 text-xs sm:text-sm leading-relaxed">
                <p>
                  {t("order.courier")} <strong>{shipment.courierName || "Express Courier"}</strong>
                  <br />
                  {t("order.awb")} <strong className="font-mono text-signal">{shipment.awb}</strong>
                  {shipment.etd && (
                    <>
                      <br />
                      {t("track.estimated")} <strong>{shipment.etd}</strong>
                    </>
                  )}
                </p>
                {directCourierLink && (
                  <div className="mt-3">
                    <a
                      href={directCourierLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-signal underline hover:text-ink"
                    >
                      {fillText(t("track.direct"), { courier: shipment.courierName || "courier" })}
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-5 text-xs sm:text-sm text-ink-soft">{t("track.preparing")}</p>
            )}
          </div>

          {/* Delivering To & Invoice CTA */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t hairline pt-6">
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-gold">{t("order.deliveringTo")}</span>
              <p className="mt-1 text-xs sm:text-sm text-ink leading-relaxed">
                <strong>{order.customer.name}</strong> ({order.customer.phone})
                <br />
                {order.shippingAddress.address}, {order.shippingAddress.city}, {order.shippingAddress.state} – {order.shippingAddress.pincode}
              </p>
            </div>
            <div className="flex flex-col justify-center sm:items-end gap-2.5">
              <a
                href={`/api/orders/${order.id}/invoice`}
                download={`Invoice-${order.orderNumber}.pdf`}
                className="inline-flex items-center gap-2 rounded-full bg-signal px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-cream shadow-sm hover:bg-ink transition-colors"
              >
                <FileText className="h-4 w-4" /> {t("track.download")}
              </a>
              <Link
                href={`/orders/${order.id}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-signal hover:underline"
              >
                <span>{t("track.view")}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      <p className="mt-10 text-center text-sm text-ink-soft">
        <Link href="/contact-us" className="underline underline-offset-4 hover:text-signal">
          {t("track.help")}
        </Link>
      </p>
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-sm text-ink-soft">…</div>}>
      <TrackOrderContent />
    </Suspense>
  );
}
