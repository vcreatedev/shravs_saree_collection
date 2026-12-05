"use client";

import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { presentationTool, defineDocuments } from "sanity/presentation";
import { DashboardIcon } from "@sanity/icons/Dashboard";
import { PackageIcon } from "@sanity/icons/Package";
import { CogIcon } from "@sanity/icons/Cog";
import { SetupTool } from "@/sanity/studio/setup-tool";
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
   offers both; any other Studio only Test, so dev work can never change the
   live shop. */

/* Presentation: edit beside the site and see unpublished changes there, to you only (as on VSN
   Vastraa). Opening a product page brings up its document. Needs SANITY_API_READ_TOKEN on the site. */
const livePreview = presentationTool({
  previewUrl: {
    origin: typeof location === "undefined" ? undefined : location.origin,
    previewMode: { enable: "/api/draft-mode/enable", disable: "/api/draft-mode/disable" },
  },
  resolve: {
    mainDocuments: defineDocuments([
      { route: "/", filter: `_id == "homePage"` },
      { route: "/product/:slug", filter: `_type == "product" && slug.current == $slug` },
    ]),
  },
});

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
    // Only what the shop uses in the top bar: no Releases or Scheduled Drafts; Publish is enough
    releases: { enabled: false },
    scheduledDrafts: { enabled: false },
    tools: (prev) => [
      { name: "overview", title: "Overview", icon: DashboardIcon, component: OverviewTool },
      { name: "orders", title: "Orders", icon: PackageIcon, component: OrdersTool },
      uploadsTool,
      ...prev,
      { name: "setup", title: "Setup", icon: CogIcon, component: SetupTool },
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
      // Live preview beside the editor, of the site itself - only for the dataset this site shows.
      ...(options.dataset === SITE_DATASET ? [livePreview] : []),
    ],
    schema: {
      types: schemaTypes,
      // Single documents can't be added again or deleted from "Create new".
      templates: (prev) => prev.filter((template) => !SINGLETON_TYPES.includes(template.schemaType)),
    },
    document: {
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

export default SITE_DATASET === "production" ? [live, test] : [test];
