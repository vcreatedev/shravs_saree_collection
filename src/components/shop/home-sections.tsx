import Link from "next/link";
import { Star } from "lucide-react";
import type { Product } from "@/types";
import { ProductCarousel, SwitchableProducts, type RowBadges } from "./product-rows";

/** Vertical rhythm and full-width gutter shared by every homepage section. */
export const SECTION_CLASS = "w-full py-8 lg:py-10";
export const SECTION_INNER_CLASS = "mx-auto w-full max-w-7xl px-4 lg:px-8";

/** The small gold line of text over a section's title */
export const EYEBROW_CLASS = "mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-gold";
export const TITLE_CLASS = "font-display text-3xl font-bold leading-tight md:text-4xl";

/** The dotted rule with three diamonds that closes every section heading */
export function SectionOrnament() {
  const dots = <span className="w-10 border-t-2 border-dotted border-gold/70" />;
  const diamond = <span className="h-2 w-2 rotate-45 border border-gold" />;
  return (
    <div aria-hidden className="mt-4 flex items-center justify-center gap-2">
      {dots}
      {diamond}
      <span className="h-1.5 w-1.5 rotate-45 bg-gold" />
      {diamond}
      {dots}
    </div>
  );
}

/** The centred heading every homepage section opens with: an optional small
 * label, the title, an optional line of copy and the ornament. `highlight`
 * adds a star to the label (the best-seller row). */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  highlight,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  highlight?: boolean;
}) {
  return (
    <div className="mb-7 text-center lg:mb-10">
      {eyebrow && (
        <p className={EYEBROW_CLASS}>
          {highlight && <Star aria-hidden className="h-3 w-3 fill-current" />}
          {eyebrow}
        </p>
      )}
      <h2 className={TITLE_CLASS}>{title}</h2>
      {subtitle && <p className="mx-auto mt-3 max-w-2xl text-sm text-ink-soft lg:text-base">{subtitle}</p>}
      <SectionOrnament />
    </div>
  );
}

export function ViewAllLink({ href, label }: { href: string; label: string }) {
  return (
    <div className="mt-4 text-center sm:mt-6">
      <Link
        href={href}
        className="inline-flex h-11 items-center justify-center rounded-md border border-signal bg-cream px-8 text-sm font-medium text-signal transition-colors hover:bg-signal hover:text-paper"
      >
        {label}
      </Link>
    </div>
  );
}

/** A homepage section of product cards under a heading, over a "View all"
 * link - a row drifting endlessly, or with `layoutSwitch`, a grid that
 * shoppers can switch to that row. `badges` names the row ("new" pins a
 * "NEW" tag to every card). Renders nothing for an empty list. */
export function ProductRailSection({
  eyebrow,
  title,
  products,
  href,
  linkLabel,
  badges,
  highlight,
  layoutSwitch,
}: {
  eyebrow: string;
  title: string;
  products: Product[];
  href: string;
  linkLabel: string;
  badges?: RowBadges;
  highlight?: boolean;
  layoutSwitch?: boolean;
  /** A cream beige section instead of the ivory one, to set it apart from
   * its neighbours. */
}) {
  if (products.length === 0) return null;

  return (
    <section className={SECTION_CLASS}>
      <div className={SECTION_INNER_CLASS}>
        <SectionHeading eyebrow={eyebrow} title={title} highlight={highlight} />
        {layoutSwitch ? (
          <SwitchableProducts title={title} products={products} badges={badges} />
        ) : (
          <ProductCarousel title={title} products={products} badges={badges} />
        )}
        <ViewAllLink href={href} label={linkLabel} />
      </div>
    </section>
  );
}
