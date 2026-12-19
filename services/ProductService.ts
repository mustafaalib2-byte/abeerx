import { Product } from "@/types/product";
import { cleanText, displayName, resolveConcentration, resolveGender } from "@/lib/productData";
import {
  cleanDescription, fixNameTypos, foreignDesignerNames, isInspiredByHouse, nameWithoutDesignerNames, normalizeBrand, unifyBrandSpellings,
} from "@/lib/merchantSafety";
import { applyDiscounts } from "@/lib/discounts";
import { getDiscounts, getStoreSale } from "@/services/PromoService";

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = Math.imul(31, hash) + str.charCodeAt(i) | 0;
  }
  return hash;
}

// --- STATIC CATALOG (0 BANDWIDTH) via CLOUDFLARE R2 ---
const CATALOG_URL = 'https://pub-209a4e728df44d029c946408e718e9c8.r2.dev/catalog.json';

// Live selling prices, edited in the admin panel (Item Catalog). Each value is a plain
// number keyed by the item's full name, e.g. { "212 NYC EDT 100 ML": 36 }. ~0.25 MB.
// NOTE: must be the POS database (abeerx-final). abeerx-a9260 is an old copy that
// stopped receiving POS changes, so prices/stock from it were stale.
const RATES_URL = 'https://abeerx-final-default-rtdb.firebaseio.com/abeerx/itemRates.json';

// Items the owner chose to keep off the website (admin.html, Item Catalog → "Website" tick box).
// { "<POS item key>": true }. An item that isn't listed is shown, so everything is visible by default.
const WEB_HIDDEN_URL = 'https://abeerx-final-default-rtdb.firebaseio.com/abeerx/settings/webHidden.json';

// Best sellers, written by the POS once a day (admin.html, "searchRank"):
// { at, day, days: 90, items: [{ n: "<POS item name>", s: 1..1000 }] }, s = how many bills had
// the item in the last 90 days, scaled so the top item is 1000. Used for search ranking, the
// shop's "Best sellers" sort and the home page Best Sellers row. Small (a few KB).
const SEARCH_RANK_URL = 'https://abeerx-final-default-rtdb.firebaseio.com/abeerx/settings/searchRank.json';

function parseSalesRank(data: unknown): Map<string, number> {
  const map = new Map<string, number>();
  const items = (data as { items?: unknown } | null)?.items;
  const list = Array.isArray(items) ? items : items && typeof items === 'object' ? Object.values(items) : [];
  for (const it of list) {
    const n = (it as { n?: unknown })?.n;
    const s = Number((it as { s?: unknown })?.s);
    if (typeof n === 'string' && n.trim() && Number.isFinite(s) && s > 0) {
      const key = n.trim().toLowerCase();
      map.set(key, (map.get(key) ?? 0) + s);
    }
  }
  return map;
}

// Must match the grouping in generateCatalog.js exactly: the catalog merges items that
// only differ by a trailing size ("X 50 ML" / "X 100 ML") into one product whose slug
// comes from the name with the size removed, and one variant per size.
const SIZE_RE = /\s*[-()]*\s*(\d+)\s*(ml|oz)\s*[-()]*\s*$/i;
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

function buildRateLookup(rates: Record<string, unknown>): Map<string, number> {
  const lookup = new Map<string, number>(); // "<product slug>|<size>" -> price
  for (const [key, val] of Object.entries(rates)) {
    let base = key;
    let size = '100ml';
    const m = key.match(SIZE_RE);
    if (m) {
      base = key.substring(0, m.index).trim();
      size = m[1] + m[2].toLowerCase();
    }
    const k = `${slugify(base)}|${size}`;
    if (!lookup.has(k)) lookup.set(k, Number(val) || 0); // first wins, same as the generator
  }
  return lookup;
}

function liveRateValue(entry: unknown): number {
  if (entry && typeof entry === 'object') return parseFloat((entry as any).rate) || 0;
  return parseFloat(String(entry)) || 0;
}

function getPriority(p: any) {
    const hasStock = (p.totalStock || 0) > 0;
    const hasImage = p.images && p.images.length > 0;
    if (hasStock && hasImage) return 3;
    if (hasStock && !hasImage) return 2;
    if (!hasStock && hasImage) return 1;
    return 0;
}

