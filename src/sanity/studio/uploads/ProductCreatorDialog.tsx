import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent, type ReactNode } from "react";
import type { SanityClient } from "sanity";
import {
  Box,
  Button,
  Card,
  Checkbox,
  Dialog,
  Flex,
  Grid,
  Label,
  Select,
  Spinner,
  Stack,
  Text,
  TextArea,
  TextInput,
} from "@sanity/ui";
import { AddIcon } from "@sanity/icons/Add";
import { ArrowLeftIcon } from "@sanity/icons/ArrowLeft";
import { ArrowRightIcon } from "@sanity/icons/ArrowRight";
import { CloseIcon } from "@sanity/icons/Close";
import { DragHandleIcon } from "@sanity/icons/DragHandle";
import { TrashIcon } from "@sanity/icons/Trash";
import { ProductPreview, type PreviewFocus } from "../ProductPreview";
import { SWATCH_INPUT, SWATCH_INPUT_CSS } from "../ColourInput";
import { ALL_SIZES, PRODUCT_DEFAULT_FIELDS, productDefaultsFor } from "@/lib/product-defaults";
import { colourName, textOn } from "@/lib/colour-names";
import { SHOP_COLOURS, shadeOf } from "@/lib/color-swatches";
import {
  createProductFromPhotos,
  codeTakenBy,
  nextFreeCode,
  loadCategories,
  loadPhotosById,
  type CategoryOption,
  type Photo,
} from "./data";

interface Props {
  open: boolean;
  onClose: () => void;
  photos: Photo[];
  client: SanityClient;
  onSuccess: (product: { _id: string; title?: string }) => void;
  /** Uploads in pick mode, for adding more photos (passed in by Library, which this file can't import) */
  renderPicker: (onPick: (ids: string[]) => void, marked: string[], multiple: boolean) => ReactNode;
}

type Details = Record<(typeof PRODUCT_DEFAULT_FIELDS)[number], string>;
/* one photo per colour, its shop colour name, and its shade (#RRGGBB) to match the photo */
type Colour = { key: string; name: string; inStock: boolean; photoId: string | null; hex: string; size: string; price: string };

const EMPTY_DETAILS: Details = {
  fabric: "",
  craft: "",
  blousePiece: "",
  washCare: "",
  occasion: "",
  description: "",
};
const DETAIL_LABELS: [keyof Details, string, string][] = [
  ["fabric", "Fabric", "e.g. Pure Georgette, Soft Silk"],
  ["craft", "Weave / Craft", "e.g. Zari Border, Floral Embroidery"],
  ["blousePiece", "Blouse Piece", "e.g. Unstitched blouse piece included"],
  ["washCare", "Wash Care", "e.g. Dry clean only"],
  ["occasion", "Occasion", "e.g. Festive days, weddings"],
];

