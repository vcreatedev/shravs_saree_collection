import { notFound } from "next/navigation";
import { getProductBySlug } from "@/lib/catalog";

/* A product that doesn't exist answers with a real 404 status. The check sits here, above the page's
   loading skeleton (loading.tsx): once that skeleton has been sent the status is fixed at 200, so the
   page's own notFound() comes too late for the status. The fetch is shared with the page's. */
export default async function ProductLayout({ children, params }: LayoutProps<"/product/[slug]">) {
  const { slug } = await params;
  if (!(await getProductBySlug(slug))) notFound();
  return children;
}
