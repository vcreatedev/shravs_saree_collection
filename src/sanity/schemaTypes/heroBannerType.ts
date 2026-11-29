import { defineField, defineType } from "sanity";
import { linkInput } from "../studio/ChoiceInput";

/* Shravs Saree Collection - homepage hero slides, following VSN Vastraa's.
   Each document is one photo of the carousel; slides change every 5 seconds
   in "Slide Order". A new slide starts filled in, last in the order: add its photo, change the words. */
export const heroBannerType = defineType({
  name: "heroBanner",
  title: "Homepage Hero Slide",
  type: "document",
  initialValue: async (_params, { getClient }) => {
    const last = await getClient({ apiVersion: "2026-02-01" }).fetch<number | null>(`math::max(*[_type == "heroBanner"].order)`);
    return {
      title: "New arrivals,\nhandpicked for you",
      subtitle: "Just in",
      description: "Fresh drapes and ready-to-wear, chosen for the season.",
      order: (last ?? 0) + 1,
    };
  },
  fields: [
    defineField({
      name: "title",
      title: "Main Headline",
      type: "string",
      description: "Press Enter for a line break, e.g. Sarees, woven ⏎ with a story.",
      validation: (rule) => rule.required(),
    }),
    defineField({ name: "subtitle", title: "Eyebrow / Tagline", type: "string", description: "The gold line above the headline" }),
    defineField({ name: "description", title: "Description", type: "text", rows: 2, description: "Shown on tablets and computers" }),
    defineField({ name: "ctaText", title: "Button Text", type: "string", initialValue: "Shop the collection" }),
    defineField({
      name: "ctaLink",
      title: "Button Link",
      type: "string",
      initialValue: "/shop",
      components: { input: linkInput },
    }),
    defineField({ name: "secondaryCtaText", title: "Second Button Text (optional)", type: "string" }),
    defineField({ name: "secondaryCtaLink", title: "Second Button Link", type: "string", components: { input: linkInput } }),
    defineField({
      name: "productLink",
      title: "Photo Click Link (optional)",
      type: "string",
      description: "Opens when the photo is clicked",
      components: { input: linkInput },
    }),
    defineField({
      name: "image",
      title: "Photo",
      type: "image",
      options: { hotspot: true },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "mobileImage",
      title: "Phone Photo (optional)",
      type: "image",
      options: { hotspot: true },
      description: "A taller crop for phones. Defaults to the photo above.",
    }),
    defineField({ name: "isActive", title: "Show on Storefront", type: "boolean", initialValue: true }),
    defineField({ name: "order", title: "Slide Order", type: "number" }),
  ],
  preview: {
    select: { title: "title", subtitle: "subtitle", media: "image", isActive: "isActive", order: "order" },
    prepare: ({ title, subtitle, media, isActive, order }) => ({
      title: title || "Untitled slide",
      subtitle: `${order ?? "-"} · ${isActive ? "● Showing" : "○ Hidden"}${subtitle ? ` · ${subtitle}` : ""}`,
      media,
    }),
  },
});
