"use client";

import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { DashboardIcon } from "@sanity/icons/Dashboard";
import { PackageIcon } from "@sanity/icons/Package";
import { schemaTypes, SINGLETON_TYPES } from "@/sanity/schemaTypes";
import { structure } from "@/sanity/studio/structure";
import { OrdersTool } from "@/sanity/studio/orders-tool";
import { OverviewTool } from "@/sanity/studio/overview-tool";
import { uploadsTool, uploadsAssetSource } from "@/sanity/studio/uploads";
import { ShopNavbar } from "@/sanity/studio/navbar";
import { ProductPreviewView } from "@/sanity/studio/ProductPreviewView";
import { StoreLogo } from "@/sanity/studio/store-logo";
import { SLUG_FROM_TITLE, withSlugFromTitle } from "@/sanity/studio/publish-action";
import { DraftBar } from "@/sanity/studio/DraftBar";
import { studioTheme } from "@/sanity/studio/theme";
import { dataset as SITE_DATASET, projectId } from "@/sanity/env";

/* The Studio at /admin, following VSN Vastraa's. One workspace per dataset:
   "Live shop" (production, what customers see) and "Test" (development,
   what local development and the dev site show). The live site's Studio
   offers only Live shop and any other Studio only Test, so the client never
   sees the test area and dev work can never change the live shop. */

const workspace = (options: { name: string; title: string; subtitle: string; dataset: string }) =>
  defineConfig({
    ...options,
    basePath: `/admin/${options.name}`,
    projectId,
    // In the shop's colours and fonts, with its logo and wine top bar.
    theme: studioTheme,
    icon: StoreLogo,
    studio: { components: { navbar: ShopNavbar } },
    // The Orders tool sends the editor's own login to the site's delivery
    // routes, which ask Sanity who it is - a token login makes that possible.
    auth: { loginMethod: "token" },
    // Only what the shop uses: no Releases, Scheduled Drafts, Tasks, Comments or Sanity's news pop-ups
    releases: { enabled: false },
    scheduledDrafts: { enabled: false },
    tasks: { enabled: false },
    announcements: { enabled: false },
    tools: (prev) => [
      { name: "overview", title: "Overview", icon: DashboardIcon, component: OverviewTool },
      { name: "orders", title: "Orders", icon: PackageIcon, component: OrdersTool },
      uploadsTool,
      ...prev,
    ],
    form: {
      image: {
        assetSources: (prev) => [...prev, uploadsAssetSource],
      },
      // Publish and Discard always in view at the top of every form (studio/DraftBar)
      components: { input: DraftBar },
    },
    plugins: [
      structureTool({
        structure,
        /* products open with a Preview tab: a sketch of the product page, as it is edited */
        defaultDocumentNode: (S, { schemaType }) =>
          schemaType === "product"
            ? S.document().views([S.view.form(), S.view.component(ProductPreviewView).title("Preview")])
            : S.document(),
      }),
    ],
    schema: {
      types: schemaTypes,
      // Single documents can't be added again or deleted from "Create new".
      templates: (prev) => prev.filter((template) => !SINGLETON_TYPES.includes(template.schemaType)),
    },
    document: {
      comments: { enabled: false },
      actions: (prev, { schemaType }) =>
        SINGLETON_TYPES.includes(schemaType)
          ? prev.filter(({ action }) => action && ["publish", "discardChanges", "restore"].includes(action))
          : SLUG_FROM_TITLE.includes(schemaType)
            ? prev.map((a) => (a.action === "publish" ? withSlugFromTitle(a) : a))
            : prev,
    },
  });

const live = workspace({ name: "live", title: "Live shop", subtitle: "Customers see this", dataset: "production" });
const test = workspace({ name: "test", title: "Test", subtitle: "Dev site test area, cleared after an hour", dataset: "development" });

export default SITE_DATASET === "production" ? [live] : [test];
