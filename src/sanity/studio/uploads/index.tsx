import { useState } from "react";
import { insert, set, setIfMissing, unset, type ArrayOfObjectsInputProps, type AssetSource, type AssetSourceComponentProps, type Tool } from "sanity";
import { Box, Button, Card, Dialog, Stack } from "@sanity/ui";
import { FolderIcon } from "@sanity/icons/Folder";
import { Library } from "./Library";

/** The Uploads tab next to Structure: the folders and photos, managed. */
export const uploadsTool: Tool = {
  name: "uploads",
  title: "Uploads",
  icon: FolderIcon,
  component: () => (
    <Card height="fill" overflow="auto" padding={4}>
      <Box style={{ maxWidth: 1200, margin: "0 auto" }}>
        <Library />
      </Box>
    </Card>
  ),
};

/** "Uploads" in the Select menu of every photo field: pick one photo from the folders. */
function UploadsSource(props: AssetSourceComponentProps) {
  return (
    <Dialog id="uploads-source" header={props.dialogHeaderTitle ?? "Pick a photo from Uploads"} width={4} onClose={props.onClose}>
      <Box padding={4}>
        <Library pick={{ multiple: false, onPick: ([id]) => props.onSelect([{ kind: "assetDocumentId", value: id }]) }} />
      </Box>
    </Dialog>
  );
}

export const uploadsAssetSource: AssetSource = { name: "shravs-uploads", title: "Uploads", icon: FolderIcon, component: UploadsSource };

const MARK = { position: "absolute", left: 6, bottom: 6, zIndex: 1, fontSize: 11, fontWeight: 600, padding: "3px 8px", borderRadius: 20 } as const;

/** The product's photos with "Add from Uploads" to add many at once, and the main photo marked. */
export function PhotosInput(props: ArrayOfObjectsInputProps) {
  const [open, setOpen] = useState(false);
  const addPhotos = (ids: string[]) => {
    // A slot made with "Add item" and left without a photo would sit before the new ones as a blank first photo
    const blank = ((props.value ?? []) as { _key: string; asset?: unknown }[]).filter((i) => !i.asset);
    props.onChange([
      ...blank.map((i) => unset([{ _key: i._key }])),
      setIfMissing([]),
      insert(ids.map((id) => ({ _type: "image", _key: crypto.randomUUID().slice(0, 12), asset: { _type: "reference", _ref: id } })), "after", [-1]),
    ]);
    setOpen(false);
  };
  // As on Mayuri: the first photo is the main one ("★ Main photo"); "Make main" moves another to the front
  const photos = (props.value ?? []) as { _key: string }[];
  const makeMain = (key: string) => {
    const photo = photos.find((p) => p._key === key);
    if (photo) props.onChange(set([photo, ...photos.filter((p) => p._key !== key)]));
  };
  const renderItem: ArrayOfObjectsInputProps["renderItem"] = (item) => {
    const index = photos.findIndex((p) => p._key === (item.value as { _key?: string })._key);
    return (
      <div style={{ position: "relative" }}>
        {props.renderItem(item)}
        {index === 0 ? (
          <span style={{ ...MARK, background: "#64132f", color: "#fff8ec" }}>★ Main photo</span>
        ) : index > 0 && !props.readOnly ? (
          <button type="button" onClick={() => makeMain(photos[index]._key)} style={{ ...MARK, background: "rgba(255, 248, 236, .92)", color: "#64132f", border: 0, cursor: "pointer" }}>
            Make main
          </button>
        ) : null}
      </div>
    );
  };
  return (
    <Stack gap={3}>
      {props.renderDefault({ ...props, renderItem })}
      <Button icon={FolderIcon} text="Add from Uploads" mode="ghost" disabled={props.readOnly} onClick={() => setOpen(true)} />
      {open && (
        <Dialog id="uploads-add" header="Add photos from Uploads" width={4} onClose={() => setOpen(false)}>
          <Box padding={4}>
            <Library
              pick={{
                multiple: true,
                onPick: addPhotos,
                marked: ((props.value ?? []) as { asset?: { _ref?: string } }[]).map((i) => i.asset?._ref).filter((r): r is string => Boolean(r)),
              }}
            />
          </Box>
        </Dialog>
      )}
    </Stack>
  );
}

