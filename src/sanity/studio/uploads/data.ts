import type { SanityClient } from "sanity";
import { codeKey, nextProductCode } from "@/lib/product-code";
import { sizeEntry } from "../stock";

/**
 * The Uploads library: photos (Sanity image assets marked with a `library` field) kept in folders, which are documents
 * with ids under "uploads.". In a public dataset, folder names (like every published document and photo) can be read
 * without signing in.
 *
 * NOTE: Video files are strictly NOT allowed to be uploaded or dumped into the dataset/database.
 * Only external HTTPS social media links (e.g. Instagram Reels, YouTube Shorts) are supported.
 */
export const FOLDER_TYPE = "uploadFolder";
export type Folder = { _id: string; name: string; parent: string | null };
export type Photo = {
  _id: string;
  url: string;
  name: string;
  folder: string | null;
  added: string;
  size?: number;
  width?: number;
  height?: number;
  mimeType?: string;
};
/** A photo to add: its file name, the folders below the destination it goes in, and how to get its bytes.
 *  `known`: a photo even without a photo file name (a web link), checked when it downloads. */
export type Item = { name: string; path: string[]; load: () => Promise<Blob>; known?: boolean };
export type Progress = { label: string; total: number; done: number; failed: string[] };

const ref = (id: string) => ({ _type: "reference", _ref: id, _weak: true });

const VIDEO_EXT = /\.(mp4|mov|avi|mkv|webm|flv|wmv|3gp|m4v|ogv|ts)$/i;
export const isVideo = (name: string, type = "") =>
  type.startsWith("video/") || VIDEO_EXT.test(name);

const PHOTO = /\.(jpe?g|png|webp|gif|avif|tiff?|bmp|heic|heif)$/i;
export const isPhoto = (name: string, type = "") =>
  !name.startsWith(".") &&
  !isVideo(name, type) &&
  (type.startsWith("image/") || PHOTO.test(name));

export const isPhotoItem = (i: Item) => !isVideo(i.name) && (!!i.known || isPhoto(i.name));

/** All folders and how many photos sit directly in each, in one request. */
export async function loadTree(client: SanityClient) {
  const r = await client.fetch<{ folders: Folder[]; refs: string[] }>(
    `{ "folders": *[_type == $t] | order(lower(name)) { _id, name, "parent": coalesce(parent._ref, null) },
       "refs": *[_type == "sanity.imageAsset" && defined(library.folder)].library.folder._ref }`,
    { t: FOLDER_TYPE },
  );
  const counts: Record<string, number> = {};
  for (const itemRef of r.refs) counts[itemRef] = (counts[itemRef] ?? 0) + 1;
  return { folders: r.folders, counts };
}

/** Particular photos (any folder), in the order asked for */
export async function loadPhotosById(client: SanityClient, ids: string[]) {
  const found = await client.fetch<Photo[]>(
    `*[_type == "sanity.imageAsset" && _id in $ids] {
      _id, url, "name": coalesce(originalFilename, "photo"), "folder": coalesce(library.folder._ref, null),
      "added": coalesce(library.added, _createdAt), size, "width": metadata.dimensions.width,
      "height": metadata.dimensions.height, mimeType
    }`,
    { ids }
  );
  return ids.map((id) => found.find((p) => p._id === id)).filter((p): p is Photo => Boolean(p));
}

export const loadPhotos = (client: SanityClient, folder: string | null) =>
  client.fetch<Photo[]>(
    `*[_type == "sanity.imageAsset" && defined(library) && (($f == null && !defined(library.folder)) || library.folder._ref == $f)]
      | order(coalesce(library.added, _createdAt) desc) {
        _id,
        url,
        "name": coalesce(originalFilename, "photo"),
        "folder": coalesce(library.folder._ref, null),
        "added": coalesce(library.added, _createdAt),
        size,
        "width": metadata.dimensions.width,
        "height": metadata.dimensions.height,
        mimeType
      }`,
    { f: folder },
  );

