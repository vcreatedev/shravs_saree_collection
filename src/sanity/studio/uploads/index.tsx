import { useRef, useState } from "react";
import { insert, set, setIfMissing, unset, useClient, type ArrayOfObjectsInputProps, type AssetSource, type AssetSourceComponentProps, type Tool } from "sanity";
import { Box, Button, Card, Dialog, Flex, Stack, Text, TextInput } from "@sanity/ui";
import { FolderIcon } from "@sanity/icons/Folder";
import { LinkIcon } from "@sanity/icons/Link";
import { UploadIcon } from "@sanity/icons/Upload";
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

export type Photo = { _key: string; asset?: { _ref?: string } };

/** image-<id>-<w>x<h>-<ext> → a small thumbnail from the CDN */
export function thumb(ref: string | undefined, projectId?: string, dataset?: string) {
  const m = ref?.match(/^image-([a-zA-Z0-9]+)-(\d+x\d+)-(\w+)$/);
  return m && projectId && dataset ? `https://cdn.sanity.io/images/${projectId}/${dataset}/${m[1]}-${m[2]}.${m[3]}?w=240&h=320&fit=crop&auto=format` : null;
}

/* The product's photos, as on Mayuri: the first is the main photo ("★ Main photo", shown first on cards
   and the product page); every other photo has "Make main", move left/right and remove. Add photos by
   uploading (several at once, or drag them in), from Uploads, or from a link (pasted, or a photo dragged
   in from another tab), which the site fetches (api/admin/photo-link). */
