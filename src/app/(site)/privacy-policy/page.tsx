import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PolicyContent, policyMetadata } from "@/components/policy-page";
import { getPolicyPage } from "@/lib/catalog";

export async function generateMetadata(): Promise<Metadata> {
  return policyMetadata(await getPolicyPage("privacy-policy"), "/privacy-policy", "Privacy Policy", "Review the privacy policy for Shravs Saree Collection. Understand how we collect, protect, and handle your personal data and payment security.");
}

/* The page's text is edited in the Studio: Pages → Policy & Legal Pages. */
export default async function PrivacyPolicyPage() {
  const page = await getPolicyPage("privacy-policy");
  if (!page) notFound();
  return <PolicyContent page={page} />;
}
