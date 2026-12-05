import { useCallback, useEffect, useState } from "react";
import { useClient } from "sanity";
import { useRouter } from "sanity/router";
import { usePaneRouter } from "sanity/structure";
import { Box, Button, Card, Flex, Stack, Text, TextInput } from "@sanity/ui";
import { AddIcon } from "@sanity/icons/Add";
import { SearchIcon } from "@sanity/icons/Search";
import { DragHandleIcon } from "@sanity/icons/DragHandle";
import { EyeOpenIcon } from "@sanity/icons/EyeOpen";
import { EyeClosedIcon } from "@sanity/icons/EyeClosed";
import { productKey, rankForMove } from "@/lib/product-order";
import { useDragSort } from "./useDragSort";
import { saveAsDraft } from "./publish";
import { DraftActions, PublishAllBar } from "./DraftActions";

/* Products, collections or homepage slides in the shop's order, as on Mayuri (Structure → All Products,
 * each collection's products, Collections, Hero Slides). Drag a row by its handle (or focus the handle and press ↑ / ↓) to move it, or
 * click the eye to show or hide it: like any edit, that goes into the entry's draft, and the row's Publish
 * (or "Publish all") puts it in the shop; Discard drops it (studio/publish, DraftActions). A click opens
 * the entry beside the list. New products start at the top (lib/product-order). */

export type OrderedListOptions = {
  type: "product" | "category" | "heroBanner";
  /** Extra GROQ filter, e.g. one collection's products */
  filter?: string;
  params?: Record<string, string>;
};

type Raw = {
  _id: string;
  title?: string;
  code?: string;
  price?: number;
  category?: string;
  image?: string;
  added?: string;
  orderRank?: number;
  inStock?: boolean;
  stock?: number;
  count?: number;
  showInShop?: boolean;
  subtitle?: string;
};

/** shown: as edited (its draft); live: as the shop shows it now (null until first published) */
type Row = { id: string; title: string; details: string; image?: string; key: number; added: string; published: boolean; changed: boolean; shown: boolean; live: boolean | null };

const API = { apiVersion: "2026-02-01" };

const QUERY = {
  product: (filter: string) => `*[_type == "product"${filter}]{
    _id, title, "code": productCode, price, "category": category->title, "image": images[0].asset->url,
    "added": _createdAt, orderRank, inStock, showInShop,
    "stock": select(count(sizes) > 0 => math::sum(sizes[].stockQuantity), count(variants) > 0 => math::sum(variants[].stockQuantity), stockQuantity)
  }`,
  category: (filter: string) => `*[_type == "category"${filter}]{
    _id, title, "image": image.asset->url, "added": _createdAt, orderRank, showInShop,
    "count": count(*[_type == "product" && !(_id in path("drafts.**")) && category._ref == ^._id])
  }`,
  // A slide's Slide Order and Show on Storefront, under the names the rows use
  heroBanner: (filter: string) => `*[_type == "heroBanner"${filter}]{
    _id, title, subtitle, "image": image.asset->url, "added": _createdAt, "orderRank": order, "showInShop": isActive
  }`,
};

/** Each type's field for its place in the list and for shown / hidden, and its words */
const TYPES = {
  product: { rank: "orderRank", shown: "showInShop", search: "Search name or code", add: "New product", what: "products", where: "in the shop" },
  category: { rank: "orderRank", shown: "showInShop", search: "Search", add: "New collection", what: "collections", where: "in the shop" },
  heroBanner: { rank: "order", shown: "isActive", search: "Search", add: "New slide", what: "slides", where: "on the homepage" },
} as const;

