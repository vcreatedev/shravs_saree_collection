import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PolicyContent, policyMetadata } from "@/components/policy-page";
import { getPolicyPage } from "@/lib/catalog";

export async function generateMetadata(): Promise<Metadata> {
  return policyMetadata(await getPolicyPage("terms-and-conditions"), "/terms-and-conditions", "Terms & Conditions", "Review the terms and conditions for ordering handpicked sarees and ethnic apparel at Shravs Saree Collection.");
}

/* The page's text is edited in the Studio: Pages → Policy & Legal Pages. */
export default async function TermsPage() {
  const page = await getPolicyPage("terms-and-conditions");
  if (!page) notFound();
  return <PolicyContent page={page} />;
}
