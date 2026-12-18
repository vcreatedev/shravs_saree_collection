import { createContext, useContext, useState, type ComponentProps } from "react";
import {
  PatchEvent,
  insert,
  set,
  setIfMissing,
  unset,
  useClient,
  useFormValue,
  type ArrayFieldProps,
  type ArrayOfObjectsInputProps,
  type FormPatch,
  type ObjectInputProps,
  type Path,
  type StringInputProps,
} from "sanity";
import { Box, Button, Dialog, Flex, Select, Stack, Text } from "@sanity/ui";
import { AddIcon } from "@sanity/icons/Add";
import { CheckmarkIcon } from "@sanity/icons/Checkmark";
import { ImagesIcon } from "@sanity/icons/Images";
import { SHOP_COLOURS, shadeOf } from "@/lib/color-swatches";
import { SizeStock } from "./SizeStock";
import { sizeEntry } from "./stock";
import { PhotosInput, thumb } from "./uploads";

/* A product's colours (Studio): every product has at least one, each one of the shop's colours (the
   ones its Colour filter and Find your colour list), filled in in its own pop-up: the first colour the
   same way as the rest. A colour's name and its swatch shade stay in step: picking the colour sets its
   shade, and picking a shade names its colour (ColourInput). Colour 1's photos are the Product Photos.
   Each pop-up ends with Save, which closes it. */

/** Inside a colour's pop-up: changes its fields together (paths relative to the colour) */
export const PatchColour = createContext<((patches: FormPatch[]) => void) | null>(null);
/** The whole product form's onChange (ProductPageForm), so colour 1's photo box can change the Product Photos */
export const PatchProduct = createContext<ObjectInputProps["onChange"] | null>(null);
/** The sizes the product's collection comes in, none for sarees (ProductPageForm) */
export const CollectionSizes = createContext<string[]>([]);
const ColourList = createContext<{ open: (path: Path) => void; close: () => void }>({ open: () => {}, close: () => {} });

/** The shop's colours as a dropdown; picking one also sets the colour's swatch shade */
export function ColourNameInput(props: StringInputProps) {
  const patch = useContext(PatchColour);
  const { value, readOnly, elementProps } = props;
  const pick = (name: string) => {
    const shade = shadeOf(name);
    patch?.([set(name, ["name"]), shade ? set(shade, ["hex"]) : unset(["hex"])]);
  };
  const known = !value || SHOP_COLOURS.some((c) => c.name === value);
  return (
    <Select {...elementProps} disabled={readOnly} value={value ?? ""} onChange={(e) => pick(e.currentTarget.value)}>
      <option value="" disabled>
        Select a colour…
      </option>
      {!known && <option value={value}>{value} (not a shop colour: pick one)</option>}
      {SHOP_COLOURS.map((c) => (
        <option key={c.id} value={c.name}>
          {c.name}
        </option>
      ))}
    </Select>
  );
}

/** Each colour must be one of the shop's colours */
export const isShopColour = (name: unknown) =>
  !name || SHOP_COLOURS.some((c) => c.name === name) || "Pick one of the shop's colours (Multicolour for prints and designs)";

/** A colour's sizes. Sarees don't show them. */
export function ColourSizesField(props: ArrayFieldProps) {
  return useContext(CollectionSizes).length || props.value?.length ? props.renderDefault(props) : null;
}

/** A colour's sizes and the stock of each. Writing the first also clears the product's own size list while it is
 *  as the collection filled it in (no stock yet): a product has its sizes in one place or the other. */
export function ColourSizesInput(props: ArrayOfObjectsInputProps) {
  const offered = useContext(CollectionSizes);
  const patchProduct = useContext(PatchProduct);
  const productSizes = useFormValue(["sizes"]) as { stockQuantity?: number }[] | undefined;
  const value = (props.value ?? []) as { _key: string; size?: string; stockQuantity?: number }[];

  const write = (size: string, stock: number | undefined) => {
    const saved = value.find((s) => s.size === size);
    if (stock === undefined) {
      if (saved) props.onChange(value.length > 1 ? unset([{ _key: saved._key }]) : unset());
      return;
    }
    if (saved) return props.onChange(set(stock, [{ _key: saved._key }, "stockQuantity"]));
    props.onChange([setIfMissing([]), insert([sizeEntry(size, stock)], "after", [-1])]);
    if (productSizes?.length && productSizes.every((s) => !s.stockQuantity)) patchProduct?.(unset(["sizes"]));
  };
  return (
    <SizeStock
      offered={offered}
      stock={Object.fromEntries(value.flatMap((s) => (s.size ? [[s.size, s.stockQuantity ?? 0]] : [])))}
      onChange={write}
      readOnly={props.readOnly}
    />
  );
}

/** The colours list, with "Add a colour" in place of the usual add button */
export function ColoursInput(props: ArrayOfObjectsInputProps) {
  return (
    <ColourList.Provider value={{ open: props.onItemOpen, close: props.onItemClose }}>
      {props.renderDefault({ ...props, arrayFunctions: AddColour })}
    </ColourList.Provider>
  );
}

/** Adds a colour and opens its pop-up. The first one starts from what the product already has: its stock
 *  and, on a product from before colours were a list, the colour it had. */
