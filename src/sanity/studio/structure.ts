import type { StructureBuilder, StructureResolver } from "sanity/structure";
import { TEXT_GROUPS, textDocId } from "../../lib/site-text";
import { SINGLETON_TYPES } from "../schemaTypes";
import { OrderedListPane, type OrderedListOptions } from "./OrderedListPane";
import { ThemePane } from "./ThemePane";

/* Shravs Saree Collection - Studio menu, following VSN Vastraa's: one item per page of the site,
   and inside it one item per section of that page, top to bottom. Everything the site shows is
   reachable from its page. Orders, Overview, Uploads and Setup have their own tools in the top bar. */

const singleton = (S: StructureBuilder, title: string, schemaType: string, id = schemaType) =>
  S.listItem()
    .id(id)
    .title(title)
    .schemaType(schemaType)
    .child(S.document().title(title).schemaType(schemaType).documentId(id));

/** A page's wording (Site Text, one entry per page) */
const wording = (S: StructureBuilder, group: (typeof TEXT_GROUPS)[number]["name"], title = "Wording (labels, buttons, messages)") =>
  singleton(S, title, "siteText", textDocId(group));

/** Storefront Settings, named after the tab that holds what this page shows */
const settings = (S: StructureBuilder, title: string, id: string) =>
  S.listItem()
    .id(id)
    .title(title)
    .schemaType("siteSettings")
    .child(S.document().title("Storefront Settings").schemaType("siteSettings").documentId("siteSettings"));

const productList = (S: StructureBuilder, id: string, title: string, filter: string) =>
  S.listItem()
    .id(id)
    .title(title)
    .schemaType("product")
    .child(
      S.documentList()
        .title(title)
        .schemaType("product")
        .filter(filter)
        .defaultOrdering([{ field: "_updatedAt", direction: "desc" }])
    );

/** Products or collections in the shop's order, dragged to reorder (OrderedListPane), as on Mayuri */
const orderedPane = (S: StructureBuilder, id: string, title: string, options: OrderedListOptions) =>
  S.component(OrderedListPane)
    .id(id)
    .title(title)
    .options(options)
    // "New product" / "New collection" and links to one open here, beside the list (the first such list)
    .canHandleIntent((intent, params) => (intent === "create" || intent === "edit") && params.type === options.type)
    .child((documentId: string) => S.document().documentId(documentId).schemaType(options.type));

const ordered = (S: StructureBuilder, id: string, title: string, options: OrderedListOptions) =>
  S.listItem().id(id).title(title).schemaType(options.type).child(orderedPane(S, id, title, options));

const collections = (S: StructureBuilder, id: string, title: string) => ordered(S, id, title, { type: "category" });

/** Each collection, opening its products in the shop's order (dragged to reorder) */
const byCollection = (S: StructureBuilder, id: string, title: string) =>
  S.listItem()
    .id(id)
    .title(title)
    .child(
      S.documentTypeList("category")
        .title("Collections")
        .defaultOrdering([{ field: "orderRank", direction: "asc" }])
        .child((categoryId: string) =>
          orderedPane(S, `in-${categoryId}`, "Products", { type: "product", filter: "category._ref == $categoryId", params: { categoryId } })
        )
    );

type ListItems = Parameters<ReturnType<StructureBuilder["list"]>["items"]>[0];

const page = (S: StructureBuilder, id: string, title: string, items: ListItems) =>
  S.listItem().id(id).title(title).child(S.list().title(title).items(items));

