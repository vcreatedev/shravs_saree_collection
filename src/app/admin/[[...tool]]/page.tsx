import { NextStudio } from "next-sanity/studio";
import config from "../../../../sanity.config";

export { metadata, viewport } from "next-sanity/studio";

/* The Sanity Studio: products, collections, homepage, pages, settings, and
   the Orders and Overview tools. Signing in uses the editor's Sanity account;
   only members of the project get in. */
export const dynamic = "force-static";

export default function AdminStudioPage() {
  // Light only, as the theme (sanity/studio/theme.ts) is: on a computer set to dark mode, Sanity's
  // newer colours otherwise turn dark while the panes stay light, and field labels go pale grey.
  return <NextStudio config={config} scheme="light" />;
}