function AddColour(props: ComponentProps<NonNullable<ArrayOfObjectsInputProps["arrayFunctions"]>>) {
  const { open } = useContext(ColourList);
  const product = (useFormValue([]) ?? {}) as { color?: string; stockQuantity?: number };
  const add = () => {
    const _key = crypto.randomUUID().slice(0, 12);
    const first = !props.value?.length;
    const shade = first && product.color ? shadeOf(product.color) : "";
    const colour = {
      _type: "variant",
      _key,
      stockQuantity: first ? (product.stockQuantity ?? 1) : 1,
      ...(first && product.color ? { name: product.color } : {}),
      ...(shade ? { hex: shade } : {}),
    };
    props.onItemAppend(colour);
    open([...props.path, { _key }]);
  };
  return (
    <Button icon={AddIcon} text={props.value?.length ? "Add another colour" : "Add the colour"} mode="ghost" width="fill" disabled={props.readOnly} onClick={add} />
  );
}

/** One colour's pop-up: its fields, then Save. Edits are kept as they are made; Save closes the pop-up. */
export function ColourOptionInput(props: ObjectInputProps) {
  const { close } = useContext(ColourList);
  return (
    <PatchColour.Provider value={props.onChange}>
      <Stack gap={4}>
        {props.renderDefault(props)}
        <Flex justify="flex-end">
          <Box>
            <Button icon={CheckmarkIcon} text="Save" tone="primary" disabled={props.readOnly} onClick={close} />
          </Box>
        </Flex>
      </Stack>
    </PatchColour.Provider>
  );
}

type Photo = { _key: string; asset?: { _ref?: string } };

/** A colour's photos. Any colour can pick its own from the Product Photos already uploaded. Colour 1 without its
 *  own shows the Product Photos in the same box, changed here or there, so the two never differ; once it picks
 *  some, or has its own (dragged up from further down, or from before), it keeps them. */
export function ColourPhotosInput(props: ArrayOfObjectsInputProps) {
  const key = (props.path[1] as { _key?: string } | undefined)?._key;
  const firstKey = useFormValue(["variants", 0, "_key"]);
  const productPhotos = (useFormValue(["images"]) ?? []) as Photo[];
  const patchProduct = useContext(PatchProduct);
  const own = (props.value ?? []) as Photo[];
  const pick = (
    <PickFromProduct
      photos={productPhotos}
      have={own}
      readOnly={props.readOnly}
      onAdd={(refs) =>
        props.onChange([
          setIfMissing([]),
          insert(refs.map((ref) => ({ _type: "image", _key: crypto.randomUUID().slice(0, 12), asset: { _type: "reference", _ref: ref } })), "after", [-1]),
        ])
      }
    />
  );
  if (key !== firstKey || own.length || !patchProduct)
    return (
      <Stack gap={3}>
        {pick}
        <PhotosInput {...props} />
      </Stack>
    );
  return (
    <Stack gap={3}>
      <Text size={1} muted>
        {"Showing the Product Photos. If only some of them are this colour, pick those:"}
      </Text>
      {pick}
      <PhotosInput {...props} value={productPhotos} onChange={(p) => patchProduct(PatchEvent.from(p).prefixAll("images"))} />
    </Stack>
  );
}

/** "Pick from the Product Photos": tap this colour's photos among those already uploaded to the product, then add
 *  them, in the order tapped (the first is the colour's main photo). Those already in the colour can't be picked twice. */
function PickFromProduct({ photos, have, readOnly, onAdd }: { photos: Photo[]; have: Photo[]; readOnly?: boolean; onAdd: (refs: string[]) => void }) {
  const { projectId, dataset } = useClient({ apiVersion: "2026-02-01" }).config();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const refs = [...new Set(photos.flatMap((p) => (p.asset?._ref ? [p.asset._ref] : [])))];
  const added = new Set(have.map((p) => p.asset?._ref));
  if (!refs.length || readOnly) return null;
  const close = () => {
    setOpen(false);
    setPicked([]);
  };
  return (
    <>
      <Box>
        <Button icon={ImagesIcon} text="Pick from the Product Photos" mode="ghost" onClick={() => setOpen(true)} />
      </Box>
      {open && (
        <Dialog
          id="pick-product-photos"
          header="Tap this colour's photos"
          width={2}
          onClose={close}
          footer={
            <Box padding={3}>
              <Button
                width="fill"
                tone="primary"
                icon={CheckmarkIcon}
                text={picked.length ? `Add ${picked.length} photo${picked.length === 1 ? "" : "s"} to this colour` : "Tap the photos of this colour"}
                disabled={!picked.length}
                onClick={() => {
                  onAdd(picked);
                  close();
                }}
              />
            </Box>
          }
        >
          <Box padding={3}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 8 }}>
              {refs.map((ref) => {
                const src = thumb(ref, projectId, dataset);
                const n = picked.indexOf(ref) + 1;
                const already = added.has(ref);
                return (
                  <button
                    key={ref}
                    type="button"
                    disabled={already}
                    aria-pressed={n > 0}
                    aria-label={already ? "Already in this colour" : n ? `Picked, number ${n}` : "Pick this photo"}
                    onClick={() => setPicked(n ? picked.filter((r) => r !== ref) : [...picked, ref])}
                    style={{
                      position: "relative",
                      aspectRatio: "3 / 4",
                      padding: 0,
                      borderRadius: 6,
                      overflow: "hidden",
                      cursor: already ? "default" : "pointer",
                      background: "#fbf3e4",
                      border: n ? "3px solid #64132f" : "1px solid rgba(201, 154, 59, .45)",
                      opacity: already ? 0.45 : 1,
                    }}
                  >
                    {src && <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                    {(n > 0 || already) && <span style={PICKED}>{already ? "Added" : n}</span>}
                  </button>
                );
              })}
            </div>
          </Box>
        </Dialog>
      )}
    </>
  );
}

const PICKED = { position: "absolute", right: 6, top: 6, minWidth: 24, height: 24, padding: "0 6px", borderRadius: 12, background: "#64132f", color: "#fff8ec", fontSize: 12, fontWeight: 600, lineHeight: "24px" } as const;
