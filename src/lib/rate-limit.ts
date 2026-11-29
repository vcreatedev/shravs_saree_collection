import { NextResponse } from "next/server";

/* A per-visitor limit for the public APIs, following VSN Vastraa's: at most
   `max` requests per `windowMs` from one IP to one API. Kept in the running
   server's memory, so it limits each server instance (Vercel reuses warm
   instances); enough to stop a script hammering a form or guessing order
   numbers, without a paid service. */
const hits = new Map<string, { start: number; count: number }>();

const visitor = (request: Request) =>
  (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";

/** null when the request may go ahead; otherwise the 429 response to send back */
export function rateLimit(
  request: Request,
  { name, max, windowMs = 60_000 }: { name: string; max: number; windowMs?: number }
): NextResponse | null {
  const now = Date.now();
  const key = `${name}:${visitor(request)}`;
  let entry = hits.get(key);
  if (!entry || now - entry.start >= windowMs) {
    entry = { start: now, count: 0 };
    hits.set(key, entry);
  }
  entry.count += 1;

  // forget visitors whose window has passed, so the map stays small
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (now - v.start >= windowMs) hits.delete(k);
  }

  if (entry.count <= max) return null;
  const retryAfter = Math.max(1, Math.ceil((entry.start + windowMs - now) / 1000));
  return NextResponse.json(
    { success: false, error: "Too many requests. Please wait a minute and try again." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}
