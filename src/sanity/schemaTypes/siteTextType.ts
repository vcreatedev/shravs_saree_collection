import { defineField, defineType } from "sanity";
import { SITE_TEXT, TEXT_GROUPS, textDocId, textField, type TextKey } from "../../lib/site-text";

/* Shravs Saree Collection - Site Text, following VSN Vastraa's: the wording of each page. One
   entry per page ("siteText-header", "siteText-checkout", ...), each showing only that page's
   lines, so the Studio menu can list them under their pages. One field per line of text, titled
   with the site's own wording; an empty field shows that wording. The older single entry
   ("siteText") still works and shows every line. */

const groupOf = (id: string | undefined) => {
  const base = (id ?? "").replace(/^drafts\./, "");
  return TEXT_GROUPS.find((g) => textDocId(g.name) === base)?.name;
};

export const siteTextType = defineType({
  name: "siteText",
  title: "Site Text",
  type: "document",
  fields: (Object.keys(SITE_TEXT) as TextKey[]).map((key) => {
    const [group, wording] = SITE_TEXT[key];
    const long = wording.length > 60;
    return defineField({
      name: textField(key),
      title: long ? `${wording.slice(0, 57)}…` : wording,
      type: long ? "text" : "string",
      rows: long ? 3 : undefined,
      description: `Empty: "${wording}"${wording.includes("{") ? " - keep the {words} in braces, the site fills them in" : ""}`,
      // A page's entry shows only its own lines; the older single entry shows them all.
      hidden: ({ document }) => {
        const own = groupOf(document?._id);
        return own !== undefined && own !== group;
      },
    });
  }),
  preview: {
    select: { id: "_id" },
    prepare: ({ id }: { id?: string }) => {
      const group = TEXT_GROUPS.find((g) => g.name === groupOf(id));
      return { title: group ? `Wording: ${group.title}` : "Site Text (all pages)" };
    },
  },
});
