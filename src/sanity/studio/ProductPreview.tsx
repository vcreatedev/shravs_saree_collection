import type { ReactNode } from "react";

/* A small mock of the storefront's product page (src/components/shop/product-purchase.tsx), drawn from what
   is being typed, so editors see where each field lands. `focus` outlines the part being edited.
   Used beside the Create product form in Uploads and as the product document's Preview tab. */

export type PreviewFocus =
  "category" | "code" | "title" | "price" | "photos" | "colours" | "details" | "description" | "video" | null;

export type ProductPreviewProps = {
  category?: string;
  code?: string;
  title?: string;
  price?: number | string;
  mrp?: number | string;
  /** photo URLs in gallery order; the first is the main photo */
  photos: string[];
  /** each colour's photo and its picked swatch colour (#RRGGBB) */
  colours: { name: string; image?: string; hex?: string }[];
  colourIndex?: number;
  optionName?: string;
  details: { label: string; value?: string }[];
  description?: string;
  videoUrl?: string;
  videoFirst?: boolean;
  inStock?: boolean;
  focus?: PreviewFocus;
};

const GREEN = "#64132f";
const GOLD = "#c99a3b";
const SERIF = "'Playfair Display', Georgia, serif";
const SANS = "Inter, system-ui, sans-serif";

