import { useEffect, useMemo, useState } from "react";
import { ObjectInputMember, set, useClient, type FieldMember, type ObjectInputProps, type ObjectMember } from "sanity";
import { Button, Card, Flex, Stack, Text } from "@sanity/ui";
import { nextFreeCode } from "./uploads/data";
import { CollectionSizes, PatchProduct } from "./ColourOptions";

/* The product form laid out like the product page a shopper sees, as on Mayuri: the photos on the left;
   on the right, top to bottom as on the page, the collection, name, code, labels, price, description,
   colour options, sizes, stock and video; below, the Details list, then the courier parcel (not on the
   page). Sizes show only for a collection that has sizes (ready-to-wear), Blouse piece only for one that
   doesn't (sarees). Boxes are numbered in the order to fill them (✓ once filled), with a one-line hint
   where the label alone doesn't say enough; the top counts the essentials done. Sanity UI cards, so it
   reads the same in the Studio's light and dark modes. */

type Slot = {
  id: string;
  fields: string[];
  hint?: string;
  /** Counted in "essentials filled" */
  essential?: boolean;
  /** Filled when any of these has a value (defaults to `fields`); for boxes whose switches always have one */
  filledBy?: string[];
};

const LEFT: Slot[] = [
  {
    id: "photos",
    fields: ["images"],
    hint: "The ★ Main photo comes first, on the product card too; the next one shows when a shopper points at the card. Upload every colour's photos here; each colour then picks its own.",
    essential: true,
  },
];

const RIGHT: Slot[] = [
  { id: "category", fields: ["category"], hint: "Fills in the description, and the sizes for ready-to-wear.", essential: true },
  { id: "name", fields: ["title"], essential: true },
  { id: "code", fields: ["productCode"], essential: true },
  { id: "labels", fields: ["showInShop", "isNewArrival", "isBestSeller"] },
  { id: "price", fields: ["price", "originalPrice"], essential: true, filledBy: ["price"] },
  { id: "description", fields: ["description"], essential: true },
  { id: "options", fields: ["variants"], hint: "Add each colour once: it opens to pick its photos from the Product Photos, write its stock (in each size, for ready-to-wear) and, if different, its price.", essential: true },
  { id: "sizes", fields: ["sizes"], hint: "Filled in from the collection: set each size's stock. Do the sizes differ by colour? Write them inside each colour instead, and leave this." },
  { id: "stock", fields: ["inStock", "stockQuantity"], essential: true, filledBy: ["stockQuantity", "sizes", "variants"] },
  { id: "video", fields: ["videoUrl", "videoFirst"] },
];

const ALL = [...LEFT, ...RIGHT];
const ESSENTIALS = ALL.filter((s) => s.essential);

const NO_SIZES: string[] = [];

const isEmpty = (v: unknown) =>
  v === undefined ||
  v === null ||
  v === "" ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === "object" && !Array.isArray(v) && Object.keys(v as object).length === 0);