/** One row per entry (its draft over its published version), in the shop's order */
function toRows(type: OrderedListOptions["type"], raw: Raw[]): Row[] {
  const byId = new Map<string, { pub?: Raw; draft?: Raw }>();
  for (const r of raw) {
    const id = r._id.replace(/^drafts\./, "");
    const entry = byId.get(id) ?? {};
    if (r._id.startsWith("drafts.")) entry.draft = r;
    else entry.pub = r;
    byId.set(id, entry);
  }
  return [...byId]
    .map(([id, { pub, draft }]) => {
      const r = (draft ?? pub)!;
      const soldOut = r.inStock === false || (r.stock ?? 0) <= 0;
      const details =
        type === "product"
          ? [r.code || "No code", r.category, r.price != null && `₹${r.price.toLocaleString("en-IN")}`, soldOut ? "Sold out" : `${r.stock} in stock`]
          : type === "category"
            ? [`${r.count ?? 0} product${r.count === 1 ? "" : "s"}`]
            : [r.subtitle];
      return {
        id,
        title: r.title || "Untitled",
        details: [...details, !pub && "Draft", pub && draft && "Changes not published"].filter(Boolean).join(" · "),
        image: r.image,
        // Products: dragged place or newest first; collections and slides: their order number
        key: type === "product" ? productKey(r.orderRank, r.added) : (r.orderRank ?? 0),
        added: r.added ?? "",
        published: Boolean(pub),
        changed: Boolean(draft),
        shown: r.showInShop !== false,
        live: pub ? pub.showInShop !== false : null,
      };
    })
    .sort((a, b) => a.key - b.key || b.added.localeCompare(a.added));
}

