import { useState } from "react";
import { getPublishedId, useClient, useDocumentOperation, useEditState, useValidationStatus, useWorkspace, type InputProps } from "sanity";
import { Button, Card, Flex, Text } from "@sanity/ui";
import { useToast } from "@sanity/ui/toast";
import { PublishIcon } from "@sanity/icons/Publish";
import { ResetIcon } from "@sanity/icons/Reset";
import { TrashIcon } from "@sanity/icons/Trash";
import { fieldTitles } from "./publish";
import { fillSlugFromTitle } from "./publish-action";

/* Publish and Discard always in view, at the top of every form in the Studio (sanity.config's form
 * input, on the document itself only), with where the entry stands: Published, Changes not published,
 * Not published yet. Publish goes through the same checks as the built-in button (nothing to publish,
 * a required field empty, a product code already taken) and fills the web address first; it is on
 * whenever there are changes, and says what to fill in when something is missing. Discard throws away
 * the unpublished changes, after asking, once the entry has been published; before that, Delete. */

export function DraftBar(props: InputProps) {
  // Only on the document itself, not on every field inside it
  if (props.path.length > 0) return props.renderDefault(props);
  return <Bar {...props} />;
}

function Bar(props: InputProps) {
  const docId = String((props.value as { _id?: string } | undefined)?._id ?? "");
  const id = getPublishedId(docId);
  const type = props.schemaType.name;
  const { draft, published } = useEditState(id, type);
  const { publish, discardChanges, del, patch } = useDocumentOperation(id, type);
  // The version being edited: its draft once there is one (the published copy may predate a newer rule)
  const { validation, isValidating } = useValidationStatus(draft?._id ?? id, type);
  const client = useClient({ apiVersion: "2026-02-01" });
  const workspace = useWorkspace();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const problems = validation.filter((v) => v.level === "error");
  const errors = problems.length;
  const canPublish = Boolean(draft) && !busy;
  const canDiscard = Boolean(draft && published) && !discardChanges.disabled && !busy;
  // Plain words for what to do next; green only when the shop already shows it as it is
  const status = !published
    ? draft
      ? "Not in the shop yet: press Publish when it's ready"
      : "New: fill it in, then press Publish"
    : draft
      ? "You have changes the shop doesn't show yet: Publish them, or Discard"
      : "Published: the shop shows this";
  const done = Boolean(published && !draft);
  const hint = errors ? ` · ${errors} thing${errors === 1 ? "" : "s"} to fix before publishing` : "";

  const onPublish = async () => {
    if (errors || isValidating) {
      const fields = fieldTitles(workspace, type, problems.map((p) => p.path as unknown[]));
      toast.push({
        status: "warning",
        title: isValidating && !errors ? "Still checking the fields: press Publish again in a moment" : "Not published yet",
        description: errors ? `Fill in ${fields.join(", ") || "the fields marked in red"} first (marked in red below).` : undefined,
        duration: 8000,
      });
      return;
    }
    if (publish.disabled) {
      toast.push({ status: "warning", title: "Can't publish just now", description: "Wait a moment for the last change to save, then press Publish again." });
      return;
    }
    setBusy(true);
    try {
      await fillSlugFromTitle(client, type, id, draft as Parameters<typeof fillSlugFromTitle>[3], patch);
      publish.execute();
    } finally {
      setBusy(false);
    }
  };
  const onDiscard = () => {
    if (window.confirm("Throw away the changes that aren't published? The shop keeps showing the published version.")) discardChanges.execute();
  };
  const onDelete = () => {
    if (window.confirm("Delete this? It was never published, so it goes for good.")) del.execute();
  };

  return (
    <>
      <Card padding={2} paddingX={3} radius={2} border tone={done ? "positive" : "caution"} style={{ position: "sticky", top: 0, zIndex: 50, marginBottom: 16 }}>
        <Flex align="center" gap={2} wrap="wrap">
          <Text size={1} weight="semibold" style={{ flex: 1, minWidth: 160 }}>
            {status}
            {hint}
          </Text>
          {draft && !published ? (
            <Button icon={TrashIcon} text="Delete" mode="ghost" tone="critical" fontSize={1} padding={2} disabled={busy || Boolean(del.disabled)} onClick={onDelete} />
          ) : (
            <Button icon={ResetIcon} text="Discard" mode="ghost" tone="critical" fontSize={1} padding={2} disabled={!canDiscard} onClick={onDiscard} />
          )}
          <Button icon={PublishIcon} text="Publish" tone="positive" fontSize={1} padding={2} disabled={!canPublish} onClick={onPublish} />
        </Flex>
      </Card>
      {props.renderDefault(props)}
    </>
  );
}
