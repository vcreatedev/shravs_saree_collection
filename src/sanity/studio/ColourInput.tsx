import { useContext } from "react";
import { Button, Flex, Text, TextInput } from "@sanity/ui";
import { set, unset, type StringInputProps } from "sanity";
import { colourName, isHex, textOn } from "@/lib/colour-names";
import { PatchColour } from "./ColourOptions";

/* Browsers draw a colour input as a square of colour inset in a box; these rules make it a round
   swatch, the colour filling the whole circle. Used by every colour picker in the Studio. */
export const SWATCH_INPUT = "vsn-swatch-input";
export const SWATCH_INPUT_CSS = `
  .${SWATCH_INPUT} { -webkit-appearance: none; appearance: none; padding: 0; border-radius: 50%; overflow: hidden; cursor: pointer; background: none; }
  .${SWATCH_INPUT}::-webkit-color-swatch-wrapper { padding: 0; }
  .${SWATCH_INPUT}::-webkit-color-swatch { border: none; border-radius: 50%; }
  .${SWATCH_INPUT}::-moz-color-swatch { border: none; border-radius: 50%; }
`;

/* A product colour's swatch colour: a colour picker and its #hex code, shown filled in so it can
   be matched against the colour's photo, with the shop colour it is listed under. In a colour's pop-up,
   a picked shade also names the colour, so the two always agree (studio/ColourOptions). */
export function ColourInput(props: StringInputProps) {
  const patchColour = useContext(PatchColour);
  const value = props.value || "";
  const valid = isHex(value);
  const pick = (hex: string) =>
    patchColour && isHex(hex) ? patchColour([set(hex, ["hex"]), set(colourName(hex), ["name"])]) : props.onChange(hex ? set(hex) : unset());
  return (
    <Flex gap={2} align="center" wrap="wrap">
      <style>{SWATCH_INPUT_CSS}</style>
      <input
        type="color"
        className={SWATCH_INPUT}
        value={valid ? value : "#ffffff"}
        disabled={props.readOnly}
        aria-label="Pick the colour"
        onChange={(e) => pick(e.currentTarget.value.toUpperCase())}
        style={{ width: 38, height: 38, border: "1px solid var(--card-border-color)" }}
      />
      <div style={{ width: 120 }}>
        <TextInput
          value={value}
          placeholder="#RRGGBB"
          readOnly={props.readOnly}
          onChange={(e) => pick(e.currentTarget.value.trim().toUpperCase())}
        />
      </div>
      {valid && (
        <div
          style={{ background: value, color: textOn(value), borderRadius: 4, padding: "8px 12px", fontSize: 12, fontWeight: 600 }}
        >
          {colourName(value)}
        </div>
      )}
      {value && (
        <Button text="Clear" mode="bleed" fontSize={1} disabled={props.readOnly} onClick={() => props.onChange(unset())} />
      )}
      {!valid && value && (
        <Text size={1} muted>
          Use a #RRGGBB code, or pick it.
        </Text>
      )}
    </Flex>
  );
}
