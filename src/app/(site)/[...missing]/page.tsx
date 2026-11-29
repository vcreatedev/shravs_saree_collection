import type { Metadata } from "next";
import { notFound } from "next/navigation";

/* Any address the shop doesn't have lands here, so its 404 (../not-found.tsx) shows inside the header
   and footer rather than as Next's bare default page. Real routes always win over this catch-all. */
export const metadata: Metadata = { title: "Page not found" };

export default function MissingPage() {
  notFound();
}