export function OrderedListPane(props: { options?: Record<string, unknown> }) {
  const { type = "product", filter = "", params } = (props.options ?? {}) as Partial<OrderedListOptions>;
  const client = useClient(API);
  const router = useRouter();
  const { ChildLink, routerPanesState, groupIndex } = usePaneRouter();
  const openId = routerPanesState[groupIndex + 1]?.[0]?.id;
  const [rows, setRows] = useState<Row[] | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const paramsKey = JSON.stringify(params ?? {});
  const groq = QUERY[type](filter ? ` && (${filter})` : "");
  const words = TYPES[type];
  // Hidden or not, and when the shop doesn't show it that way yet (until Publish), what it shows now
  const visibility = (r: Row) =>
    r.live === null || r.live === r.shown
      ? r.shown ? "" : " (hidden)"
      : r.shown ? " (shows when you Publish: hidden now)" : ` (hides when you Publish: still ${words.where} now)`;

  const load = useCallback(() => {
    client.fetch<Raw[]>(groq, JSON.parse(paramsKey)).then(
      (raw) => setRows(toRows(type, raw)),
      (e: Error) => setError(e.message)
    );
  }, [client, groq, paramsKey, type]);

  // Load, and again whenever one changes (here, in the editor beside it, or elsewhere)
  useEffect(() => {
    load();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sub = client.listen(`*[_type == "${type}"]`, {}, { visibility: "query", includeResult: false }).subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(load, 500);
    });
    return () => {
      clearTimeout(timer);
      sub.unsubscribe();
    };
  }, [client, load, type]);

  const q = query.trim().toLowerCase();
  const shown = (rows ?? []).filter((r) => !q || `${r.title} ${r.details}`.toLowerCase().includes(q));

  // Not while searching: the neighbours it would land between are hidden
  const reorder = async (from: number, to: number) => {
    const moved = shown[from];
    if (!moved) return;
    const key = rankForMove(
      shown.map((r) => r.key),
      from,
      to
    );
    setRows((rs) => rs && rs.map((r) => (r.id === moved.id ? { ...r, key } : r)).sort((a, b) => a.key - b.key || b.added.localeCompare(a.added)));
    setError("");
    try {
      await saveAsDraft(client, [moved.id], { [words.rank]: key });
    } catch (err) {
      setError(`Could not save the new order: ${(err as Error).message}`);
      load();
    }
  };
  const { container, handleProps, rowStyle } = useDragSort(reorder, !q);

  // The eye: shows or hides it in the shop once published, like the order
  const toggleShown = async (row: Row) => {
    setRows((rs) => rs && rs.map((r) => (r.id === row.id ? { ...r, shown: !row.shown } : r)));
    setError("");
    try {
      await saveAsDraft(client, [row.id], { [words.shown]: !row.shown });
    } catch (err) {
      setError(`Could not change it: ${(err as Error).message}`);
      load();
    }
  };

  return (
    <Stack gap={2} padding={2} className="sp-ordered">
      {/* ChildLink is a plain link: the whole row is clickable, without link colours */}
      <style>{`.sp-ordered .row-link a { display: block; color: inherit; text-decoration: none; padding: 6px; border-radius: 4px; }`}</style>
      <Flex gap={2}>
        <Box flex={1}>
          <TextInput
            icon={SearchIcon}
            value={query}
            placeholder={words.search}
            onChange={(e) => setQuery(e.currentTarget.value)}
            fontSize={1}
          />
        </Box>
        <Button icon={AddIcon} text={words.add} tone="primary" fontSize={1} onClick={() => router.navigateIntent("create", { type })} />
      </Flex>
      <Text size={1} muted>
        Drag ⋮⋮ to change the order, or click the eye to show or hide one; then Publish to put it in the shop, or Discard.
      </Text>
      <PublishAllBar type={type} what={words.what} ids={(rows ?? []).filter((r) => r.changed).map((r) => r.id)} />
      {error && (
        <Card padding={3} radius={2} tone="critical">
          <Text size={1}>{error}</Text>
        </Card>
      )}
      {rows === null && !error && (
        <Box padding={3}>
          <Text size={1} muted>
            Loading…
          </Text>
        </Box>
      )}
      {rows !== null && shown.length === 0 && (
        <Box padding={3}>
          <Text size={1} muted>
            Nothing here yet.
          </Text>
        </Box>
      )}
      <div ref={container} style={{ display: "grid", gap: 6 }}>
        {shown.map((r, index) => {
          const handle = handleProps(index, shown.length);
          return (
            <Card key={r.id} radius={2} tone={openId === r.id ? "primary" : "default"} data-drag-row style={rowStyle(index)}>
              <Flex align="center" gap={1}>
                <Box {...handle} padding={1} style={{ ...handle.style, color: "#a89c90", flex: "none" }}>
                  <DragHandleIcon style={{ fontSize: 21, display: "block" }} />
                </Box>
                {/* A hidden one is faded; its buttons stay at full strength */}
                <Box flex={1} style={{ minWidth: 0, opacity: r.shown ? 1 : 0.55 }} className="row-link">
                  <ChildLink childId={r.id}>
                    <Flex align="center" gap={3}>
                      {r.image ? (
                        // eslint-disable-next-line @next/next/no-img-element -- a Studio thumbnail from the CDN
                        <img src={`${r.image}?w=80&h=80&fit=crop&auto=format`} alt="" width={36} height={36} style={{ borderRadius: 4, objectFit: "cover", flex: "none" }} />
                      ) : (
                        <span style={{ width: 36, height: 36, borderRadius: 4, background: "#efe3cc", flex: "none" }} />
                      )}
                      <Stack gap={2} style={{ minWidth: 0 }}>
                        <Text size={1} weight="medium" textOverflow="ellipsis">
                          {r.title}
                          {visibility(r)}
                        </Text>
                        <Text size={1} muted textOverflow="ellipsis">
                          {r.details}
                        </Text>
                      </Stack>
                    </Flex>
                  </ChildLink>
                </Box>
                <DraftActions id={r.id} name={r.title} type={type} published={r.published} changed={r.changed} />
                <Button
                  mode="bleed"
                  tone={r.shown ? "positive" : "caution"}
                  icon={r.shown ? EyeOpenIcon : EyeClosedIcon}
                  onClick={() => toggleShown(r)}
                  title={r.shown ? `Shown ${words.where}. Click to hide it, then Publish.` : `Hidden. Click to show it ${words.where}, then Publish.`}
                  aria-label={r.shown ? `Hide ${r.title}` : `Show ${r.title} ${words.where}`}
                />
              </Flex>
            </Card>
          );
        })}
      </div>
    </Stack>
  );
}
