import { useEffect, useState, type FormEvent } from "react";
import type { SanityClient } from "sanity";
import {
  Badge,
  Box,
  Button,
  Card,
  Dialog,
  Flex,
  Label,
  Spinner,
  Stack,
  Text,
  TextInput,
} from "@sanity/ui";
import { CheckmarkIcon } from "@sanity/icons/Checkmark";
import { SearchIcon } from "@sanity/icons/Search";
import { addPhotosToExistingProduct, loadProducts, type ProductOption } from "./data";

interface Props {
  open: boolean;
  onClose: () => void;
  photoIds: string[];
  client: SanityClient;
  onSuccess: (productTitle: string) => void;
}

export function AddToExistingDialog({
  open,
  onClose,
  photoIds,
  client,
  onSuccess,
}: Props) {
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      setLoading(true);
      setSelectedProductId(null);
      setSearch("");
      setError(null);

      loadProducts(client)
        .then((prods) => {
          setProducts(prods);
          if (prods.length > 0) {
            setSelectedProductId(prods[0]._id);
          }
        })
        .catch((err) => {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load products from Sanity."
          );
        })
        .finally(() => setLoading(false));
    }, 0);
    return () => clearTimeout(timer);
  }, [open, client]);

  if (!open) return null;

  const filtered = products.filter((p) => {
    if (!search.trim()) return true;
    const term = search.toLowerCase().trim();
    return (
      p.title.toLowerCase().includes(term) ||
      (p.productCode && p.productCode.toLowerCase().includes(term)) ||
      (p.categoryTitle && p.categoryTitle.toLowerCase().includes(term))
    );
  });

  const selectedProduct = products.find((p) => p._id === selectedProductId);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedProductId || !selectedProduct) {
      setError("Please select a target product.");
      return;
    }
    if (photoIds.length === 0) {
      setError("No photos selected to add.");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      await addPhotosToExistingProduct(client, selectedProductId, photoIds);
      onSuccess(selectedProduct.title);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to add photos to the selected product."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      id="add-to-existing-dialog"
      header={`Add ${photoIds.length} Photo${
        photoIds.length === 1 ? "" : "s"
      } to Existing Product`}
      width={2}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <Box padding={4}>
          <Stack gap={3}>
            {error && (
              <Card padding={3} radius={2} tone="critical">
                <Text size={1} weight="medium">
                  {error}
                </Text>
              </Card>
            )}

            <TextInput
              icon={SearchIcon}
              value={search}
              placeholder="Search existing products by title, SKU, or category..."
              onChange={(e) => setSearch(e.currentTarget.value)}
              disabled={busy}
              autoFocus
            />

            {loading ? (
              <Flex justify="center" align="center" padding={5} gap={2}>
                <Spinner muted />
                <Text size={1} muted>
                  Loading products...
                </Text>
              </Flex>
            ) : filtered.length === 0 ? (
              <Card padding={4} radius={2} border tone="transparent">
                <Text align="center" size={1} muted>
                  {search.trim()
                    ? `No products match "${search}"`
                    : "No products found in this dataset."}
                </Text>
              </Card>
            ) : (
              <Card
                radius={2}
                border
                style={{
                  maxHeight: 340,
                  overflowY: "auto",
                }}
              >
                <Stack>
                  {filtered.map((prod) => {
                    const isSelected = prod._id === selectedProductId;
                    return (
                      <Card
                        key={prod._id}
                        as="button"
                        type="button"
                        padding={3}
                        tone={isSelected ? "primary" : "default"}
                        borderBottom
                        onClick={() => setSelectedProductId(prod._id)}
                        style={{
                          cursor: "pointer",
                          textAlign: "left",
                          width: "100%",
                        }}
                      >
                        <Flex align="center" gap={3}>
                          {prod.coverImage ? (
                            <img
                              src={`${prod.coverImage}?w=80&h=80&fit=crop&auto=format`}
                              alt={prod.title}
                              style={{
                                width: 44,
                                height: 44,
                                borderRadius: 4,
                                objectFit: "cover",
                                flexShrink: 0,
                              }}
                            />
                          ) : (
                            <Box
                              style={{
                                width: 44,
                                height: 44,
                                borderRadius: 4,
                                background: "#E5E7EB",
                                flexShrink: 0,
                              }}
                            />
                          )}

                          <Stack gap={1} flex={1} style={{ minWidth: 0 }}>
                            <Text size={1} weight="semibold" textOverflow="ellipsis">
                              {prod.title}
                            </Text>
                            <Flex align="center" gap={2}>
                              {prod.productCode && (
                                <Text size={0} muted>
                                  Code: {prod.productCode}
                                </Text>
                              )}
                              {prod.categoryTitle && (
                                <Badge tone="default" fontSize={0}>
                                  {prod.categoryTitle}
                                </Badge>
                              )}
                              <Text size={0} muted>
                                • {prod.imageCount || 0} photo
                                {prod.imageCount === 1 ? "" : "s"}
                              </Text>
                            </Flex>
                          </Stack>

                          {isSelected && (
                            <Badge tone="primary" fontSize={0}>
                              <CheckmarkIcon />
                            </Badge>
                          )}
                        </Flex>
                      </Card>
                    );
                  })}
                </Stack>
              </Card>
            )}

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
                text={
                  busy
                    ? "Adding Photos..."
                    : `Add to "${selectedProduct?.title?.slice(0, 24) || "Product"}..."`
                }
                disabled={busy || !selectedProductId}
              />
            </Flex>
          </Stack>
        </Box>
      </form>
    </Dialog>
  );
}