const move = <T,>(list: T[], from: number, to: number) => {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

const thumbUrl = (url: string, w = 160) => `${url.split("?")[0]}?w=${w}&h=${w}&fit=crop&auto=format`;

/** A row of photos in order: drag one onto another to move it, or use the arrows (keyboard and
 *  touch); each shows its position. A photo may be in a row more than once; each copy is moved or
 *  removed on its own. */
function PhotoOrder({
  ids,
  byId,
  onChange,
  onRemove,
  onAdd,
  firstLabel,
  flash = [],
}: {
  ids: string[];
  /** photos to outline for a moment (picked again although already here) */
  flash?: string[];
  byId: Map<string, Photo>;
  onChange: (ids: string[]) => void;
  /** removes the copy at this position */
  onRemove: (index: number) => void;
  /** the "+" card after the photos: opens Uploads to pick more */
  onAdd: () => void;
  firstLabel: string;
}) {
  const dragFrom = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const drop = (e: DragEvent, to: number) => {
    e.preventDefault();
    if (dragFrom.current !== null) onChange(move(ids, dragFrom.current, to));
    dragFrom.current = null;
    setOver(null);
  };

  return (
    <Flex gap={2} wrap="wrap">
      {ids.map((id, i) => {
        const p = byId.get(id);
        if (!p) return null;
        return (
          <div
            key={`${id}-${i}`}
            draggable
            onDragStart={(e) => {
              dragFrom.current = i;
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", id);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(i);
            }}
            onDragLeave={() => setOver((o) => (o === i ? null : o))}
            onDrop={(e) => drop(e, i)}
            onDragEnd={() => setOver(null)}
            style={{
              width: 92,
              cursor: "grab",
              borderRadius: 6,
              overflow: "hidden",
              border: i === 0 ? "2px solid #064E3B" : "1px solid var(--card-border-color)",
              outline: over === i ? "2px dashed #C9A96A" : flash.includes(id) ? "3px solid #C9A96A" : "3px solid transparent",
              transition: "outline-color 0.3s",
              outlineOffset: 2,
              background: "var(--card-bg-color)",
            }}
          >
            <div style={{ position: "relative" }}>
              <img
                src={thumbUrl(p.url)}
                alt={p.name}
                draggable={false}
                style={{ display: "block", width: "100%", aspectRatio: "1", objectFit: "cover" }}
              />
              <span
                style={{
                  position: "absolute",
                  left: 4,
                  top: 4,
                  background: "rgba(2,43,30,0.85)",
                  color: "#fff",
                  fontSize: 10,
                  fontWeight: 700,
                  padding: "1px 5px",
                  borderRadius: 3,
                }}
              >
                {i + 1}
              </span>
              {i === 0 && (
                <span
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: "#064E3B",
                    color: "#fff",
                    fontSize: 9,
                    fontWeight: 700,
                    textAlign: "center",
                    padding: "1px 0",
                  }}
                >
                  {firstLabel}
                </span>
              )}
            </div>
            <Flex justify="space-between" align="center" padding={1}>
              <Button
                icon={ArrowLeftIcon}
                mode="bleed"
                fontSize={0}
                padding={1}
                disabled={i === 0}
                onClick={() => onChange(move(ids, i, i - 1))}
                aria-label="Move earlier"
              />
              <Button
                icon={CloseIcon}
                mode="bleed"
                tone="critical"
                fontSize={0}
                padding={1}
                onClick={() => onRemove(i)}
                aria-label="Remove"
              />
              <Button
                icon={ArrowRightIcon}
                mode="bleed"
                fontSize={0}
                padding={1}
                disabled={i === ids.length - 1}
                onClick={() => onChange(move(ids, i, i + 1))}
                aria-label="Move later"
              />
            </Flex>
          </div>
        );
      })}
      <button
        type="button"
        onClick={onAdd}
        title="Add photos from Uploads, or upload new ones"
        style={{
          width: 92,
          minHeight: 120,
          borderRadius: 6,
          border: "2px dashed var(--card-border-color)",
          background: "transparent",
          color: "var(--card-muted-fg-color)",
          cursor: "pointer",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          fontSize: 11,
          fontWeight: 600,
        }}
      >
        <AddIcon style={{ fontSize: 26 }} />
        Add photos
      </button>
    </Flex>
  );
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <Stack gap={2}>
      <Label size={0} muted>
        {label}
      </Label>
      {children}
      {hint && (
        <Text size={0} muted>
          {hint}
        </Text>
      )}
    </Stack>
  );
}

/** Uploads → Create product: the form, with a live mock of the product page beside it that
 *  outlines whatever is being edited. */
