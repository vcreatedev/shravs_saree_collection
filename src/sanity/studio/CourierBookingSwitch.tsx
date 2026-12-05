import { useEffect, useState } from "react";
import { useClient } from "sanity";
import { Button, Card, Flex, Select, Text } from "@sanity/ui";
import { useToast } from "@sanity/ui/toast";

type Booking = { auto: boolean; choice: string };

const CHOICES = [
  ["recommended", "Shiprocket's recommended courier"],
  ["cheapest", "Cheapest courier"],
  ["fastest", "Fastest courier"],
  ["rated", "Best rated courier"],
] as const;

const READ = `{
  "auto": coalesce(*[_id == "drafts.siteSettings"][0].autoBookShipment, *[_id == "siteSettings"][0].autoBookShipment, false),
  "choice": coalesce(*[_id == "drafts.siteSettings"][0].courierChoice, *[_id == "siteSettings"][0].courierChoice, "recommended")
}`;

/* At the top of Orders: whether each paid order's courier is booked automatically (sent to Shiprocket with
   the chosen courier and a pickup request, lib/fulfilment) or by hand with the order's Approve & Book Courier button. The same
   setting as Storefront Settings → Shipping & Delivery, saved at once like the Theme: on the published
   settings, and on their draft if there is one, so publishing that draft later keeps it. */
export function CourierBookingSwitch() {
  const client = useClient({ apiVersion: "2026-02-01" });
  const toast = useToast();
  const [booking, setBooking] = useState<Booking | null>(null);

  useEffect(() => {
    client.fetch<Booking>(READ).then(setBooking, () => {});
  }, [client]);

  const save = async (next: Booking) => {
    const before = booking;
    setBooking(next);
    try {
      const hasDraft = Boolean(await client.fetch(`count(*[_id == "drafts.siteSettings"])`));
      const set = { autoBookShipment: next.auto, courierChoice: next.choice };
      const tx = client.transaction().createIfNotExists({ _id: "siteSettings", _type: "siteSettings" }).patch("siteSettings", (p) => p.set(set));
      if (hasDraft) tx.patch("drafts.siteSettings", (p) => p.set(set));
      await tx.commit();
      toast.push({ status: "success", title: next.auto ? "Couriers are now booked automatically after payment" : "Couriers are now booked by hand" });
    } catch (err) {
      setBooking(before);
      toast.push({ status: "error", title: "Could not change courier booking", description: (err as Error).message });
    }
  };

  if (!booking) return null;
  return (
    <Card padding={3} tone={booking.auto ? "positive" : "transparent"} style={{ borderBottom: "1px solid var(--card-border-color)" }}>
      <Flex align="center" gap={3} wrap="wrap">
        <Text size={1} weight="semibold">
          Courier booking
        </Text>
        <Flex gap={1} role="radiogroup" aria-label="Courier booking">
          {[false, true].map((auto) => (
            <Button
              key={String(auto)}
              role="radio"
              aria-checked={booking.auto === auto}
              text={auto ? "Automatic" : "By hand"}
              mode={booking.auto === auto ? "default" : "ghost"}
              tone={booking.auto === auto ? "primary" : "default"}
              fontSize={1}
              padding={2}
              onClick={() => booking.auto !== auto && save({ ...booking, auto })}
            />
          ))}
        </Flex>
        {booking.auto && (
          <Select fontSize={1} padding={2} value={booking.choice} onChange={(e) => save({ ...booking, choice: e.currentTarget.value })} style={{ width: 260 }}>
            {CHOICES.map(([value, title]) => (
              <option key={value} value={value}>
                {title}
              </option>
            ))}
          </Select>
        )}
        <Text size={1} muted style={{ flex: 1, minWidth: 220 }}>
          {booking.auto
            ? "Every paid order is sent to Shiprocket on its own: courier booked and pickup requested."
            : "Book each paid order yourself below, with ⚡ Approve & Book Courier."}
        </Text>
      </Flex>
    </Card>
  );
}
