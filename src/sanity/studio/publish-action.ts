import { useClient, useDocumentOperation, type DocumentActionComponent } from "sanity";
import { slugify } from "./uploads/data";

/** Types whose web address is made from the title on Publish (their slug field is hidden). */
export const SLUG_FROM_TITLE = ["product", "category"];

const wrapped = new WeakMap<DocumentActionComponent, DocumentActionComponent>();

/* Wraps Publish, as on Mayuri: a product or collection without a web address gets one from its title
   first (made unique: silk-saree, silk-saree-2…), then publishes as usual, with the same checks. An
   address once set is never changed, so shared links keep working. */
export function withSlugFromTitle(original: DocumentActionComponent): DocumentActionComponent {
  const cached = wrapped.get(original);
  if (cached) return cached;
  const Wrapped: DocumentActionComponent = (props) => {
    const result = original(props);
    const { patch } = useDocumentOperation(props.id, props.type);
    const client = useClient({ apiVersion: "2026-02-01" });
    if (!result) return result;
    return {
      ...result,
      onHandle: async () => {
        const doc = (props.draft ?? props.published) as { title?: string; slug?: { current?: string } } | null;
        if (doc?.title && !doc.slug?.current) {
          const base = slugify(doc.title);
          const taken = new Set(
            await client.fetch<string[]>(`*[_type == $type && !sanity::versionOf($id)].slug.current`, { type: props.type, id: props.id })
          );
          let slug = base;
          for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
          patch.execute([{ set: { slug: { _type: "slug", current: slug } } }]);
        }
        result.onHandle?.();
      },
    };
  };
  Wrapped.action = original.action;
  wrapped.set(original, Wrapped);
  return Wrapped;
}
