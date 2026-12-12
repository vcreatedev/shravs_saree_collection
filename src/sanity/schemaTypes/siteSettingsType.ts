import { defineArrayMember, defineField, defineType } from "sanity";
import { linkInput } from "../studio/ChoiceInput";
import {
  FOOTER_CONTACT_TITLE,
  FOOTER_POLICY_LINKS,
  FOOTER_POLICY_TITLE,
  FOOTER_QUICK_LINKS,
  FOOTER_QUICK_TITLE,
  MENU_LINKS,
  describeLinks,
  type SiteLink,
} from "../../lib/site-links";
import { DEFAULT_THEME, THEMES } from "../../lib/theme";

/* A menu or footer link: a page of the shop ("/shop?tag=new") or a full web address */
const linkList = (name: string, title: string, builtIn: SiteLink[]) =>
  defineField({
    name,
    title,
    type: "array",
    group: "links",
    description: `Drag to reorder. Empty: ${describeLinks(builtIn)}.`,
    of: [
      defineArrayMember({
        type: "object",
        name: "siteLink",
        fields: [
          defineField({ name: "label", title: "Label", type: "string", validation: (rule) => rule.required() }),
          defineField({
            name: "href",
            title: "Link",
            type: "string",
            description: 'Pick a page of the shop, or "+ Add new or edit" for a full address starting with https://',
            components: { input: linkInput },
            validation: (rule) =>
              rule
                .required()
                .custom((href) =>
                  !href || /^(\/|https:\/\/|mailto:|tel:)/.test(href) ? true : 'Start with "/" for a page of the shop, or "https://"'
                ),
          }),
        ],
        preview: { select: { title: "label", subtitle: "href" } },
      }),
    ],
  });

/* Shravs Saree Collection - storefront settings, following VSN Vastraa's:
   brand, contact details, footer, and how orders are delivered. One document
   (id "siteSettings"). */
