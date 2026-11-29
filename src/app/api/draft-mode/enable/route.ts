import { defineEnableDraftMode } from "next-sanity/draft-mode";
import { client } from "@/sanity/client";

/* Turns on preview for the editor's browser only, as on VSN Vastraa. The Studio's Presentation tab
   sends a one-time secret, which is checked against Sanity with the read token, so nobody else can
   switch it on. */
const { GET: enable } = defineEnableDraftMode({
  client: client.withConfig({ token: process.env.SANITY_API_READ_TOKEN, useCdn: false }),
});

export async function GET(request: Request) {
  if (!process.env.SANITY_API_READ_TOKEN) {
    return new Response("Preview is not set up: add SANITY_API_READ_TOKEN to the site's environment.", { status: 501 });
  }
  return enable(request);
}
