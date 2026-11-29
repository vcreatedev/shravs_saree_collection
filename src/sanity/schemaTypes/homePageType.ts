import { defineArrayMember, defineField, defineType } from "sanity";
import { HEADING_FIELDS, HOME_SECTIONS, type HomeSectionKind } from "../../lib/home-layout";

/* Shravs Saree Collection - Homepage Layout, following VSN Vastraa's: which
   sections the homepage shows, top to bottom, and the headings of the product
   rows and Shop by Category. The announcement strip, header and footer stay
   where they are. Empty headings show the site's own wording. */

const titleOf = (kind?: string) => HOME_SECTIONS.find((s) => s.kind === kind)?.title || kind || "Section";
const builtIn = (kind: string | undefined, field: "eyebrow" | "heading" | "subtitle" | "linkLabel") =>
  HOME_SECTIONS.find((s) => s.kind === kind)?.[field];
const shown = (field: "eyebrow" | "heading" | "subtitle" | "linkLabel") =>
  ({ parent }: { parent?: { kind?: string } }) => !HEADING_FIELDS[parent?.kind as HomeSectionKind]?.includes(field);

const headingField = (name: "eyebrow" | "heading" | "subtitle" | "linkLabel", title: string) =>
  defineField({
    name,
    title,
    type: "string",
    description: "Leave empty for the site's own wording.",
    hidden: shown(name),
  });

export const homePageType = defineType({
  name: "homePage",
  title: "Homepage Layout",
  type: "document",
  fields: [
    defineField({
      name: "sections",
      title: "Homepage Sections (top to bottom)",
      type: "array",
      description: 'Drag to change the order. Switch "Hide" on to take a section off the homepage without losing its content.',
      of: [
        defineArrayMember({
          type: "object",
          name: "homeSection",
          fields: [
            defineField({
              name: "kind",
              title: "Section",
              type: "string",
              options: { list: HOME_SECTIONS.map(({ kind, title }) => ({ title, value: kind })) },
              validation: (rule) => rule.required(),
            }),
            defineField({ name: "hidden", title: "Hide", type: "boolean", initialValue: false }),
            headingField("eyebrow", "Small Line Above the Heading"),
            headingField("heading", "Heading"),
            headingField("subtitle", "Line Under the Heading"),
            headingField("linkLabel", "View All Button"),
          ],
          preview: {
            select: { kind: "kind", hidden: "hidden", heading: "heading" },
            prepare: ({ kind, hidden, heading }) => ({
              title: titleOf(kind),
              subtitle: [hidden ? "Hidden" : "Shown", heading || builtIn(kind, "heading")].filter(Boolean).join(" · "),
            }),
          },
        }),
      ],
      initialValue: HOME_SECTIONS.map(({ kind, eyebrow, heading, subtitle, linkLabel }) => ({
        _key: kind,
        _type: "homeSection",
        kind,
        hidden: false,
        ...(eyebrow ? { eyebrow } : {}),
        ...(heading ? { heading } : {}),
        ...(subtitle ? { subtitle } : {}),
        ...(linkLabel ? { linkLabel } : {}),
      })),
      validation: (rule) =>
        rule.custom((sections) => {
          const kinds = (Array.isArray(sections) ? sections : []).map((s) => (s as { kind?: string }).kind);
          const twice = kinds.find((k, i) => k && kinds.indexOf(k) !== i);
          return twice ? `"${titleOf(twice)}" is listed twice; each section can appear once` : true;
        }),
    }),
  ],
  preview: { prepare: () => ({ title: "Homepage Layout" }) },
});
