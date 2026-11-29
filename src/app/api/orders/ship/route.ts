import { NextResponse } from "next/server";
import { bookShipmentOnce } from "@/lib/orders";
import { rateLimit } from "@/lib/rate-limit";
import { studioUser } from "@/lib/studio-auth";

const DATASETS = ["production", "development"];

export async function POST(req: Request) {
  const limited = rateLimit(req, { name: "orders-ship", max: 30 });
  if (limited) return limited;
  // Only a signed-in Studio editor may book a courier (the Orders tool sends their Sanity login).
  if (!(await studioUser(req))) return NextResponse.json({ result: "not-allowed", error: "Not allowed." }, { status: 401 });
  const { orderId, dataset, courierId } = await req.json().catch(() => ({}));
  if (!orderId || (dataset && !DATASETS.includes(dataset))) {
    return NextResponse.json({ result: "bad-request" }, { status: 400 });
  }

  try {
    const { status, result } = await bookShipmentOnce(String(orderId), dataset, courierId);
    return NextResponse.json({ result }, { status });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[orders] Could not book the shipment:", message);
    return NextResponse.json({ result: "error", error: message }, { status: 500 });
  }
}
