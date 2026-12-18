import { useEffect, useRef, type FocusEvent } from "react";
import { getPublishedId, useClient, useDocumentOperation, useFormValue, type ReferenceInputProps } from "sanity";
import { productDefaultsFor } from "@/lib/product-defaults";

/* The product's Collection field: choosing a collection fills the product's empty details (blouse
   piece, care, occasion, description) with that collection's usual wording, and a product with
   no sizes yet, on it or on its colours, gets the collection's sizes (stock 0 each, to be set). Anything already filled in is
   left exactly as it is. */
export function CategoryDefaultsInput(props: ReferenceInputProps) {
  const client = useClient({ apiVersion: "2026-02-01" });
  const id = getPublishedId(String(useFormValue(["_id"]) || ""));
  const { patch } = useDocumentOperation(id, "product");
  const ref = (props.value as { _ref?: string } | undefined)?._ref;
  const previous = useRef(ref);
  const colourSizes = ((useFormValue(["variants"]) ?? []) as { sizes?: unknown[] }[]).some((v) => v.sizes?.length);

  useEffect(() => {
    if (!ref || ref === previous.current) return;
    previous.current = ref;
    client
      .fetch<{ slug?: string; sizes?: string[] } | null>(
        '*[_id in [$id, "drafts." + $id]][0]{"slug": slug.current, sizes}',
        { id: ref }
      )
      .then((category) => {
        const fill: Record<string, unknown> = { ...productDefaultsFor(category) };
        if (category?.sizes?.length && !colourSizes) {
          fill.sizes = category.sizes.map((size) => ({ _type: "sizeOption", _key: crypto.randomUUID().slice(0, 12), size, stockQuantity: 0 }));
        }
        if (Object.keys(fill).length) patch.execute([{ setIfMissing: fill }]);
      })
      .catch(() => {});
  }, [client, patch, ref, colourSizes]);

  // Sanity only lists the collections from the arrow button; a tap on the empty search box (a phone's usual move) opens the list too
  const openList = (event: FocusEvent<HTMLDivElement>) => {
    const box = event.target;
    if (box instanceof HTMLInputElement && box.dataset.testid === "autocomplete" && !box.value) {
      box.closest('[data-ui="TextInput"]')?.querySelector("button")?.click();
    }
  };

  return <div onFocus={openList}>{props.renderDefault(props)}</div>;
}
