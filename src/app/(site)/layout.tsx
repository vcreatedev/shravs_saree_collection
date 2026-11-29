import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { CartDrawer } from "@/components/cart-drawer";
import { BottomNav } from "@/components/bottom-nav";
import { SiteSettingsProvider } from "@/components/site-settings";
import { SmoothScroll } from "@/components/smooth-scroll";
import { SplashScreen } from "@/components/splash-screen";
import { getSiteSettings } from "@/lib/catalog";
import { draftMode } from "next/headers";
import { VisualEditing } from "next-sanity/visual-editing";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { dataset } from "@/sanity/env";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, { isEnabled: preview }] = await Promise.all([getSiteSettings(), draftMode()]);
  return (
    <SiteSettingsProvider settings={settings}>
      <SplashScreen />
      <SmoothScroll />
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter settings={settings} />
      <WhatsAppButton />
      <BottomNav />
      <CartDrawer />
      {/* Compare the current theme with the earlier ones - dev site and local runs only */}
      {dataset !== "production" && <ThemeSwitcher />}
      {/* Previewing from the Studio's Presentation tab: the page refreshes as drafts change */}
      {preview && <VisualEditing />}
    </SiteSettingsProvider>
  );
}
