import { createContext, useContext, useEffect, useState, type ComponentProps } from "react";
import {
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
import { Box, Button, Flex, Select, Stack, Text } from "@sanity/ui";
import { AddIcon } from "@sanity/icons/Add";
import { CheckmarkIcon } from "@sanity/icons/Checkmark";
import { SHOP_COLOURS, shadeOf } from "@/lib/color-swatches";
import { SizeStock } from "./SizeStock";
import { sizeEntry } from "./stock";
import { PhotosInput, type Photo } from "./uploads";

/* A product's colours (Studio): every product has at least one, each one of the shop's colours (the
   ones its Colour filter and Find your colour list), filled in in its own pop-up: the first colour the
   same way as the rest. A colour's name and its swatch shade stay in step: picking the colour sets its
   shade, and picking a shade names its colour (ColourInput). Each colour picks its photos from the Product Photos.
   Each pop-up ends with Save, which closes it. */

/** Inside a colour's pop-up: changes its fields together (paths relative to the colour) */
export const PatchColour = createContext<((patches: FormPatch[]) => void) | null>(null);
/** The whole product form's onChange (ProductPageForm), so a colour's sizes can clear the product's own size list */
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

/** The sizes a colour offers boxes for: the collection's, as the product form passes them down; else fetched here
 *  from the product's collection; else the names in the product's own size list (filled in from the collection).
 *  The pop-up then never depends on the form's fetch having arrived. */
function useOfferedSizes() {
  const fromForm = useContext(CollectionSizes);
  const ref = (useFormValue(["category"]) as { _ref?: string } | undefined)?._ref;
  const productSizes = useFormValue(["sizes"]) as { size?: string }[] | undefined;
  const client = useClient({ apiVersion: "2026-02-01" });
  const [fetched, setFetched] = useState<{ ref: string; sizes: string[] } | null>(null);
  useEffect(() => {
    if (!ref || fromForm.length) return;
    let live = true;
    client
      .fetch<string[] | null>('*[_id in [$id, "drafts." + $id]][0].sizes', { id: ref })
      .then((sizes) => live && setFetched({ ref, sizes: sizes ?? [] }), () => {});
    return () => {
      live = false;
    };
  }, [client, ref, fromForm.length]);
  if (fromForm.length) return fromForm;
  if (fetched && fetched.ref === ref && fetched.sizes.length) return fetched.sizes;
  return ref ? (productSizes ?? []).flatMap((s) => (s.size ? [s.size] : [])) : [];
}

/** A colour's sizes. Sarees don't show them; before a collection is picked, a note says where they come from. */
export function ColourSizesField(props: ArrayFieldProps) {
  const offered = useOfferedSizes();
  const collection = useFormValue(["category"]);
  if (offered.length || props.value?.length) return props.renderDefault(props);
  if (collection) return null;
  return (
    <Stack gap={2}>
      <Text size={1} weight="semibold">
        Sizes and stock
      </Text>
      <Text size={1} muted>
        Pick the product&apos;s Collection / Category first (near the top). Its sizes then show here to write the stock of each. Sarees have none.
      </Text>
    </Stack>
  );
}

/** A colour's sizes and the stock of each. Writing the first also clears the product's own size list while it is
 *  as the collection filled it in (no stock yet): a product has its sizes in one place or the other. */
export function ColourSizesInput(props: ArrayOfObjectsInputProps) {
  const offered = useOfferedSizes();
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

/** A colour's photos. Its Add from Uploads shows the Product Photos already uploaded, to pick this colour's from (the
 *  Uploads folders while the product has none). Left empty, the shop shows the Product Photos for this colour. */
export function ColourPhotosInput(props: ArrayOfObjectsInputProps) {
  const productPhotos = useFormValue(["images"]) as Photo[] | undefined;
  return <PhotosInput {...props} productPhotos={productPhotos} />;
}
