/* The homepage's sections, top to bottom, as the live site shows them. The Studio's Homepage
   Layout reorders and hides them and edits their headings; whatever it leaves empty uses these.
   Each section's own content is edited in its own entry (Hero Slides, Follow on Instagram, ...). */

export type HomeSectionKind = "hero" | "newArrivals" | "bestSellers" | "categories" | "colours" | "instagram";

export type HomeSection = {
  kind: HomeSectionKind;
  /** The section's name in the Studio */
  title: string;
  eyebrow?: string;
  heading?: string;
  subtitle?: string;
  linkLabel?: string;
};

export const HOME_SECTIONS: HomeSection[] = [
  { kind: "hero", title: "Hero Slides" },
  {
    kind: "newArrivals",
    title: "New Collections",
    eyebrow: "New Arrivals",
    heading: "New Collections",
    linkLabel: "View All New Collections",
  },
  {
    kind: "bestSellers",
    title: "Best Sellers",
    eyebrow: "Best Seller",
    heading: "Best Sellers",
    linkLabel: "View All Best Sellers",
  },
  {
    kind: "categories",
    title: "Shop by Category",
    heading: "Shop by Category",
    subtitle: "Explore our handpicked sarees and ethnic wear, for every occasion.",
  },
  {
    kind: "colours",
    title: "Find your colour",
    eyebrow: "Shop by colour",
    heading: "Find your colour",
    // {colour} is the colour picked
    linkLabel: "Shop all {colour}",
  },
  { kind: "instagram", title: "Follow on Instagram" },
];

/** The heading fields each section has in the Homepage Layout (the others edit theirs in their own entry) */
export const HEADING_FIELDS: Record<HomeSectionKind, ("eyebrow" | "heading" | "subtitle" | "linkLabel")[]> = {
  hero: [],
  newArrivals: ["eyebrow", "heading", "linkLabel"],
  bestSellers: ["eyebrow", "heading", "linkLabel"],
  categories: ["heading", "subtitle"],
  colours: ["eyebrow", "heading", "linkLabel"],
  instagram: [],
};

export type StudioHomeSection = Partial<Record<"kind" | "eyebrow" | "heading" | "subtitle" | "linkLabel", string | null>> & {
  hidden?: boolean | null;
};

/** The sections to show, in the Studio's order with its headings over the built-in ones; the
 * built-in order while there is no layout yet. A section the layout leaves out or hides isn't shown. */
export function resolveHomeLayout(layout: StudioHomeSection[] | null | undefined): HomeSection[] {
  const list: StudioHomeSection[] = layout?.length ? layout : HOME_SECTIONS;
  const seen = new Set<string>();
  const out: HomeSection[] = [];
  for (const entry of list) {
    const builtIn = HOME_SECTIONS.find((s) => s.kind === entry.kind);
    if (!builtIn || entry.hidden || seen.has(builtIn.kind)) continue;
    seen.add(builtIn.kind);
    const section = { ...builtIn };
    for (const field of HEADING_FIELDS[builtIn.kind]) {
      const value = entry[field]?.trim();
      if (value) section[field] = value;
    }
    out.push(section);
  }
  return out;
}
