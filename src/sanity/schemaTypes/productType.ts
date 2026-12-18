import { defineArrayMember, defineField, defineType, getPublishedId } from "sanity";
import { CHOICES, DESCRIPTIONS, inSizeOrder } from "../../lib/product-defaults";
import { PhotosInput } from "../studio/uploads";
import { codeTakenBy, nextFreeCode } from "../studio/uploads/data";
import { CategoryDefaultsInput } from "../studio/CategoryDefaultsInput";
import { ColourInput } from "../studio/ColourInput";
import { ColourNameInput, ColourOptionInput, ColourPhotosInput, ColourSizesField, ColourSizesInput, ColoursInput, isShopColour } from "../studio/ColourOptions";
import { ProductPageForm } from "../studio/ProductPageForm";
import { stockOf } from "../studio/stock";
import { choiceInput, templatesInput } from "../studio/ChoiceInput";

/* Shravs Saree Collection - product schema: only what the product page shows, plus the courier's
   parcel details. A new product starts with the next free code; picking the collection fills in its
   details and sizes; the web address is made from the title on Publish (studio/publish-action). */

/** A dropdown for a detail, offering the usual choices and whatever other products already have */
const pick = (what: string, field: keyof typeof CHOICES, used: string = field) =>
  choiceInput({ what, list: CHOICES[field], used });

/** A size and its stock: in the product's Sizes, or in a colour's own */
const sizeOption = defineArrayMember({
  type: "object",
  name: "sizeOption",
  fields: [
    defineField({
      name: "size",
      title: "Size",
      type: "string",
      components: { input: pick("a size", "size", "sizes[].size") },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "stockQuantity",
      title: "Stock",
      type: "number",
      initialValue: 1,
      validation: (rule) => rule.required().min(0).integer(),
    }),
  ],
  preview: {
    select: { title: "size", stock: "stockQuantity" },
    prepare: ({ title, stock }) => ({ title, subtitle: `${stock ?? 0} in stock` }),
  },
});

/** The product video is a link to a social media post, never an uploaded file */
const SOCIAL_VIDEO_HOST = /^(www\.|m\.)?(instagram\.com|youtube\.com|youtu\.be|facebook\.com|fb\.watch)$/i;

