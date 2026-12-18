import { useEffect, useState } from "react";
import { useClient } from "sanity";
import { Box, Button, Flex, Stack, Text } from "@sanity/ui";
import { ProductPreview } from "./ProductPreview";
import { stockOf } from "./stock";

/* The product document's "Preview" tab: the product page mock, drawn from the form as it is being
   edited (open it side by side with the form to watch changes land). */

type ImageValue = { asset?: { _ref?: string } };
type Variant = { name?: string; images?: ImageValue[]; hex?: string; price?: number; stockQuantity?: number; sizes?: { stockQuantity?: number }[] };
type ProductDoc = {
  title?: string;
  productCode?: string;
  price?: number;
  originalPrice?: number;
  category?: { _ref?: string };
  images?: ImageValue[];
  variants?: Variant[];
  fabric?: string;
  craft?: string;
  blousePiece?: string;
  washCare?: string;
  occasion?: string;
  description?: string;
  videoUrl?: string;
  videoFirst?: boolean;
  inStock?: boolean;
};

/* image-<id>-<width>x<height>-<format> → its CDN address */
const imageUrl = (image: ImageValue | undefined, projectId?: string, dataset?: string) => {
  const match = image?.asset?._ref?.match(/^image-([A-Za-z0-9]+)-(\d+x\d+)-(\w+)$/);
  return match && projectId && dataset
    ? `https://cdn.sanity.io/images/${projectId}/${dataset}/${match[1]}-${match[2]}.${match[3]}`
    : undefined;
};

export function ProductPreviewView({ document }: { document: { displayed: ProductDoc } }) {
  const doc = document.displayed || {};
  const client = useClient({ apiVersion: "2026-02-01" });
  const { projectId, dataset } = client.config();
  const [category, setCategory] = useState<string>();
  const [colourIndex, setColourIndex] = useState(0);
  const categoryRef = doc.category?._ref;

  useEffect(() => {
    if (!categoryRef) return;
    let current = true;
    client
      .fetch<string | null>("*[_id == $id][0].title", { id: categoryRef })
      .then((t) => current && setCategory(t || undefined));
    return () => {
      current = false;
    };
  }, [client, categoryRef]);

  const url = (image?: ImageValue) => imageUrl(image, projectId, dataset);
  const variants = doc.variants || [];
  const selected = variants[Math.min(colourIndex, Math.max(variants.length - 1, 0))];
  // The chosen colour's own photos, or the product's (as the shop shows them)
  const ownPhotos = (selected?.images || []).map(url).filter((u): u is string => Boolean(u));
  const photos = ownPhotos.length ? ownPhotos : (doc.images || []).map(url).filter((u): u is string => Boolean(u));

  return (
    <Box padding={4} style={{ maxWidth: 980 }}>
      <Stack gap={3}>
        <ProductPreview
          category={categoryRef ? category : undefined}
          code={doc.productCode}
          title={doc.title}
          price={selected?.price || doc.price}
          mrp={doc.originalPrice}
          photos={photos}
          colours={variants.map((v) => ({ name: v.name || "Unnamed colour", image: url(v.images?.[0]) ?? photos[0], hex: v.hex }))}
          colourIndex={colourIndex}
          details={[
            { label: "Fabric", value: doc.fabric },
            { label: "Weave / Craft", value: doc.craft },
            { label: "Blouse Piece", value: doc.blousePiece },
            { label: "Wash Care", value: doc.washCare },
            { label: "Occasion", value: doc.occasion },
          ]}
          description={doc.description}
          videoUrl={doc.videoUrl}
          videoFirst={doc.videoFirst}
          inStock={doc.inStock !== false && (!selected || stockOf(selected) > 0)}
        />
        {variants.length > 1 && (
          <Flex gap={2} wrap="wrap" align="center">
            <Text size={1} muted>
              Preview colour:
            </Text>
            {variants.map((v, i) => (
              <Button
                key={`${v.name}-${i}`}
                text={v.name || `Colour ${i + 1}`}
                mode={i === colourIndex ? "default" : "ghost"}
                fontSize={1}
                onClick={() => setColourIndex(i)}
              />
            ))}
          </Flex>
        )}
        <Text size={1} muted>
          A sketch of the product page. Use the split-pane button (top right) to keep it open beside the form while you edit.
        </Text>
      </Stack>
    </Box>
  );
}
