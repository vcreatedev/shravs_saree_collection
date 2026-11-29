import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ObjectInputMember, useClient, type FieldMember, type ObjectInputProps, type ObjectMember } from "sanity";
import { Card, Flex, Stack, Text } from "@sanity/ui";

/* The product form laid out like the product page a shopper sees, as on Mayuri: the photos on the left;
   on the right, top to bottom as on the page, the collection, name, code, labels, rating, price,
   description, colour options, sizes, stock and video; below, the Details list, then the courier parcel
   (not on the page). Sizes show only for a collection that has sizes (ready-to-wear), Blouse piece only
   for one that doesn't (sarees). Each box says where it shows. An empty box shows a
   skeleton of what it becomes on the page (a click on it goes to its field); boxes are numbered in the
   order to fill them, and the top counts the essentials done. The fields themselves are the usual ones
   (the collection's autofill, the photo uploader, the checks, Publish). Sanity UI cards, so it reads the
   same in the Studio's light and dark modes. */

type Slot = {
  id: string;
  fields: string[];
  /** Where it shows on the product page */
  hint: string;
  skeleton?: ReactNode;
  /** Counted in "essentials filled" */
  essential?: boolean;
  /** Filled when any of these has a value (defaults to `fields`); for boxes whose switches always have one */
  filledBy?: string[];
};

const bar = (width: number | string, height: number, radius = 6) => <span className="sp-sk" style={{ width, height, borderRadius: radius }} />;
const row = (...items: ReactNode[]) => (
  <Flex gap={2} align="center" wrap="wrap">
    {items.map((item, i) => (
      <Fragment key={i}>{item}</Fragment>
    ))}
  </Flex>
);
const lines = (...widths: string[]) => (
  <Stack gap={2}>
    {widths.map((w, i) => (
      <Fragment key={i}>{bar(w, 11)}</Fragment>
    ))}
  </Stack>
);

const LEFT: Slot[] = [
  {
    id: "photos",
    fields: ["images"],
    hint: 'The photos, on the left of the page. The ★ Main photo comes first, also on the product card ("Make main" on any other photo); the next one shows when a shopper points at the card.',
    essential: true,
    skeleton: (
      <div className="sp-sk-photos">
        <span className="sp-sk sp-sk-hero">
          <span className="sp-sk-plus">＋ Add photos</span>
        </span>
        <span className="sp-sk" style={{ aspectRatio: "3 / 4" }} />
        <span className="sp-sk" style={{ aspectRatio: "3 / 4" }} />
      </div>
    ),
  },
];

const RIGHT: Slot[] = [
  {
    id: "category",
    fields: ["category"],
    hint: 'The small line above the name, e.g. "SILK SAREES". Picking it fills the empty details, and the sizes for ready-to-wear.',
    essential: true,
    skeleton: bar(120, 12),
  },
  { id: "name", fields: ["title"], hint: "The big title.", essential: true, skeleton: bar("72%", 30) },
  {
    id: "code",
    fields: ["productCode"],
    hint: 'Under the title: "Code: SRV-001", also on invoices, shipping labels and WhatsApp questions. Filled in with the next free code. The web address is made from the title when you publish.',
    essential: true,
    skeleton: bar(110, 10),
  },
  {
    id: "labels",
    fields: ["isNewArrival", "isBestSeller"],
    hint: "The NEW and BEST SELLER labels on the photo and above the price.",
  },
  { id: "rating", fields: ["rating", "reviews"], hint: "The stars and review count under the code.", skeleton: row(bar(84, 14), bar(40, 12)) },
  {
    id: "price",
    fields: ["price", "originalPrice"],
    hint: "The price. An MRP shows struck through, with the % off.",
    essential: true,
    filledBy: ["price"],
    skeleton: row(bar(96, 26), bar(64, 14), bar(52, 18, 20)),
  },
  { id: "description", fields: ["description"], hint: "The paragraph under the price.", essential: true, skeleton: lines("92%", "86%", "60%") },
  {
    id: "options",
    fields: ["optionName", "variants"],
    hint: 'The colour / option swatches. Each option has its own photo, and can be marked sold out on its own. "Option label" is the word above them, e.g. Colour.',
    filledBy: ["variants"],
    skeleton: row(...[0, 1, 2, 3].map((i) => <span key={i} className="sp-sk" style={{ width: 30, height: 30, borderRadius: 15 }} />)),
  },
  {
    id: "sizes",
    fields: ["sizes"],
    hint: "The size buttons, each with its own stock. Filled in from the collection: set each size's stock, remove the ones you don't have.",
    skeleton: row(...["S", "M", "L", "XL"].map((s) => <span key={s} className="sp-sk" style={{ width: 40, height: 30 }} />)),
  },
  {
    id: "stock",
    fields: ["inStock", "stockQuantity"],
    hint: 'The stock line and Add to bag. It counts down by itself as orders are paid; at 0 (or with "Available to buy" off) the shop shows Sold out. With sizes, each size\'s own stock counts instead.',
    essential: true,
    filledBy: ["stockQuantity", "sizes"],
  },
  { id: "video", fields: ["videoUrl"], hint: 'The "Watch the video" link under Add to bag: an Instagram reel or YouTube link.' },
];

const BELOW: Slot[] = [
  {
    id: "details",
    fields: ["fabric", "craft", "color", "blousePiece", "washCare", "occasion"],
    hint: 'The "Details" list under Add to bag. Empty ones are left out. Filled from the collection\'s defaults when you pick it.',
    skeleton: lines("70%", "62%", "66%", "54%"),
  },
  {
    id: "shipping",
    fields: ["weightKg", "packageCm"],
    hint: "Not shown on the page: what the courier charges by, for one packed piece. Already filled in; change it for a heavy or bulky piece.",
  },
];

