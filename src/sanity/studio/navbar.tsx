"use client";

import { ThemeColorProvider } from "@sanity/ui";
import type { NavbarProps } from "sanity";

/* The Studio's top bar in the wine of the site's header. The theme's dark
   scheme holds the header colours (theme.ts, --main-navigation-color). */
export function ShopNavbar(props: NavbarProps) {
  return (
    <ThemeColorProvider scheme="dark">
      <style>{HIDE + PHONE_SCROLL}</style>
      {props.renderDefault(props)}
    </ThemeColorProvider>
  );
}

/* Not for the shop's editors, and Sanity has no setting to turn them off: the Drafts / Published view
   switch (Published makes every form read-only), Sanity's Help menu and its "Upgrade your project" button. */
const HIDE = `
[data-testid="studio-navbar"] div:has(> [data-testid="global-perspective-menu-button"]),
[data-testid="studio-navbar"] [data-testid="button-resources-menu"],
[data-testid="studio-navbar"] button:has(svg[data-sanity-icon="bolt"]) { display: none !important; }
`;

/* On a phone Sanity scrolls the whole pane instead of the form, but its pop-ups (the category picker, menus)
   check the form's own box, which then scrolls off-screen, so they stay hidden. Scrolling the form itself
   keeps that box on screen. On a computer Sanity already scrolls it this way. */
const PHONE_SCROLL = `
[data-testid="document-panel-scroller"] { overflow: auto; }
`;
