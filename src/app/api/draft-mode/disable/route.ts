import { draftMode } from "next/headers";

/* Leaves preview: back to the published site */
export async function GET(request: Request) {
  (await draftMode()).disable();
  return Response.redirect(new URL("/", request.url));
}
