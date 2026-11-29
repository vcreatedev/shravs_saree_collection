import Link from "next/link";
import { ArrowRight, Mail, MessageCircle, Search, Truck } from "lucide-react";
import { getBestRatedProducts, getCategories, getSiteSettings } from "@/lib/catalog";
import { siteText, type TextKey } from "@/lib/site-text";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { ProductCard } from "@/components/shop/product-card";

/* The shop's 404, as on Mayuri: what happened, the ways back in (search, every collection), pieces
   customers love, and help, inside the header and footer. Every word is in the Studio: Shop & Product
   Pages → Wording. Theme colours throughout, so it follows the Site Theme and the theme button.

   Next.js sends a layout's not-found page along with every page under it, so the full version (with
   product cards) is only the unknown-address route's ((site)/[...missing]/not-found.tsx); the light
   one, for the rest of the shop (a product that's gone), leaves the product cards out. */
export async function NotFoundView({ withPicks = false }: { withPicks?: boolean }) {
  const [settings, categories, bestRated] = await Promise.all([
    getSiteSettings(),
    getCategories(),
    withPicks ? getBestRatedProducts() : Promise.resolve([]),
  ]);
  const t = (key: TextKey) => siteText(settings.text, key);
  const picks = bestRated.filter((p) => p.stock > 0).slice(0, 4);

  const help = [
    { href: "/orders/track", icon: Truck, title: t("notFound.trackTitle"), line: t("notFound.trackLine"), external: false },
    ...(settings.whatsappNumber
      ? [
          {
            href: buildWhatsAppLink(settings.whatsappNumber, t("notFound.whatsappMessage")),
            icon: MessageCircle,
            title: t("notFound.whatsappTitle"),
            line: t("notFound.whatsappLine"),
            external: true,
          },
        ]
      : []),
    { href: "/contact-us", icon: Mail, title: t("notFound.contactTitle"), line: t("notFound.contactLine"), external: false },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-10 sm:pt-14">
      <section className="mx-auto max-w-2xl text-center">
        <p aria-hidden className="font-display text-7xl font-bold leading-none text-gold/40 sm:text-8xl">
          404
        </p>
        <div aria-hidden className="mx-auto mt-4 flex w-40 items-center gap-3">
          <span className="h-px flex-1 bg-gold/50" />
          <span className="h-1.5 w-1.5 rotate-45 bg-gold" />
          <span className="h-px flex-1 bg-gold/50" />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-signal">{t("notFound.eyebrow")}</p>
        <h1 className="mt-2 font-display text-3xl font-bold leading-tight text-ink sm:text-4xl">{t("notFound.title")}</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-soft sm:text-base">{t("notFound.text")}</p>

        <form action="/shop" role="search" className="mx-auto mt-7 flex max-w-md items-stretch gap-2">
          <label htmlFor="not-found-search" className="sr-only">
            {t("notFound.searchLabel")}
          </label>
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border hairline bg-paper px-4 focus-within:border-signal">
            <Search className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden />
            <input
              id="not-found-search"
              name="q"
              type="search"
              placeholder={t("notFound.searchPlaceholder")}
              className="h-11 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-soft/70 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="h-11 shrink-0 rounded-full bg-signal px-5 text-xs font-semibold uppercase tracking-wider text-cream transition-colors hover:bg-signal-dark"
          >
            {t("notFound.search")}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-xs font-semibold uppercase tracking-wider text-cream transition-colors hover:bg-signal"
          >
            {t("notFound.shopAll")} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center rounded-full border hairline px-6 py-3 text-xs font-semibold uppercase tracking-wider text-ink transition-colors hover:border-signal hover:text-signal"
          >
            {t("notFound.home")}
          </Link>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="mt-12 text-center" aria-labelledby="not-found-collections">
          <h2 id="not-found-collections" className="text-xs font-semibold uppercase tracking-wider text-gold">
            {t("notFound.collections")}
          </h2>
          <ul className="mx-auto mt-4 flex max-w-3xl flex-wrap justify-center gap-2">
            {categories.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/shop?category=${encodeURIComponent(c.slug)}`}
                  className="inline-block rounded-full border hairline bg-paper px-4 py-2 text-sm text-ink transition-colors hover:border-signal hover:text-signal"
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {picks.length > 0 && (
        <section className="mt-14" aria-labelledby="not-found-picks">
          <h2 id="not-found-picks" className="text-center font-display text-2xl font-bold text-ink sm:text-3xl">
            {t("notFound.picks")}
          </h2>
          <div className="mt-6 grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
            {picks.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-14" aria-labelledby="not-found-help">
        <h2 id="not-found-help" className="text-center text-xs font-semibold uppercase tracking-wider text-gold">
          {t("notFound.help")}
        </h2>
        <ul className={`mx-auto mt-4 grid max-w-4xl gap-3 ${help.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
          {help.map(({ href, icon: Icon, title, line, external }) => (
            <li key={title}>
              <Link
                href={href}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="flex h-full items-center gap-3 rounded-2xl border hairline bg-paper p-4 transition-colors hover:border-signal"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-band text-gold">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0 text-left">
                  <span className="block text-sm font-semibold text-ink">{title}</span>
                  <span className="block text-xs text-ink-soft">{line}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
