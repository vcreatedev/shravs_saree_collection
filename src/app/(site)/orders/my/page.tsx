"use client";

import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";
import { Download, Package } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { refundText, statusText } from "@/lib/site-text";
import type { OrderStatus } from "@/types";
import { useText } from "@/components/site-settings";

/** One order as the list shows it (app/api/orders/my). */
type OrderSummary = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: string;
  payment: { refundedAt?: string };
  total: number;
  createdAt: string;
  items: { _key: string; name: string; image: string; quantity: number }[];
};


export default function MyOrdersPage() {
  const t = useText();
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<OrderSummary[] | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/orders/my", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || t("msg.genericError"));
        setLoading(false);
        return;
      }
      setOrders(data.orders);
      if (data.orders.length === 0) {
        toast(t("msg.noOrders"), { icon: "🔍" });
      }
    } catch {
      toast.error(t("msg.networkError"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 lg:py-12">
      <p className="text-xs font-semibold uppercase tracking-wide text-signal">{t("myOrders.eyebrow")}</p>
      <h1 className="mt-2 font-display text-3xl font-bold">{t("myOrders.title")}</h1>
      <p className="mt-2 text-sm text-ink-soft">
        {t("myOrders.intro")}
      </p>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4 sm:flex-row">
        <input
          required
          type="email"
          placeholder={t("myOrders.email")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="flex-1 rounded-lg border hairline bg-paper px-4 py-3 text-sm focus:border-signal focus:outline-none"
        />
        <input
          required
          type="tel"
          placeholder={t("myOrders.phone")}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="flex-1 rounded-lg border hairline bg-paper px-4 py-3 text-sm focus:border-signal focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-full bg-ink px-6 py-3 text-sm font-semibold uppercase tracking-wide text-cream transition-colors hover:bg-signal disabled:opacity-60"
        >
          {loading ? t("myOrders.searching") : t("myOrders.find")}
        </button>
      </form>

      {orders && orders.length > 0 && (
        <ul className="mt-10 divide-y hairline border-y hairline">
          {orders.map((order) => (
            <li key={order.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
              <div className="flex items-start gap-3">
                <Package className="mt-0.5 h-5 w-5 flex-shrink-0 text-ink-soft" />
                <div>
                  <Link
                    href={`/orders/${order.id}`}
                    className="text-sm font-semibold hover:text-signal"
                  >
                    #{order.orderNumber}
                  </Link>
                  <p className="text-xs text-ink-soft">
                    {new Date(order.createdAt).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}{" "}
                    · {order.items.length} item{order.items.length === 1 ? "" : "s"} ·{" "}
                    {statusText(t, order.status)}
                    {refundText(t, order) && ` · ${refundText(t, order)}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-sm font-semibold">{formatPrice(order.total)}</span>
                <a
                  href={`/api/orders/${order.id}/invoice`}
                  download
                  className="flex items-center gap-1.5 rounded-full border hairline px-4 py-2 text-xs font-semibold uppercase tracking-wide hover:border-ink"
                >
                  <Download className="h-3.5 w-3.5" /> Invoice
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}

      {orders && orders.length === 0 && (
        <div className="mt-10 rounded-xl border hairline bg-paper py-16 text-center">
          <p className="text-lg font-semibold">{t("myOrders.none")}</p>
          <p className="mt-2 text-sm text-ink-soft">
            {t("myOrders.hint")}
          </p>
        </div>
      )}
    </div>
  );
}
