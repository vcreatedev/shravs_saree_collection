import { NextResponse } from "next/server";
import { finishRejection } from "@/lib/orders";
import { rateLimit } from "@/lib/rate-limit";
import { studioUser } from "@/lib/studio-auth";

const DATASETS = ["production", "development"];

export async function POST(req: Request) {
  const limited = rateLimit(req, { name: "orders-reject", max: 30 });
  if (limited) return limited;
  // Only a signed-in Studio editor may cancel an order (the Orders tool sends their Sanity login).
  if (!(await studioUser(req))) return NextResponse.json({ result: "not-allowed", error: "Not allowed." }, { status: 401 });
  const { orderId, dataset, reason } = await req.json().catch(() => ({}));
  if (!orderId || (dataset && !DATASETS.includes(dataset))) {
    return NextResponse.json({ result: "bad-request" }, { status: 400 });
  }

  try {
    const { status, ...outcome } = await finishRejection(String(orderId), typeof reason === "string" ? reason.trim().slice(0, 300) : "");
    return NextResponse.json(outcome, { status });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[orders] Could not finish the rejection:", message);
    return NextResponse.json({ result: "error", error: message }, { status: 500 });
  }
}
