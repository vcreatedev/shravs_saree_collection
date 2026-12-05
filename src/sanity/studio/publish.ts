import { validateDocument, type SanityClient } from "sanity";
import { slugFromTitle } from "./publish-action";

/* As on Mayuri: nothing changes in the shop until it is published. The product and collection lists'
 * quick changes (the eye, dragging to reorder) go into the entry's draft, like typing in the editor;
 * the row's Publish (or "Publish all") puts them live with the same checks as the editor's Publish, and
 * Discard drops them.
 *   saveAsDraft       put changes into the entries' drafts (each made from the published entry)
 *   publishDocuments  fill in the web address, check every field, then publish (or say what's missing)
 *   discardChanges    drop the drafts of published entries; the shop keeps showing them as they are */

type Workspace = Parameters<typeof validateDocument>[0]["workspace"];
type Doc = { _id: string; _type: string; _rev?: string; title?: string; slug?: { current?: string }; [field: string]: unknown };

const draftId = (id: string) => `drafts.${id}`;

/** A copy of a document under another id, without the fields Sanity sets itself */
function copyAs(doc: Doc, id: string) {
  const copy: Record<string, unknown> = { ...doc, _id: id };
  delete copy._rev;
  delete copy._updatedAt;
  return copy as { _id: string; _type: string };
}

/** Saves changes into these entries' drafts, making a draft from the published entry where there is none */
export async function saveAsDraft(client: SanityClient, ids: string[], set: Record<string, unknown>) {
  const docs = await client.fetch<Doc[]>(`*[_id in $ids]`, { ids: ids.flatMap((id) => [id, draftId(id)]) });
  const tx = client.transaction();
  for (const id of ids) {
    const draft = docs.find((d) => d._id === draftId(id));
    const published = docs.find((d) => d._id === id);
    if (!draft && !published) continue;
    if (!draft) tx.createIfNotExists(copyAs(published!, draftId(id)));
    tx.patch(draftId(id), (p) => p.set(set));
  }
  await tx.commit();
}

/** An entry that could not be published, with the editor's names for the fields to fix */
export type Blocked = { id: string; name: string; fields: string[] };

/** The editor's names for the fields these problems are in ("Colours", "Price") */
export function fieldTitles(workspace: Workspace, type: string, paths: unknown[][]) {
  const fields = (workspace.schema.get(type) as { fields?: { name: string; type: { title?: string } }[] } | undefined)?.fields ?? [];
  return [...new Set(paths.map((p) => String(p?.[0] ?? "")))].map((f) => fields.find((x) => x.name === f)?.type.title || f).filter(Boolean);
}

/** Publishes these entries' drafts one by one: web address filled in first, then every field checked as
 *  in the editor. One with a problem stays a draft and is reported. */
export async function publishDocuments(client: SanityClient, workspace: Workspace, type: string, ids: string[]) {
  const published: string[] = [];
  const blocked: Blocked[] = [];
  for (const id of ids) {
    const draft = await client.getDocument<Doc>(draftId(id));
    if (!draft) continue;
    const doc = { ...draft, ...(await slugFromTitle(client, type, id, draft)) };
    const errors = (await validateDocument({ document: doc, workspace, environment: "studio" })).filter((m) => m.level === "error");
    if (errors.length) {
      blocked.push({ id, name: doc.title || "Untitled", fields: fieldTitles(workspace, type, errors.map((m) => m.path as unknown[])) });
      continue;
    }
    // As the editor's Publish does: only if the draft hasn't changed meanwhile, then replace and remove it
    await client
      .transaction()
      .patch(draft._id, { unset: ["_revision_lock_pseudo_field_"], ifRevisionID: draft._rev })
      .createOrReplace(copyAs(doc, id))
      .delete(draft._id)
      .commit();
    published.push(id);
  }
  return { published, blocked };
}

/** Drops the unpublished changes of these published entries (a never-published draft has nothing to go back to) */
export async function discardChanges(client: SanityClient, ids: string[]) {
  const live = await client.fetch<string[]>(`*[_id in $ids]._id`, { ids });
  if (!live.length) return;
  const tx = client.transaction();
  for (const id of live) tx.delete(draftId(id));
  await tx.commit();
}

/** Deletes a never-published entry: its draft is all there is */
export async function deleteDraft(client: SanityClient, id: string) {
  await client.delete(draftId(id));
}
