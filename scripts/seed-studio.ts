/* Fills the Studio's new entries with the wording the site already shows, so editors start from
   the live content instead of empty forms. Only adds what's missing: existing entries and filled-in
   fields are left alone. Runs on the Test (development) dataset unless told otherwise:

     npm run content:seed                            # development
     npm run content:seed -- --dataset=production    # the live shop */
import { getCliClient } from "sanity/cli";
import { HOME_SECTIONS } from "../src/lib/home-layout";
import {
  FOOTER_CONTACT_TITLE,
  FOOTER_POLICY_LINKS,
  FOOTER_POLICY_TITLE,
  FOOTER_QUICK_LINKS,
  FOOTER_QUICK_TITLE,
  MENU_LINKS,
  type SiteLink,
} from "../src/lib/site-links";
import { SITE_TEXT, textField, type TextKey } from "../src/lib/site-text";

const dataset = process.argv.find((a) => a.startsWith("--dataset="))?.split("=")[1] || "development";
const client = getCliClient({ apiVersion: "2026-02-01" }).withConfig({ dataset, useCdn: false });

const links = (list: SiteLink[]) =>
  list.map(({ label, href }, i) => ({ _key: `link${i}`, _type: "siteLink", label, href }));

async function main() {
  console.log(`Seeding the "${dataset}" dataset`);
  const tx = client.transaction();

  tx.createIfNotExists({
    _id: "homePage",
    _type: "homePage",
    sections: HOME_SECTIONS.map(({ kind, eyebrow, heading, subtitle, linkLabel }) => ({
      _key: kind,
      _type: "homeSection",
      kind,
      hidden: false,
      ...(eyebrow ? { eyebrow } : {}),
      ...(heading ? { heading } : {}),
      ...(subtitle ? { subtitle } : {}),
      ...(linkLabel ? { linkLabel } : {}),
    })),
  });

  tx.createIfNotExists({
    _id: "siteText",
    _type: "siteText",
    ...Object.fromEntries((Object.keys(SITE_TEXT) as TextKey[]).map((key) => [textField(key), SITE_TEXT[key][1]])),
  });

  tx.createIfNotExists({
    _id: "instagramSection",
    _type: "instagramSection",
    heading: "Follow Us on Instagram",
    playback: "one",
  });

  /* Storefront Settings already exists: only its new link fields are filled, where empty */
  const settings = await client.fetch<{ _id: string } | null>(`*[_id == "siteSettings"][0]{_id}`);
  if (settings) {
    tx.patch("siteSettings", (p) =>
      p.setIfMissing({
        menuLinks: links(MENU_LINKS),
        footerQuickTitle: FOOTER_QUICK_TITLE,
        footerQuickLinks: links(FOOTER_QUICK_LINKS),
        footerPolicyTitle: FOOTER_POLICY_TITLE,
        footerPolicyLinks: links(FOOTER_POLICY_LINKS),
        footerContactTitle: FOOTER_CONTACT_TITLE,
      })
    );
  } else {
    console.log("No Storefront Settings in this dataset yet; skipped its links.");
  }

  const result = await tx.commit();
  console.log(`Done: ${result.results.length} entries checked (existing ones kept as they are).`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
