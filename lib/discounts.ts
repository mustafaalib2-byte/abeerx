// Automatic discounts and the store-wide random sale (from the Baker's website).
// Pure functions: no React, no Firebase. Applied once on the server in ProductService, so the
// shop, product pages, cart, checkout and the Google Shopping feed all show the same price
// (each size's salePrice).
//
// abeerx/discounts/<id> = {
//   label: "Eid offer",            badge text (optional; "−15%" when empty)
//   type: "percentage" | "fixed",  value: 15 (% or KWD)
//   maxDiscount: null | KWD cap,
//   scope: "all" | "brand" | "sku",
//   brands: ["Dior"], skus: ["<barcode or POS item name>"],
//   active: true, startsAt: ms | null, endsAt: ms | null, priority: 0 (higher wins)
// }
// abeerx/settings/storeSale = { on, percent, share, from: "YYYY-MM-DD", to, exclude: [sku], seed, label }
//
// Only real discounts off today's price. The Baker's "mark-up then discount" promo is left
// out on purpose: showing a made-up old price is misleading (and Google Merchant Center
// suspends shops for it).

import type { Product, ProductVariant } from "@/types/product";

export interface Discount {
  id: string;
  label: string;
  type: "percentage" | "fixed";
  value: number;
  maxDiscount: number | null;
  scope: "all" | "brand" | "sku";
  brands: string[];
  skus: string[];
  active: boolean;
  startsAt: number | null;
  endsAt: number | null;
  priority: number;
}

export interface StoreSaleConfig {
  on: boolean;
  percent: number;
  share: number;   // % of the products that go on sale (picked at random)
  from: string;    // Kuwait dates, both days included
  to: string;
  exclude: string[];
  seed: number;
  label: string;
}

const KUWAIT_OFFSET_MS = 3 * 3_600_000;
const num = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const list = (v: unknown): string[] =>
  (Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v) : []).map((x) => String(x).trim()).filter(Boolean);

/** Kuwait midnight at the start of YYYY-MM-DD, in ms. */
export function kuwaitDayStart(ymd: string): number | null {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec((ymd || "").trim());
  if (!m) return null;
  return Date.UTC(+m[1], +m[2] - 1, +m[3]) - KUWAIT_OFFSET_MS;
}

export function normalizeDiscounts(raw: unknown): Discount[] {
  if (!raw || typeof raw !== "object") return [];
  const out: Discount[] = [];
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!v || typeof v !== "object") continue;
    const d = v as Record<string, unknown>;
    const type = d.type === "fixed" ? "fixed" : "percentage";
    const value = num(d.value);
    if (!(value > 0) || (type === "percentage" && value > 90)) continue; // never more than 90% off
    const scope = d.scope === "brand" || d.scope === "sku" ? d.scope : "all";
    out.push({
      id,
      label: typeof d.label === "string" ? d.label.slice(0, 40) : "",
      type,
      value,
      maxDiscount: d.maxDiscount == null || d.maxDiscount === "" ? null : num(d.maxDiscount, 0) || null,
      scope,
      brands: list(d.brands).map((b) => b.toLowerCase()),
      skus: list(d.skus).map((s) => s.toLowerCase()),
      active: d.active === true,
      startsAt: d.startsAt == null ? null : num(d.startsAt, 0),
      endsAt: d.endsAt == null ? null : num(d.endsAt, 0),
      priority: num(d.priority),
    });
  }
  return out;
}

export function normalizeStoreSale(raw: unknown): StoreSaleConfig | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Record<string, unknown>;
  return {
    on: d.on === true,
    percent: Math.min(90, Math.max(0, num(d.percent))),
    share: Math.min(100, Math.max(0, num(d.share))),
    from: String(d.from || ""),
    to: String(d.to || ""),
    exclude: list(d.exclude).map((s) => s.toLowerCase()),
    seed: Math.abs(Math.floor(num(d.seed, 1))) || 1,
    label: typeof d.label === "string" ? d.label.slice(0, 40) : "",
  };
}

/** The sale's window in ms (inclusive), or null when it is off or the dates are wrong. */
export function saleWindow(cfg: StoreSaleConfig | null): { start: number; end: number } | null {
  if (!cfg || !cfg.on || !(cfg.percent > 0) || !(cfg.share > 0)) return null;
  const a = kuwaitDayStart(cfg.from);
  const b = kuwaitDayStart(cfg.to);
  if (a === null || b === null || b < a) return null;
  return { start: a, end: b + 86_400_000 - 1 };
}

