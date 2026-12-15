import { S3Client, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import {
  cleanText, displayName, normalizeStoredSize, resolveConcentration, resolveGender, SIZE_AT_END,
} from "./productData";

/**
 * Builds the website catalog straight from the POS database (abeerx-final) and
 * publishes it to Cloudflare R2 as catalog.json — all on the server, so nothing has
 * to be run or uploaded from the shop computer.
 *
 * Called by /api/catalog/rebuild, which admin.html triggers automatically after any
 * product change (add / edit / delete / Excel import / Google Sheets sync).
 *
 * Photos are matched against the REAL list of files in the R2 bucket, so the catalog
 * can never point at a photo that doesn't exist.
 */

const FIREBASE_BASE = "https://abeerx-final-default-rtdb.firebaseio.com/abeerx";
export const R2_PUBLIC_BASE = "https://pub-209a4e728df44d029c946408e718e9c8.r2.dev";
// Verified 2026-09-30: this is the account ID that actually exists. (The one in the old
// .env.local, 2604e12e7f799e4e440edaeba8db3d20, does not — it fails the TLS handshake.)
const R2_ACCOUNT_ID = "2604e12a7f799efe440edaaba8db3d20";
export const MAX_IMAGES_PER_PRODUCT = 5;

export function r2Client() {
  const accessKeyId = process.env.CLOUDFLARE_ACCESS_KEY_ID;
  const secretAccessKey = process.env.CLOUDFLARE_SECRET_ACCESS_KEY;
  if (!accessKeyId || !secretAccessKey) {
    throw new Error("CLOUDFLARE_ACCESS_KEY_ID / CLOUDFLARE_SECRET_ACCESS_KEY are not set in Vercel environment variables.");
  }
  return new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
  });
}

export const bucketName = () => process.env.CLOUDFLARE_BUCKET_NAME || "abeerx";

async function fetchFirebase(node: string): Promise<Record<string, any>> {
  const res = await fetch(`${FIREBASE_BASE}/${node}.json`, { cache: "no-store" });
  const text = await res.text();
  if (!res.ok) throw new Error(`Firebase ${node}: HTTP ${res.status} ${text.slice(0, 200)}`);
  const data = JSON.parse(text);
  if (data && typeof data === "object" && "error" in data && typeof data.error === "string") {
    throw new Error(`Firebase ${node}: ${data.error}`);
  }
  return data || {};
}

export async function listProductPhotos(s3: S3Client): Promise<string[]> {
  const files: string[] = [];
  let token: string | undefined = undefined;
  do {
    const out: any = await s3.send(new ListObjectsV2Command({
      Bucket: bucketName(), Prefix: "products/", ContinuationToken: token,
    }));
    for (const obj of out.Contents || []) {
      const name = String(obj.Key || "").slice("products/".length);
      if (/\.(png|jpe?g|webp)$/i.test(name)) files.push(name);
    }
    token = out.IsTruncated ? out.NextContinuationToken : undefined;
  } while (token);
  return files;
}

// ---- photo index -----------------------------------------------------------------
const IMG_SUFFIX = /_(\d{1,2})\.(png|jpe?g|webp)$/i;          // "_2.png" = extra photo #2
const IMG_EXT = /\.(png|jpe?g|webp)$/i;

export type PhotoIndex = {
  byBase: Map<string, string[]>;     // "name_sku" -> [name_sku.png, name_sku_2.png]
  byBarcode: Map<string, string[]>;  // "8411061865583" -> files
  byName: Map<string, string[]>;     // "212_men_sexy_edt_100_ml" -> files saved with a barcode
};

// An old bulk upload stored every photo a second time with the folder name glued on the
// front ("perfume_images_<name>.png") — byte-identical copies. Skip a prefixed copy
// whenever the normal file exists, so the same photo never shows twice.
const FOLDER_PREFIX = /^perfume_images_/i;

function withoutDuplicateCopies(files: string[]): string[] {
  const names = new Set(files.map(f => f.toLowerCase()));
  return files.filter(f => {
    const lower = f.toLowerCase();
    return !(FOLDER_PREFIX.test(lower) && names.has(lower.replace(FOLDER_PREFIX, "")));
  });
}

export function buildPhotoIndex(allFiles: string[]): PhotoIndex {
  const idx: PhotoIndex = { byBase: new Map(), byBarcode: new Map(), byName: new Map() };
  const add = (m: Map<string, string[]>, k: string, f: string) => {
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(f);
  };
  for (const f of withoutDuplicateCopies(allFiles)) {
    // index a leftover prefixed-only photo under its normal name
    const lower = f.toLowerCase().replace(FOLDER_PREFIX, "");
    add(idx.byBase, lower.replace(IMG_SUFFIX, "").replace(IMG_EXT, ""), f);
    const m = lower.match(/^(.+)_(\d{8,14})(?:_(\d{1,2}))?\.(png|jpe?g|webp)$/);
    if (m) {
      add(idx.byBarcode, m[2], f);
      add(idx.byName, m[1], f);
    }
  }
  return idx;
}

