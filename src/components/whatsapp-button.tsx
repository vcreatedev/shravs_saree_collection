"use client";

import { buildWhatsAppLink, generalInquiryMessage } from "@/lib/whatsapp";
import { useSiteSettings, useText } from "@/components/site-settings";

/** Floating WhatsApp button on every page, as on Mayuri: a disc in the theme's band colour with a
 * gold edge and gold WhatsApp mark, so it follows the Site Theme and the theme button. Sits above the
 * tab bar on phones and tablets; on desktop a "Chat with us" label slides out on hover. */
export function WhatsAppButton() {
  const settings = useSiteSettings();
  const t = useText();
  if (!settings.whatsappNumber) return null;
  const href = buildWhatsAppLink(settings.whatsappNumber, settings.whatsappDefaultMessage || generalInquiryMessage(settings.storeName));
  const label = t("header.whatsapp");

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="whatsapp-float group fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-40 flex items-center tap-highlight-none lg:bottom-8 lg:right-8 [@media(orientation:landscape)_and_(max-height:500px)]:bottom-4"
    >
      <span className="pointer-events-none mr-3 hidden translate-x-2 whitespace-nowrap rounded-full bg-band px-4 py-2 text-xs font-medium tracking-wide text-band-fg opacity-0 shadow-lg ring-1 ring-gold/50 transition-[opacity,transform] duration-500 ease-out group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 lg:block">
        {label}
      </span>
      <span className="relative block h-11 w-11 transition-transform duration-500 ease-out group-hover:scale-105 group-active:scale-95 lg:h-12 lg:w-12">
        <span aria-hidden className="whatsapp-ring absolute inset-0 rounded-full bg-gold" />
        <span className="relative grid h-full w-full place-items-center rounded-full bg-band text-gold shadow-[0_6px_16px_rgb(0_0_0/0.35)] ring-1 ring-gold/70">
          {/* The WhatsApp mark (Simple Icons, CC0), in the theme's gold */}
          <svg viewBox="0 0 24 24" aria-hidden className="h-[52%] w-[52%]" fill="currentColor">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
          </svg>
        </span>
      </span>
    </a>
  );
}
