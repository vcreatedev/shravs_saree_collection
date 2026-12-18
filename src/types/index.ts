export type CartLine = {
  productId: string;
  name: string;
  slug: string;
  image: string;
  price: number;
  quantity: number;
  color?: string;
  size?: string;
  /** The colour's key (ProductVariant): two dresses of one product can share a colour name */
  variantKey?: string;
  stock: number;
};

export type Category = {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  description?: string;
  productCount?: number;
};

export type HeroSlide = {
  id: string;
  title: string;
  subtitle?: string;
  image: string;
  link?: string;
  badge?: string;
};

/** A colour of a product: its own stock and its own photos (empty: the product's photos). A colour with its
 *  own sizes is listed once for each, with that size's stock and key (lib/catalog colourPieces) */
export type ProductVariant = {
  key: string;
  name: string;
  size?: string | null;
  /** What this colour sells for: its own price, or the product's */
  price: number;
  hex: string | null;
  images: string[];
  stock: number;
};

export type ProductSize = {
  key: string;
  size: string;
  stock: number;
};

/** A product as the storefront uses it, read from Sanity (lib/catalog.ts). */
export type Product = {
  id: string;
  slug: string;
  name: string;
  code: string;
  productCode?: string;
  description: string;
  /** With colours at different prices, the lowest one in stock */
  price: number;
  /** The colours differ in price, so `price` is shown as "From" */
  priceFrom: boolean;
  compareAtPrice: number | null;
  /** Photo URLs, main photo first. */
  images: string[];
  /** HTTPS link to an Instagram, YouTube or Facebook video of the product. */
  videoUrl: string | null;
  /** The video shows first, in place of the main photo */
  videoFirst: boolean;
  color: string | null;
  variants: ProductVariant[];
  /** Colour ids for the card's dots: this piece's own, then those of the same design's other pieces */
  swatches?: string[];
  sizes: ProductSize[];
  /** Pieces that can be bought now: 0 when sold out. */
  stock: number;
  inStock?: boolean;
  featured?: boolean;
  isNew: boolean;
  isBestSeller: boolean;
  details: { label: string; value: string }[];
  category: Category;
  createdAt: string;
  /** Its place in the shop's Featured order, set by dragging in the Studio (lib/product-order) */
  place: number;
  fabric?: string;
  craft?: string;
  blousePiece?: string;
  washCare?: string;
  occasion?: string;
  weightKg?: number;
};

export type CheckoutAddress = {
  customerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
};

export type ProductSort = "featured" | "price-asc" | "price-desc" | "newest" | "name-asc" | "name-desc" | "rating";

export type ProductFilters = {
  q?: string;
  category?: string;
  sort?: ProductSort;
  tag?: string;
};

/* ── Orders: private Sanity documents, id "orders.<id>" ── */

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "READY_TO_SHIP"
  | "SHIPPED"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED"
  | "RETURNED";

export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

export type OrderLine = {
  _key: string;
  productId: string;
  slug: string;
  code: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  color?: string;
  size?: string;
  weightKg: number;
  /** The product's packed size in cm (Studio: Packed Size), for the courier; older orders don't have it */
  packageCm?: { length?: number; breadth?: number; height?: number };
};

export type ShipmentEvent = {
  _key: string;
  date: string;
  status: string;
  activity: string;
  location: string;
};

export type Shipment = {
  /** "manual": sent outside Shiprocket (e.g. India Post), its details typed in. */
  provider: "shiprocket" | "manual";
  state?: string;
  srOrderId?: string;
  shipmentId?: string;
  awb?: string;
  courierId?: number;
  courierName?: string;
  labelUrl?: string;
  manifestUrl?: string;
  pickupScheduledFor?: string;
  trackingUrl?: string;
  etd?: string;
  /** The courier's own wording for where the parcel is, e.g. "IN TRANSIT". */
  status?: string;
  courierStatus?: string;
  courierUpdatedAt?: string;
  history?: ShipmentEvent[];
  lastError?: string;
  error?: string;
  updatedAt?: string;
};

export type Order = {
  _id: string;
  /** The private part of the order's address: /orders/<id>. */
  id: string;
  orderNumber: string;
  status: OrderStatus;
  statusText?: string;
  paymentStatus: PaymentStatus;
  customer: { name: string; email: string; phone: string; phoneDigits: string };
  shippingAddress: { address: string; city: string; state: string; pincode: string };
  items: OrderLine[];
  subtotal: number;
  shipping: number;
  total: number;
  amount?: number;
  payment: {
    provider: "razorpay";
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    method?: string;
    paidAt?: string;
    /** Set when Reject Order refunds the payment through Razorpay */
    refundId?: string;
    refundStatus?: string;
    refundedAt?: string;
    /** Why the automatic refund didn't go through (then it is refunded by hand in Razorpay) */
    refundError?: string;
  };
  shipment?: Shipment;
  carrier?: string;
  trackingNumber?: string;
  estimatedDelivery?: string;
  cancelReason?: string;
  cancelEmail?: string;
  cancelEmailNote?: string;
  cancelEmailId?: string;
  /** When each email went out, so none is ever sent twice. */
  emails?: Partial<Record<"confirmation" | "storeAlert" | "cancellation" | "shipped" | "outForDelivery" | "delivered", string>>;
  stockDeducted?: boolean;
  createdAt: string;
  updatedAt: string;
};
