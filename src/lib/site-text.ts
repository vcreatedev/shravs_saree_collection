/* The storefront's wording, as the live site shows it. The Studio edits it page by page (one Site
   Text entry per group below, "siteText-<group>"); whatever it leaves empty shows the wording here.
   "{name}" in a wording is filled in by the site (a pincode, a price, ...). Following VSN Vastraa's. */

import { formatPrice } from "./utils";

export const TEXT_GROUPS = [
  { name: "header", title: "Header & Menu" },
  { name: "shop", title: "Shop & Product Pages" },
  { name: "bag", title: "Bag (cart drawer)" },
  { name: "checkout", title: "Checkout" },
  { name: "orders", title: "Orders & Tracking" },
  { name: "wishlist", title: "Wishlist" },
  { name: "contact", title: "Contact Form" },
  { name: "footer", title: "Footer" },
  { name: "seo", title: "SEO: Page Titles & Descriptions" },
  { name: "messages", title: "Pop-up Messages" },
] as const;

type Group = (typeof TEXT_GROUPS)[number]["name"];

/* key: [group, wording] */
export const SITE_TEXT = {
  /* First line of the strip above the header; {count} is the Studio's "Free Shipping From" */
  "header.freeDelivery": ["header", "🚚 Order {count} sarees & get FREE delivery"],

  /* The floating WhatsApp button's label (hover, and for screen readers) */
  "header.whatsapp": ["header", "Chat with us"],

  /* The search overlay, opened from the header's search icon */
  "search.label": ["header", "Search the collection"],
  "search.placeholder": ["header", "Search sarees…"],
  "search.close": ["header", "Close search"],
  "search.suggestions": ["header", "Popular collections"],
  "search.loading": ["header", "Searching…"],
  "search.empty": ["header", "Nothing matches “{q}”. Try another word, or browse a collection."],
  "search.viewAll": ["header", "View all {count} results"],

  "bag.title": ["bag", "Your Bag"],
  "bag.strip": ["bag", "Free delivery on {count} or more pieces • Silk Mark Assured"],
  "bag.delivery": ["bag", "Delivery"],
  "bag.deliveryFree": ["bag", "Free"],
  "bag.addForFree": ["bag", "Add {count} more for free delivery"],
  "bag.emptyTitle": ["bag", "Your bag is empty"],
  "bag.emptyText": ["bag", "Explore our curated handloom sarees, heritage weaves, and seasonal arrivals."],
  "bag.browse": ["bag", "Browse Sarees"],
  "bag.subtotal": ["bag", "Subtotal"],
  "bag.checkout": ["bag", "Proceed to Checkout"],
  "bag.continue": ["bag", "Continue Shopping"],
  "bag.shippingNote": ["bag", "Taxes Included"],

  "checkout.title": ["checkout", "Checkout"],
  "checkout.emptyTitle": ["checkout", "Your bag is empty"],
  "checkout.continue": ["checkout", "Continue shopping"],
  "checkout.shipping": ["checkout", "Shipping details"],
  "checkout.payment": ["checkout", "Payment method"],
  "checkout.payOnline": ["checkout", "Pay online (Razorpay)"],
  "checkout.payOnlineNote": ["checkout", "Cards, UPI, netbanking & wallets"],
  "checkout.summary": ["checkout", "Order summary"],
  "checkout.name": ["checkout", "Full name"],
  "checkout.email": ["checkout", "Email"],
  "checkout.phone": ["checkout", "Phone number"],
  "checkout.address": ["checkout", "Address"],
  "checkout.city": ["checkout", "City"],
  "checkout.state": ["checkout", "State"],
  "checkout.pincode": ["checkout", "Pincode"],
  "checkout.checking": ["checkout", "Checking delivery…"],
  "checkout.noDelivery": ["checkout", "Sorry, we can't deliver to this pincode yet."],
  "checkout.deliversIn": ["checkout", "Delivers in about {days} days."],
  "checkout.deliversHere": ["checkout", "We deliver here."],
  "checkout.pay": ["checkout", "Pay {amount}"],
  "checkout.processing": ["checkout", "Processing…"],
  "checkout.subtotal": ["checkout", "Subtotal"],
  "checkout.shippingFee": ["checkout", "Shipping"],
  "checkout.free": ["checkout", "Free"],
  "checkout.total": ["checkout", "Total"],
  "checkout.paid": ["checkout", "✓ Payment verified! Your invoice is downloading."],
  "checkout.cancelled": ["checkout", "Payment cancelled."],

  "shop.noMatch": ["shop", "No products match your search"],
  "shop.noMatchHint": ["shop", "Try another word or category."],
  "shop.more": ["shop", "Show more"],
  "shop.filters": ["shop", "Filters"],
  "shop.showFilters": ["shop", "Show filters"],
  "shop.hideFilters": ["shop", "Hide filters"],
  "shop.filterCollection": ["shop", "Collection"],
  "shop.filterColour": ["shop", "Colour"],
  "shop.filterFabric": ["shop", "Fabric"],
  "shop.filterSize": ["shop", "Size"],
  "shop.filterPrice": ["shop", "Price"],
  "shop.filterAvailability": ["shop", "Availability"],
  "shop.inStock": ["shop", "In stock"],
  "shop.onOffer": ["shop", "On offer"],
  "shop.clearAll": ["shop", "Clear all"],
  "shop.clear": ["shop", "Clear"],
  "shop.showCount": ["shop", "Show {count}"],
  "shop.all": ["shop", "All"],
  "shop.itemOne": ["shop", "item"],
  "shop.itemMany": ["shop", "items"],
  "shop.sortFeatured": ["shop", "Featured"],
  "shop.sortPriceAsc": ["shop", "Price: Low to High"],
  "shop.sortPriceDesc": ["shop", "Price: High to Low"],
  "shop.sortNewest": ["shop", "Newest"],
  "shop.sortNameAsc": ["shop", "Name: A to Z"],
  "shop.sortNameDesc": ["shop", "Name: Z to A"],
  "shop.sortBest": ["shop", "Best Sellers"],
  "shop.soldOut": ["shop", "Sold out"],
  "shop.priceFrom": ["shop", "From {price}"],
  "shop.newBadge": ["shop", "NEW"],
  "shop.bestSeller": ["shop", "Best Seller"],
  "shop.colors": ["shop", "Colors:"],
  "product.addToBag": ["shop", "Add to bag"],
  "product.inStock": ["shop", "{count} in stock"],
  "product.chooseColor": ["shop", "Please choose a color"],
  "product.chooseColorForSizes": ["shop", "Choose a color to see its sizes"],
  "product.inSize": ["shop", "in size {size}"],
  "product.checkDelivery": ["shop", "Check delivery"],
  "product.pincodePlaceholder": ["shop", "Enter pincode"],
  "product.check": ["shop", "Check"],
  "product.checking": ["shop", "Checking…"],
  "product.deliversBy": ["shop", "Delivers to {pincode} by {date}."],
  "product.deliversTo": ["shop", "We deliver to {pincode}."],
  "product.noDelivery": ["shop", "Sorry, we can't deliver to {pincode} yet - message us on WhatsApp."],
  "product.deliveryUnknown": ["shop", "We ship across India; delivery usually takes 3-8 business days."],
  "product.buyNow": ["shop", "Buy it now"],
  "product.fastShipping": ["shop", "Fast shipping"],
  "product.secure": ["shop", "Secure checkout"],
  "product.similar": ["shop", "Similar Products"],
  "product.similarText": ["shop", "You might also like these products"],

  /* The page for an address that doesn't exist, or a product that's gone */
  "notFound.eyebrow": ["shop", "Page not found"],
  "notFound.title": ["shop", "This drape has slipped away"],
  "notFound.text": ["shop", "The link may be old, or the piece may have found its home. Everything else in the boutique is just a click away."],
  "notFound.searchPlaceholder": ["shop", "Search sarees, fabrics, colours…"],
  "notFound.shopAll": ["shop", "Shop all sarees"],
  "notFound.home": ["shop", "Back to home"],
  "notFound.collections": ["shop", "Or browse a collection"],
  "notFound.picks": ["shop", "Pieces our customers love"],
  "notFound.help": ["shop", "Need a hand?"],
  "notFound.trackTitle": ["shop", "Track your order"],
  "notFound.trackLine": ["shop", "With your order number and mobile"],
  "notFound.whatsappTitle": ["shop", "Chat on WhatsApp"],
  "notFound.whatsappLine": ["shop", "Ask us about any piece"],
  "notFound.whatsappMessage": ["shop", "Hello! A link on your website didn't open. Could you help me find what I was looking for?"],
  "notFound.contactTitle": ["shop", "Contact us"],
  "notFound.contactLine": ["shop", "Phone, email and hours"],

  "wishlist.eyebrow": ["wishlist", "Saved Collection"],
  "wishlist.title": ["wishlist", "My Wishlist"],
  "wishlist.emptyTitle": ["wishlist", "Your Wishlist is Empty"],
  "wishlist.emptyText": [
    "wishlist",
    "Discover our curated handloom silk sarees, floral georgettes, and embroidered celebratory drapes to save your favorites.",
  ],
  "wishlist.explore": ["wishlist", "Explore Collection"],
  "wishlist.savedOne": ["wishlist", "saree saved"],
  "wishlist.savedMany": ["wishlist", "sarees saved"],

  "myOrders.eyebrow": ["orders", "My orders"],
  "myOrders.title": ["orders", "Your order history"],
  "myOrders.intro": ["orders", "Enter the email and phone number you used at checkout to see all your past orders."],
  "myOrders.none": ["orders", "No orders found"],
  "myOrders.hint": ["orders", "Double-check the email and phone number you used at checkout."],
  "myOrders.email": ["orders", "Email address"],
  "myOrders.phone": ["orders", "Phone number"],
  "myOrders.find": ["orders", "Find orders"],
  "myOrders.searching": ["orders", "Searching…"],
  "track.eyebrow": ["orders", "Order Tracking & Fulfilment"],
  "track.title": ["orders", "Track Your Drape"],
  "track.preparing": ["orders", "Our boutique is preparing your parcel. Courier tracking will appear here once booked."],
  "track.intro": [
    "orders",
    "Enter the order number from your confirmation email and the mobile number you gave at checkout.",
  ],
  "track.orderLabel": ["orders", "Order number"],
  "track.orderPlaceholder": ["orders", "SRV-XXXXXXXX-XXXX"],
  "track.phoneLabel": ["orders", "Mobile number"],
  "track.phonePlaceholder": ["orders", "10-digit mobile number"],
  "track.button": ["orders", "Track Order"],
  "track.loading": ["orders", "Looking…"],
  "track.placedOn": ["orders", "Placed on"],
  "track.timeline": ["orders", "Fulfilment Timeline"],
  "track.estimated": ["orders", "Estimated Delivery:"],
  "track.direct": ["orders", "Track directly with {courier} →"],
  "track.download": ["orders", "Download Official Invoice (PDF)"],
  "track.view": ["orders", "View Full Order Details"],
  /* When nothing matches (a typo, or an order not yet saved), a friendly note instead of an error, as on Mayuri */
  "track.packedOrder": ["orders", "Order {number}"],
  "track.packedTitle": ["orders", "Your order is getting packed"],
  "track.packedText": [
    "orders",
    "Every saree is checked by hand before it leaves our boutique. We share the tracking details by email and WhatsApp as soon as it ships.",
  ],
  "track.askWhatsApp": ["orders", "Ask on WhatsApp"],
  "track.whatsappMessage": ["orders", "Hello, I would like an update on my order {number}."],
  "track.help": ["orders", "Need help? Contact us with your order number."],
  "order.track": ["orders", "Track your order"],
  "order.placedBadge": ["orders", "Order Placed with Love · Payment Confirmed"],
  "order.invoiceBadge": ["orders", "Official Retail Invoice Generated"],
  "order.thanks": ["orders", "Thank You for Your Order!"],
  "order.title": ["orders", "Order #{number}"],
  "order.confirmed": ["orders", "Payment Confirmed & Verified"],
  "order.emailed": [
    "orders",
    "Your official purchase invoice with itemized line items and boutique verification seal has been generated and dispatched to {email} along with your order confirmation.",
  ],
  "order.reference": ["orders", "Order Reference"],
  "order.paymentId": ["orders", "Razorpay Payment ID"],
  "order.verifiedOnline": ["orders", "Verified Online"],
  "order.deliveringTo": ["orders", "Delivering To"],
  "order.journey": ["orders", "Delivery Journey"],
  "order.courier": ["orders", "Courier Partner:"],
  "order.awb": ["orders", "Tracking Number (AWB):"],
  "order.expected": ["orders", "Expected Delivery:"],
  "order.trackCourier": ["orders", "Track parcel with courier partner →"],
  "order.preparing": [
    "orders",
    "We're preparing your order. Its courier and tracking number will appear here, and in an email, once it ships.",
  ],
  "order.qty": ["orders", "Qty:"],
  "order.subtotal": ["orders", "Subtotal"],
  "order.shipping": ["orders", "Insured Shipping"],
  "order.free": ["orders", "Free"],
  "order.total": ["orders", "Total Paid"],
  /* Order status names, on My Orders, Track Order and the order page (the Studio's Orders tool keeps its own) */
  "status.PENDING": ["orders", "Pending payment"],
  "status.CONFIRMED": ["orders", "Confirmed"],
  "status.READY_TO_SHIP": ["orders", "Ready to ship"],
  "status.SHIPPED": ["orders", "Shipped"],
  "status.OUT_FOR_DELIVERY": ["orders", "Out for delivery"],
  "status.DELIVERED": ["orders", "Delivered"],
  "status.CANCELLED": ["orders", "Cancelled"],
  "status.RETURNED": ["orders", "Returned"],
  /* A cancelled order the shop refunded, on My Orders, Track Order and the order's page */
  "order.refunded": ["orders", "Refunded {amount} on {date}"],
  "order.invoiceReady": ["orders", "Official Invoice Generated"],
  "order.download": ["orders", "⬇ Download Invoice (PDF)"],
  "order.continue": ["orders", "Continue Shopping"],
  "order.noteTitle": ["orders", "Boutique Atelier Note"],
  "order.note": [
    "orders",
    "Your payment has been securely verified via Razorpay. Our boutique is preparing your handpicked heirloom drape with utmost care for insured dispatch.",
  ],
  "order.items": ["orders", "Ordered Drapes"],

  "contact.formTitle": ["contact", "Send Us a Direct Message"],
  "contact.formText": [
    "contact",
    "Have questions about saree fabrics, bridal draping, custom blouse styling or order dispatch? Write to us below.",
  ],
  "contact.sentTitle": ["contact", "Message Received"],
  "contact.again": ["contact", "Send another message"],
  "contact.sentText": [
    "contact",
    "Thank you for reaching out to us. A member of our boutique team will review your inquiry and reply to {email} shortly.",
  ],
  "contact.name": ["contact", "Your Name *"],
  "contact.namePlaceholder": ["contact", "e.g. Shravani Reddy"],
  "contact.email": ["contact", "Email Address *"],
  "contact.emailPlaceholder": ["contact", "name@example.com"],
  "contact.phone": ["contact", "Phone Number (Optional)"],
  "contact.phonePlaceholder": ["contact", "+91 98765 43210"],
  "contact.subject": ["contact", "Subject *"],
  "contact.subjectPlaceholder": ["contact", "e.g. Saree fabric / Bridal inquiry"],
  "contact.message": ["contact", "Your Message *"],
  "contact.messagePlaceholder": ["contact", "Tell us what you're looking for or how we can assist you..."],
  "contact.send": ["contact", "Send Message"],
  "contact.sending": ["contact", "Sending…"],

  "footer.newsletterTitle": ["footer", "Join our list"],
  "footer.newsletterText": ["footer", "New arrivals and offers, straight to your inbox."],
  "footer.newsletterButton": ["footer", "Subscribe"],
  "footer.newsletterDone": ["footer", "Thank you! You're on the list."],
  "footer.newsletterPlaceholder": ["footer", "Your email address"],
  "footer.whatsapp": ["footer", "WhatsApp us"],
  "footer.rights": ["footer", "All rights reserved."],

  /* Search results and browser tabs; the store name is added after each title but the home page's */
  "seo.homeTitle": ["seo", "Shravs Saree Collection — Handpicked Sarees, Woven with a Story"],
  "seo.homeDescription": [
    "seo",
    "Discover handpicked silk sarees, floral georgettes, and embroidered anarkali gowns at Shravs Saree Collection. Premium ethnic drapes curated for every celebration.",
  ],
  "seo.shopTitle": ["seo", "Shop All Sarees & Ethnic Wear"],
  "seo.shopDescription": [
    "seo",
    "Browse our handpicked collection of silk sarees, printed georgettes, and embroidered anarkali gowns. Premium Indian ethnic drapes with secure payments and pan-India shipping.",
  ],
  "seo.newTitle": ["seo", "New Arrivals — Latest Saree Designs & Ethnic Wear"],
  "seo.newDescription": [
    "seo",
    "Discover the latest arrivals in silk sarees, georgette prints, and designer festive wear at Shravs Saree Collection.",
  ],
  "seo.contactTitle": ["seo", "Contact Us"],
  "seo.contactDescription": [
    "seo",
    "Get in touch with Shravs Saree Collection. Contact our customer team via WhatsApp, phone, or email for order inquiries, sizing, and styling assistance.",
  ],
  "seo.checkoutTitle": ["seo", "Checkout"],
  "seo.ordersTitle": ["seo", "Order Tracking"],
  "seo.wishlistTitle": ["seo", "My Wishlist"],

  /* Short messages that pop up at the bottom of the screen */
  "msg.addedToBag": ["messages", "Added {name} to bag"],
  "msg.savedToWishlist": ["messages", "Saved {name} to wishlist"],
  "msg.saved": ["messages", "Saved to wishlist"],
  "msg.removedWishlist": ["messages", "Removed from wishlist"],
  "msg.noOrders": ["messages", "No orders found with that email and phone."],
  "msg.genericError": ["messages", "Something went wrong."],
  "msg.networkError": ["messages", "Network error. Please try again."],
  "msg.noDelivery": ["messages", "Sorry, we can't deliver to pincode {pincode} yet."],
  "msg.gatewayLoading": ["messages", "Payment gateway is still loading. Please try again in a moment."],
  "msg.verifyFailed": ["messages", "Payment verification failed."],
  "msg.trackEmpty": ["messages", "Enter your order number and the mobile number you gave at checkout."],
  "msg.contactMissing": ["messages", "Please fill in your name, email and message."],
  "msg.contactFailed": ["messages", "Failed to send message."],
  "msg.contactSent": ["messages", "Thank you! Your message has been sent. We will get back to you shortly."],
  "msg.contactNetwork": ["messages", "Network error. Please try again or reach out on WhatsApp."],
  "msg.pincodeInvalid": ["messages", "Enter a 6-digit pincode."],
  "msg.checkFailed": ["messages", "Couldn't check right now."],
} as const satisfies Record<string, readonly [Group, string]>;