const photoOrder = (f: string) => {
  const m = f.match(IMG_SUFFIX);
  return m ? parseInt(m[1], 10) : 1;
};

// The R2 file names (under products/) that belong to one POS item, main photo first.
export function photoFilesFor(safeName: string, sku: string, idx: PhotoIndex): string[] {
  const skuLower = sku.toLowerCase();
  const found = new Set<string>(idx.byBase.get(`${safeName}_${skuLower}`) || []);
  const isBarcode = /^\d{8,14}$/.test(skuLower);
  if (isBarcode) (idx.byBarcode.get(skuLower) || []).forEach(f => found.add(f));
  else (idx.byName.get(safeName) || []).forEach(f => found.add(f)); // made-up SKU: match by name
  return [...found].sort((a, b) => photoOrder(a) - photoOrder(b) || a.localeCompare(b));
}

function photosFor(safeName: string, sku: string, idx: PhotoIndex): string[] {
  return photoFilesFor(safeName, sku, idx)
    .slice(0, MAX_IMAGES_PER_PRODUCT)
    .map(f => photoUrl(f));
}

export const photoUrl = (file: string) => `${R2_PUBLIC_BASE}/products/${encodeURIComponent(file)}`;

// ---- catalog --------------------------------------------------------------------
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
export const safeFileName = (s: string) =>
  s.replace(/[^a-zA-Z0-9]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "").toLowerCase();

// POS names mark testers in many ways: TESTER, TST, TSTR, TEST, PROBADOR, DEMONSTRATION,
// "(T)" or just a lone "T" at the end ("... 100 ML T").
export function looksLikeTester(name: string): boolean {
  return (
    /\b(tester|testers|tstr|tst|testr|test|probador|demonstar?tion|demo)\b/i.test(name) ||
    /\(\s*t\s*\)/i.test(name) ||
    /\s+T\.?\s*$/.test(name)
  );
}

export function rateValue(entry: unknown): number {
  if (entry === null || entry === undefined || entry === "") return 0;
  if (typeof entry === "object") return parseFloat((entry as any).rate) || 0;
  return parseFloat(String(entry)) || 0;
}

