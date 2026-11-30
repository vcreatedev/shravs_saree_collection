import { useClient, useDocumentOperation, type DocumentActionComponent, type SanityClient } from "sanity";
import { slugify } from "./uploads/data";

/** Types whose web address is made from the title on Publish (their slug field is hidden). */
export const SLUG_FROM_TITLE = ["product", "category"];

/** Before publishing: a product or collection without a web address gets one from its title, made
 *  unique (silk-saree, silk-saree-2…). An address once set is never changed, so shared links keep working. */
export async function fillSlugFromTitle(
  client: SanityClient,
  type: string,
  id: string,
  doc: { title?: string; slug?: { current?: string } } | null | undefined,
  patch: { execute: (patches: Record<string, unknown>[]) => void }
) {
  const set = await slugFromTitle(client, type, id, doc);
  if (set.slug) patch.execute([{ set }]);
}

/** The web address a document without one gets on Publish ({} when it has one, or needs none) */
export async function slugFromTitle(
  client: SanityClient,
  type: string,
  id: string,
  doc: { title?: string; slug?: { current?: string } } | null | undefined
): Promise<{ slug?: { _type: "slug"; current: string } }> {
  if (!SLUG_FROM_TITLE.includes(type) || !doc?.title || doc.slug?.current) return {};
  const base = slugify(doc.title);
  const taken = new Set(await client.fetch<string[]>(`*[_type == $type && !sanity::versionOf($id)].slug.current`, { type, id }));
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return { slug: { _type: "slug", current: slug } };
}

const wrapped = new WeakMap<DocumentActionComponent, DocumentActionComponent>();

/* Wraps Publish, as on Mayuri: fills the web address first (fillSlugFromTitle), then publishes as
   usual, with the same checks. The bar at the top of the form (DraftBar) does the same. */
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
        await fillSlugFromTitle(client, props.type, props.id, (props.draft ?? props.published) as Parameters<typeof fillSlugFromTitle>[3], patch);
        result.onHandle?.();
      },
    };
  };
  Wrapped.action = original.action;
  wrapped.set(original, Wrapped);
  return Wrapped;
}