const rupees = (n?: number | string) => {
  const value = Number(n);
  return value > 0 ? `Rs. ${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "Rs. 0.00";
};

/* small Sanity CDN thumbnails; other URLs pass through */
const thumb = (url: string | undefined, w: number) =>
  url && url.includes("cdn.sanity.io") ? `${url.split("?")[0]}?w=${w}&q=70&auto=format` : url;

function Spot({
  name,
  focus,
  label,
  children,
}: {
  name: PreviewFocus;
  focus?: PreviewFocus;
  label: string;
  children: ReactNode;
}) {
  const on = name !== null && focus === name;
  return (
    <div
      style={{
        position: "relative",
        borderRadius: 6,
        outline: on ? `2px dashed ${GOLD}` : "2px dashed transparent",
        outlineOffset: 4,
        background: on ? "rgba(201, 169, 106, 0.10)" : "transparent",
        transition: "outline-color 0.2s, background 0.2s",
      }}
    >
      {on && (
        <span
          style={{
            position: "absolute",
            top: -14,
            right: 0,
            zIndex: 1,
            background: GOLD,
            color: "#022B1E",
            fontFamily: SANS,
            fontSize: 9,
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            padding: "2px 6px",
            borderRadius: 4,
          }}
        >
          Editing · {label}
        </span>
      )}
      {children}
    </div>
  );
}

const placeholder = (text: string) => <span style={{ color: "#B8B2A7", fontStyle: "italic" }}>{text}</span>;

export function ProductPreview(props: ProductPreviewProps) {
  const { focus, photos, colours } = props;
  const colourIndex = Math.min(props.colourIndex ?? 0, Math.max(colours.length - 1, 0));
  const current = colours[colourIndex];
  const main = current?.image || photos[0];
  const mrp = Number(props.mrp);
  const price = Number(props.price);
  const off = mrp > price && price > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;

  return (
    <div
      style={{
        fontFamily: SANS,
        color: "#432516",
        background: "#fff8ec",
        borderRadius: 10,
        border: "1px solid #E8E1D4",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "8px 12px",
          borderBottom: "1px solid #E8E1D4",
          fontSize: 10,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          color: "#8A7F6E",
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <span>Preview · product page</span>
        <span>
          Home / {props.category || "Collection"} / {props.title || "Product"}
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 16, padding: 14 }}>
        {/* Photos */}
        <Spot name="photos" focus={focus} label="Photos">
          <div
            style={{
              aspectRatio: "3 / 4",
              borderRadius: 8,
              background: "#EDE7DC",
              overflow: "hidden",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {main ? (
              <img
                src={thumb(main, 600)}
                alt=""
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            ) : (
              <span style={{ fontSize: 11, color: "#8A7F6E" }}>Main photo</span>
            )}
          </div>
          {photos.length > 1 && (
            <div style={{ display: "flex", gap: 4, marginTop: 6, flexWrap: "wrap" }}>
              {photos.slice(0, 8).map((url, i) => (
                <div
                  key={`${url}-${i}`}
                  style={{
                    position: "relative",
                    width: 34,
                    height: 34,
                    borderRadius: 4,
                    overflow: "hidden",
                    border: i === 0 ? `2px solid ${GREEN}` : "1px solid #DDD5C7",
                  }}
                >
                  <img src={thumb(url, 80)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  <span
                    style={{
                      position: "absolute",
                      left: 1,
                      top: 1,
                      background: "rgba(2,43,30,0.8)",
                      color: "#fff",
                      fontSize: 8,
                      padding: "0 3px",
                      borderRadius: 2,
                    }}
                  >
                    {i + 1}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Spot>

        {/* Details */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 6, alignItems: "flex-start" }}>
            <Spot name="category" focus={focus} label="Collection">
              <span style={{ fontSize: 10, letterSpacing: "0.22em", textTransform: "uppercase", color: GOLD, fontWeight: 600 }}>
                {props.category || placeholder("Collection")}
              </span>
            </Spot>
            <Spot name="code" focus={focus} label="Code">
              <span
                style={{
                  fontSize: 9,
                  letterSpacing: "0.06em",
                  border: "1px solid #DDD5C7",
                  borderRadius: 4,
                  padding: "2px 6px",
                  whiteSpace: "nowrap",
                }}
              >
                CODE: <strong>{props.code || "—"}</strong>
              </span>
            </Spot>
          </div>
          <Spot name="title" focus={focus} label="Title">
            <div
              style={{
                fontFamily: SERIF,
                fontSize: 22,
                lineHeight: 1.15,
                color: GREEN,
                fontWeight: 600,
                overflowWrap: "anywhere",
              }}
            >
              {props.title || placeholder("Product title")}
            </div>
          </Spot>
          <Spot name="price" focus={focus} label="Price">
            <div
              style={{
                background: "#f2e5cf",
                borderRadius: 6,
                padding: "8px 10px",
                display: "flex",
                alignItems: "baseline",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <span style={{ fontSize: 17, fontWeight: 700, color: GREEN }}>{rupees(props.price)}</span>
              {mrp > price && price > 0 && (
                <>
                  <span style={{ fontSize: 11, textDecoration: "line-through", color: "#8A7F6E" }}>{rupees(mrp)}</span>
                  <span style={{ fontSize: 10, fontWeight: 700, color: "#B4532A" }}>{off}% OFF</span>
                </>
              )}
            </div>
          </Spot>
          <Spot name="colours" focus={focus} label="Colours">
            <div style={{ fontSize: 11, marginBottom: 4 }}>
              {props.optionName || "Color"}: <strong>{current?.name || placeholder("none yet")}</strong>
              {current?.hex && (
                <span
                  title={current.hex}
                  style={{
                    display: "inline-block",
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    background: current.hex,
                    marginLeft: 6,
                    verticalAlign: "middle",
                    boxShadow: "0 0 0 1px rgba(0,0,0,0.25)",
                  }}
                />
              )}
            </div>
            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
              {colours.length === 0 && (
                <span style={{ fontSize: 10, color: "#8A7F6E" }}>No colours: the product shows its own photos only</span>
              )}
              {colours.map((c, i) => (
                <div
                  key={`${c.name}-${i}`}
                  title={c.hex ? `${c.name} ${c.hex}` : c.name}
                  style={{
                    position: "relative",
                    width: 30,
                    height: 30,
                    borderRadius: 5,
                    overflow: "hidden",
                    border: i === colourIndex ? `2px solid ${GREEN}` : "1px solid #DDD5C7",
                    background: c.hex || "#EDE7DC",
                  }}
                >
                  {c.image && (
                    <img src={thumb(c.image, 70)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  )}
                  <span
                    style={{
                      position: "absolute",
                      right: 1,
                      bottom: 1,
                      background: "rgba(2,43,30,0.8)",
                      color: "#fff",
                      fontSize: 8,
                      padding: "0 3px",
                      borderRadius: 2,
                    }}
                  >
                    {i + 1}
                  </span>
                </div>
              ))}
            </div>
          </Spot>
          <div
            style={{
              display: "flex",
              gap: 6,
              alignItems: "center",
              fontSize: 10,
              color: props.inStock === false ? "#B4532A" : "#2F7A4F",
            }}
          >
            ● {props.inStock === false ? "Out of stock" : "In stock · Ready to ship"}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <div
              style={{
                flex: 1,
                background: GREEN,
                color: "#fff",
                borderRadius: 5,
                padding: "7px 0",
                textAlign: "center",
                fontSize: 10,
                letterSpacing: "0.14em",
                fontWeight: 700,
              }}
            >
              ADD TO BAG
            </div>
            <div
              style={{
                flex: 1,
                background: GOLD,
                color: "#022B1E",
                borderRadius: 5,
                padding: "7px 0",
                textAlign: "center",
                fontSize: 10,
                letterSpacing: "0.14em",
                fontWeight: 700,
              }}
            >
              INSTANT CHECKOUT
            </div>
          </div>
          {props.videoUrl ? (
            <Spot name="video" focus={focus} label="Video">
              <div style={{ fontSize: 10, color: GREEN, fontWeight: 600 }}>
                {props.videoFirst ? "▶ The video shows first, as the main photo" : "▶ Plays from a video thumbnail after the photos"}
              </div>
            </Spot>
          ) : (
            focus === "video" && (
              <Spot name="video" focus={focus} label="Video">
                <div style={{ fontSize: 10, color: "#8A7F6E" }}>▶ The video plays from a thumbnail after the photos</div>
              </Spot>
            )
          )}
          <Spot name="details" focus={focus} label="Details">
            <div
              style={{
                borderTop: "1px solid #E8E1D4",
                paddingTop: 6,
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                gap: "3px 8px",
                fontSize: 10,
              }}
            >
              {props.details.map((d) => (
                <div key={d.label} style={{ display: "contents" }}>
                  <span style={{ color: "#8A7F6E" }}>{d.label}</span>
                  <span>{d.value || placeholder("—")}</span>
                </div>
              ))}
            </div>
          </Spot>
          <Spot name="description" focus={focus} label="Description">
            <div style={{ fontSize: 10, lineHeight: 1.5, color: "#4A5650", whiteSpace: "pre-line" }}>
              {props.description || placeholder("Description")}
            </div>
          </Spot>
        </div>
      </div>
    </div>
  );
}