export function ProductCreatorDialog({ open, onClose, photos, client, onSuccess, renderPicker }: Props) {
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focus, setFocus] = useState<PreviewFocus>(null);

  const [gallery, setGallery] = useState<string[]>([]);
  const [colours, setColours] = useState<Colour[]>([]);
  /* a piece in one colour: its colour, without a colour block */
  const [colour, setColour] = useState("");
  const [previewColour, setPreviewColour] = useState(0);
  const dragColour = useRef<number | null>(null);

  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [productCode, setProductCode] = useState("");
  const [price, setPrice] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [details, setDetails] = useState<Details>(EMPTY_DETAILS);
  /* fields the editor typed in: choosing another collection never overwrites them */
  const [edited, setEdited] = useState<Set<string>>(new Set());
  const [videoUrl, setVideoUrl] = useState("");
  const [inStock, setInStock] = useState(true);
  const [stockQuantity, setStockQuantity] = useState("1");
  const [isNewArrival, setIsNewArrival] = useState(true);
  const [isBestSeller, setIsBestSeller] = useState(false);

  /* photos added with "+" after the dialog opened, and where they go (the gallery or a colour) */
  const [added, setAdded] = useState<Photo[]>([]);
  const [picker, setPicker] = useState<{ colour?: string } | null>(null);
  /* photos picked again although already in that row: they are added again, outlined, with a note */
  const [repeat, setRepeat] = useState<{ row: string; ids: string[]; text: string } | null>(null);
  useEffect(() => {
    if (!repeat) return;
    const timer = setTimeout(() => setRepeat(null), 6000);
    return () => clearTimeout(timer);
  }, [repeat]);
  const pool = useMemo(() => [...photos, ...added.filter((a) => !photos.some((p) => p._id === a._id))], [photos, added]);
  const byId = useMemo(() => new Map(pool.map((p) => [p._id, p])), [pool]);
  /* the selection itself: the parent hands over a new array on every render */
  const photoKey = photos.map((p) => p._id).join(",");
  const category = categories.find((c) => c._id === categoryId);

  /* fills the details with the collection's default text, keeping whatever the editor typed */
  const applyDefaults = (cat: CategoryOption | undefined, keep: Set<string>) => {
    const defaults = productDefaultsFor(cat) as Partial<Details>;
    setDetails((current) => {
      const next = { ...current };
      for (const field of PRODUCT_DEFAULT_FIELDS) if (!keep.has(field)) next[field] = defaults[field] || "";
      return next;
    });
  };

  // Reset when the dialog opens, or the selection changes
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      setGallery(photoKey ? photoKey.split(",") : []);
      setAdded([]);
      setPicker(null);
      setRepeat(null);
      setColours([]);
      setColour("");
      setPreviewColour(0);
      setProductCode("");
      nextFreeCode(client).then(setProductCode, () => {});
      setTitle("");
      setPrice("");
      setOriginalPrice("");
      setVideoUrl("");
      setEdited(new Set());
      setDetails(EMPTY_DETAILS);
      setFocus(null);
      setError(null);
    }, 0);
    return () => clearTimeout(timer);
  }, [open, photoKey, client]);

  // Collections, with their default text
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      setLoadingCategories(true);
      loadCategories(client)
        .then((cats) => {
          setCategories(cats);
          if (cats.length) {
            setCategoryId(cats[0]._id);
            applyDefaults(cats[0], new Set());
          }
        })
        .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load the collections."))
        .finally(() => setLoadingCategories(false));
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, client]);

  if (!open) return null;

  const setDetail = (field: keyof Details, value: string) => {
    setDetails((d) => ({ ...d, [field]: value }));
    setEdited((s) => new Set(s).add(field));
  };
  const chooseCategory = (id: string) => {
    setCategoryId(id);
    applyDefaults(
      categories.find((c) => c._id === id),
      edited,
    );
  };

  const updateColour = (key: string, change: Partial<Colour>) =>
    setColours((list) => list.map((c) => (c.key === key ? { ...c, ...change } : c)));
  const addColour = () => {
    setColours((list) => [...list, { key: crypto.randomUUID(), name: "", inStock: true, photoId: null, hex: "", size: "", price: "" }]);
    setPreviewColour(colours.length);
    setFocus("colours");
  };
  const dropColour = (e: DragEvent, to: number) => {
    e.preventDefault();
    const from = dragColour.current;
    dragColour.current = null;
    if (from !== null) {
      setColours((list) => move(list, from, to));
      setPreviewColour(to);
    }
  };

  const url = (id: string) => byId.get(id)?.url || "";

  /* the colour picker: fills the block and names its shop colour */
  const pickHex = (c: Colour, hex: string) => updateColour(c.key, { hex, name: colourName(hex) });

  /* photos picked in the Uploads pop-up join the gallery, or replace the photo of the colour that
     opened it */
  const addPicked = async (ids: string[]) => {
    const target = picker;
    setPicker(null);
    const missing = ids.filter((id) => !byId.has(id));
    try {
      if (missing.length) {
        const found = await loadPhotosById(client, missing);
        setAdded((a) => [...a, ...found]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load the photos.");
      return;
    }
    if (target?.colour) {
      if (ids[0]) updateColour(target.colour, { photoId: ids[0] });
      return;
    }
    const already = ids.filter((id) => gallery.includes(id));
    if (already.length) {
      setRepeat({
        row: "gallery",
        ids: already,
        text: `Added again: ${already.length === 1 ? "this photo is" : `${already.length} photos are`} now in this row more than once (outlined). Remove a copy with × if you didn't mean to.`,
      });
    }
    setGallery((list) => [...list, ...ids]);
  };
  const previewColours = colours.map((c) => ({
    name: c.name || "Unnamed colour",
    image: c.photoId ? url(c.photoId) : undefined,
    hex: c.hex || undefined,
  }));
  const shownColour = colours[previewColour];
  const previewPhotos = gallery.map(url);
  const onFocus = (part: PreviewFocus) => () => setFocus(part);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const numPrice = Number(price);
    const problems = [
      !title.trim() && "Add a product title.",
      !categoryId && "Choose a collection.",
      (!price || isNaN(numPrice) || numPrice <= 0) && "Enter the selling price in rupees.",
      !productCode.trim() && "Add a product code.",
      !gallery.length && "Keep at least one photo.",
      !colours.length && !colour && "Pick the piece's colour (Multicolour for prints and designs).",
      colours.some((c) => !c.name.trim()) && "Pick every colour's name, or remove it.",
      // The same colour in another size can go without: the shop shows the photo of its other size
      colours.some((c) => !colours.some((o) => o.name === c.name && o.photoId)) && "Give every colour a photo, or remove it.",
      colours.some((c) => c.price && !(Number(c.price) > 0)) && "A colour's price must be more than 0, or empty for the product's price.",
      category?.sizes?.length && colours.some((c) => c.size) && colours.some((c) => !c.size) && "Set a size on every colour, or on none.",
      videoUrl.trim() && !videoUrl.trim().startsWith("https://") && "The video link must start with https://",
      videoUrl.trim() &&
        /\.(mp4|mov|avi|mkv|webm|m4v)(\?|$)/i.test(videoUrl.trim()) &&
        "Video files can't be stored. Paste an Instagram Reel or YouTube link instead.",
    ].filter(Boolean);
    if (problems.length) {
      setError(problems.join(" "));
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const taken = await codeTakenBy(client, productCode);
      if (taken) {
        setError(`Product code "${productCode.trim()}" is already used by "${taken}". Every product needs its own code: press "New" for the next free one.`);
        return;
      }

      const created = await createProductFromPhotos(client, {
        title: title.trim(),
        categoryId,
        productCode: productCode.trim(),
        price: numPrice,
        originalPrice: originalPrice ? Number(originalPrice) : undefined,
        ...details,
        videoUrl: videoUrl.trim() || undefined,
        inStock,
        stockQuantity: stockQuantity === "" ? 1 : Number(stockQuantity),
        isNewArrival,
        isBestSeller,
        photoIds: gallery,
        // In one colour: that colour, with the product's photos and stock
        colours: colours.length
          ? colours.map((c) => ({ name: c.name, inStock: c.inStock, photoId: c.photoId, hex: c.hex || undefined, size: (category?.sizes?.length && c.size) || undefined, price: Number(c.price) || undefined }))
          : [{ name: colour, inStock, photoId: null, hex: shadeOf(colour) || undefined, stock: stockQuantity === "" ? 1 : Number(stockQuantity) }],
      });
      onSuccess(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the product.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      id="product-creator-dialog"
      header={`Create a product from ${photos.length} photo${photos.length === 1 ? "" : "s"}`}
      width={5}
      onClose={onClose}
    >
      <style>{`
        .pcd-colour-actions {
          position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center;
          justify-content: center; gap: 6px; background: rgba(2, 43, 30, 0.55);
          opacity: 0; transition: opacity 0.2s ease;
        }
        .pcd-colour-photo:hover .pcd-colour-actions,
        .pcd-colour-photo:focus-within .pcd-colour-actions { opacity: 1; }
        @media (hover: none) {
          .pcd-colour-actions { opacity: 1; background: transparent; justify-content: flex-end; padding-bottom: 6px; }
        }
        ${SWATCH_INPUT_CSS}
      `}</style>
      {/* reordering drags stay in here: Uploads behind the dialog treats drops as files to add */}
      <form onSubmit={handleSubmit} onDragOver={(e) => e.stopPropagation()} onDrop={(e) => e.stopPropagation()}>
        <Grid gridTemplateColumns={[1, 1, 2]} gap={4} padding={4}>
          {/* ── Form ── */}
          <Stack gap={5}>
            {error && (
              <Card padding={3} radius={2} tone="critical">
                <Text size={1} weight="medium">
                  {error}
                </Text>
              </Card>
            )}

            <Card padding={3} radius={2} border onFocusCapture={onFocus("photos")} onMouseEnter={onFocus("photos")}>
              <Stack gap={3}>
                <Label size={0}>1 · Photos in order ({gallery.length})</Label>
                <Text size={1} muted>
                  Drag a photo onto another to move it, or use the arrows. Number 1 is the main photo on cards and the product
                  page.
                </Text>
                <PhotoOrder
                  ids={gallery}
                  byId={byId}
                  onChange={setGallery}
                  onRemove={(index) => setGallery((g) => g.filter((_, j) => j !== index))}
                  onAdd={() => setPicker({})}
                  firstLabel="MAIN"
                  flash={repeat?.row === "gallery" ? repeat.ids : []}
                />
                {repeat?.row === "gallery" && (
                  <Card padding={2} radius={2} tone="primary">
                    <Text size={1}>{repeat.text}</Text>
                  </Card>
                )}
                {gallery.length < pool.length && (
                  <Flex gap={2} wrap="wrap" align="center">
                    <Text size={0} muted>
                      Left out:
                    </Text>
                    {pool
                      .filter((p) => !gallery.includes(p._id))
                      .map((p) => (
                        <Button
                          key={p._id}
                          mode="ghost"
                          fontSize={0}
                          padding={1}
                          icon={AddIcon}
                          text={p.name.slice(0, 18)}
                          onClick={() => setGallery((g) => [...g, p._id])}
                        />
                      ))}
                  </Flex>
                )}
              </Stack>
            </Card>

            <Stack gap={3}>
              <Label size={0}>2 · Name, collection and price</Label>
              <Field label="Product title *">
                <TextInput
                  value={title}
                  placeholder="e.g. Ivory Floral Embroidered Saree"
                  onFocus={onFocus("title")}
                  onChange={(e) => setTitle(e.currentTarget.value)}
                />
              </Field>
              <Grid gridTemplateColumns={[1, 2]} gap={3}>
                <Field label="Collection *" hint="Fills the details below with this collection's default text">
                  {loadingCategories ? (
                    <Spinner muted />
                  ) : (
                    <Select
                      value={categoryId}
                      onFocus={onFocus("category")}
                      onChange={(e) => chooseCategory(e.currentTarget.value)}
                    >
                      {categories.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.title}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label="Product code *">
                  <Flex gap={2}>
                    <Box flex={1}>
                      <TextInput
                        value={productCode}
                        onFocus={onFocus("code")}
                        onChange={(e) => setProductCode(e.currentTarget.value)}
                      />
                    </Box>
                    <Button mode="ghost" text="New" onClick={() => nextFreeCode(client).then(setProductCode, () => {})} />
                  </Flex>
                </Field>
                <Field label="Selling price (₹) *">
                  <TextInput
                    type="number"
                    min={1}
                    value={price}
                    placeholder="e.g. 1499"
                    onFocus={onFocus("price")}
                    onChange={(e) => setPrice(e.currentTarget.value)}
                  />
                </Field>
                <Field label="Original price / MRP (₹)" hint="Shown struck through, with the % off">
                  <TextInput
                    type="number"
                    min={1}
                    value={originalPrice}
                    placeholder="e.g. 1999"
                    onFocus={onFocus("price")}
                    onChange={(e) => setOriginalPrice(e.currentTarget.value)}
                  />
                </Field>
              </Grid>
            </Stack>

            <Card padding={3} radius={2} border onFocusCapture={onFocus("colours")}>
              <Stack gap={3}>
                <Flex justify="space-between" align="center">
                  <Label size={0}>3 · Colours ({colours.length})</Label>
                  <Button icon={AddIcon} text="Add a colour" mode="ghost" fontSize={1} onClick={addColour} />
                </Flex>
                <Text size={1} muted>
                  Every product has a colour. In one colour: pick it here. In several: add each, with one photo shown when the
                  shopper picks it and a swatch colour to match it (picking the name sets the swatch, and the other way round).
                  Drag colours by the handle to change their order.
                  {Boolean(category?.sizes?.length) && " Sizes differ by colour? Add a colour once for each of its sizes."}
                </Text>
                {!colours.length && (
                  <Select value={colour} onChange={(e) => setColour(e.currentTarget.value)} aria-label="The piece's colour">
                    <option value="">Select the colour…</option>
                    {SHOP_COLOURS.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                )}
                {colours.map((c, i) => {
                  /* the block is filled with the picked colour; its text turns light or dark to stay readable */
                  const ink = c.hex ? textOn(c.hex) : undefined;
                  const photo = c.photoId ? byId.get(c.photoId) : undefined;
                  return (
                    <Card
                      key={c.key}
                      padding={3}
                      radius={2}
                      border
                      tone={previewColour === i && !c.hex ? "primary" : "default"}
                      style={{
                        ...(c.hex ? { background: c.hex, color: ink } : {}),
                        outline: previewColour === i ? "2px solid #C9A96A" : "none",
                        outlineOffset: 2,
                      }}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => dropColour(e, i)}
                      onClick={() => setPreviewColour(i)}
                    >
                      <Stack gap={3}>
                        <Flex gap={2} align="center" wrap="wrap">
                          <span
                            draggable
                            onDragStart={(e) => {
                              dragColour.current = i;
                              e.dataTransfer.effectAllowed = "move";
                              e.dataTransfer.setData("text/plain", c.key);
                            }}
                            title="Drag to reorder"
                            style={{ cursor: "grab", display: "flex", color: ink }}
                          >
                            <DragHandleIcon />
                          </span>
                          <Text size={1} weight="semibold" style={{ color: ink }}>
                            {i + 1}
                          </Text>
                          <Box flex={1} style={{ minWidth: 130 }}>
                            <Select
                              value={c.name}
                              aria-label="Colour name"
                              onFocus={onFocus("colours")}
                              onChange={(e) => {
                                const name = e.currentTarget.value;
                                updateColour(c.key, { name, hex: shadeOf(name) });
                              }}
                            >
                              <option value="">Select the colour…</option>
                              {SHOP_COLOURS.map((sc) => (
                                <option key={sc.id} value={sc.name}>
                                  {sc.name}
                                </option>
                              ))}
                            </Select>
                          </Box>
                          {/* For a collection in sizes: the size, when the sizes differ by colour */}
                          {Boolean(category?.sizes?.length) && (
                            <Box style={{ width: 96 }}>
                              <Select
                                value={c.size}
                                aria-label="Size of this dress"
                                onChange={(e) => updateColour(c.key, { size: e.currentTarget.value })}
                              >
                                <option value="">Size…</option>
                                {ALL_SIZES.map((size) => (
                                  <option key={size} value={size}>
                                    {size}
                                  </option>
                                ))}
                              </Select>
                            </Box>
                          )}
                          <Flex gap={1} align="center">
                            <Checkbox
                              id={`stock-${c.key}`}
                              checked={c.inStock}
                              onChange={(e) => updateColour(c.key, { inStock: e.currentTarget.checked })}
                            />
                            <Label as="label" htmlFor={`stock-${c.key}`} size={0} style={{ color: ink }}>
                              In stock
                            </Label>
                          </Flex>
                          <Button
                            icon={ArrowLeftIcon}
                            mode="bleed"
                            padding={2}
                            disabled={i === 0}
                            aria-label="Move up"
                            onClick={() => setColours((l) => move(l, i, i - 1))}
                          />
                          <Button
                            icon={ArrowRightIcon}
                            mode="bleed"
                            padding={2}
                            disabled={i === colours.length - 1}
                            aria-label="Move down"
                            onClick={() => setColours((l) => move(l, i, i + 1))}
                          />
                          <Button
                            icon={TrashIcon}
                            mode="bleed"
                            tone="critical"
                            padding={2}
                            aria-label="Remove colour"
                            onClick={() => setColours((l) => l.filter((x) => x.key !== c.key))}
                          />
                        </Flex>

                        <Flex gap={4} align="flex-start" wrap="wrap">
                          {/* its one photo; hovering it offers Replace (opens Uploads) and Remove */}
                          {photo ? (
                            <div
                              className="pcd-colour-photo"
                              style={{
                                position: "relative",
                                width: 140,
                                borderRadius: 6,
                                overflow: "hidden",
                                border: "2px solid #064E3B",
                                background: "var(--card-bg-color)",
                              }}
                            >
                              <img
                                src={thumbUrl(photo.url, 280)}
                                alt={photo.name}
                                style={{ display: "block", width: "100%", aspectRatio: "1", objectFit: "cover" }}
                              />
                              {c.hex && (
                                <span
                                  title={c.hex}
                                  style={{
                                    position: "absolute",
                                    right: 6,
                                    top: 6,
                                    width: 22,
                                    height: 22,
                                    borderRadius: "50%",
                                    background: c.hex,
                                    border: "2px solid #fff",
                                    boxShadow: "0 0 0 1px rgba(0,0,0,0.25)",
                                  }}
                                />
                              )}
                              <div className="pcd-colour-actions">
                                <Button
                                  text="Replace"
                                  tone="primary"
                                  fontSize={1}
                                  padding={2}
                                  onClick={() => setPicker({ colour: c.key })}
                                />
                                <Button
                                  text="Remove"
                                  tone="critical"
                                  fontSize={1}
                                  padding={2}
                                  onClick={() => updateColour(c.key, { photoId: null })}
                                />
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPicker({ colour: c.key })}
                              style={{
                                width: 110,
                                height: 140,
                                borderRadius: 6,
                                border: `2px dashed ${ink || "var(--card-border-color)"}`,
                                background: "transparent",
                                color: ink || "var(--card-muted-fg-color)",
                                cursor: "pointer",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 6,
                                fontSize: 11,
                                fontWeight: 600,
                              }}
                            >
                              <AddIcon style={{ fontSize: 26 }} />
                              Add photo
                            </button>
                          )}

                          {/* the swatch colour, matched by eye against the photo */}
                          <Stack gap={2}>
                            <Label size={0} style={{ color: ink }}>
                              Swatch colour
                            </Label>
                            <Flex gap={2} align="center">
                              <input
                                type="color"
                                className={SWATCH_INPUT}
                                value={c.hex || "#ffffff"}
                                aria-label={`Pick the colour of ${c.name || "this colour"}`}
                                onFocus={onFocus("colours")}
                                onChange={(e) => pickHex(c, e.currentTarget.value.toUpperCase())}
                                style={{ width: 44, height: 44, border: `2px solid ${ink || "var(--card-border-color)"}` }}
                              />
                              <Text size={1} weight="semibold" style={{ color: ink, fontFamily: "monospace" }}>
                                {c.hex || "Not picked"}
                              </Text>
                              {c.hex && (
                                <Button
                                  text="Clear"
                                  mode="bleed"
                                  fontSize={1}
                                  onClick={() => updateColour(c.key, { hex: "" })}
                                />
                              )}
                            </Flex>
                            <Text size={0} style={{ color: ink }} muted={!ink}>
                              Pick the colour as it looks in the photo. The name fills in unless you typed one.
                            </Text>
                          </Stack>

                          <Stack gap={2}>
                            <Label as="label" htmlFor={`price-${c.key}`} size={0} style={{ color: ink }}>
                              Price (₹), if different
                            </Label>
                            <TextInput
                              id={`price-${c.key}`}
                              type="number"
                              min={1}
                              placeholder={price || "Product's price"}
                              value={c.price}
                              onFocus={onFocus("price")}
                              onChange={(e) => updateColour(c.key, { price: e.currentTarget.value })}
                            />
                          </Stack>
                        </Flex>

                        <Stack gap={2}>
                          <Text size={0} style={{ color: ink }} muted={!ink}>
                            {photo ? "Or click another photo to use it instead:" : "Or click a photo to use it:"}
                          </Text>
                          <Flex gap={1} wrap="wrap">
                            {pool
                              .filter((p) => p._id !== c.photoId)
                              .map((p) => (
                                <button
                                  key={p._id}
                                  type="button"
                                  onClick={() => updateColour(c.key, { photoId: p._id })}
                                  title={`Use ${p.name}`}
                                  style={{
                                    padding: 0,
                                    border: "1px solid var(--card-border-color)",
                                    borderRadius: 4,
                                    overflow: "hidden",
                                    cursor: "pointer",
                                    background: "none",
                                  }}
                                >
                                  <img
                                    src={thumbUrl(p.url, 96)}
                                    alt={p.name}
                                    style={{ display: "block", width: 48, height: 48, objectFit: "cover" }}
                                  />
                                </button>
                              ))}
                          </Flex>
                        </Stack>
                      </Stack>
                    </Card>
                  );
                })}
              </Stack>
            </Card>

            <Stack gap={3}>
              <Label size={0}>4 · Details {category ? `(starting text for ${category.title})` : ""}</Label>
              <Grid gridTemplateColumns={[1, 2]} gap={3}>
                {DETAIL_LABELS.map(([field, label, placeholder]) => (
                  <Field key={field} label={label}>
                    <TextInput
                      value={details[field]}
                      placeholder={placeholder}
                      onFocus={onFocus("details")}
                      onChange={(e) => setDetail(field, e.currentTarget.value)}
                    />
                  </Field>
                ))}
              </Grid>
              <Field label="Description">
                <TextArea
                  rows={4}
                  value={details.description}
                  placeholder="What makes this piece special"
                  onFocus={onFocus("description")}
                  onChange={(e) => setDetail("description", e.currentTarget.value)}
                />
              </Field>
              <Field label="Video / reel link (https)" hint="Instagram Reel or YouTube link; video files can't be stored">
                <TextInput
                  value={videoUrl}
                  placeholder="https://www.instagram.com/reel/..."
                  onFocus={onFocus("video")}
                  onChange={(e) => setVideoUrl(e.currentTarget.value)}
                />
              </Field>
            </Stack>

            <Stack gap={3}>
              <Label size={0}>5 · Stock and badges</Label>
              <Grid gridTemplateColumns={[1, 2]} gap={3}>
                <Field label="Pieces in stock">
                  <TextInput
                    type="number"
                    min={0}
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.currentTarget.value)}
                  />
                </Field>
                <Stack gap={2} paddingTop={3}>
                  {(
                    [
                      ["in-stock", "In stock, ready to ship", inStock, setInStock],
                      ["new-arrival", "New Arrival", isNewArrival, setIsNewArrival],
                      ["best-seller", "Best Seller", isBestSeller, setIsBestSeller],
                    ] as const
                  ).map(([id, label, value, set]) => (
                    <Flex key={id} gap={2} align="center">
                      <Checkbox id={id} checked={value} onChange={(e) => set(e.currentTarget.checked)} />
                      <Label as="label" htmlFor={id} size={1}>
                        {label}
                      </Label>
                    </Flex>
                  ))}
                </Stack>
              </Grid>
            </Stack>

            <Flex gap={2} justify="flex-end">
              <Button text="Cancel" mode="bleed" onClick={onClose} disabled={busy} />
              <Button type="submit" tone="primary" text={busy ? "Creating…" : "Create product"} disabled={busy} />
            </Flex>
            <Text size={0} muted>
              The product goes on the site straight away, and its photos move out of Uploads into the product.
            </Text>
          </Stack>

          {/* ── Live preview ── */}
          <Box>
            <div style={{ position: "sticky", top: 0 }}>
              <ProductPreview
                category={category?.title}
                code={productCode}
                title={title}
                price={shownColour?.price || price}
                mrp={originalPrice}
                photos={previewPhotos}
                colours={previewColours}
                colourIndex={previewColour}
                details={DETAIL_LABELS.map(([field, label]) => ({ label, value: details[field] }))}
                description={details.description}
                videoUrl={videoUrl}
                inStock={inStock && (shownColour ? shownColour.inStock : true)}
                focus={focus}
              />
              <Box paddingTop={2}>
                <Text size={0} muted>
                  The outlined part is the one you are editing. Click a colour on the left to preview it.
                </Text>
              </Box>
            </div>
          </Box>
        </Grid>
      </form>

      {/* Outside the form: Uploads' own forms (new folder...) must not submit the product. Its
          drops and submits stop here, so Uploads behind this dialog doesn't add files twice. */}
      {picker && (
        <Dialog
          id="product-photo-picker"
          header={picker.colour ? "Choose the photo for this colour" : "Add photos to the product"}
          width={4}
          onClose={() => setPicker(null)}
        >
          <Box
            padding={4}
            data-uploads-picker=""
            onSubmit={(e) => e.stopPropagation()}
            onDragOver={(e) => e.stopPropagation()}
            onDrop={(e) => e.stopPropagation()}
          >
            <Stack gap={3}>
              <Text size={1} muted>
                {picker.colour
                  ? "Pick one photo (upload it here first if you need to). It replaces the colour's current photo."
                  : "Pick one or more photos (upload new ones here first if you need to), then press Add."}
              </Text>
              {picker.colour
                ? renderPicker(
                    addPicked,
                    [colours.find((c) => c.key === picker.colour)?.photoId].filter((x): x is string => Boolean(x)),
                    false,
                  )
                : renderPicker(addPicked, gallery, true)}
            </Stack>
          </Box>
        </Dialog>
      )}
    </Dialog>
  );
}
