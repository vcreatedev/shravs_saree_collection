import { NotFoundView } from "@/components/not-found-view";

/* The full 404, with pieces customers love, for an address the shop doesn't have. Sent only with this
   route, so the rest of the shop doesn't carry its product cards. */
export default function NotFound() {
  return <NotFoundView withPicks />;
}
