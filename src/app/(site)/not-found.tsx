import { NotFoundView } from "@/components/not-found-view";

/* The 404 for the rest of the shop, e.g. a product that has gone: the light version (no product cards),
   since Next.js sends it along with every shop page. Unknown addresses get the full one. */
export default function NotFound() {
  return <NotFoundView />;
}