export function PhotosInput(props: ArrayOfObjectsInputProps & { productPhotos?: Photo[] }) {
  const { onChange, readOnly, productPhotos } = props;
  const photos = (props.value ?? []) as Photo[];
  const client = useClient({ apiVersion: "2026-02-01" });
  const { projectId, dataset } = client.config();
  const picker = useRef<HTMLInputElement>(null);
  const [library, setLibrary] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const [link, setLink] = useState("");

  const addPhotos = (ids: string[]) => {
    const have = new Set(photos.map((p) => p.asset?._ref));
    const items = ids.filter((id) => !have.has(id)).map((id) => ({ _type: "image", _key: crypto.randomUUID().slice(0, 12), asset: { _type: "reference", _ref: id } }));
    if (items.length) onChange([setIfMissing([]), insert(items, "after", [-1])]);
    setLibrary(false);
  };

  const upload = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith("image/"));
    const left = files.length - images.length;
    // Only photos go in the gallery; a video is a link in the Video box, never a stored file
    setError(
      left
        ? `Only photos can go here, so ${left} file${left === 1 ? " was" : "s were"} left out. For a video, paste its https Instagram or YouTube link in the Video box.`
        : ""
    );
    if (!images.length || readOnly) return;
    for (let i = 0; i < images.length; i++) {
      setBusy(`Uploading photo ${i + 1} of ${images.length}…`);
      try {
        const asset = await client.assets.upload("image", images[i], { filename: images[i].name });
        addPhotos([asset._id]);
      } catch (err) {
        setError(`${images[i].name} could not be uploaded: ${(err as Error).message}`);
      }
    }
    setBusy("");
  };

  const fromLink = async (url: string) => {
    if (!url || readOnly) return;
    setError("");
    setBusy("Getting the photo from the link…");
    try {
      const token = client.config().token;
      const res = await fetch("/api/admin/photo-link", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ url }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Couldn't get a photo from that link.");
      const name = decodeURIComponent(new URL(url).pathname.split("/").pop() || "") || "photo-from-link";
      const asset = await client.assets.upload("image", await res.blob(), { filename: name });
      addPhotos([asset._id]);
      setLink("");
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy("");
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= photos.length || from === to) return;
    const next = [...photos];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(set(next));
  };

  return (
    <Stack gap={3}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          // A photo dragged in from another tab comes as its link
          const dragged = e.dataTransfer.getData("text/uri-list").split(/\r?\n/).find((l) => l && !l.startsWith("#"));
          if (e.dataTransfer.files.length) upload([...e.dataTransfer.files]);
          else if (dragged) fromLink(dragged.trim());
        }}
        style={{ border: `1.5px dashed ${over ? "#64132f" : "rgba(201, 154, 59, .5)"}`, borderRadius: 8, padding: 10 }}
      >
        {photos.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", gap: 8, marginBottom: 10 }}>
            {photos.map((p, i) => {
              const src = thumb(p.asset?._ref, projectId, dataset);
              return (
                <figure key={p._key} style={{ margin: 0, border: `1px solid ${i === 0 ? "#c99a3b" : "rgba(201, 154, 59, .35)"}`, borderRadius: 6, overflow: "hidden", background: "#fff" }}>
                  <div style={{ position: "relative", aspectRatio: "3 / 4", background: "#fbf3e4" }}>
                    {src && <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                    {i === 0 && <span style={{ ...TAG, background: "#64132f", color: "#fff8ec" }}>★ Main photo</span>}
                    {!readOnly && (
                      <button type="button" title="Remove this photo" onClick={() => onChange(unset([{ _key: p._key }]))} style={REMOVE}>
                        ✕
                      </button>
                    )}
                  </div>
                  {!readOnly && (
                    <div style={{ display: "flex", gap: 4, padding: 4, alignItems: "center" }}>
                      <button type="button" title="Move left" disabled={i === 0} onClick={() => move(i, i - 1)} style={SMALL}>
                        ‹
                      </button>
                      {i === 0 ? (
                        <span style={{ flex: 1, textAlign: "center", fontSize: 11, color: "#7a6a5c" }}>Shown first</span>
                      ) : (
                        <button type="button" onClick={() => move(i, 0)} style={{ ...SMALL, flex: 1, color: "#64132f", fontWeight: 600 }}>
                          Make main
                        </button>
                      )}
                      <button type="button" title="Move right" disabled={i === photos.length - 1} onClick={() => move(i, i + 1)} style={SMALL}>
                        ›
                      </button>
                    </div>
                  )}
                </figure>
              );
            })}
          </div>
        )}
        {photos.length === 0 && (
          // Where the photos go, as on the product page: the main photo large, the others under it
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
            {EMPTY_SLOTS.map(([title, note], i) => (
              <button
                key={title}
                type="button"
                disabled={readOnly || Boolean(busy)}
                onClick={() => picker.current?.click()}
                style={{ ...SLOT, gridColumn: i === 0 ? "1 / -1" : undefined }}
              >
                <span style={{ fontSize: i === 0 ? 14 : 12, fontWeight: 600, color: "#64132f" }}>＋ {title}</span>
                <span style={{ fontSize: 11, color: "#7a6a5c" }}>{note}</span>
              </button>
            ))}
          </div>
        )}
        {!readOnly && (
          <Flex gap={2} wrap="wrap" align="center">
            <Button icon={UploadIcon} text={photos.length ? "Upload more" : "Upload photos"} tone="primary" disabled={Boolean(busy)} onClick={() => picker.current?.click()} />
            <Button icon={FolderIcon} text="Add from Uploads" mode="ghost" disabled={Boolean(busy)} onClick={() => setLibrary(true)} />
            <Text size={1} muted>
              {busy || "Photos only: select several at once, or drag them here."}
            </Text>
            {/* Not a <form>: the Studio's document view may be one already, and forms can't nest */}
            <Flex gap={2} style={{ flex: "1 1 100%" }}>
              <Box flex={1}>
                <TextInput
                  icon={LinkIcon}
                  type="url"
                  value={link}
                  placeholder="…or paste a photo link (http:// or https://)"
                  disabled={Boolean(busy)}
                  onChange={(e) => setLink(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    fromLink(link.trim());
                  }}
                />
              </Box>
              <Button text="Add" mode="ghost" disabled={Boolean(busy) || !link.trim()} onClick={() => fromLink(link.trim())} />
            </Flex>
            <input
              ref={picker}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                upload([...(e.currentTarget.files ?? [])]);
                e.currentTarget.value = "";
              }}
            />
          </Flex>
        )}
        {error && (
          <Text size={1} style={{ color: "#9e1b32", marginTop: 8 }}>
            {error}
          </Text>
        )}
      </div>
      {library &&
        (productPhotos?.length ? (
          <ProductPhotoPicker photos={productPhotos} have={photos} thumbOf={(ref) => thumb(ref, projectId, dataset)} onPick={addPhotos} onClose={() => setLibrary(false)} />
        ) : (
          <Dialog id="uploads-add" header="Add photos from Uploads" width={4} onClose={() => setLibrary(false)}>
            <Box padding={4}>
              <Library pick={{ multiple: true, onPick: addPhotos, marked: photos.map((p) => p.asset?._ref).filter((r): r is string => Boolean(r)) }} />
            </Box>
          </Dialog>
        ))}
    </Stack>
  );
}

