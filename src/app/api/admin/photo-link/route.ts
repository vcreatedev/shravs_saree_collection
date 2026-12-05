import { lookup, type LookupAddress, type LookupOptions } from "node:dns";
import http, { type IncomingMessage } from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";
import { NextResponse } from "next/server";
import { z } from "zod";
import { studioUser } from "@/lib/studio-auth";
import { rateLimit } from "@/lib/rate-limit";

/* The Studio's photo boxes: a photo from a link, http or https. The browser can't fetch most links itself
   (other sites don't allow it, and an https page can't load http), so the site fetches it for a signed-in
   editor and hands the photo back; the Studio then uploads it with the editor's own login. Public
   addresses only: every address it connects to is checked as it connects, redirects included, so a link
   can't reach the server's own network. */

const MAX_BYTES = 20 * 1024 * 1024;
const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);

const PRIVATE = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3],
] as const) PRIVATE.addSubnet(net, bits, "ipv4");
// Loopback, unspecified, NAT64 (can point at a private IPv4), unique-local, link-local, multicast. IPv4-mapped
// addresses (::ffff:10.0.0.1) need no rule: BlockList checks them against the IPv4 rules above.
for (const [net, bits] of [["::", 127], ["64:ff9b::", 96], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const)
  PRIVATE.addSubnet(net, bits, "ipv6");

const isPrivate = (address: string) => PRIVATE.check(address, isIP(address) === 6 ? "ipv6" : "ipv4");

/** A message for the editor, said as it is */
class LinkError extends Error {}
const NOT_PUBLIC = "That link points to a private address, so it can't be used.";

/** DNS lookup that refuses private addresses: runs as each connection is made, so a name can't switch to one later */
function publicLookup(host: string, options: LookupOptions, callback: (err: Error | null, address: string | LookupAddress[], family?: number) => void) {
  lookup(host, options, (err, address, family) => {
    if (err) return callback(err, address, family);
    const all = Array.isArray(address) ? address.map((a) => a.address) : [address];
    callback(all.some(isPrivate) ? new LinkError(NOT_PUBLIC) : null, address, family);
  });
}

function getPhoto(url: URL, redirectsLeft = 3): Promise<{ type: string; body: Buffer }> {
  return new Promise((resolve, reject) => {
    if (url.protocol !== "http:" && url.protocol !== "https:") return reject(new LinkError("Paste a link that starts with http:// or https://"));
    const host = url.hostname.replace(/^\[|\]$/g, "");
    // An address typed as numbers skips the lookup, so it is checked here
    if (isIP(host) && isPrivate(host)) return reject(new LinkError(NOT_PUBLIC));

    const onResponse = (res: IncomingMessage) => {
      const status = res.statusCode ?? 0;
      const type = String(res.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
      if (status >= 300 && status < 400 && res.headers.location) {
        res.resume();
        if (!redirectsLeft) return reject(new LinkError("That link sends you on too many times."));
        return getPhoto(new URL(res.headers.location, url), redirectsLeft - 1).then(resolve, reject);
      }
      if (status !== 200) {
        res.resume();
        return reject(new LinkError(`That link didn't give a photo (the site answered ${status}).`));
      }
      if (!PHOTO_TYPES.has(type)) {
        res.resume();
        return reject(new LinkError("That link is a web page, not a photo. Right-click the photo itself, choose Copy image address, and paste that."));
      }
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > MAX_BYTES) req.destroy(new LinkError("That photo is over 20 MB."));
        else chunks.push(chunk);
      });
      res.on("end", () => resolve({ type, body: Buffer.concat(chunks) }));
      res.on("error", reject);
    };

    const options = { lookup: publicLookup, timeout: 15_000, headers: { accept: "image/*", "user-agent": "Mozilla/5.0 (compatible; ShravsStudio/1.0)" } };
    const req = url.protocol === "https:" ? https.get(url, options, onResponse) : http.get(url, options, onResponse);
    req.on("timeout", () => req.destroy(new LinkError("That site took too long to answer.")));
    req.on("error", reject);
  });
}

const bodySchema = z.object({ url: z.string().trim().url().max(2048) });

export async function POST(request: Request) {
  const limited = rateLimit(request, { name: "photo-link", max: 30 });
  if (limited) return limited;
  if (!(await studioUser(request))) return NextResponse.json({ error: "Sign in to the Studio first." }, { status: 401 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Paste a full link, starting with http:// or https://" }, { status: 422 });

  try {
    const photo = await getPhoto(new URL(parsed.data.url));
    return new Response(new Uint8Array(photo.body), { headers: { "content-type": photo.type, "cache-control": "no-store" } });
  } catch (err) {
    const message = err instanceof LinkError ? err.message : "Couldn't get a photo from that link. Check it opens in your browser.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