export const children = (folders: Folder[], parent: string | null) => folders.filter((f) => f.parent === parent);

/** A folder and every folder inside it. */
export function descendants(folders: Folder[], id: string): string[] {
  return [id, ...children(folders, id).flatMap((f) => descendants(folders, f._id))];
}

/** The folders from the top down to `id`. */
export function trail(folders: Folder[], id: string | null): Folder[] {
  const out: Folder[] = [];
  for (let f = folders.find((x) => x._id === id); f; f = folders.find((x) => x._id === f!.parent)) out.unshift(f);
  return out;
}

export async function createFolder(client: SanityClient, name: string, parent: string | null): Promise<Folder> {
  const doc = await client.create({ _id: `uploads.${crypto.randomUUID()}`, _type: FOLDER_TYPE, name: name.trim(), ...(parent && { parent: ref(parent) }) });
  return { _id: doc._id, name: doc.name as string, parent };
}

/** The folder at `path` below `dest`, reusing folders of the same name and creating the rest. Mutates `folders`. */
async function folderAt(client: SanityClient, folders: Folder[], dest: string | null, path: string[]) {
  let at = dest;
  for (const name of path) {
    const same = children(folders, at).find((f) => f.name.toLowerCase() === name.trim().toLowerCase());
    if (same) at = same._id;
    else {
      const made = await createFolder(client, name, at);
      folders.push(made);
      at = made._id;
    }
  }
  return at;
}

async function pool<T>(items: T[], size: number, run: (item: T) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) await run(items[next++]);
  }));
}

/* Photos are stored no larger than the site can use: one over 2560px on its long side, or over
   1.5 MB, is resized and saved again (JPEG at 86% for photos; WebP for PNG and WebP, which keeps
   transparency), keeping the result only if it is smaller. Smaller photos, GIFs and formats the
   browser can't open (HEIC) upload as they are. Phone photos keep their rotation. */
const MAX_EDGE = 2560;
const MAX_BYTES = 1.5 * 1024 * 1024;
const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

export async function shrinkPhoto(blob: Blob, name: string): Promise<{ blob: Blob; name: string }> {
  const type = blob.type || TYPES[name.split(".").pop()?.toLowerCase() ?? ""] || "";
  if (!["image/jpeg", "image/png", "image/webp"].includes(type) || typeof createImageBitmap === "undefined") return { blob, name };
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
  } catch {
    return { blob, name };
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && blob.size <= MAX_BYTES) {
    bitmap.close();
    return { blob, name };
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const out = type === "image/jpeg" ? "image/jpeg" : "image/webp";
  const smaller = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, out, out === "image/jpeg" ? 0.86 : 0.9));
  if (!smaller || smaller.size >= blob.size) return { blob, name };
  return { blob: smaller, name: `${name.replace(/\.[^.]+$/, "")}.${out === "image/jpeg" ? "jpg" : "webp"}` };
}

/** Uploads photos into `dest`, recreating their folders inside it; reports progress after each one.
 *  Video files are strictly excluded from upload. */
export async function uploadItems(client: SanityClient, items: Item[], dest: string | null, folders: Folder[], label: string, report: (p: Progress) => void) {
  const videos = items.filter((i) => isVideo(i.name));
  const photos = items.filter(isPhotoItem);
  const progress: Progress = { label, total: photos.length, done: 0, failed: [] };

  if (videos.length > 0) {
    for (const v of videos) {
      progress.failed.push(`[BLOCKED] ${[...v.path, v.name].join("/")} (Video files are not allowed in the database — only HTTPS social links are supported)`);
    }
  }

  report({ ...progress });
  // Folders first, one at a time, so two photos of a new folder never create it twice
  const at = new Map<string, string | null>();
  for (const i of photos) {
    const key = i.path.join("/");
    if (!at.has(key)) at.set(key, await folderAt(client, folders, dest, i.path));
  }
  await pool(photos, 4, async (i) => {
    try {
      const photo = await shrinkPhoto(await i.load(), i.name);
      const asset = await client.assets.upload("image", photo.blob, { filename: photo.name });
      const folder = at.get(i.path.join("/")) ?? null;
      await client.patch(asset._id).set({ library: { added: new Date().toISOString(), ...(folder && { folder: ref(folder) }) } }).commit();
    } catch {
      progress.failed.push([...i.path, i.name].join("/"));
    }
    progress.done++;
    report({ ...progress });
  });
  return progress;
}

