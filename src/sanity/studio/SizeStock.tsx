import { useState } from "react";
import { Select, Stack, Text, TextInput } from "@sanity/ui";
import { ALL_SIZES, inSizeOrder } from "@/lib/product-defaults";

/* A colour's sizes, as one small box per size to write its stock in: a number means the colour comes in
   that size (0: sold out), an empty box that it doesn't. */

export function SizeStock({
  offered,
  stock,
  onChange,
  readOnly,
  ink,
}: {
  /** The collection's sizes: each has its box */
  offered: string[];
  stock: Record<string, number>;
  onChange: (size: string, stock: number | undefined) => void;
  readOnly?: boolean;
  /** The text colour, on a block filled with the colour itself */
  ink?: string;
}) {
  // Sizes outside the collection's, kept on screen while their box is emptied to write another number
  const [extra, setExtra] = useState(() => Object.keys(stock));
  const shown = inSizeOrder([...offered, ...extra, ...Object.keys(stock)]);
  return (
    <Stack gap={3}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(64px, 1fr))", gap: 10 }}>
        {shown.map((size) => (
          <Stack key={size} gap={2} as="label">
            <Text as="span" size={1} weight="semibold" style={{ color: ink }}>
              {size}
            </Text>
            <TextInput
              inputMode="numeric"
              placeholder="–"
              aria-label={`Stock in size ${size}`}
              readOnly={readOnly}
              value={stock[size] ?? ""}
              onChange={(e) => {
                const digits = e.currentTarget.value.replace(/\D/g, "").slice(0, 5);
                onChange(size, digits ? Number(digits) : undefined);
              }}
            />
          </Stack>
        ))}
      </div>
      <Select
        value=""
        fontSize={1}
        aria-label="Add a size that isn't listed"
        disabled={readOnly}
        onChange={(e) => {
          const size = e.currentTarget.value;
          setExtra((sizes) => [...sizes, size]);
          onChange(size, 1);
        }}
      >
        <option value="">A size that isn&apos;t listed…</option>
        {ALL_SIZES.filter((size) => !shown.includes(size)).map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </Select>
    </Stack>
  );
}
