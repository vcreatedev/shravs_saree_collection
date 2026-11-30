import { defineField, defineType } from "sanity";

/* Shravs Saree Collection - single-document page sections, following VSN
   Vastraa's: the announcement strip above the header, the Instagram row on
   the homepage and the guarantees row in the footer. */

/** Video files a link must not point at: videos are streamed from social media, never stored. */
const VIDEO_FILE = /\.(mp4|mov|avi|wmv|flv|mkv|webm|m4v)(\?.*)?$/i;

export const instagramSectionType = defineType({
  name: "instagramSection",
  title: "Follow on Instagram",
  type: "document",
  fields: [
    defineField({ name: "eyebrow", title: "Eyebrow", type: "string", description: 'Small label above the heading, e.g. "@shravs_sarees"' }),
    defineField({ name: "heading", title: "Heading", type: "string", description: 'Defaults to "Follow Us on Instagram"' }),
    defineField({ name: "handle", title: "Instagram Handle", type: "string", description: "Shown to shoppers, e.g. @shravs_sarees" }),
    defineField({
      name: "profileUrl",
      title: "Profile URL",
      type: "url",
      description: "Defaults to the Instagram link in Storefront Settings",
    }),
    defineField({
      name: "reels",
      title: "Reels (up to 5)",
      type: "array",
      of: [{ type: "url" }],
      description:
        "Up to 5 videos, shown just above the footer (a reel Instagram only lets play in its own app is left out). Paste Instagram reel links (e.g. https://www.instagram.com/reel/DezFAv9TNwY/) or YouTube links: only the https link is stored, the video plays from Instagram or YouTube. Drag to reorder.",
      validation: (rule) =>
        rule.max(5).error("Up to 5 videos: remove one before adding another.").custom((urls) => {
          for (const url of Array.isArray(urls) ? urls : []) {
            if (typeof url !== "string") continue;
            if (!url.startsWith("https://")) return `All reel links must be secure HTTPS URLs (got "${url}")`;
            if (VIDEO_FILE.test(url)) {
              return "Video files cannot be uploaded or stored in the database. Use social media HTTPS stream links instead.";
            }
          }
          return true;
        }),
    }),
    defineField({
      name: "playback",
      title: "Playback",
      type: "string",
      description: "What happens when a shopper starts a video while another is playing.",
      options: {
        list: [
          { title: "Only one at a time (starting a video stops the others)", value: "one" },
          { title: "Several can play together", value: "many" },
        ],
        layout: "radio",
      },
      initialValue: "one",
    }),
    defineField({
      name: "photos",
      title: "Feed Photos",
      type: "array",
      description: "Shown instead of reels when there are no reel links.",
      of: [
        {
          type: "image",
          options: { hotspot: true },
          fields: [
            defineField({ name: "alt", title: "Alt Text", type: "string" }),
            defineField({ name: "postUrl", title: "Post URL", type: "url" }),
          ],
        },
      ],
      options: { layout: "grid" },
    }),
  ],
  preview: { prepare: () => ({ title: "Follow on Instagram" }) },
});

export const marqueeSectionType = defineType({
  name: "marqueeSection",
  title: "Announcement Strip",
  type: "document",
  fields: [
    defineField({
      name: "items",
      title: "Messages",
      type: "array",
      of: [{ type: "string" }],
      description: 'Short lines that scroll above the header, e.g. "🚚 Free shipping over ₹2,000".',
      validation: (rule) => rule.min(1).error("Add at least one message"),
    }),
  ],
  preview: { prepare: () => ({ title: "Announcement Strip" }) },
});

export const TRUST_BADGE_ICONS = [
  { title: "Truck (shipping)", value: "truck" },
  { title: "Award (quality)", value: "award" },
  { title: "Shield (secure payment)", value: "shield" },
  { title: "Arrows (returns)", value: "returns" },
  { title: "Heart", value: "heart" },
  { title: "Sparkles", value: "sparkles" },
];

export const trustBadgesSectionType = defineType({
  name: "trustBadgesSection",
  title: "Trust Badges",
  type: "document",
  fields: [
    defineField({
      name: "badges",
      title: "Badges",
      type: "array",
      of: [
        {
          type: "object",
          fields: [
            defineField({ name: "title", title: "Title", type: "string", description: "e.g. Free Shipping" }),
            defineField({ name: "subtitle", title: "Subtitle", type: "string", description: "e.g. Over ₹2,000" }),
            defineField({
              name: "icon",
              title: "Icon",
              type: "string",
              options: { list: TRUST_BADGE_ICONS },
              initialValue: "sparkles",
            }),
          ],
          preview: { select: { title: "title", subtitle: "subtitle" } },
        },
      ],
      validation: (rule) => rule.max(4).warning("The footer row is designed for four badges"),
    }),
  ],
  preview: { prepare: () => ({ title: "Trust Badges" }) },
});