export const siteSettingsType = defineType({
  name: "siteSettings",
  title: "Storefront Settings",
  type: "document",
  groups: [
    { name: "brand", title: "Brand", default: true },
    { name: "contact", title: "Contact" },
    { name: "footer", title: "Footer & Social" },
    { name: "links", title: "Menu & Footer Links" },
    { name: "delivery", title: "Shipping & Delivery" },
  ],
  fields: [
    /* ── Brand ── */
    defineField({
      name: "storeName",
      title: "Store Name",
      type: "string",
      group: "brand",
      initialValue: "Shravs Saree Collection",
      validation: (rule) => rule.required(),
    }),
    defineField({ name: "tagline", title: "Tagline", type: "string", group: "brand", initialValue: "Handpicked sarees, for every occasion" }),
    defineField({
      name: "logo",
      title: "Logo",
      type: "image",
      group: "brand",
      description:
        "Square, at least 512 × 512 px. Shown in the header, footer and loading screen, as the browser tab and phone home-screen icon, in the Studio, and when links to the shop are shared.",
      validation: (rule) => rule.required(),
    }),
    // The site's colours: picked in the Studio's own Theme item (studio/ThemePane), Midnight Wine until then
    defineField({
      name: "siteTheme",
      title: "Site Theme",
      type: "string",
      group: "brand",
      hidden: true,
      options: { list: THEMES.map((t) => ({ title: t.name, value: t.id })) },
      initialValue: DEFAULT_THEME,
    }),

    /* ── Contact ── */
    defineField({
      name: "whatsappNumber",
      title: "WhatsApp Number (digits with country code, no +)",
      type: "string",
      group: "contact",
      description: "Every WhatsApp button opens a chat with this number, e.g. 919121238445",
      validation: (rule) => rule.required().regex(/^\d{10,15}$/, { name: "digits only" }),
    }),
    defineField({
      name: "whatsappDefaultMessage",
      title: "WhatsApp Greeting",
      type: "string",
      group: "contact",
      description: "Pre-filled message when a shopper opens WhatsApp from the site",
    }),
    defineField({ name: "displayPhone", title: "Phone Number (as shown)", type: "string", group: "contact", description: "e.g. +91 91212 38445" }),
    defineField({
      name: "supportEmail",
      title: "Support Email",
      type: "string",
      group: "contact",
      description: "Shown to shoppers, receives replies to order emails and new-order alerts",
      validation: (rule) => rule.required().email(),
    }),
    defineField({ name: "location", title: "Location", type: "string", group: "contact", description: "e.g. Hyderabad, Telangana, India" }),
    defineField({ name: "supportHours", title: "Support Hours", type: "string", group: "contact", description: "e.g. Mon–Sat, 10am–7pm IST" }),

    /* ── Footer & Social ── */
    defineField({ name: "footerAbout", title: "Footer About Text", type: "text", rows: 3, group: "footer" }),
    defineField({ name: "instagramUrl", title: "Instagram URL", type: "url", group: "footer", description: "A round icon above the footer copyright; empty hides it" }),
    defineField({ name: "facebookUrl", title: "Facebook URL", type: "url", group: "footer", description: "A round icon above the footer copyright; empty hides it" }),
    defineField({ name: "youtubeUrl", title: "YouTube URL", type: "url", group: "footer", description: "A round icon above the footer copyright; empty hides it" }),

    /* ── Menu & Footer Links ── */
    linkList("menuLinks", "Header Menu", MENU_LINKS),
    defineField({
      name: "footerQuickTitle",
      title: "Footer: First Column Heading",
      type: "string",
      group: "links",
      description: `Empty: "${FOOTER_QUICK_TITLE}"`,
    }),
    linkList("footerQuickLinks", "Footer: First Column Links", FOOTER_QUICK_LINKS),
    defineField({
      name: "footerPolicyTitle",
      title: "Footer: Second Column Heading",
      type: "string",
      group: "links",
      description: `Empty: "${FOOTER_POLICY_TITLE}"`,
    }),
    linkList("footerPolicyLinks", "Footer: Second Column Links", FOOTER_POLICY_LINKS),
    defineField({
      name: "footerContactTitle",
      title: "Footer: Contact Column Heading",
      type: "string",
      group: "links",
      description: `Empty: "${FOOTER_CONTACT_TITLE}"`,
    }),

    /* ── Shipping & Delivery ── */
    defineField({
      name: "shippingFee",
      title: "Shipping Fee (INR ₹)",
      type: "number",
      group: "delivery",
      initialValue: 99,
      validation: (rule) => rule.min(0),
    }),
    defineField({
      name: "freeShippingItems",
      title: "Free Shipping From (number of pieces)",
      type: "number",
      group: "delivery",
      initialValue: 2,
      description: "Orders with this many pieces or more ship free; smaller orders pay the fee above. Empty: 2. Keep it in step with the Shipping Policy page.",
      validation: (rule) => rule.integer().min(1),
    }),
    // The earlier rule (free from an amount): no longer used, kept so its saved value isn't flagged as unknown
    defineField({ name: "freeShippingThreshold", type: "number", group: "delivery", hidden: true }),
    defineField({
      name: "autoBookShipment",
      title: "Book the Courier Automatically After Payment",
      type: "boolean",
      group: "delivery",
      initialValue: true,
      description:
        "On: every paid order is sent to Shiprocket, a courier is chosen as set below and a pickup is requested. Off: book each order from Orders in the Studio (Approve & Book Courier). Also switched at the top of Orders.",
    }),
    defineField({
      name: "courierChoice",
      title: "Courier Choice for Automatic Booking",
      type: "string",
      group: "delivery",
      initialValue: "recommended",
      options: {
        list: [
          { title: "Shiprocket's recommended courier", value: "recommended" },
          { title: "Cheapest", value: "cheapest" },
          { title: "Fastest", value: "fastest" },
          { title: "Best rated", value: "rated" },
        ],
        layout: "radio",
      },
      hidden: ({ parent }) => !parent?.autoBookShipment,
    }),
  ],
  preview: {
    select: { title: "storeName", subtitle: "tagline" },
  },
});