export async function movePhotos(client: SanityClient, ids: string[], folder: string | null) {
  const tx = client.transaction();
  for (const id of ids) tx.patch(id, (p) => (folder ? p.set({ "library.folder": ref(folder) }) : p.unset(["library.folder"])));
  await tx.commit();
}

/** Takes photos out of Uploads, deleting each one no product or page uses; returns how many were kept for that. */
export async function removePhotos(client: SanityClient, ids: string[]) {
  let kept = 0;
  await pool(ids, 4, async (id) => {
    try {
      await client.delete(id);
    } catch {
      kept++;
      await client.patch(id).unset(["library"]).commit();
    }
  });
  return kept;
}

export const renameFolder = (client: SanityClient, id: string, name: string) => client.patch(id).set({ name: name.trim() }).commit();

/** Deletes a folder, the folders inside it and their photos (photos in use stay where they're used). */
export async function deleteFolder(client: SanityClient, folders: Folder[], id: string) {
  const ids = descendants(folders, id);
  const photos = await client.fetch<string[]>(`*[_type == "sanity.imageAsset" && library.folder._ref in $ids]._id`, { ids });
  const kept = await removePhotos(client, photos);
  const tx = client.transaction();
  for (const f of ids) tx.delete(f);
  await tx.commit();
  return { photos: photos.length, kept };
}

/* ════════════════════════════════════════════════════════════════════════
   Direct-to-Product Creation and Assignment Helpers
   ════════════════════════════════════════════════════════════════════════ */

export type CategoryOption = {
  _id: string;
  title: string;
  slug: string;
  sizes: string[] | null;
};
export const loadCategories = (client: SanityClient) =>
  // Published ones only: a product linked to a category's draft copy blocks that category's Publish
  client.fetch<CategoryOption[]>(`*[_type == "category" && !(_id in path("drafts.**"))] | order(orderRank asc, title asc) { _id, title, "slug": slug.current, sizes }`);

export type ProductOption = {
  _id: string;
  title: string;
  productCode: string;
  imageCount: number;
  coverImage?: string;
  categoryTitle?: string;
};
export const loadProducts = (client: SanityClient) =>
  client.fetch<ProductOption[]>(
    `*[_type == "product"] | order(_updatedAt desc)[0...150] {
      _id,
      title,
      productCode,
      "imageCount": count(images),
      "coverImage": images[0].asset->url,
      "categoryTitle": category->title
    }`
  );

/** A colour of a new product: its name, its one photo and its swatch colour (#RRGGBB) */
/** a colour; without a photo it shows the product's photos, and `stock` (pieces) overrides in stock / sold out; `sizes` is the stock of each size */
export type NewColour = { name: string; inStock: boolean; photoId: string | null; hex?: string; sizes?: Record<string, number>; price?: number; stock?: number };

export type NewProductPayload = {
  title: string;
  categoryId: string;
  productCode: string;
  price: number;
  originalPrice?: number;
  fabric?: string;
  craft?: string;
  blousePiece?: string;
  washCare?: string;
  occasion?: string;
  description?: string;
  inStock?: boolean;
  stockQuantity?: number;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  videoUrl?: string;
  /** the product's photos in gallery order; the first is the main photo */
  photoIds: string[];
  colours: NewColour[];
};

export function slugify(str: string): string {
  return (
    str
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "") || `saree-${Date.now()}`
  );
}

/** The next free product code (SRV-007 after SRV-006), counting every product, drafts included. */
export async function nextFreeCode(client: SanityClient): Promise<string> {
  return nextProductCode(await client.fetch<string[]>(`*[_type == "product"].productCode`));
}

