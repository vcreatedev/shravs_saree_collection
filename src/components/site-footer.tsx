import Link from "next/link";
import Image from "next/image";
import {
  Truck,
  Award,
  ShieldCheck,
  RotateCcw,
  Heart,
  Sparkles,
  MessageCircle,
  Mail,
  Phone,
  MapPin,
  Clock,
  ChevronDown,
  type LucideIcon,
} from "lucide-react";
import type { SiteSettings } from "@/lib/catalog";
import { buildWhatsAppLink, generalInquiryMessage } from "@/lib/whatsapp";
import { NewsletterForm } from "@/components/newsletter-form";
import { siteText } from "@/lib/site-text";

// The icons a trust badge can use - the Studio lists the same names
// (schemaTypes/homepageSections.ts).
const BADGE_ICONS: Record<string, LucideIcon> = {
  truck: Truck,
  award: Award,
  shield: ShieldCheck,
  returns: RotateCcw,
  heart: Heart,
  sparkles: Sparkles,
};

// py-1 makes each link a comfortable tap target on phones (WCAG 2.2 target size)
const LINK_CLASS = "inline-block py-1 text-[13px] text-band-fg/70 transition-colors hover:text-band-accent";

function LinkList({ links }: { links: { href: string; label: string }[] }) {
  return (
    <ul className="space-y-1">
      {links.map((link) => (
        <li key={`${link.href}-${link.label}`}>
          <Link href={link.href} className={LINK_CLASS}>
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

// Social icons, as on Mayuri's footer (simple outline glyphs in the theme's gold)
const SVG = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, className: "relative h-[18px] w-[18px]" } as const;
const SOCIALS = [
  {
    key: "instagramUrl",
    label: "Instagram",
    icon: (
      <svg {...SVG}>
        <rect x="4" y="4" width="16" height="16" rx="4.5" />
        <circle cx="12" cy="12" r="3.8" />
        <circle cx="16.8" cy="7.2" r="0.7" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    key: "facebookUrl",
    label: "Facebook",
    icon: (
      <svg {...SVG}>
        <path d="M15.5 4.5H14a3.5 3.5 0 0 0-3.5 3.5v12.5" />
        <path d="M8 11.5h6.5" />
      </svg>
    ),
  },
  {
    key: "youtubeUrl",
    label: "YouTube",
    icon: (
      <svg {...SVG}>
        <rect x="2.5" y="5.5" width="19" height="13" rx="3.5" />
        <path d="M10.2 9.3 15 12l-4.8 2.7V9.3Z" fill="currentColor" />
      </svg>
    ),
  },
] as const;

function ContactList({ settings }: { settings: SiteSettings }) {
  return (
    <div className="space-y-1.5 text-[13px] text-band-fg/70 [&>*]:py-1 [&_svg]:text-gold">
      {settings.whatsappNumber && (
        <a
          href={buildWhatsAppLink(settings.whatsappNumber, settings.whatsappDefaultMessage || generalInquiryMessage(settings.storeName))}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2.5 transition-colors hover:text-band-accent"
        >
          <MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          {siteText(settings.text, "footer.whatsapp")}
        </a>
      )}
      <a href={settings.phoneLink} className="flex items-center gap-2.5 transition-colors hover:text-band-accent">
        <Phone className="h-4 w-4 shrink-0" strokeWidth={1.75} />
        {settings.displayPhone}
      </a>
      <a
        href={`mailto:${settings.supportEmail}`}
        className="flex items-center gap-2.5 break-all transition-colors hover:text-band-accent"
      >
        <Mail className="h-4 w-4 shrink-0" strokeWidth={1.75} />
        {settings.supportEmail}
      </a>
      <p className="flex items-center gap-2.5">
        <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.75} />
        {settings.location}
      </p>
      <p className="flex items-center gap-2.5">
        <Clock className="h-4 w-4 shrink-0" strokeWidth={1.75} />
        {settings.supportHours}
      </p>
    </div>
  );
}

function Logo({ src, size, alt }: { src: string; size: string; alt: string }) {
  return (
    <span className={`relative block shrink-0 overflow-hidden rounded-full ring-1 ring-gold/70 ${size}`}>
      {src && <Image src={src} alt={alt} fill sizes="80px" className="object-cover" />}
    </span>
  );
}

/** The store's logo, name and line about itself, over its social links */
function Brand({ settings }: { settings: SiteSettings }) {
  const socials = SOCIALS.filter((s) => settings[s.key]);
  return (
    <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
      <div className="flex flex-col items-center gap-3 lg:flex-row">
        <Logo src={settings.logo} size="h-16 w-16" alt="" />
        <p className="font-display text-xl font-bold leading-snug">{settings.storeName}</p>
      </div>
      <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-band-fg/70">{settings.footerAbout}</p>
      {/* Storefront Settings → Footer: Instagram, Facebook, YouTube; each shows once it has a link */}
      {socials.length > 0 && (
        <ul className="mt-5 flex gap-3">
          {socials.map((s) => (
            <li key={s.key}>
              <a
                href={settings[s.key]}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${settings.storeName} on ${s.label}`}
                title={s.label}
                className="group relative grid h-10 w-10 place-items-center rounded-full border border-gold/40 text-gold"
              >
                {/* The hover fill fades in with opacity only, so it stays on the compositor */}
                <span aria-hidden className="absolute inset-0 rounded-full bg-gold/15 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                {s.icon}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const HEADING_CLASS = "text-xs font-semibold uppercase tracking-[0.18em] text-gold";

export function SiteFooter({ settings }: { settings: SiteSettings }) {
  const SECTIONS = [
    // Storefront Settings → Menu & Footer Links (lib/site-links.ts when empty)
    { title: settings.footerQuickTitle, body: <LinkList links={settings.footerQuickLinks} /> },
    { title: settings.footerPolicyTitle, body: <LinkList links={settings.footerPolicyLinks} /> },
    { title: settings.footerContactTitle, body: <ContactList settings={settings} /> },
  ];
  return (
    // The bottom padding is the phone tab bar's height, so the copyright keeps the same gap below it as above;
    // the copyright's side padding keeps it clear of the WhatsApp button beside it.
    <footer className="w-full border-t border-gold/40 bg-band pb-[calc(4.25rem+1px+env(safe-area-inset-bottom,0px))] text-band-fg lg:pb-0 [@media(orientation:landscape)_and_(max-height:500px)]:pb-0">
      {/* The shop's promises first, in a strip of their own */}
      {settings.trustBadges.length > 0 && (
        <div className="border-b border-band-line">
          {/* One equal column per badge from sm up, however many the Studio lists; on phones two
              per row, with an odd last badge centred across the row */}
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-5 px-4 py-6 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none lg:px-8">
            {settings.trustBadges.map((badge) => {
              const Icon = BADGE_ICONS[badge.icon] ?? Sparkles;
              return (
                <div key={badge.title} className="flex flex-col items-center gap-2 text-center lg:flex-row lg:justify-center lg:gap-3 lg:text-left">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-gold/40">
                    <Icon className="h-5 w-5 text-gold" strokeWidth={1.5} />
                  </span>
                  <span>
                    <span className="block text-[13px] font-semibold">{badge.title}</span>
                    <span className="block text-xs text-band-fg/60">{badge.subtitle}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mx-auto w-full max-w-7xl px-4 lg:px-8">
        <div className="hidden grid-cols-[1.4fr_1fr_1fr_1.3fr] gap-10 py-12 lg:grid">
          <Brand settings={settings} />
          {SECTIONS.map((section) => (
            <div key={section.title}>
              <h3 className={`mb-4 ${HEADING_CLASS}`}>{section.title}</h3>
              {section.body}
            </div>
          ))}
        </div>

        {/* Phones and tablets: centred brand, then collapsible link groups -
            native <details>, so they open and close without any JavaScript. */}
        <div className="py-8 lg:hidden">
          <Brand settings={settings} />
          <div className="mt-7 border-t border-band-line">
            {SECTIONS.map((section) => (
              <details key={section.title} className="group border-b border-band-line">
                <summary className={`flex cursor-pointer list-none items-center justify-between py-4 [&::-webkit-details-marker]:hidden ${HEADING_CLASS}`}>
                  {section.title}
                  <ChevronDown className="h-4 w-4 text-gold transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <div className="pb-4">{section.body}</div>
              </details>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-gold/25 p-5 lg:px-8 lg:py-6">
          <NewsletterForm />
        </div>

        <div className="mt-8 flex flex-col items-center gap-1.5 border-t border-band-line px-14 py-5 text-center text-xs leading-relaxed text-band-fg/60 lg:flex-row lg:justify-between lg:px-0 lg:pr-24">
          <p>© {new Date().getFullYear()} {settings.storeName}. {siteText(settings.text, "footer.rights")}</p>
          <p>
            Website developed by{" "}
            <a
              href="https://www.vcreateofficial.com/"
              target="_blank"
              rel="noopener"
              className="underline decoration-band-soft/40 underline-offset-4 transition-colors hover:text-band-accent hover:decoration-band-accent"
            >
              Vcreate
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