const ALL = [...LEFT, ...RIGHT, ...BELOW];
const ESSENTIALS = ALL.filter((s) => s.essential);

const isEmpty = (v: unknown) =>
  v === undefined ||
  v === null ||
  v === "" ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === "object" && !Array.isArray(v) && Object.keys(v as object).length === 0);

export function ProductPageForm(props: ObjectInputProps) {
  const value = (props.value ?? {}) as Record<string, unknown>;
  const slotRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // The picked collection's sizes: with sizes it is ready-to-wear (Sizes box, no Blouse piece)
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
  const readyToWear = cat !== null && cat.ref === catRef && cat.sizes.length > 0;
  const hide = new Set([...(readyToWear || !isEmpty(value.sizes) ? [] : ["sizes"]), ...(readyToWear ? ["blousePiece"] : [])]);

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

  const filled = (s: Slot) => (s.filledBy ?? s.fields).some((f) => !isEmpty(value[f]));
  const essentialsDone = ESSENTIALS.filter(filled).length;
  const shown = ALL.filter((s) => s.fields.some((f) => !hide.has(f) && byName.has(f)));
  const number = (id: string) => shown.findIndex((s) => s.id === id) + 1;

  const goTo = (id: string) => {
    const box = slotRefs.current[id];
    box?.scrollIntoView({ behavior: "smooth", block: "center" });
    box
      ?.querySelector<HTMLElement>("input:not([type=hidden]):not([type=file]):not([type=checkbox]), textarea, select, button:not(.sp-slot-sk)")
      ?.focus({ preventScroll: true });
  };

  const slot = (s: Slot) => {
    const members = s.fields
      .filter((f) => !hide.has(f))
      .map((f) => byName.get(f))
      .filter((m): m is FieldMember => Boolean(m));
    if (!members.length) return null;
    const isFilled = filled(s);
    return (
      <div key={s.id} ref={(el) => void (slotRefs.current[s.id] = el)}>
        <Card padding={3} radius={2} border tone={isFilled ? "default" : "transparent"} className="sp-slot" data-filled={isFilled || undefined}>
          <Flex gap={2} align="flex-start" marginBottom={3}>
            <span className="sp-slot-n" aria-hidden>
              {isFilled ? "✓" : number(s.id)}
            </span>
            <Text size={1} muted style={{ lineHeight: 1.5 }}>
              {s.hint}
            </Text>
          </Flex>
          {!isFilled && s.skeleton && (
            <button type="button" className="sp-slot-sk" onClick={() => goTo(s.id)} aria-label={`Go to ${s.id}`}>
              {s.skeleton}
            </button>
          )}
          <Stack gap={4}>{members.map(render)}</Stack>
        </Card>
      </div>
    );
  };

  return (
    <div className="sp-pf">
      <style>{CSS}</style>
      <Card padding={3} radius={2} tone="primary" border>
        <Stack gap={2}>
          <Text size={1} weight="semibold">
            Laid out like the product page shoppers see: fill the boxes from 1 down, then Publish.
          </Text>
          <Text size={1} muted>
            {essentialsDone} of {ESSENTIALS.length} essentials filled. Empty boxes show what they become on the page; click one to fill it.
          </Text>
        </Stack>
        <div className="sp-pf-progress" aria-hidden>
          <span style={{ transform: `scaleX(${essentialsDone / ESSENTIALS.length})` }} />
        </div>
      </Card>

      <div className="sp-pf-grid">
        <div className="sp-pf-col sp-pf-left">{LEFT.map(slot)}</div>
        <div className="sp-pf-col">{RIGHT.map(slot)}</div>
      </div>
      <div className="sp-pf-col">
        <Text size={1} weight="semibold" muted>
          Further down the page, and behind it
        </Text>
        {BELOW.map(slot)}
        {rest.length > 0 && <Stack gap={4}>{rest.map(render)}</Stack>}
      </div>
    </div>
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
@container (max-width: 520px) {
  .sp-sk-photos { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .sp-sk-hero { grid-column: auto; }
  .sp-sk-plus { font-size: 11px; padding: 4px 8px; text-align: center; }
}
.sp-slot:not([data-filled]) { border-style: dashed; }
.sp-slot-n { flex: none; width: 22px; height: 22px; border-radius: 11px; display: grid; place-items: center; font-size: 12px; font-weight: 600; background: #64132f; color: #fff8ec; }
.sp-slot[data-filled] .sp-slot-n { background: #2f7a4a; }
.sp-slot-sk { display: block; width: 100%; padding: 0; margin: 0 0 12px; border: 0; background: none; cursor: pointer; text-align: left; }
.sp-sk { position: relative; display: block; overflow: hidden; border-radius: 6px; background: rgba(201, 154, 59, .22); }
.sp-sk::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, rgba(255, 255, 255, .45), transparent); transform: translateX(-100%); animation: sp-shimmer 1.6s ease-in-out infinite; }
@keyframes sp-shimmer { to { transform: translateX(100%); } }
@media (prefers-reduced-motion: reduce) { .sp-sk::after { animation: none; } }
.sp-sk-photos { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.sp-sk-hero { grid-column: 1 / -1; aspect-ratio: 3 / 4; display: grid; place-items: center; }
.sp-sk-plus { position: relative; z-index: 1; font-size: 13px; font-weight: 600; color: #64132f; background: rgba(255, 248, 236, .9); padding: 6px 12px; border-radius: 20px; }
`;
