import { defineField, defineType } from "sanity";
import { SizeChipsInput } from "../studio/ChoiceInput";

/* Shravs Saree Collection - collection / category: a name, a cover photo and, for ready-to-wear, its
   sizes. A new one goes at the end of the list; its web address is made from the title on Publish
   (studio/publish-action). */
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
    defineField({
      name: "showInShop",
      title: "Show in Shop",
      type: "boolean",
      initialValue: true,
      description: "Off takes it out of Shop by Category and the shop's filters, without deleting it. Its products stay unless hidden themselves.",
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
    defineField({
      name: "sizes",
      title: "Sizes",
      type: "array",
      of: [{ type: "string" }],
      description: "Ready-to-wear: tap the sizes it comes in, and new products here start with them. None for sarees.",
      components: { input: SizeChipsInput },
    }),
    defineField({
      name: "description",
      title: "Description (optional)",
      type: "text",
      rows: 2,
      description: "Shown at the top of the collection's page",
    }),
    defineField({
      name: "orderRank",
      title: "Display Order",
      type: "number",
      description: "Filled in. Lower numbers come first in Shop by Category.",
    }),
  ],
  preview: {
    select: { title: "title", sizes: "sizes", media: "image", showInShop: "showInShop" },
    prepare: ({ title, sizes, media, showInShop }) => ({
      title: `${title ?? ""}${showInShop === false ? " (hidden)" : ""}`,
      subtitle: (sizes as string[] | undefined)?.length ? `Sizes: ${(sizes as string[]).join(", ")}` : "No sizes",
      media,
    }),
  },
});
