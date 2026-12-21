// GA4 shopping steps (view_item, add_to_cart, begin_checkout), from the Baker's website.
// The purchase event is sent by the order-confirmed page (SuccessClient). If gtag.js has not
// run yet the call is queued in dataLayer the way gtag() does it.
import type { Product, ProductVariant } from "@/types/product";

function send(name: string, params: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
  try {
    if (typeof w.gtag === "function") {
      w.gtag("event", name, params);
      return;
    }
    w.dataLayer = w.dataLayer || [];
    const dl = w.dataLayer;
    // gtag.js only reads Arguments objects from dataLayer, not plain arrays.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const queue = function (..._args: unknown[]) {
      // eslint-disable-next-line prefer-rest-params
      dl.push(arguments);
    };
    queue("event", name, params);
  } catch {
    /* analytics must never break the shop */
  }
}

export function ga4Item(p: Product, v: ProductVariant | undefined, quantity: number) {
  return {
    item_id: String(v?.sku || p.sku),
    item_name: p.name,
    item_brand: p.brand,
    item_variant: v ? `${v.size || ""}${v.isTester ? " Tester" : ""}`.trim() : undefined,
    price: Number(v ? v.salePrice || v.price : p.salePrice || p.price) || 0,
    quantity,
  };
}

export function trackViewItem(p: Product, v?: ProductVariant) {
  const item = ga4Item(p, v, 1);
  send("view_item", { currency: "KWD", value: item.price, items: [item] });
}

export function trackAddToCart(p: Product, v: ProductVariant | undefined, quantity: number) {
  const item = ga4Item(p, v, quantity);
  send("add_to_cart", { currency: "KWD", value: item.price * quantity, items: [item] });
}

export function trackBeginCheckout(items: { product: Product; variant?: ProductVariant; quantity: number }[], value: number) {
  send("begin_checkout", { currency: "KWD", value, items: items.map((i) => ga4Item(i.product, i.variant, i.quantity)) });
}

/** A custom GA4 event (e.g. the scent quiz: quiz_start, quiz_complete, quiz_share). */
export function trackEvent(name: string, params: Record<string, unknown> = {}) {
  send(name, params);
}
