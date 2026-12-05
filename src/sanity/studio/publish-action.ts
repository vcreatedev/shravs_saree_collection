import { useClient, useDocumentOperation, useValidationStatus, useWorkspace, type DocumentActionComponent, type SanityClient } from "sanity";
import { useToast } from "@sanity/ui/toast";
import { fieldTitles } from "./publish";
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
   usual, with the same checks. While a field needs filling in, it stays on and says which ones instead
   of greying out. The bar at the top of the form (DraftBar) does the same. */
export function withSlugFromTitle(original: DocumentActionComponent): DocumentActionComponent {
  const cached = wrapped.get(original);
  if (cached) return cached;
  const Wrapped: DocumentActionComponent = (props) => {
    const result = original(props);
    const { patch } = useDocumentOperation(props.id, props.type);
    const client = useClient({ apiVersion: "2026-02-01" });
    const workspace = useWorkspace();
    const toast = useToast();
    const { validation } = useValidationStatus(props.draft?._id ?? props.id, props.type);
    if (!result) return result;
    const problems = validation.filter((v) => v.level === "error");
    if (result.disabled && props.draft && problems.length) {
      const fields = fieldTitles(workspace, props.type, problems.map((p) => p.path as unknown[]));
      return {
        ...result,
        disabled: false,
        title: undefined,
        onHandle: () =>
          toast.push({
            status: "warning",
            title: "Not published yet",
            description: `Fill in ${fields.join(", ") || "the fields marked in red"} first (marked in red above).`,
            duration: 8000,
          }),
      };
    }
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