/** A colour's "Add from Uploads" once the product has photos: the Product Photos, to tap this colour's own, added in
 *  the order tapped (the first is its main photo). Those already in the colour can't be picked twice. */
function ProductPhotoPicker({ photos, have, thumbOf, onPick, onClose }: { photos: Photo[]; have: Photo[]; thumbOf: (ref: string) => string | null; onPick: (ids: string[]) => void; onClose: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const refs = [...new Set(photos.flatMap((p) => (p.asset?._ref ? [p.asset._ref] : [])))];
  const added = new Set(have.map((p) => p.asset?._ref));
  return (
    <Dialog
      id="pick-product-photos"
      header="Tap this colour's photos"
      width={2}
      onClose={onClose}
      footer={
        <Box padding={3}>
          <Button
            width="fill"
            tone="primary"
            text={picked.length ? `Add ${picked.length} photo${picked.length === 1 ? "" : "s"} to this colour` : "Tap the photos of this colour"}
            disabled={!picked.length}
            onClick={() => onPick(picked)}
          />
        </Box>
      }
    >
      <Box padding={3}>
        <Text size={1} muted>
          From this product&apos;s Product Photos.
        </Text>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 8, marginTop: 12 }}>
          {refs.map((ref) => {
            const src = thumbOf(ref);
            const n = picked.indexOf(ref) + 1;
            const already = added.has(ref);
            return (
              <button
                key={ref}
                type="button"
                disabled={already}
                aria-pressed={n > 0}
                aria-label={already ? "Already in this colour" : n ? `Picked, number ${n}` : "Pick this photo"}
                onClick={() => setPicked(n ? picked.filter((r) => r !== ref) : [...picked, ref])}
                style={{
                  position: "relative",
                  aspectRatio: "3 / 4",
                  padding: 0,
                  borderRadius: 6,
                  overflow: "hidden",
                  cursor: already ? "default" : "pointer",
                  background: "#fbf3e4",
                  border: n ? "3px solid #64132f" : "1px solid rgba(201, 154, 59, .45)",
                  opacity: already ? 0.45 : 1,
                }}
              >
                {src && <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                {(n > 0 || already) && <span style={PICKED}>{already ? "Added" : n}</span>}
              </button>
            );
          })}
        </div>
      </Box>
    </Dialog>
  );
}

const PICKED = { position: "absolute", right: 6, top: 6, minWidth: 24, height: 24, padding: "0 6px", borderRadius: 12, background: "#64132f", color: "#fff8ec", fontSize: 12, fontWeight: 600, lineHeight: "24px" } as const;

const TAG = { position: "absolute", left: 6, bottom: 6, whiteSpace: "nowrap", fontSize: 11, fontWeight: 600, padding: "3px 8px", borderRadius: 20 } as const;
const REMOVE = { position: "absolute", right: 6, top: 6, border: 0, width: 24, height: 24, borderRadius: 12, background: "rgba(30, 20, 16, .7)", color: "#fff", cursor: "pointer", fontSize: 11, lineHeight: "24px", padding: 0 } as const;
const SMALL = { border: "1px solid rgba(201, 154, 59, .45)", background: "#fff", borderRadius: 4, padding: "3px 7px", cursor: "pointer", fontSize: 12, color: "#2b1d16" } as const;
const SLOT = { aspectRatio: "4 / 5", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, padding: 8, textAlign: "center", border: "1.5px dashed rgba(201, 154, 59, .55)", borderRadius: 6, background: "#fbf3e4", cursor: "pointer" } as const;
const EMPTY_SLOTS = [
  ["★ Main photo", "Shown first, on the product card too"],
  ["2nd photo", "Shows when a shopper points at the card"],
  ["More photos", "On the product page"],
] as const;
