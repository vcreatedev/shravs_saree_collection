/* Whether the page now showing was reached with the browser's Back / Forward (as on Mayuri), so a page
   can bring back how the shopper left it (the shop's filters, for one) instead of starting afresh.

   Next.js draws the page as soon as it hears "popstate", so the listener has to run before Next's own:
   BACK_NAV_SCRIPT is an inline script in <head> (app/layout.tsx), there before Next's code. It notes the
   address; isBackNavigation is true for that address only, for a few seconds. */

type BackNav = { key: string; at: number };
declare global {
  interface Window {
    __backNav?: BackNav;
  }
}

export const BACK_NAV_SCRIPT = `addEventListener("popstate",function(){window.__backNav={key:location.pathname+location.search,at:Date.now()}});`;

export function isBackNavigation(): boolean {
  if (typeof window === "undefined") return false;
  const pop = window.__backNav;
  return Boolean(pop && pop.key === location.pathname + location.search && Date.now() - pop.at < 10_000);
}