/** The title of another product (draft or published) that already has this code, ignoring case, dashes
 *  and spaces; null when it is free. `id` is the product itself, left out. */
export async function codeTakenBy(client: SanityClient, code: string, id = ""): Promise<string | null> {
  if (!code.trim()) return null;
  const others = await client.fetch<{ title?: string; productCode?: string }[]>(
    `*[_type == "product" && !sanity::versionOf($id) && defined(productCode)]{title, productCode}`,
    { id: id || "-" }
  );
  const taken = others.find((p) => codeKey(p.productCode) === codeKey(code));
  return taken ? taken.title || "another product" : null;
}

const imageRef = (id: string, alt?: string) => ({
  _type: "image",
  _key: crypto.randomUUID().slice(0, 12),
  asset: { _type: "reference", _ref: id },
  ...(alt ? { alt } : {}),
});

/** Takes photos out of the Uploads library once they belong to a product: they stay in Sanity,
 *  on the product, but no longer clutter the folders. */
export async function releaseFromUploads(client: SanityClient, ids: string[]) {
  const unique = [...new Set(ids)];
  if (!unique.length) return;
  const tx = client.transaction();
  for (const id of unique) tx.patch(id, (p) => p.unset(["library"]));
  await tx.commit();
}

/** Creates a product, published at once, from photos picked in Uploads, then takes those photos
 *  out of Uploads. Fields left empty stay empty; nothing is made up (no ratings, no reviews). */
export async function createProductFromPhotos(client: SanityClient, data: NewProductPayload) {
  const title = data.title.trim();
  const text = (v?: string) => (v && v.trim() ? v.trim() : undefined);
  const colours = data.colours.filter((c) => c.name.trim());

  const doc = {
    _type: "product",
    title,
    slug: { _type: "slug", current: slugify(title) },
    productCode: data.productCode.trim(),
    category: { _type: "reference", _ref: data.categoryId },
    price: Number(data.price),
    ...(data.originalPrice ? { originalPrice: Number(data.originalPrice) } : {}),
    inStock: data.inStock !== false,
    stockQuantity: Number(data.stockQuantity ?? 1),
    ...Object.fromEntries(
      (["fabric", "craft", "blousePiece", "washCare", "occasion", "description", "videoUrl"] as const)
        .map((k) => [k, text(data[k])])
        .filter(([, v]) => v)
    ),
    isNewArrival: data.isNewArrival !== false,
    isBestSeller: Boolean(data.isBestSeller),
    images: data.photoIds.map((id, i) => imageRef(id, `${title} - View ${i + 1}`)),
    ...(colours.length
      ? {
          variants: colours.map((c) => ({
            _type: "variant",
            _key: crypto.randomUUID().slice(0, 12),
            name: c.name.trim(),
            stockQuantity: c.stock ?? (c.inStock ? 1 : 0),
            ...(c.photoId ? { images: [{ _type: "image", _key: crypto.randomUUID().slice(0, 12), asset: { _type: "reference", _ref: c.photoId } }] } : {}),
            ...(c.hex ? { hex: c.hex } : {}),
            ...(c.sizes ? { sizes: Object.entries(c.sizes).map(([size, stock]) => sizeEntry(size, c.inStock ? stock : 0)) } : {}),
            ...(c.price ? { price: c.price } : {}),
          })),
        }
      : {}),
  };

  const created = await client.create(doc);
  await releaseFromUploads(client, [...data.photoIds, ...colours.flatMap((c) => (c.photoId ? [c.photoId] : []))]);
  return created;
}

export async function addPhotosToExistingProduct(client: SanityClient, productId: string, photoIds: string[]) {
  const updated = await client
    .patch(productId)
    .setIfMissing({ images: [] })
    .insert("after", "images[-1]", photoIds.map((id) => imageRef(id)))
    .commit();
  await releaseFromUploads(client, photoIds);
  return updated;
}