export const productType = defineType({
  name: "product",
  title: "Saree / Product",
  type: "document",
  // One page laid out like the product page, with a skeleton for each empty box (studio/ProductPageForm),
  // as on Mayuri - in place of tabs, which would hide most fields from it.
  components: { input: ProductPageForm },
  initialValue: async (_params, { getClient }) => ({ productCode: await nextFreeCode(getClient({ apiVersion: "2026-02-01" })) }),
  fields: [
    /* ── 1. Overview ── */
    defineField({
      name: "title",
      title: "Product Title",
      type: "string",
      placeholder: "e.g. Wine Chevron Silk Saree",
      validation: (rule) => rule.required().error("Product title is required"),
    }),
    // Its place in the shop, set by dragging in the product lists (studio/OrderedListPane, lib/product-order)
    defineField({ name: "orderRank", title: "Place in the shop", type: "number", hidden: true }),
    // The web address: made from the title on Publish, and kept after that so links keep working.
    defineField({ name: "slug", title: "Storefront Slug", type: "slug", hidden: true, options: { source: "title", maxLength: 96 } }),
    defineField({
      name: "productCode",
      title: "Product Code (SKU)",
      type: "string",
      description: "Filled in with the next free code. Shown on invoices, shipping labels and WhatsApp questions.",
      validation: (rule) => [
        rule.required().error("Product code is required"),
        // refuses a code another product (draft or published) already has; Publish stays off until it is changed
        rule.custom(async (code, context) => {
          if (!code || !context.document?._id) return true;
          const taken = await codeTakenBy(context.getClient({ apiVersion: "2026-02-01" }), code, getPublishedId(context.document._id));
          return taken ? `"${code.trim()}" is already used by "${taken}". Every product needs its own code.` : true;
        }),
      ],
    }),
    defineField({
      name: "category",
      title: "Collection / Category",
      type: "reference",
      description: "Picking it fills in the description, and the sizes for collections that have them.",
      to: [{ type: "category" }],
      components: { input: CategoryDefaultsInput },
      validation: (rule) => rule.required().error("Please select a category"),
    }),
    defineField({
      name: "description",
      title: "Description",
      type: "text",
      rows: 4,
      description: "Filled in from the collection; or start from a ready one and change it.",
      components: { input: templatesInput(DESCRIPTIONS) },
    }),

    /* ── 2. Pricing & Stock ── */
    defineField({
      name: "price",
      title: "Selling Price (INR ₹)",
      type: "number",
      description: "Price charged to the customer, e.g. 3499",
      validation: (rule) => rule.required().positive().error("Price must be a positive number"),
    }),
    defineField({
      name: "originalPrice",
      title: "MRP / Strike-through Price (INR ₹)",
      type: "number",
      description: "Shown crossed out next to the price, with the % saved worked out automatically",
    }),
    defineField({
      name: "inStock",
      title: "Available to Buy",
      type: "boolean",
      initialValue: true,
      description: 'Turn off to show it as "Sold out" whatever the stock count says',
    }),
    defineField({
      name: "stockQuantity",
      title: "Stock Quantity",
      type: "number",
      initialValue: 5,
      description: "Pieces in stock. Goes down by itself as orders are paid.",
      // With sizes or colours, each keeps its own stock instead
      hidden: ({ document }) => ((document?.sizes as unknown[] | undefined)?.length ?? 0) + ((document?.variants as unknown[] | undefined)?.length ?? 0) > 0,
      validation: (rule) => rule.min(0).integer(),
    }),
    defineField({
      name: "sizes",
      title: "Sizes",
      type: "array",
      description: "Filled in from the collection. Set each size's stock; remove the sizes you don't have.",
      // The shop uses one or the other (lib/catalog toProduct, lib/orders pieceFor)
      validation: (rule) =>
        rule.custom((sizes, { document }) =>
          (sizes as unknown[] | undefined)?.length && ((document?.variants ?? []) as { sizes?: unknown[] }[]).some((v) => v.sizes?.length)
            ? "The colours have their own sizes, so this list isn't used: remove its sizes."
            : true
        ),
      of: [sizeOption],
    }),

    /* ── 3. Details: hidden from the form (the admin asked for it); the collection still fills them in
       (studio/CategoryDefaultsInput) and the product page lists what is there. The shop finds a
       product's colour in its title and options too (lib/color-swatches coloursOf). ── */
    defineField({ name: "fabric", hidden: true, title: "Fabric", type: "string", components: { input: pick("a fabric", "fabric") } }),
    defineField({ name: "craft", hidden: true, title: "Work / Craft", type: "string", components: { input: pick("the work", "craft") } }),
    defineField({
      name: "blousePiece",
      title: "Blouse Piece",
      type: "string",
      hidden: true,
      components: { input: pick("the blouse piece", "blousePiece") },
    }),
    defineField({ name: "washCare", hidden: true, title: "Wash Care", type: "string", components: { input: pick("the care", "washCare") } }),
    defineField({ name: "occasion", hidden: true, title: "Occasion", type: "string", components: { input: pick("an occasion", "occasion") } }),

    /* ── 4. Photos & Options ── */
    defineField({
      name: "images",
      title: "Product Photos",
      type: "array",
      components: { input: PhotosInput },
      of: [defineArrayMember({ type: "image" })],
      validation: (rule) => rule.min(1).error("At least one product photo is required"),
    }),
    defineField({
      name: "videoUrl",
      title: "Social Media Video / Reel Link (HTTPS only)",
      type: "url",
      description:
        "A link to this piece's video on Instagram, YouTube or Facebook, e.g. https://www.instagram.com/reel/... Videos can't be uploaded here: post them on social media and paste the link.",
      validation: (rule) =>
        rule.custom((url) => {
          if (!url) return true;
          let link: URL;
          try {
            link = new URL(url);
          } catch {
            return "Paste the whole link, starting with https://";
          }
          if (link.protocol !== "https:") return "Only secure links, starting with https://";
          return (
            SOCIAL_VIDEO_HOST.test(link.hostname) ||
            "Only an Instagram, YouTube or Facebook link. Videos can't be uploaded: post the video there and paste its link."
          );
        }),
    }),
    defineField({
      name: "videoFirst",
      title: "Show the Video as the Main Photo",
      type: "boolean",
      initialValue: false,
      description: "On: shoppers see the video first, in place of the main photo, with the photos after it. Off: the video comes after the photos.",
      hidden: ({ document }) => !document?.videoUrl,
    }),
    // A product's one colour from before colours were a list: the shop still reads it, and the first colour
    // added to such a product starts from it (studio/ColourOptions)
    defineField({ name: "color", title: "Colour (before colours were a list)", type: "string", hidden: true }),
    // The options are always colours now; kept (hidden) so older products' saved label isn't flagged
    defineField({ name: "optionName", title: "Option Label", type: "string", hidden: true }),
    defineField({
      name: "variants",
      title: "Colours",
      type: "array",
      description:
        "Every product has a colour: add it here once, with all its sizes inside it, then any other colours it comes in, in the order shoppers see them (drag to reorder). In each colour, Add from Uploads shows the Product Photos to pick its own from; a colour without its own shows the Product Photos.",
      components: { input: ColoursInput },
      validation: (rule) =>
        rule.custom((list) => ((list as unknown[] | undefined)?.length ? true : "Every product needs its colour: press Add the colour")),
      of: [
        defineArrayMember({
          type: "object",
          name: "variant",
          components: { input: ColourOptionInput },
          fields: [
            defineField({
              name: "name",
              title: "Colour",
              type: "string",
              description: "Picking it sets the swatch below. Prints and designs: Multicolour.",
              components: { input: ColourNameInput },
              validation: (rule) => [rule.required().error("Pick the colour"), rule.custom(isShopColour)],
            }),
            defineField({
              name: "images",
              title: "Photos",
              type: "array",
              components: { input: ColourPhotosInput },
              of: [defineArrayMember({ type: "image" })],
              description: "Shown when a shopper picks this colour. Leave empty to show the product's photos.",
            }),
            defineField({
              name: "sizes",
              title: "Sizes and stock",
              type: "array",
              description: "Write how many pieces you have in each size. Tap × on a size this colour doesn't come in (Add a size brings it back). 0 shows it as sold out.",
              of: [sizeOption],
              components: { field: ColourSizesField, input: ColourSizesInput },
              // With sizes in any colour the shop ignores the product's Sizes, so one without would sell with no size
              validation: (rule) =>
                rule.custom((sizes, { document }) =>
                  !sizes?.length && ((document?.variants ?? []) as { sizes?: unknown[] }[]).some((v) => v.sizes?.length)
                    ? "Write this colour's sizes too: the other colours have theirs."
                    : true
                ),
            }),
            defineField({
              name: "price",
              title: "Price (INR ₹)",
              type: "number",
              description: "Only when this colour costs more or less. Leave empty: it sells at the product's Selling Price.",
              validation: (rule) => rule.positive().error("Price must be a positive number, or empty for the product's price"),
            }),
            defineField({
              name: "hex",
              title: "Swatch Colour",
              type: "string",
              description: "Match the shade to the photo if you like: the colour above follows it.",
              components: { input: ColourInput },
              validation: (rule) => rule.regex(/^#[0-9A-Fa-f]{6}$/, { name: "#RRGGBB colour" }),
            }),
            defineField({
              name: "stockQuantity",
              title: "Stock",
              type: "number",
              initialValue: 1,
              description: "Pieces in this colour. Goes down by itself as orders are paid; at 0 it shows Sold out.",
              // With sizes, each keeps its own stock instead
              hidden: ({ parent }) => Boolean((parent as { sizes?: unknown[] } | undefined)?.sizes?.length),
              validation: (rule) => rule.required().min(0).integer(),
            }),
          ],
          preview: {
            select: { title: "name", media: "images.0", sizes: "sizes", price: "price", stockQuantity: "stockQuantity" },
            prepare: ({ title, media, sizes, price, stockQuantity }) => {
              const bySize = new Map(((sizes ?? []) as { size?: string; stockQuantity?: number }[]).map((s) => [s.size ?? "", s.stockQuantity ?? 0]));
              const pieces = bySize.size ? inSizeOrder([...bySize.keys()]).map((s) => `${s}: ${bySize.get(s)}`).join(", ") : stockQuantity;
              return {
                title,
                media,
                subtitle: [price && `₹${Number(price).toLocaleString("en-IN")}`, stockOf({ sizes, stockQuantity }) ? `${pieces} in stock` : "Sold out"].filter(Boolean).join(" · "),
              };
            },
          },
        }),
      ],
    }),

    /* ── 5. Visibility & badges ── */
    defineField({
      name: "showInShop",
      title: "Show in Shop",
      type: "boolean",
      initialValue: true,
      description: "Off hides it everywhere in the shop (and its page), without deleting it. The eye in the product lists does the same.",
    }),
    defineField({
      name: "isNewArrival",
      title: "New Arrival",
      type: "boolean",
      initialValue: true,
      description: 'Listed in New Collections and New Arrivals with a "NEW" badge',
    }),
    defineField({
      name: "isBestSeller",
      title: "Best Seller",
      type: "boolean",
      initialValue: false,
      description: "Listed first in Best Sellers",
    }),

    /* ── 6. Shipping: hidden from the form; without a value the courier uses 0.5 kg and 30 x 25 x 5 cm
       (lib/orders, lib/shiprocket). ── */
    defineField({
      name: "weightKg",
      title: "Packed Weight (kg)",
      type: "number",
      hidden: true,
      initialValue: 0.5,
      description: "Couriers price by weight: one packed piece.",
      options: {
        list: [0.25, 0.5, 0.75, 1, 1.5, 2].map((kg) => ({ title: `${kg} kg`, value: kg })),
      },
      validation: (rule) => rule.min(0.05),
    }),
    defineField({
      name: "packageCm",
      title: "Packed Size (cm)",
      type: "object",
      hidden: true,
      options: { columns: 3 },
      fields: [
        defineField({ name: "length", title: "Length", type: "number", initialValue: 30 }),
        defineField({ name: "breadth", title: "Breadth", type: "number", initialValue: 25 }),
        defineField({ name: "height", title: "Height", type: "number", initialValue: 5 }),
      ],
    }),
  ],
  preview: {
    select: {
      title: "title",
      productCode: "productCode",
      price: "price",
      media: "images.0",
      isBestSeller: "isBestSeller",
      isNewArrival: "isNewArrival",
      inStock: "inStock",
      stockQuantity: "stockQuantity",
      sizes: "sizes",
      variants: "variants",
      showInShop: "showInShop",
    },
    prepare({ title, productCode, price, media, isBestSeller, isNewArrival, inStock, stockQuantity, sizes, variants, showInShop }) {
      const badges = [isBestSeller && "★ Best Seller", isNewArrival && "✦ New"].filter(Boolean);
      // The same count the shop goes by (lib/catalog.ts): each size's or colour's stock when it has them.
      const pieces = sizes?.length ? stockOf({ sizes }) : variants?.length ? (variants as Parameters<typeof stockOf>[0][]).reduce((total, v) => total + stockOf(v), 0) : stockOf({ stockQuantity });
      const stock = inStock === false || pieces === 0 ? "Sold out" : `${pieces} in stock`;
      return {
        title: `${title || "Untitled product"}${showInShop === false ? " (hidden)" : ""}`,
        subtitle: `${productCode || "No SKU"}${price ? ` · ₹${Number(price).toLocaleString("en-IN")}` : ""} · ${stock}${
          badges.length ? ` · ${badges.join(" ")}` : ""
        }`,
        media,
      };
    },
  },
});
