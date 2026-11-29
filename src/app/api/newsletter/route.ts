import { NextResponse } from "next/server";
import { z } from "zod";
import { sendNewsletterSignupEmail } from "@/lib/email";
import { getSiteSettings } from "@/lib/catalog";
import { rateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({ email: z.string().trim().toLowerCase().max(200).email() });

/* The footer's newsletter box: emails the address to the store (lib/email.ts), as on VSN Vastraa */
export async function POST(request: Request) {
  const limited = rateLimit(request, { name: "newsletter", max: 5 });
  if (limited) return limited;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  const result = await sendNewsletterSignupEmail(parsed.data.email, await getSiteSettings());
  if (!result.sent && !result.reason?.includes("not configured")) {
    console.error("[newsletter] Email failed:", result.reason);
    return NextResponse.json({ error: "Could not sign you up right now. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}
