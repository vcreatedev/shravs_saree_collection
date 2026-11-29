import { defineField, defineType } from "sanity";
import { ALL_SIZES, CHOICES } from "../../lib/product-defaults";
import { choiceInput } from "../studio/ChoiceInput";

/* Shravs Saree Collection - collection / category. A new one starts at the end of the list; its web
   address is made from the title on Publish (studio/publish-action). Its Sizes and New Product
   Defaults are what a new product in it starts with. */
export const categoryType = defineType({
  name: "category",
  title: "Collection / Category",
  type: "document",
  initialValue: async (_params, { getClient }) => {
    const last = await getClient({ apiVersion: "2026-02-01" }).fetch<number | null>(`math::max(*[_type == "category"].orderRank)`);
    return { orderRank: (last ?? -1) + 1 };
  },
  fields: [
    defineField({
      name: "title",
      title: "Collection Title",
      type: "string",
      placeholder: "e.g. Silk Sarees",
      validation: (rule) => rule.required().error("Category title is required"),
    }),
    // The web address (/shop?category=…): made from the title on Publish, then kept so links keep working.
    defineField({ name: "slug", title: "Collection URL Slug", type: "slug", hidden: true, options: { source: "title", maxLength: 96 } }),
    defineField({
      name: "image",
      title: "Cover Photo",
      type: "image",
      options: { hotspot: true },
      description: "The round photo in Shop by Category",
    }),
    defineField({ name: "description", title: "Description", type: "text", rows: 3, description: "Shown at the top of the collection's page" }),
    defineField({
      name: "sizes",
      title: "Sizes",
      type: "array",
      of: [{ type: "string" }],
      // Titles given, or Sanity shows "1-2 Y" as "1 2 Y"
      options: { list: ALL_SIZES.map((size) => ({ title: size, value: size })), layout: "grid" },
      description:
        "For ready-to-wear (gowns, dresses, frocks, blouses…): tick the sizes it comes in, and a new product here starts with them. Leave empty for sarees.",
    }),
    defineField({
      name: "orderRank",
      title: "Display Order",
      type: "number",
      description: "Lower numbers come first in Shop by Category and the collections filter",
    }),
    defineField({
      name: "defaults",
      title: "New Product Defaults",
      type: "object",
      description:
        "What a new product in this collection starts with (Create product in Uploads, and the product form when this collection is picked). Empty ones use the built-in wording for the collection.",
      options: { collapsible: true, collapsed: true },
      fields: [
        defineField({ name: "fabric", title: "Fabric", type: "string", components: { input: choiceInput({ what: "a fabric", list: CHOICES.fabric, used: "fabric" }) } }),
        defineField({ name: "craft", title: "Work / Craft", type: "string", components: { input: choiceInput({ what: "the work", list: CHOICES.craft, used: "craft" }) } }),
        defineField({
          name: "blousePiece",
          title: "Blouse Piece",
          type: "string",
          components: { input: choiceInput({ what: "the blouse piece", list: CHOICES.blousePiece, used: "blousePiece" }) },
        }),
        defineField({ name: "washCare", title: "Wash Care", type: "string", components: { input: choiceInput({ what: "the care", list: CHOICES.washCare, used: "washCare" }) } }),
        defineField({ name: "occasion", title: "Occasion", type: "string", components: { input: choiceInput({ what: "an occasion", list: CHOICES.occasion, used: "occasion" }) } }),
        defineField({ name: "description", title: "Description", type: "text", rows: 3 }),
      ],
    }),
  ],
  preview: {
    select: { title: "title", sizes: "sizes", media: "image" },
    prepare: ({ title, sizes, media }) => ({
      title,
      subtitle: (sizes as string[] | undefined)?.length ? `Sizes: ${(sizes as string[]).join(", ")}` : "No sizes",
      media,
    }),
  },
});
