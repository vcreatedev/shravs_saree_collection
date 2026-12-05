import { createContext, useContext } from "react";
import { set, unset, type ArrayOfObjectsInputProps, type FormPatch, type ObjectInputProps, type StringInputProps } from "sanity";
import { Box, Button, Flex, Select, Stack } from "@sanity/ui";
import { CheckmarkIcon } from "@sanity/icons/Checkmark";
import { SHOP_COLOURS, shadeOf } from "@/lib/color-swatches";

/* A product's colours (Studio): every colour is one of the shop's colours, the ones its Colour filter
   and Find your colour list, picked from a dropdown. A colour's name and its swatch shade stay in step:
   picking the colour sets its shade, and picking a shade names its colour (ColourInput). Each colour's
   pop-up ends with Save, which closes it. */

/** Inside a colour's pop-up: changes its fields together (paths relative to the colour) */
export const PatchColour = createContext<((patches: FormPatch[]) => void) | null>(null);
const CloseColour = createContext<() => void>(() => {});

/** The shop's colours as a dropdown. In a colour's pop-up, picking one also sets its swatch shade. */
export function ColourNameInput(props: StringInputProps) {
  const patch = useContext(PatchColour);
  const { value, readOnly, elementProps } = props;
  const pick = (name: string) => {
    if (!name) return props.onChange(unset());
    if (!patch) return props.onChange(set(name));
    const shade = shadeOf(name);
    patch([set(name, ["name"]), shade ? set(shade, ["hex"]) : unset(["hex"])]);
  };
  const known = !value || SHOP_COLOURS.some((c) => c.name === value);
  return (
    <Select {...elementProps} disabled={readOnly} value={value ?? ""} onChange={(e) => pick(e.currentTarget.value)}>
      <option value="">Select a colour…</option>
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

/** The colours list: lets each colour's pop-up close itself */
export function ColoursInput(props: ArrayOfObjectsInputProps) {
  return <CloseColour.Provider value={props.onItemClose}>{props.renderDefault(props)}</CloseColour.Provider>;
}

/** One colour's pop-up: its fields, then Save. Edits are kept as they are made; Save closes the pop-up. */
export function ColourOptionInput(props: ObjectInputProps) {
  const close = useContext(CloseColour);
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
