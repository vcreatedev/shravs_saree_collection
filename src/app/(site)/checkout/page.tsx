"use client";

import Script from "next/script";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { preconnect } from "react-dom";
import toast from "react-hot-toast";
import { useCartStore, cartCount, cartSubtotal, refreshCartPrices } from "@/store/cart-store";
import { shippingFor } from "@/lib/shipping";
import { formatPrice } from "@/lib/utils";
import { useMounted } from "@/lib/use-mounted";
import { useSiteSettings, useText } from "@/components/site-settings";
import { fillText } from "@/lib/site-text";
import type { CheckoutAddress } from "@/types";

type Delivery =
  | { status: "idle" | "checking" | "unserviceable" | "unknown" }
  | { status: "serviceable"; days: number | null };

const emptyAddress: CheckoutAddress = {
  customerName: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
};

export default function CheckoutPage() {
  const t = useText();
  const items = useCartStore((s) => s.items);
  const clear = useCartStore((s) => s.clear);
  const router = useRouter();
  const mounted = useMounted();
  // The payment window loads from here: connecting early saves its first round trips on Pay
  preconnect("https://api.razorpay.com");
  const [address, setAddress] = useState<CheckoutAddress>(emptyAddress);
  const [submitting, setSubmitting] = useState(false);
  const [delivery, setDelivery] = useState<Delivery>({ status: "idle" });
  const settings = useSiteSettings();

  useEffect(() => {
    refreshCartPrices();
  }, []);

  const subtotal = useMemo(() => cartSubtotal(items), [items]);
  // The same rule the server charges by
  const pieces = cartCount(items);
  const shipping = shippingFor(pieces, settings);
  const total = subtotal + shipping;

  function updateField<K extends keyof CheckoutAddress>(key: K, value: CheckoutAddress[K]) {
    setAddress((prev) => ({ ...prev, [key]: value }));
  }

  /** Checks with the courier partners as soon as a full pincode is typed. */
  async function updatePincode(value: string) {
    const pincode = value.replace(/\D/g, "").slice(0, 6);
    updateField("pincode", pincode);
    if (pincode.length !== 6) {
      setDelivery({ status: "idle" });
      return;
    }
    setDelivery({ status: "checking" });
    try {
      const res = await fetch(`/api/delivery/check?pincode=${pincode}`);
      const data = await res.json();
      setDelivery(res.ok ? data : { status: "unknown" });
    } catch {
      setDelivery({ status: "unknown" });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (items.length === 0 || submitting) return;
    if (delivery.status === "unserviceable") {
      toast.error(fillText(t("msg.noDelivery"), { pincode: address.pincode }));
      return;
    }
    setSubmitting(true);

    try {
      const res = await fetch("/api/checkout/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, address, paymentMethod: "RAZORPAY" }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || t("msg.genericError"));
        setSubmitting(false);
        return;
      }

      if (!window.Razorpay) {
        toast.error(t("msg.gatewayLoading"));
        setSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: settings.storeName,
        description: "Order payment",
        order_id: data.razorpayOrderId,
        prefill: {
          name: data.customerName,
          email: data.email,
          contact: data.phone,
        },
        theme: { color: "#64132f" },
        handler: async (response) => {
          const verifyRes = await fetch("/api/checkout/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: data.orderId, ...response }),
          });
          const verifyData = await verifyRes.json();
          if (verifyRes.ok) {
            clear();
            const orderId = verifyData.orderId;
            const orderNumber = verifyData.orderNumber || data.orderNumber || orderId;

            // Automatically trigger official invoice PDF download
            try {
              const invoiceUrl = `/api/orders/${orderId}/invoice`;
              const dlLink = document.createElement("a");
              dlLink.href = invoiceUrl;
              dlLink.setAttribute("download", `Invoice-${orderNumber}.pdf`);
              document.body.appendChild(dlLink);
              dlLink.click();
              document.body.removeChild(dlLink);
            } catch (dlErr) {
              console.warn("Auto invoice download failed:", dlErr);
            }

            // Remember recent order in browser localStorage
            try {
              localStorage.setItem("shravs_recent_order_id", String(orderNumber));
              localStorage.setItem("shravs_recent_order_ref", String(orderId));
            } catch {}

            toast.success(t("checkout.paid"));
            router.push(`/orders/${verifyData.orderId}?new=1`);
          } else {
            toast.error(verifyData.error || t("msg.verifyFailed"));
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => {
            toast(t("checkout.cancelled"), { icon: "⚠️" });
            setSubmitting(false);
          },
        },
      });
      rzp.open();
    } catch {
      toast.error(t("msg.networkError"));
      setSubmitting(false);
    }
  }

  if (!mounted) return null;

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">{t("checkout.emptyTitle")}</h1>
        <Link
          href="/shop"
          className="mt-6 inline-block rounded-full bg-ink px-6 py-3 text-sm font-medium text-cream hover:bg-signal"
        >
          {t("checkout.continue")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 lg:py-12">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <h1 className="font-display text-3xl font-bold">{t("checkout.title")}</h1>

      <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_380px]">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
              {t("checkout.shipping")}
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input
                required
                autoComplete="name"
                placeholder={t("checkout.name")}
                value={address.customerName}
                onChange={(e) => updateField("customerName", e.target.value)}
                className="w-full rounded-lg sm:col-span-2 border hairline bg-paper px-4 py-3 text-sm focus:border-signal focus:outline-none"
              />
              <input
                required
                type="email"
                autoComplete="email"
                placeholder={t("checkout.email")}
                value={address.email}
                onChange={(e) => updateField("email", e.target.value)}
                className="w-full rounded-lg border hairline bg-paper px-4 py-3 text-sm focus:border-signal focus:outline-none"
              />
              <input
                required
                type="tel"
                autoComplete="tel"
                placeholder={t("checkout.phone")}
                value={address.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                className="w-full rounded-lg border hairline bg-paper px-4 py-3 text-sm focus:border-signal focus:outline-none"
              />
              <input
                required
                autoComplete="street-address"
                placeholder={t("checkout.address")}
                value={address.address}
                onChange={(e) => updateField("address", e.target.value)}
                className="w-full rounded-lg sm:col-span-2 border hairline bg-paper px-4 py-3 text-sm focus:border-signal focus:outline-none"
              />
              <input
                required
                autoComplete="address-level2"
                placeholder={t("checkout.city")}
                value={address.city}
                onChange={(e) => updateField("city", e.target.value)}
                className="w-full rounded-lg border hairline bg-paper px-4 py-3 text-sm focus:border-signal focus:outline-none"
              />
              <input
                required
                autoComplete="address-level1"
                placeholder={t("checkout.state")}
                value={address.state}
                onChange={(e) => updateField("state", e.target.value)}
                className="w-full rounded-lg border hairline bg-paper px-4 py-3 text-sm focus:border-signal focus:outline-none"
              />
              <div>
                <input
                  required
                  inputMode="numeric"
                  pattern="\d{6}"
                  title="A 6-digit pincode"
                  autoComplete="postal-code"
                  placeholder={t("checkout.pincode")}
                  value={address.pincode}
                  onChange={(e) => updatePincode(e.target.value)}
                  className="w-full rounded-lg border hairline bg-paper px-4 py-3 text-sm focus:border-signal focus:outline-none"
                />
                {delivery.status !== "idle" && delivery.status !== "unknown" && (
                  <p
                    aria-live="polite"
                    className={`mt-1.5 text-xs ${delivery.status === "unserviceable" ? "text-signal" : "text-forest"}`}
                  >
                    {delivery.status === "checking" && t("checkout.checking")}
                    {delivery.status === "unserviceable" && t("checkout.noDelivery")}
                    {delivery.status === "serviceable" &&
                      (delivery.days ? fillText(t("checkout.deliversIn"), { days: delivery.days + 1 }) : t("checkout.deliversHere"))}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
              {t("checkout.payment")}
            </h2>
            <div className="mt-4 flex items-center gap-3 rounded-lg border-2 border-ink p-4">
              <div>
                <p className="text-sm font-medium">{t("checkout.payOnline")}</p>
                <p className="text-xs text-ink-soft">{t("checkout.payOnlineNote")}</p>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-signal py-4 text-sm font-semibold uppercase tracking-wide text-paper transition-colors hover:bg-signal-dark disabled:opacity-60"
          >
            {submitting ? t("checkout.processing") : fillText(t("checkout.pay"), { amount: formatPrice(total) })}
          </button>
        </form>

        <div className="h-max rounded-2xl border hairline bg-paper p-6">
          <h2 className="text-lg font-semibold">{t("checkout.summary")}</h2>
          <ul className="mt-4 space-y-4">
            {items.map((item) => (
              <li key={`${item.productId}-${item.variantKey}-${item.color}-${item.size}`} className="flex min-w-0 gap-3">
                <div className="relative h-16 w-14 flex-shrink-0 overflow-hidden rounded-md bg-cream">
                  {item.image && (
                    <Image src={item.image} alt={item.name} fill className="object-cover" sizes="56px" />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <p className="break-words font-medium leading-tight">{item.name}</p>
                    {(item.color || item.size) && (
                      <p className="text-xs text-ink-soft">{[item.color, item.size].filter(Boolean).join(" / ")}</p>
                    )}
                    <p className="text-xs text-ink-soft">Qty {item.quantity}</p>
                  </div>
                  <p className="whitespace-nowrap font-medium">{formatPrice(item.price * item.quantity)}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-6 space-y-2 border-t hairline pt-4 text-sm">
            <div className="flex justify-between text-ink-soft">
              <span>{t("checkout.subtotal")}</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            <div className="flex justify-between text-ink-soft">
              <span>{t("checkout.shippingFee")}</span>
              <span>{shipping === 0 ? t("checkout.free") : formatPrice(shipping)}</span>
            </div>
            {shipping > 0 && (
              <p className="text-xs text-gold">{fillText(t("bag.addForFree"), { count: String(settings.freeShippingItems - pieces) })}</p>
            )}
            <div className="flex justify-between border-t hairline pt-2 text-lg font-semibold">
              <span>{t("checkout.total")}</span>
              <span>{formatPrice(total)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
