import { useEffect, useState, type FormEvent } from "react";
import type { SanityClient } from "sanity";
import {
  Badge,
  Box,
  Button,
  Card,
  Checkbox,
  Dialog,
  Flex,
  Grid,
  Label,
  Select,
  Spinner,
  Stack,
  Text,
  TextArea,
  TextInput,
} from "@sanity/ui";
import { CheckmarkIcon } from "@sanity/icons/Checkmark";
import { CloseIcon } from "@sanity/icons/Close";
import { LinkIcon } from "@sanity/icons/Link";
import { SparklesIcon } from "@sanity/icons/Sparkles";
import { StarIcon } from "@sanity/icons/Star";
import {
  createProductFromPhotos,
  generateProductCode,
  loadCategories,
  type CategoryOption,
  type Photo,
} from "./data";

interface Props {
  open: boolean;
  onClose: () => void;
  photos: Photo[];
  client: SanityClient;
  onSuccess: (product: { _id: string; title?: string }) => void;
}

export function ProductCreatorDialog({
  open,
  onClose,
  photos,
  client,
  onSuccess,
}: Props) {
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Selected photo IDs and designated primary/cover photo
  const [photoIds, setPhotoIds] = useState<string[]>([]);
  const [primaryPhotoId, setPrimaryPhotoId] = useState<string>("");

  // Form Fields
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [productCode, setProductCode] = useState("");
  const [price, setPrice] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [fabric, setFabric] = useState("");
  const [craft, setCraft] = useState("");
  const [color, setColor] = useState("");
  const [blousePiece, setBlousePiece] = useState("");
  const [occasion, setOccasion] = useState("");
  const [description, setDescription] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [inStock, setInStock] = useState(true);
  const [stockQuantity, setStockQuantity] = useState("1");
  const [isNewArrival, setIsNewArrival] = useState(true);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);

  // Reset & initialize when dialog opens
  useEffect(() => {
    if (!open || photos.length === 0) return;
    const timer = setTimeout(() => {
      const ids = photos.map((p) => p._id);
      setPhotoIds(ids);
      setPrimaryPhotoId(ids[0] || "");
      setProductCode(generateProductCode());
      setTitle("");
      setPrice("");
      setOriginalPrice("");
      setCraft("");
      setColor("");
      setDescription("");
      setVideoUrl("");
      setError(null);
    }, 0);
    return () => clearTimeout(timer);
  }, [open, photos]);

  // Load existing categories from Sanity
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      setLoadingCategories(true);
      loadCategories(client)
        .then((cats) => {
          setCategories(cats);
          if (cats.length > 0) setCategoryId((current) => current || cats[0]._id);
        })
        .catch((err) => {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load categories from Sanity."
          );
        })
        .finally(() => setLoadingCategories(false));
    }, 0);
    return () => clearTimeout(timer);
  }, [open, client]);

  if (!open) return null;

  // Selected photo objects map
  const activePhotos = photoIds
    .map((id) => photos.find((p) => p._id === id))
    .filter((p): p is Photo => Boolean(p));

  const removePhoto = (id: string) => {
    if (photoIds.length <= 1) {
      setError("At least one photo is required to create a product.");
      return;
    }
    const nextIds = photoIds.filter((x) => x !== id);
    setPhotoIds(nextIds);
    if (primaryPhotoId === id) {
      setPrimaryPhotoId(nextIds[0] || "");
    }
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please provide a product title.");
      return;
    }
    if (!categoryId) {
      setError("Please select a category / collection.");
      return;
    }
    const numPrice = Number(price);
    if (!price || isNaN(numPrice) || numPrice <= 0) {
      setError("Please enter a valid selling price in INR.");
      return;
    }
    if (!productCode.trim()) {
      setError("Please specify a product code (SKU).");
      return;
    }
    if (photoIds.length === 0) {
      setError("Please select at least one photo.");
      return;
    }

    if (videoUrl.trim()) {
      if (!videoUrl.trim().startsWith("https://")) {
        setError("Social media video link must be a secure URL starting with https://");
        return;
      }
      if (/\.(mp4|mov|avi|mkv|webm|m4v)(\?|$)/i.test(videoUrl.trim())) {
        setError(
          "Raw video files (.mp4, .mov, etc.) cannot be stored in the database. Please provide an Instagram Reel or YouTube HTTPS link."
        );
        return;
      }
    }

    setBusy(true);
    setError(null);

    try {
      const created = await createProductFromPhotos(client, {
        title: title.trim(),
        categoryId,
        productCode: productCode.trim(),
        price: numPrice,
        originalPrice: originalPrice ? Number(originalPrice) : undefined,
        fabric: fabric.trim() || undefined,
        craft: craft.trim() || undefined,
        color: color.trim() || undefined,
        blousePiece: blousePiece.trim() || undefined,
        occasion: occasion.trim() || undefined,
        description: description.trim() || undefined,
        videoUrl: videoUrl.trim() || undefined,
        inStock,
        stockQuantity: stockQuantity === "" ? 1 : Number(stockQuantity),
        isNewArrival,
        isBestSeller,
        isFeatured,
        photoIds,
        primaryPhotoId: primaryPhotoId || photoIds[0],
      });

      onSuccess(created);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create product in Sanity."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      id="product-creator-dialog"
      header={`Create Product from ${photoIds.length} Selected Photo${
        photoIds.length === 1 ? "" : "s"
      }`}
      width={3}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <Box padding={4}>
          <Stack gap={4}>
            {error && (
              <Card padding={3} radius={2} tone="critical">
                <Text size={1} weight="medium">
                  {error}
                </Text>
              </Card>
            )}

            {/* Selected Photos Reel & Cover Photo Selector */}
            <Card padding={3} radius={2} border tone="transparent">
              <Stack gap={2}>
                <Flex align="center" justify="space-between">
                  <Label size={0} muted>
                    Selected Photographs ({activePhotos.length}) — Click any photo
                    to set it as the Primary Cover Image
                  </Label>
                </Flex>

                <Flex gap={2} style={{ overflowX: "auto", paddingBottom: 6 }}>
                  {activePhotos.map((p) => {
                    const isCover = p._id === primaryPhotoId;
                    return (
                      <Card
                        key={p._id}
                        radius={2}
                        border
                        tone={isCover ? "primary" : "default"}
                        style={{
                          position: "relative",
                          width: 84,
                          height: 84,
                          flexShrink: 0,
                          cursor: "pointer",
                          overflow: "hidden",
                          outline: isCover
                            ? "3px solid var(--card-focus-ring-color)"
                            : undefined,
                          outlineOffset: -2,
                        }}
                        onClick={() => setPrimaryPhotoId(p._id)}
                        title={
                          isCover
                            ? "Primary Cover Photo"
                            : "Click to set as Primary Cover Photo"
                        }
                      >
                        <img
                          src={`${p.url}?w=160&h=160&fit=crop&auto=format`}
                          alt={p.name}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                            display: "block",
                          }}
                        />

                        {isCover ? (
                          <Box
                            style={{
                              position: "absolute",
                              bottom: 0,
                              left: 0,
                              right: 0,
                              background: "rgba(6, 78, 59, 0.9)",
                              padding: "2px 4px",
                              textAlign: "center",
                            }}
                          >
                            <Text
                              size={0}
                              style={{
                                color: "#FFF",
                                fontSize: 9,
                                fontWeight: 600,
                              }}
                            >
                              ★ Cover
                            </Text>
                          </Box>
                        ) : (
                          <Box
                            style={{
                              position: "absolute",
                              top: 3,
                              right: 3,
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              removePhoto(p._id);
                            }}
                          >
                            <Button
                              icon={CloseIcon}
                              mode="ghost"
                              tone="critical"
                              padding={1}
                              fontSize={0}
                              title="Remove from product"
                            />
                          </Box>
                        )}
                      </Card>
                    );
                  })}
                </Flex>
              </Stack>
            </Card>

            {/* Product Overview Section */}
            <Grid gridTemplateColumns={[1, 1, 2]} gap={3}>
              <Stack gap={2}>
                <Label size={0}>Product Title *</Label>
                <TextInput
                  value={title}
                  placeholder="e.g. Wine Georgette Saree with Zari Border"
                  onChange={(e) => setTitle(e.currentTarget.value)}
                  disabled={busy}
                  required
                />
              </Stack>

              <Stack gap={2}>
                <Label size={0}>Collection / Category *</Label>
                {loadingCategories ? (
                  <Flex align="center" gap={2} padding={2}>
                    <Spinner size={1} />
                    <Text size={1} muted>
                      Loading categories...
                    </Text>
                  </Flex>
                ) : (
                  <Select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.currentTarget.value)}
                    disabled={busy}
                  >
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.title}
                      </option>
                    ))}
                  </Select>
                )}
              </Stack>
            </Grid>

            {/* Pricing & SKU */}
            <Grid gridTemplateColumns={[1, 3]} gap={3}>
              <Stack gap={2}>
                <Label size={0}>Selling Price (INR ₹) *</Label>
                <TextInput
                  type="number"
                  value={price}
                  placeholder="e.g. 4500"
                  onChange={(e) => setPrice(e.currentTarget.value)}
                  disabled={busy}
                  required
                />
              </Stack>

              <Stack gap={2}>
                <Label size={0}>MRP / Strike Price (INR ₹)</Label>
                <TextInput
                  type="number"
                  value={originalPrice}
                  placeholder="e.g. 5999"
                  onChange={(e) => setOriginalPrice(e.currentTarget.value)}
                  disabled={busy}
                />
              </Stack>

              <Stack gap={2}>
                <Flex align="center" justify="space-between">
                  <Label size={0}>Product Code (SKU) *</Label>
                  <Button
                    text="Regenerate"
                    mode="bleed"
                    fontSize={0}
                    padding={1}
                    onClick={() => setProductCode(generateProductCode())}
                    disabled={busy}
                  />
                </Flex>
                <TextInput
                  value={productCode}
                  placeholder="e.g. SRV-001"
                  onChange={(e) => setProductCode(e.currentTarget.value)}
                  disabled={busy}
                  required
                />
              </Stack>
            </Grid>

            {/* Weave & Fabric Details */}
            <Grid gridTemplateColumns={[1, 3]} gap={3}>
              <Stack gap={2}>
                <Label size={0}>Fabric Composition</Label>
                <TextInput
                  value={fabric}
                  placeholder="e.g. Pure Mulberry Silk, Kota Doria"
                  onChange={(e) => setFabric(e.currentTarget.value)}
                  disabled={busy}
                />
              </Stack>

              <Stack gap={2}>
                <Label size={0}>Color / Shade</Label>
                <TextInput
                  value={color}
                  placeholder="e.g. Royal Emerald & Antique Gold"
                  onChange={(e) => setColor(e.currentTarget.value)}
                  disabled={busy}
                />
              </Stack>

              <Stack gap={2}>
                <Label size={0}>Weaving / Craft Technique</Label>
                <TextInput
                  value={craft}
                  placeholder="e.g. Zari Border, Embroidered Yoke"
                  onChange={(e) => setCraft(e.currentTarget.value)}
                  disabled={busy}
                />
              </Stack>
            </Grid>

            <Grid gridTemplateColumns={[1, 2]} gap={3}>
              <Stack gap={2}>
                <Label size={0}>Blouse Piece Details</Label>
                <TextInput
                  value={blousePiece}
                  placeholder="e.g. Included — 80cm Running Fabric"
                  onChange={(e) => setBlousePiece(e.currentTarget.value)}
                  disabled={busy}
                />
              </Stack>

              <Stack gap={2}>
                <Label size={0}>Occasion / Styling Advisory</Label>
                <TextInput
                  value={occasion}
                  placeholder="e.g. Wedding Guest, Festive Celebrations, Puja"
                  onChange={(e) => setOccasion(e.currentTarget.value)}
                  disabled={busy}
                />
              </Stack>
            </Grid>

            <Stack gap={2}>
              <Label size={0}>Artisan Narrative & Description</Label>
              <TextArea
                rows={3}
                value={description}
                placeholder="Describe the weave, drape, fall, and cultural heritage behind this saree..."
                onChange={(e) => setDescription(e.currentTarget.value)}
                disabled={busy}
              />
            </Stack>

            {/* Social Media Video / Reel Link (HTTPS Only, No Video Files) */}
            <Stack gap={2}>
              <Flex align="center" justify="space-between">
                <Label size={0}>Social Media Video / Reel Link (HTTPS only)</Label>
                <Badge tone="positive" fontSize={0}>
                  HTTPS Link Only • No Video Files Dumped
                </Badge>
              </Flex>
              <TextInput
                icon={LinkIcon}
                value={videoUrl}
                placeholder="e.g. https://www.instagram.com/reel/DezFAv9TNwY/ or https://youtube.com/shorts/..."
                onChange={(e) => setVideoUrl(e.currentTarget.value)}
                disabled={busy}
              />
              <Text size={0} muted>
                Paste an Instagram Reel, YouTube Shorts, or social video HTTPS link. The video streams directly from the platform without storing heavy video files in the database.
              </Text>
            </Stack>

            {/* Badges & Inventory Options */}
            <Card padding={3} radius={2} border tone="transparent">
              <Grid gridTemplateColumns={[2, 4]} gap={3}>
                <Flex align="center" gap={2}>
                  <Checkbox
                    id="new-arrival-check"
                    checked={isNewArrival}
                    onChange={(e) => setIsNewArrival(e.currentTarget.checked)}
                    disabled={busy}
                  />
                  <Label as="label" htmlFor="new-arrival-check" size={1}>
                    New Arrival
                  </Label>
                </Flex>

                <Flex align="center" gap={2}>
                  <Checkbox
                    id="in-stock-check"
                    checked={inStock}
                    onChange={(e) => setInStock(e.currentTarget.checked)}
                    disabled={busy}
                  />
                  <Label as="label" htmlFor="in-stock-check" size={1}>
                    In Stock
                  </Label>
                </Flex>

                <Flex align="center" gap={2}>
                  <Checkbox
                    id="best-seller-check"
                    checked={isBestSeller}
                    onChange={(e) => setIsBestSeller(e.currentTarget.checked)}
                    disabled={busy}
                  />
                  <Label as="label" htmlFor="best-seller-check" size={1}>
                    Best Seller
                  </Label>
                </Flex>

                <Flex align="center" gap={2}>
                  <Checkbox
                    id="featured-check"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.currentTarget.checked)}
                    disabled={busy}
                  />
                  <Label as="label" htmlFor="featured-check" size={1}>
                    Featured
                  </Label>
                </Flex>
              </Grid>
            </Card>

            {/* Form Actions */}
            <Flex gap={2} justify="flex-end" padding={2}>
              <Button
                text="Cancel"
                mode="bleed"
                disabled={busy}
                onClick={onClose}
              />
              <Button
                type="submit"
                tone="primary"
                icon={SparklesIcon}
                text={
                  busy
                    ? "Creating Product..."
                    : `Create & Publish Saree with ${photoIds.length} Photos`
                }
                disabled={busy || !title.trim() || !price || !categoryId}
              />
            </Flex>
          </Stack>
        </Box>
      </form>
    </Dialog>
  );
}