// The catalog file is ~10 MB, which is over the 2 MB limit of Next.js' fetch cache, so
// `next: { revalidate }` never cached it: every page view and every search downloaded and
// processed the whole file again, and that used up the hosting plan's limits. Keep the
// finished product list in memory for a minute instead, and let every request that comes
// in meanwhile share it (including one that is still loading).
const PRODUCTS_TTL_MS = 60_000;
let productsCache: { at: number; products: Product[] } | null = null;
let productsLoading: Promise<Product[]> | null = null;

export const ProductService = {
  async getAllProducts(): Promise<Product[]> {
    if (productsCache && Date.now() - productsCache.at < PRODUCTS_TTL_MS) return [...productsCache.products];
    if (!productsLoading) {
      productsLoading = this.loadAllProducts()
        .then((products) => {
          // An empty list means the load failed; don't keep that for a whole minute.
          if (products.length > 0) productsCache = { at: Date.now(), products };
          return products;
        })
        .finally(() => { productsLoading = null; });
    }
    const products = await productsLoading;
    // A failed refresh keeps showing the last good list rather than an empty shop.
    if (products.length === 0 && productsCache) return [...productsCache.products];
    return [...products];
  },

  async loadAllProducts(): Promise<Product[]> {
    try {
      const res = await fetch(CATALOG_URL, { next: { revalidate: 60 } });
      if (!res.ok) throw new Error("Failed to fetch catalog from R2");
      const products = await res.json();

      const [liveStock, liveRates, webHidden, salesRank, discounts, storeSale] = await Promise.all([
        this.getLiveStock(), this.getLiveRates(), this.getWebHidden(), this.getSalesRank(), getDiscounts(), getStoreSale(),
      ]);
      products.forEach((p: any) => {
          // Same clean-up as the catalog builder, so a catalog published before that clean-up
          // existed still shows clean details.
          for (const f of ['topNotes', 'heartNotes', 'baseNotes', 'mainAccord', 'occasion', 'origin', 'description', 'descriptionAr', 'fragranceFamily', 'brand']) {
              p[f] = cleanText(p[f]);
          }
          // Old catalogs filled an empty scent family with "General", and imports with "Floral"
          // for items that were never researched (no accord, no notes). Neither is real data.
          if (p.fragranceFamily === 'General' || (p.fragranceFamily === 'Floral' && !p.mainAccord && !p.topNotes && !p.heartNotes && !p.baseNotes)) {
              p.fragranceFamily = '';
          }
          p.name = displayName(p.name);
          p.concentration = resolveConcentration(p.name, p.concentration);
          p.shortDescription = p.concentration;
          p.gender = resolveGender(p.name, p.gender);
          const variants = Array.isArray(p.variants) ? p.variants : [];
          if (variants.some((v: any) => v.key)) {
              let total = 0;
              for (const v of variants) {
                  const s = Number(liveStock[v.key]) || 0;
                  v.stock = s;
                  total += s;
              }
              p.totalStock = total;
          } else {
              p.totalStock = Number(liveStock[p.name]) || 0; // older catalog without keys
          }
      });

      // If the price feed is unavailable, don't wipe the shop — keep catalog prices
      // (still hiding anything priced at zero below).
      const rateLookup = liveRates ? buildRateLookup(liveRates) : null;

      const priced: Product[] = [];
      for (const p of products) {
        // Sizes the owner switched off for the website are dropped first; a product with every
        // size switched off disappears from the shop, its page, the sitemap and the feeds.
        const allVariants = Array.isArray(p.variants) ? p.variants : [];
        const variants = allVariants.filter((v: any) => !(v.key && webHidden[v.key]));
        if (allVariants.length > 0 && variants.length === 0) continue;
        if (allVariants.length === 0 && (webHidden[p.id] || webHidden[p.name])) continue;

        if (rateLookup) {
          for (const v of variants) {
            const exact = v.key && liveRates && liveRates[v.key] !== undefined && liveRates[v.key] !== null
              ? liveRateValue(liveRates[v.key])
              : undefined;
            const live = exact !== undefined ? exact : (v.key ? undefined : rateLookup.get(`${p.slug}|${v.size}`));
            if (live !== undefined) {
              v.price = live;
              v.salePrice = undefined; // discounts aren't stored anywhere live, so never show a stale one
            }
          }
        }

        // Never show a size (or a product) whose selling price is zero, or a size that is out of
        // stock. When two POS items are the same size (and tester or not), show the one with
        // the most stock so the size appears once.
        const hasKeys = variants.some((v: any) => v.key);
        const best = new Map<string, any>();
        for (const v of variants) {
          if (!(Number(v.price) > 0)) continue;
          if (hasKeys && !(Number(v.stock) > 0)) continue;
          const slot = `${v.size}|${v.isTester ? 1 : 0}`;
          const prev = best.get(slot);
          if (!prev || Number(v.stock) > Number(prev.stock)) best.set(slot, v);
        }
        const sellable = variants.filter((v: any) => [...best.values()].includes(v));
        if (variants.length > 0) {
          if (sellable.length === 0) continue;
          p.variants = sellable;
          p.price = sellable[0].price;
          p.salePrice = sellable[0].salePrice;
        } else if (!(Number(p.price) > 0)) {
          continue;
        }
        // The shop only lists what can be bought today: a real photo, a price above zero (checked
        // above) and stock on the shelf.
        const hasPhoto = Array.isArray(p.images) && p.images.length > 0;
        if (!hasPhoto || !(Number(p.totalStock) > 0)) continue;
        // Best-seller score: the sales of all the product's sizes added up (0 = no sales).
        let sales = 0;
        const names = new Set<string>([String(p.id || '').toLowerCase()]);
        for (const v of allVariants) if (v.key) names.add(String(v.key).toLowerCase());
        for (const n of names) sales += salesRank.get(n) ?? 0;
        p.salesScore = sales;
        priced.push(p);
      }

      // Automatic discounts and the store-wide sale (lib/discounts.ts) on today's live prices.
      applyDiscounts(priced, discounts, storeSale);

      applyMerchantSafety(priced);

      return priced;
    } catch (e) {
      console.error("Failed to load R2 catalog, falling back to empty:", e);
      return [];
    }
  },

  async getLiveRates(): Promise<Record<string, unknown> | null> {
    try {
      const res = await fetch(RATES_URL, { next: { revalidate: 60 } });
      if (!res.ok) throw new Error("Firebase REST failed");
      const data = await res.json();
      return data && typeof data === 'object' ? data : null;
    } catch (e) {
      console.error("Failed to fetch itemRates via REST:", e);
      return null;
    }
  },

  async getSalesRank(): Promise<Map<string, number>> {
    try {
      const res = await fetch(SEARCH_RANK_URL, { next: { revalidate: 3600 } });
      if (!res.ok) throw new Error("Firebase REST failed");
      return parseSalesRank(await res.json());
    } catch (e) {
      // Without it everything still works; products just have no best-seller score.
      console.error("Failed to fetch searchRank via REST:", e);
      return new Map();
    }
  },

  async getWebHidden(): Promise<Record<string, boolean>> {
    try {
      const res = await fetch(WEB_HIDDEN_URL, { next: { revalidate: 60 } });
      if (!res.ok) throw new Error("Firebase REST failed");
      const data = await res.json();
      return data && typeof data === 'object' ? data : {};
    } catch (e) {
      // If the list can't be read, show everything rather than risk an empty shop.
      console.error("Failed to fetch webHidden via REST:", e);
      return {};
    }
  },

    async getLiveStock(): Promise<Record<string, number>> {
    try {
      const url = "https://abeerx-final-default-rtdb.firebaseio.com/abeerx/liveStock.json";
      const res = await fetch(url, { next: { revalidate: 60 } });
      if (!res.ok) throw new Error("Firebase REST failed");
      const data = await res.json();
      return data || {};
    } catch (e) {
      console.error("Failed to fetch liveStock via REST:", e);
      return {};
    }
  },

  // A product whose address changed (see applyMerchantSafety) is still found by its old one;
  // the product page then sends the visitor on to the new address.
  async getProductBySlug(slug: string): Promise<Product | null> {
    const products = await this.getAllProducts();
    return products.find(p => p.slug === slug) || products.find(p => p.legacySlug === slug) || null;
  },

  async getFeaturedProducts(): Promise<Product[]> {
    const products = await this.getAllProducts();
    products.sort((a, b) => {
        const pA = getPriority(a);
        const pB = getPriority(b);
        return pB - pA;
    });
    return products.slice(0, 8);
  }
};

