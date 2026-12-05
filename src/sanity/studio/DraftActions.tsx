import { useState } from "react";
import { useClient, useWorkspace } from "sanity";
import { Button, Card, Flex, Text } from "@sanity/ui";
import { useToast } from "@sanity/ui/toast";
import { deleteDraft, discardChanges, publishDocuments, type Blocked } from "./publish";

const API = { apiVersion: "2026-02-01" };

/* Publish / Discard on every row of the product and collection lists, as on Mayuri (studio/publish).
 * Publish is on while the entry has changes the shop doesn't show yet; Discard while a published entry
 * has some; Delete, in Discard's place, for one never published (its draft is all there is). Publish fills in the web address, checks every field as the editor does, and publishes, or
 * says which fields to fill in. */

function useBlockedToast() {
  const toast = useToast();
  return (b: Blocked) =>
    toast.push({
      status: "warning",
      title: `"${b.name}" can't go in the shop yet`,
      description: `Fill in ${b.fields.join(", ") || "the fields marked in red"}: open it from the list.`,
      duration: 8000,
    });
}

export function DraftActions({ id, name, type, published, changed }: { id: string; name: string; type: string; published: boolean; changed: boolean }) {
  const client = useClient(API);
  const workspace = useWorkspace();
  const toast = useToast();
  const blockedToast = useBlockedToast();
  const [busy, setBusy] = useState<"" | "publishing" | "discarding" | "deleting">("");

  const onPublish = async () => {
    setBusy("publishing");
    try {
      const { published: done, blocked } = await publishDocuments(client, workspace, type, [id]);
      if (blocked[0]) blockedToast(blocked[0]);
      else if (done.length) toast.push({ status: "success", title: `Published "${name}"`, description: "The shop shows it within a minute." });
    } catch (err) {
      toast.push({ status: "error", title: `Could not publish "${name}"`, description: (err as Error).message });
    } finally {
      setBusy("");
    }
  };

  const onDiscard = async () => {
    if (!window.confirm(`Discard the changes to "${name}" that aren't published? The shop keeps showing it as it is now.`)) return;
    setBusy("discarding");
    try {
      await discardChanges(client, [id]);
    } catch (err) {
      toast.push({ status: "error", title: `Could not discard the changes to "${name}"`, description: (err as Error).message });
    } finally {
      setBusy("");
    }
  };

  const onDelete = async () => {
    if (!window.confirm(`Delete "${name}"? It was never published, so it goes for good.`)) return;
    setBusy("deleting");
    try {
      await deleteDraft(client, id);
      toast.push({ status: "success", title: `Deleted "${name}"` });
    } catch (err) {
      toast.push({ status: "error", title: `Could not delete "${name}"`, description: (err as Error).message });
    } finally {
      setBusy("");
    }
  };

  const canPublish = changed && !busy;
  const canDiscard = changed && published && !busy;
  return (
    <Flex gap={1} align="center" style={{ flex: "none" }}>
      <Button
        text={busy === "publishing" ? "Publishing…" : "Publish"}
        tone="positive"
        mode={canPublish ? "default" : "ghost"}
        fontSize={1}
        padding={2}
        disabled={!canPublish}
        onClick={onPublish}
        title={changed ? "Put these changes in the shop" : "Nothing to publish: the shop already shows it as it is"}
      />
      {published || !changed ? (
        <Button
          text={busy === "discarding" ? "Discarding…" : "Discard"}
          mode="ghost"
          tone="critical"
          fontSize={1}
          padding={2}
          disabled={!canDiscard}
          onClick={onDiscard}
          title={changed ? "Drop the changes that aren't published; the shop keeps showing it as it is now" : "Nothing to discard"}
        />
      ) : (
        <Button
          text={busy === "deleting" ? "Deleting…" : "Delete"}
          mode="ghost"
          tone="critical"
          fontSize={1}
          padding={2}
          disabled={Boolean(busy)}
          onClick={onDelete}
          title="Never published: delete it for good"
        />
      )}
    </Flex>
  );
}

/** "3 with changes not in the shop yet · Publish all 3": above a list after reordering or quick changes */
export function PublishAllBar({ type, ids, what }: { type: string; ids: string[]; what: string }) {
  const client = useClient(API);
  const workspace = useWorkspace();
  const toast = useToast();
  const blockedToast = useBlockedToast();
  const [busy, setBusy] = useState(false);
  if (!ids.length) return null;

  const publishAll = async () => {
    setBusy(true);
    try {
      const { published, blocked } = await publishDocuments(client, workspace, type, ids);
      if (published.length) toast.push({ status: "success", title: `Published ${published.length} ${what}`, description: "The shop shows the changes within a minute." });
      blocked.forEach(blockedToast);
    } catch (err) {
      toast.push({ status: "error", title: "Could not publish", description: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card padding={2} radius={2} tone="caution" border>
      <Flex align="center" gap={2}>
        <Text size={1} style={{ flex: 1 }}>
          {ids.length} with changes not in the shop yet (order, show / hide or edits).
        </Text>
        <Button text={busy ? "Publishing…" : `Publish all ${ids.length}`} tone="positive" fontSize={1} padding={2} disabled={busy} onClick={publishAll} />
      </Flex>
    </Card>
  );
}