export type TextKey = keyof typeof SITE_TEXT;
export type SiteTextValues = Partial<Record<string, string>>;

/** The Sanity field holding a key's wording (field names can't contain dots) */
export const textField = (key: string) => key.replace(/\./g, "__");

/** An order status as the shop words it; an unknown status shows as it is */
export const statusText = (t: (key: TextKey) => string, status: string) => {
  const key = `status.${status}`;
  return key in SITE_TEXT ? t(key as TextKey) : status;
};

/** "Refunded ₹2,499 on 06 Dec 2026" for an order the shop refunded; "" for any other */
export const refundText = (
  t: (key: TextKey) => string,
  order: { paymentStatus: string; total: number; payment?: { refundedAt?: string } }
) =>
  order.paymentStatus === "REFUNDED" && order.payment?.refundedAt
    ? fillText(t("order.refunded"), {
        amount: formatPrice(order.total),
        date: new Date(order.payment.refundedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }),
      })
    : "";

/** The Studio entry holding a group's wording */
export const textDocId = (group: string) => `siteText-${group}`;

/** A wording with its "{name}" placeholders filled in */
export const fillText = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (match, name: string) => (name in values ? String(values[name]) : match));

/** The Studio's wording for a key, or the site's own when the Studio leaves it empty */
export function siteText(values: SiteTextValues | undefined, key: TextKey): string {
  return values?.[key]?.trim() || SITE_TEXT[key][1];
}
