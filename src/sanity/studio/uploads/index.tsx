import { useState } from "react";
import { getPublishedId, insert, setIfMissing, unset, useDocumentOperation, useFormValue, type ArrayOfObjectsInputProps, type ItemProps, type AssetSource, type AssetSourceComponentProps, type Tool } from "sanity";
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

const MARK = { position: "absolute", left: 4, top: 4, zIndex: 1, fontSize: 10, fontWeight: 600, lineHeight: 1.2, padding: "2px 6px", borderRadius: 20, whiteSpace: "nowrap" } as const;

/** Each product photo, as on Mayuri: "★ Main" on the first (shown first on cards and the product page);
 *  "Make main" on the others moves that photo to the front. */
export function MainPhotoItem(props: ItemProps) {
  const photos = (useFormValue(["images"]) ?? []) as { _key: string }[];
  const { patch } = useDocumentOperation(getPublishedId(String(useFormValue(["_id"]) || "")), "product");
  const key = (props.value as { _key?: string })._key;
  const makeMain = () => {
    const photo = photos.find((p) => p._key === key);
    if (photo) patch.execute([{ set: { images: [photo, ...photos.filter((p) => p._key !== key)] } }]);
  };
  return (
    <div style={{ position: "relative" }}>
      {props.renderDefault(props)}
      {props.index === 0 ? (
        <span style={{ ...MARK, background: "#64132f", color: "#fff8ec" }}>★ Main</span>
      ) : props.readOnly ? null : (
        <button type="button" onClick={makeMain} style={{ ...MARK, background: "rgba(255, 248, 236, .95)", color: "#64132f", border: "1px solid #c99a3b", cursor: "pointer" }}>
          Make main
        </button>
      )}
    </div>
  );
}

/** The product's photos with "Add from Uploads" to add many at once. */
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
  return (
    <Stack gap={3}>
      {props.renderDefault(props)}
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