// Google Merchant Center rules (lib/merchantSafety.ts), run on the finished product list:
// one spelling per brand, name typos fixed, no clone/dupe wording, and no designer perfume
// names on other houses' products. Prices and stock were already looked up by the original
// names and slugs, so changing them here can't break that.
function applyMerchantSafety(products: Product[]) {
  for (const p of products) p.brand = normalizeBrand(p.brand);
  unifyBrandSpellings(products);

  const taken = new Set(products.map((p) => p.slug));
  for (const p of products) {
    p.name = fixNameTypos(p.name);
    p.description = cleanDescription(p.description, p.brand);
    const foreign = foreignDesignerNames(p.name, p.brand);
    if (foreign.length === 0) continue;
    // Keep it off Google Shopping and the Meta catalog either way.
    p.keepOutOfFeeds = true;
    // An inspired-by house sells it under its own name: drop the designer's name from the
    // title and the address. Any other house: the brand in the POS is probably wrong, so
    // leave the name alone for the owner to fix.
    if (!isInspiredByHouse(p.brand)) continue;
    const name = nameWithoutDesignerNames(p.name, p.brand, foreign);
    if (!name || name === p.name) continue;
    p.name = name;
    p.seoTitle = undefined;
    p.description = '';
    p.descriptionAr = '';
    const brandFirst = name.toLowerCase().startsWith(p.brand.toLowerCase()) ? name : `${p.brand} ${name}`;
    let slug = slugify(brandFirst).replace(/^-+|-+$/g, '');
    if (taken.has(slug)) slug = `${slug}-${slugify(p.sku || p.id)}`.replace(/-+$/g, '');
    taken.add(slug);
    p.legacySlug = p.slug;
    p.slug = slug;
  }
}