function isActive(d: Discount, now: number): boolean {
  if (!d.active) return false;
  if (d.startsAt !== null && now < d.startsAt) return false;
  if (d.endsAt !== null && now > d.endsAt) return false;
  return true;
}

function idsOf(p: Product, v?: ProductVariant): string[] {
  const ids = [p.sku, p.id, p.name];
  if (v) ids.push(v.sku, v.key || "", v.barcode || "");
  return ids.filter(Boolean).map((s) => String(s).toLowerCase());
}

function matches(d: Discount, p: Product, v?: ProductVariant): boolean {
  if (d.scope === "all") return true;
  if (d.scope === "brand") return d.brands.includes((p.brand || "").trim().toLowerCase());
  const ids = idsOf(p, v);
  return d.skus.some((s) => ids.includes(s));
}

function savingsOf(d: Discount, price: number): number {
  const raw = d.type === "percentage" ? price * (d.value / 100) : d.value;
  const capped = d.maxDiscount !== null ? Math.min(raw, d.maxDiscount) : raw;
  return Math.max(0, Math.min(capped, price));
}

// Small seeded shuffle: same seed + same products = same pick, so the sale doesn't reshuffle.
function seeded(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Slugs of the products picked for the store sale. */
export function pickSaleProducts(products: Product[], cfg: StoreSaleConfig): Set<string> {
  const pool = products
    .filter((p) => !idsOf(p).some((id) => cfg.exclude.includes(id)) && !(p.variants || []).some((v) => idsOf(p, v).some((id) => cfg.exclude.includes(id))))
    .map((p) => p.slug)
    .sort();
  const rand = seeded(cfg.seed);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return new Set(pool.slice(0, Math.round((pool.length * cfg.share) / 100)));
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Sets salePrice / discountPercentage / discountLabel on each product and size (in place).
 * The best discount wins: highest priority, then the biggest saving. A store sale counts as
 * a discount with priority 10.
 */
export function applyDiscounts(products: Product[], discounts: Discount[], sale: StoreSaleConfig | null, now = Date.now()): void {
  const active = discounts.filter((d) => isActive(d, now));
  const win = saleWindow(sale);
  const saleOn = sale && win && now >= win.start && now <= win.end ? sale : null;
  const saleSlugs = saleOn ? pickSaleProducts(products, saleOn) : null;
  const saleDiscount: Discount | null = saleOn
    ? { id: "store-sale", label: saleOn.label, type: "percentage", value: saleOn.percent, maxDiscount: null, scope: "all", brands: [], skus: [], active: true, startsAt: null, endsAt: null, priority: 10 }
    : null;
  if (!active.length && !saleDiscount) return;

  for (const p of products) {
    const candidates = saleDiscount && saleSlugs!.has(p.slug) ? [...active, saleDiscount] : active;
    if (!candidates.length) continue;
    const variants = p.variants?.length ? p.variants : null;
    const rows: { price: number; v?: ProductVariant }[] = variants ? variants.map((v) => ({ price: Number(v.price) || 0, v })) : [{ price: Number(p.price) || 0 }];
    for (const row of rows) {
      if (!(row.price > 0)) continue;
      const best = candidates
        .filter((d) => matches(d, p, row.v))
        .sort((a, b) => b.priority - a.priority || savingsOf(b, row.price) - savingsOf(a, row.price))[0];
      if (!best) continue;
      const save = savingsOf(best, row.price);
      if (!(save > 0)) continue;
      const salePrice = round3(row.price - save);
      const pct = Math.round((save / row.price) * 100);
      const label = best.label || `−${pct}%`;
      if (row.v) {
        row.v.salePrice = salePrice;
        row.v.discountLabel = label;
      } else {
        p.salePrice = salePrice;
        p.discountPercentage = pct;
        p.discountLabel = label;
      }
    }
    if (variants) {
      const first = variants[0];
      p.salePrice = first.salePrice;
      p.discountLabel = first.discountLabel;
      p.discountPercentage = first.salePrice ? Math.round((1 - first.salePrice / first.price) * 100) : undefined;
    }
  }
}

/** The store sale's days as Kuwait day numbers (lib/occasions.ts), or null when it is off. */
export function saleWindowDays(cfg: StoreSaleConfig | null): { from: number; to: number } | null {
  const w = saleWindow(cfg);
  if (!w) return null;
  const toDay = (ms: number) => Math.floor((ms + KUWAIT_OFFSET_MS) / 86_400_000);
  return { from: toDay(w.start), to: toDay(w.end) };
}