export function ProductPageForm(props: ObjectInputProps) {
  const value = (props.value ?? {}) as Record<string, unknown>;

  // The picked collection's sizes: with sizes it is ready-to-wear (Sizes box)
  const client = useClient({ apiVersion: "2026-02-01" });
  const catRef = (value.category as { _ref?: string } | undefined)?._ref;
  const [cat, setCat] = useState<{ ref: string; sizes: string[] } | null>(null);
  useEffect(() => {
    if (!catRef) return;
    let live = true;
    client
      .fetch<string[] | null>('*[_id in [$id, "drafts." + $id]][0].sizes', { id: catRef })
      .then((sizes) => live && setCat({ ref: catRef, sizes: sizes ?? [] }), () => {});
    return () => {
      live = false;
    };
  }, [client, catRef]);
  const collectionSizes = cat && cat.ref === catRef ? cat.sizes : NO_SIZES;
  // The sizes are on the colours instead when those have their own
  const colourSizes = ((value.variants ?? []) as { sizes?: unknown[] }[]).some((v) => v.sizes?.length);
  const hide = new Set((collectionSizes.length && !colourSizes) || !isEmpty(value.sizes) ? [] : ["sizes"]);

  // Each field once, wherever its fieldset puts it; any field no box names still shows, at the end.
  const { byName, rest } = useMemo(() => {
    const byName = new Map<string, FieldMember>();
    const others: ObjectMember[] = [];
    for (const m of props.members) {
      if (m.kind === "field") byName.set(m.name, m);
      else if (m.kind === "fieldSet") {
        for (const f of m.fieldSet.members) {
          if (f.kind === "field") byName.set(f.name, f);
          else others.push(f as ObjectMember);
        }
      } else others.push(m);
    }
    const placed = new Set(ALL.flatMap((s) => s.fields));
    return { byName, rest: [...[...byName.values()].filter((m) => !placed.has(m.name)), ...others] };
  }, [props.members]);

  const render = (m: ObjectMember) => (
    <ObjectInputMember
      key={m.key}
      member={m}
      renderAnnotation={props.renderAnnotation}
      renderBlock={props.renderBlock}
      renderInlineBlock={props.renderInlineBlock}
      renderField={props.renderField}
      renderInput={props.renderInput}
      renderItem={props.renderItem}
      renderPreview={props.renderPreview}
    />
  );

  // A code another product already has (the field's own check): said at the top, with a way out
  const codeTaken = value.productCode ? byName.get("productCode")?.field.validation.find((v) => v.level === "error")?.message : undefined;

  const filled = (s: Slot) => (s.filledBy ?? s.fields).some((f) => !isEmpty(value[f]));
  const essentialsDone = ESSENTIALS.filter(filled).length;
  const shown = ALL.filter((s) => s.fields.some((f) => !hide.has(f) && byName.has(f)));
  const number = (id: string) => shown.findIndex((s) => s.id === id) + 1;

  const slot = (s: Slot) => {
    const members = s.fields
      .filter((f) => !hide.has(f))
      .map((f) => byName.get(f))
      .filter((m): m is FieldMember => Boolean(m));
    if (!members.length) return null;
    const isFilled = filled(s);
    return (
      <Card key={s.id} padding={3} radius={2} border tone={isFilled ? "default" : "transparent"} className="sp-slot" data-filled={isFilled || undefined}>
        <Flex gap={2} align="flex-start">
          <span className="sp-slot-n" aria-hidden>
            {isFilled ? "✓" : number(s.id)}
          </span>
          <Stack gap={3} flex={1}>
            {s.hint && (
              <Text size={1} muted style={{ lineHeight: 1.5 }}>
                {s.hint}
              </Text>
            )}
            <Stack gap={4}>{members.map(render)}</Stack>
          </Stack>
        </Flex>
      </Card>
    );
  };

  return (
    <PatchProduct.Provider value={props.onChange}>
    <CollectionSizes.Provider value={collectionSizes}>
    <div className="sp-pf">
      <style>{CSS}</style>
      <Card padding={3} radius={2} tone="primary" border>
        <Text size={1} weight="semibold">
          Fill the boxes from 1 down, then Publish. {essentialsDone} of {ESSENTIALS.length} essentials filled.
        </Text>
        <div className="sp-pf-progress" aria-hidden>
          <span style={{ transform: `scaleX(${essentialsDone / ESSENTIALS.length})` }} />
        </div>
      </Card>
      {codeTaken && (
        <Card padding={3} radius={2} tone="critical" border role="alert">
          <Flex gap={3} align="center" wrap="wrap">
            <Text size={1} weight="semibold" style={{ flex: 1, minWidth: 200 }}>
              ⚠ {codeTaken} {"It can't be published until the code is changed."}
            </Text>
            <Button
              text="Use the next free code"
              tone="critical"
              disabled={props.readOnly}
              onClick={async () => props.onChange(set(await nextFreeCode(client), ["productCode"]))}
            />
          </Flex>
        </Card>
      )}

      <div className="sp-pf-grid">
        <div className="sp-pf-col sp-pf-left">{LEFT.map(slot)}</div>
        <div className="sp-pf-col">{RIGHT.map(slot)}</div>
      </div>
      {rest.length > 0 && (
        <div className="sp-pf-col">
          <Stack gap={4}>{rest.map(render)}</Stack>
        </div>
      )}
    </div>
    </CollectionSizes.Provider>
    </PatchProduct.Provider>
  );
}

const CSS = `
/* Sanity keeps forms 640px wide; a product form gets room for the page layout (photos beside the rest). */
[data-testid="document-panel-scroller"] > div:has(.sp-pf) { max-width: 1180px !important; }
.sp-pf { container-type: inline-size; display: grid; gap: 20px; }
.sp-pf-progress { margin-top: 10px; height: 4px; border-radius: 2px; background: rgba(201, 154, 59, .25); overflow: hidden; }
.sp-pf-progress span { display: block; height: 100%; background: #c99a3b; transform-origin: left; transition: transform .5s ease; }
.sp-pf-grid { display: grid; gap: 14px; }
.sp-pf-col { display: grid; gap: 14px; align-content: start; }
/* Wide enough (computer, tablet, phone on its side): photos beside the rest, as on the product page. They
   stay in view while the right side scrolls, on a screen tall enough to show them whole. */
@container (min-width: 680px) {
  .sp-pf-grid { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); align-items: start; }
  @media (min-height: 760px) { .sp-pf-left { position: sticky; top: 8px; } }
}
.sp-slot:not([data-filled]) { border-style: dashed; }
.sp-slot-n { flex: none; width: 22px; height: 22px; border-radius: 11px; display: grid; place-items: center; font-size: 12px; font-weight: 600; background: #64132f; color: #fff8ec; }
.sp-slot[data-filled] .sp-slot-n { background: #2f7a4a; }
`;