// ============================================================================
// MOCK DATA ADAPTER (Used while waiting for actual Firebase credentials/schema)
// ============================================================================
function getMockProducts(): Product[] {
  return [
    {
      id: "mock-1",
      sku: "ABX-001",
      name: "Oud Royal",
      brand: "Faiz Perfumes",
      categoryId: "cat-1",
      gender: "Unisex",
      shortDescription: "A rich, majestic blend of pure Cambodian Oud and Taif Rose.",
      description: "Oud Royal is the crown jewel of our 25-year legacy. Crafted for the discerning perfume connoisseur in Kuwait, it balances the deep, smoky intensity of aged agarwood with the delicate sweetness of Taif Rose.",
      price: 45.00,
      currency: "KWD",
      totalStock: 50,
      isAvailable: true,
      images: ["/placeholder.jpg"], // We will add real images later
      variants: [
        { sku: "ABX-001-50", size: "50ml", price: 45.00, stock: 20, isAvailable: true },
        { sku: "ABX-001-100", size: "100ml", price: 75.00, stock: 30, isAvailable: true }
      ],
      fragranceFamily: "Oriental",
      topNotes: "Saffron, Pink Pepper",
      heartNotes: "Taif Rose, Jasmine",
      baseNotes: "Cambodian Oud, Amber, Musk",
      concentration: "Parfum",
      tags: ["oud", "luxury", "bestseller"],
      slug: "oud-royal",
      seoTitle: "Oud Royal by Faiz Perfumes | Authentic Kuwait",
      seoDescription: "Buy original Oud Royal perfume in Kuwait. A majestic blend of Cambodian Oud.",
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "mock-2",
      sku: "ABX-002",
      name: "Midnight Blossom",
      brand: "Dior",
      categoryId: "cat-2",
      gender: "Women",
      shortDescription: "An elegant, mysterious floral fragrance.",
      description: "Midnight Blossom captures the essence of a secret garden at night.",
      price: 32.00,
      currency: "KWD",
      totalStock: 15,
      isAvailable: true,
      images: ["/placeholder.jpg"], 
      variants: [
        { sku: "ABX-002-50", size: "50ml", price: 32.00, stock: 15, isAvailable: true }
      ],
      fragranceFamily: "Floral",
      concentration: "EDP",
      tags: ["floral", "evening", "women"],
      slug: "midnight-blossom",
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
  ];
}

