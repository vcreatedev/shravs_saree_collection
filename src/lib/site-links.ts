/* The header menu and footer links as the live site shows them. Storefront Settings → Menu &
   Footer Links replaces them; lists and titles it leaves empty use these. */

export type SiteLink = { label: string; href: string };

export const MENU_LINKS: SiteLink[] = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Collections" },
  { href: "/shop?tag=new", label: "New Arrivals" },
  { href: "/shop?sort=rating", label: "Best Sellers" },
  { href: "/orders/my", label: "My Orders" },
  { href: "/wishlist", label: "Wishlist" },
  { href: "/contact-us", label: "Contact" },
];

export const FOOTER_QUICK_TITLE = "Quick Links";
export const FOOTER_QUICK_LINKS: SiteLink[] = [
  { href: "/shop", label: "Collections" },
  { href: "/shop?tag=new", label: "New Arrivals" },
  { href: "/shop?sort=rating", label: "Best Sellers" },
  { href: "/orders/track", label: "Track Order" },
  { href: "/contact-us", label: "Contact" },
];

export const FOOTER_POLICY_TITLE = "Customer Info";
export const FOOTER_POLICY_LINKS: SiteLink[] = [
  { href: "/shipping-policy", label: "Shipping Policy" },
  { href: "/refund-policy", label: "Returns & Refunds" },
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/terms-and-conditions", label: "Terms and Conditions" },
];

export const FOOTER_CONTACT_TITLE = "Contact Info";

/** "Home, Collections, New Arrivals" - the built-in list, for the Studio's field descriptions */
export const describeLinks = (links: SiteLink[]) => links.map((l) => l.label).join(", ");
