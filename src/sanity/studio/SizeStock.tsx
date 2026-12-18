import { useState } from "react";
import { Button, Flex, Select, Stack, Text, TextInput } from "@sanity/ui";
import { CloseIcon } from "@sanity/icons/Close";
import { ALL_SIZES, inSizeOrder } from "@/lib/product-defaults";

/* A colour's sizes, as one small box per size to write its stock in: a number means the colour comes in
   that size (0: sold out). × removes a size the colour doesn't come in; "Add a size" brings one back. */

export function SizeStock({
  offered,
  stock,
  onChange,
  readOnly,
  ink,
}: {
  /** The collection's sizes: each has its box until the colour has sizes of its own */
  offered: string[];
  stock: Record<string, number>;
  onChange: (size: string, stock: number | undefined) => void;
  readOnly?: boolean;
  /** The text colour, on a block filled with the colour itself */
  ink?: string;
}) {
  // A colour opened with sizes shows just those; a new one starts from the collection's
  const [ownSizes] = useState(() => Object.keys(stock).length > 0);
  // Sizes kept on screen while their box is emptied to write another number, and the ones removed with ×
  const [added, setAdded] = useState(() => Object.keys(stock));
  const [removed, setRemoved] = useState<string[]>([]);
  const shown = inSizeOrder([...(ownSizes ? [] : offered), ...added, ...Object.keys(stock)]).filter((s) => !removed.includes(s));
  const remove = (size: string) => {
    setRemoved((sizes) => [...sizes, size]);
    setAdded((sizes) => sizes.filter((s) => s !== size));
    onChange(size, undefined);
  };
  const add = (size: string) => {
    setRemoved((sizes) => sizes.filter((s) => s !== size));
    setAdded((sizes) => [...sizes, size]);
    onChange(size, 1);
  };
  return (
    <Stack gap={3}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))", gap: 10 }}>
        {shown.map((size) => (
          <Stack key={size} gap={1}>
            <Flex align="center" justify="space-between">
              <Text as="span" size={1} weight="semibold" style={{ color: ink }}>
                {size}
              </Text>
              {!readOnly && (
                <Button
                  icon={CloseIcon}
                  mode="bleed"
                  padding={1}
                  fontSize={1}
                  aria-label={`Remove size ${size}`}
                  title={`Remove ${size}: this colour doesn't come in it`}
                  style={{ color: ink }}
                  onClick={() => remove(size)}
                />
              )}
            </Flex>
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
      <Select value="" fontSize={1} aria-label="Add a size" disabled={readOnly} onChange={(e) => add(e.currentTarget.value)}>
        <option value="">Add a size…</option>
        {/* the collection's sizes first */}
        {[...new Set([...inSizeOrder(offered), ...ALL_SIZES])]
          .filter((size) => !shown.includes(size))
          .map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
      </Select>
    </Stack>
  );
}
