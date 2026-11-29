import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PolicyContent, policyMetadata } from "@/components/policy-page";
import { getPolicyPage } from "@/lib/catalog";

export async function generateMetadata(): Promise<Metadata> {
  return policyMetadata(await getPolicyPage("refund-policy"), "/refund-policy", "Refund & Cancellation Policy", "Read our clear 7-day return and refund policy at Shravs Saree Collection. Hassle-free cancellations, simple returns, and transparent timelines.");
}

/* The page's text is edited in the Studio: Pages → Policy & Legal Pages. */
export default async function RefundPolicyPage() {
  const page = await getPolicyPage("refund-policy");
  if (!page) notFound();
  return <PolicyContent page={page} />;
}
