import { createContext, useContext, type ComponentProps } from "react";
import {
  PatchEvent,
  insert,
  set,
  setIfMissing,
  unset,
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
import { PhotosInput } from "./uploads";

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

/** A colour's photos. Colour 1's are the Product Photos: the same box, changed here or there, so the two
 *  never differ; a colour 1 with photos of its own (dragged up from further down, or from before) keeps them. */
export function ColourPhotosInput(props: ArrayOfObjectsInputProps) {
  const key = (props.path[1] as { _key?: string } | undefined)?._key;
  const firstKey = useFormValue(["variants", 0, "_key"]);
  const productPhotos = useFormValue(["images"]) as ArrayOfObjectsInputProps["value"];
  const patchProduct = useContext(PatchProduct);
  if (key !== firstKey || props.value?.length || !patchProduct) return <PhotosInput {...props} />;
  return (
    <Stack gap={3}>
      <Text size={1} muted>
        {"Colour 1's photos are the Product Photos: change them here or there, and both change."}
      </Text>
      <PhotosInput {...props} value={productPhotos} onChange={(p) => patchProduct(PatchEvent.from(p).prefixAll("images"))} />
    </Stack>
  );
}