export const structure: StructureResolver = (S) =>
  S.list()
    .title("Shravs Saree Collection")
    .items([
      // Quick links: every product and every collection, one click from the top
      ordered(S, "quick-products", "All Products", { type: "product" }),
      collections(S, "quick-collections", "All Collections / Categories"),
      S.divider(),
      // As on Mayuri: new products, collections and slides waiting to be published, and unpublished edits
      S.listItem()
        .id("drafts")
        .title("Drafts: not published yet")
        .child(
          S.documentList()
            .apiVersion("2026-02-01")
            .title("Drafts: not published yet")
            // Lists show each document under its published id; _originalId still says it is a draft
            .filter('(_originalId in path("drafts.**") || _id in path("drafts.**")) && _type in ["product", "category", "heroBanner"]')
            .defaultOrdering([{ field: "_updatedAt", direction: "desc" }])
            // Not for new entries: it can't tell a brand-new one's type, so those open in their own list
            .canHandleIntent(() => false)
        ),
      // The site's colours, switched with a click (ThemePane)
      S.listItem().id("theme").title("Theme").child(S.component(ThemePane).id("theme").title("Theme")),
      S.divider(),

      page(S, "page-home", "Homepage", [
        singleton(S, "Layout: order, show/hide & headings", "homePage"),
        S.divider(),
        S.listItem()
          .id("home-hero")
          .title("1. Hero Slides")
          .schemaType("heroBanner")
          .child(
            S.documentList()
              .title("Hero Slides")
              .schemaType("heroBanner")
              .filter('_type == "heroBanner"')
              .defaultOrdering([{ field: "order", direction: "asc" }])
          ),
        productList(S, "home-new", "2. New Collections: products ticked New Arrival", '_type == "product" && isNewArrival == true'),
        productList(S, "home-best", "3. Best Sellers: products ticked Best Seller", '_type == "product" && isBestSeller == true'),
        collections(S, "home-categories", "4. Shop by Category: collections"),
        singleton(S, "5. Follow on Instagram", "instagramSection"),
      ]),

      page(S, "page-header", "Header & Menu", [
        settings(S, "Logo (Storefront Settings → Brand)", "header-logo"),
        singleton(S, "Announcement Strip (scrolling bar)", "marqueeSection"),
        settings(S, "Menu Links (Storefront Settings → Menu & Footer Links)", "header-menu"),
        settings(S, "WhatsApp Number (Storefront Settings → Contact)", "header-whatsapp"),
        wording(S, "header"),
      ]),

      page(S, "page-shop", "Shop & Product Pages", [
        ordered(S, "shop-all", "All Products (drag to reorder)", { type: "product" }),
        byCollection(S, "shop-by-collection", "Products by Collection (drag to reorder)"),
        collections(S, "shop-collections", "Collections / Categories (drag to reorder)"),
        wording(S, "shop"),
      ]),

      page(S, "page-bag", "Bag & Checkout", [
        wording(S, "bag", "Bag (cart drawer) Wording"),
        wording(S, "checkout", "Checkout Wording"),
        settings(S, "Shipping Fee & Free Shipping (Storefront Settings → Shipping & Delivery)", "bag-shipping"),
      ]),

      page(S, "page-orders", "Orders & Tracking Pages", [wording(S, "orders")]),

      page(S, "page-wishlist", "Wishlist Page", [wording(S, "wishlist")]),

      page(S, "page-contact", "Contact Us Page", [
        singleton(S, "Page Content (title, intro, sections)", "contactPage"),
        settings(S, "Phone, Email, Location & Hours (Storefront Settings → Contact)", "contact-details"),
        wording(S, "contact", "Contact Form Wording"),
      ]),

      S.documentTypeListItem("policyPage").title("Policy & Legal Pages"),

      page(S, "page-footer", "Footer", [
        settings(S, "About Text & Social Links (Storefront Settings → Footer & Social)", "footer-about"),
        settings(S, "Link Columns (Storefront Settings → Menu & Footer Links)", "footer-links"),
        singleton(S, "Trust Badges", "trustBadgesSection"),
        wording(S, "footer", "Wording (newsletter, WhatsApp, copyright)"),
      ]),

      wording(S, "seo", "SEO: Page Titles & Descriptions"),
      wording(S, "messages", "Pop-up Messages (added to bag, errors, ...)"),

      S.divider(),

      S.listItem()
        .id("catalogue")
        .title("Catalogue")
        .child(
          S.list()
            .title("Catalogue")
            .items([
              ordered(S, "cat-all", "All Products (drag to reorder)", { type: "product" }),
              byCollection(S, "cat-by-collection", "By Collection (drag to reorder)"),
              S.divider(),
              productList(S, "cat-new", "✦ New Arrivals", '_type == "product" && isNewArrival == true'),
              productList(S, "cat-best", "★ Best Sellers", '_type == "product" && isBestSeller == true'),
              productList(
                S,
                "cat-low-stock",
                "Low or Out of Stock",
                '_type == "product" && (inStock == false || (count(sizes) > 0 && math::sum(sizes[].stockQuantity) <= 2) || (count(sizes) == 0 && count(variants) > 0 && math::sum(variants[].stockQuantity) <= 2) || (count(sizes) == 0 && count(variants) == 0 && coalesce(stockQuantity, 0) <= 2))'
              ),
              S.divider(),
              collections(S, "cat-collections", "Collections / Categories (drag to reorder)"),
            ])
        ),

      S.divider(),

      singleton(S, "Storefront Settings (all)", "siteSettings"),

      /* anything added to the schema later that isn't placed above */
      ...S.documentTypeListItems().filter(
        (item) =>
          !["product", "category", "heroBanner", "policyPage", ...SINGLETON_TYPES].includes(item.getId() || "")
      ),
    ]);
