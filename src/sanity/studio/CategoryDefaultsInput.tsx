import { useEffect, useRef } from "react";
import { getPublishedId, useClient, useDocumentOperation, useFormValue, type ReferenceInputProps } from "sanity";
import { productDefaultsFor } from "@/lib/product-defaults";

/* The product's Collection field: choosing a collection fills the product's empty details (fabric,
   blouse piece, length, care, occasion, description) with that collection's default text.
   Anything already filled in is left exactly as it is. */
export function CategoryDefaultsInput(props: ReferenceInputProps) {
  const client = useClient({ apiVersion: "2026-02-01" });
  const id = getPublishedId(String(useFormValue(["_id"]) || ""));
  const { patch } = useDocumentOperation(id, "product");
  const ref = (props.value as { _ref?: string } | undefined)?._ref;
  const previous = useRef(ref);

  useEffect(() => {
    if (!ref || ref === previous.current) return;
    previous.current = ref;
    client
      .fetch<{ slug?: string; defaults?: Record<string, string> } | null>('*[_id == $id][0]{"slug": slug.current, defaults}', {
        id: ref,
      })
      .then((category) => {
        const defaults = productDefaultsFor(category);
        if (Object.keys(defaults).length) patch.execute([{ setIfMissing: defaults }]);
      })
      .catch(() => {});
  }, [client, patch, ref]);

  return props.renderDefault(props);
}