export function buildCatalog(
  itemDetails: Record<string, any>,
  itemRates: Record<string, any>,
  photoFiles: string[],
  webHidden: Record<string, any> = {},
) {
  const idx = buildPhotoIndex(photoFiles);
  const rows: any[] = [];

  for (const [key, item] of Object.entries(itemDetails)) {
    if (!item || typeof item !== "object") continue;
    if (webHidden[key]) continue; // switched off for the website in the POS Item Catalog
    const sku = String(item.sku || key);

    let basePrice = 0;
    let isDiscounted = false;
    const rateEntry = itemRates[key];
    if (rateEntry && typeof rateEntry === "object") isDiscounted = !!rateEntry.isDiscounted;
    basePrice = rateValue(rateEntry) || rateValue(item.price);

    let price = basePrice;
    let salePrice: number | undefined = undefined;
    let discountPercentage = 0;
    if (isDiscounted && basePrice > 0) {
      price = basePrice * 1.25;
      salePrice = basePrice;
      discountPercentage = 20;
    }

    const isTester = !!item.tester || looksLikeTester(key);
    const name = displayName(key);
    const concentration = resolveConcentration(name, item.concentration);
    const mainAccord = cleanText(item.mainAccord);
    const topNotes = cleanText(item.topNotes);
    const heartNotes = cleanText(item.heartNotes);
    const baseNotes = cleanText(item.baseNotes);
    // Imports filled an empty scent family with "Floral". When the item has no research at
    // all (no accord, no notes) that "Floral" is a guess, so don't show it.
    let scentFamily = cleanText(item.scentFamily);
    if (scentFamily === "Floral" && !mainAccord && !topNotes && !heartNotes && !baseNotes) scentFamily = "";
    const occasion = cleanText(item.occasion);
    const origin = cleanText(item.origin);
    const storedSize = normalizeStoredSize(item.size);

    rows.push({
      key, name, sku, isTester, price, salePrice, discountPercentage, storedSize,
      images: photosFor(safeFileName(key), sku, idx),
      product: {
        id: key,
        sku,
        name,
        brand: cleanText(item.brand) || "ABEERX",
        categoryId: cleanText(item.category) || scentFamily || "Uncategorized",
        gender: resolveGender(name, item.gender),
        shortDescription: concentration,
        description: cleanText(item.description),
        descriptionAr: cleanText(item.descriptionAr),
        price, salePrice, discountPercentage,
        currency: "KWD",
        totalStock: 0,
        isAvailable: true,
        fragranceFamily: scentFamily,
        topNotes,
        heartNotes,
        baseNotes,
        mainAccord,
        occasion,
        origin,
        size: storedSize,
        concentration,
        tags: [concentration, storedSize, occasion, mainAccord, origin].filter(Boolean),
        isFeatured: true,
        isBestSeller: false,
        isNewArrival: false,
      },
    });
  }

  // Group rows that only differ by size / tester into one product with variants.
  const grouped = new Map<string, any>();
  const now = new Date().toISOString();
  for (const r of rows) {
    let baseName = r.name;
    if (r.isTester) {
      baseName = baseName
        .replace(/\s*[-(]*\s*\b(tester|testers|tstr|tst|testr|test)\b\s*[-)]*\s*$/i, "")
        .replace(/\s*\(\s*t\s*\)\s*$/i, "")
        .replace(/\s+T\.?\s*$/, "");
    }
    baseName = baseName.trim();
    // Size from the end of the POS name; otherwise the researched size. Never invent one:
    // an unknown size used to become "100ml", which showed wrong sizes on the site.
    let size = r.storedSize;
    const sizeMatch = baseName.match(SIZE_AT_END);
    if (sizeMatch) {
      baseName = baseName.substring(0, sizeMatch.index).trim();
      size = sizeMatch[1] + sizeMatch[2].toLowerCase();
    }
    const slug = slugify(baseName);
    // `key` = the item's exact name in the POS. The website uses it to look up the live
    // price and stock of each size/tester individually.
    const variant = {
      sku: r.sku, key: r.key, size, price: r.price, salePrice: r.salePrice,
      stock: 0, isAvailable: true, isTester: r.isTester,
    };

    const existing = grouped.get(slug);
    if (!existing) {
      grouped.set(slug, {
        ...r.product,
        name: baseName,
        slug,
        images: r.images,
        variants: [variant],
        testerAvailable: r.isTester ? "Yes" : "",
        _photosFromTester: r.isTester && r.images.length > 0,
        createdAt: now,
        updatedAt: now,
      });
      continue;
    }

    if (r.isTester) existing.testerAvailable = "Yes";
    if (!r.isTester) {
      if (r.product.description) existing.description = r.product.description;
      if (r.product.descriptionAr) existing.descriptionAr = r.product.descriptionAr;
    }
    if (r.images.length > 0) {
      const merged = (!r.isTester && existing._photosFromTester)
        ? [...r.images, ...existing.images]
        : [...existing.images, ...r.images];
      existing.images = [...new Set(merged)].slice(0, MAX_IMAGES_PER_PRODUCT);
      if (!r.isTester) existing._photosFromTester = false;
    }

    // Two POS items can be the same size of the same perfume (e.g. "X 100 ML" and a
    // re-coded "X 100 ML."). Keep both here: which one to show depends on live stock, so
    // ProductService picks the one that is actually on the shelf.
    existing.variants.push(variant);

    existing.variants.sort((a: any, b: any) =>
      ((parseFloat(a.size) || 0) - (parseFloat(b.size) || 0)) || ((a.isTester ? 1 : 0) - (b.isTester ? 1 : 0)));
  }

  const catalog = [...grouped.values()];
  for (const p of catalog) delete p._photosFromTester;
  return catalog;
}

export async function rebuildAndPublishCatalog() {
  const started = Date.now();
  const s3 = r2Client();
  const [itemDetails, itemRates, photoFiles, webHidden] = await Promise.all([
    fetchFirebase("itemDetails"),
    fetchFirebase("itemRates"),
    listProductPhotos(s3),
    // Optional: if it can't be read, nothing is hidden (never an empty shop because of it).
    fetchFirebase("settings/webHidden").catch((): Record<string, any> => ({})),
  ]);

  const itemCount = Object.keys(itemDetails).length;
  if (itemCount === 0) throw new Error("Firebase returned 0 items — refusing to publish an empty catalog.");
  if (photoFiles.length === 0) throw new Error("R2 photo listing came back empty — refusing to publish a catalog with no photos.");

  const catalog = buildCatalog(itemDetails, itemRates, photoFiles, webHidden);
  if (catalog.length === 0) throw new Error("Built 0 products — refusing to publish.");

  await s3.send(new PutObjectCommand({
    Bucket: bucketName(),
    Key: "catalog.json",
    Body: JSON.stringify(catalog),
    ContentType: "application/json",
    CacheControl: "public, max-age=30",
  }));

  return {
    items: itemCount,
    hiddenFromWebsite: Object.keys(webHidden).filter(k => webHidden[k]).length,
    products: catalog.length,
    productsWithPhotos: catalog.filter(p => p.images.length > 0).length,
    photoFilesOnR2: photoFiles.length,
    seconds: Math.round((Date.now() - started) / 100) / 10,
  };
}
