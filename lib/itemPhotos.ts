import { CopyObjectCommand, DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { bucketName, buildPhotoIndex, listProductPhotos, photoFilesFor, photoUrl, safeFileName } from "@/lib/catalogBuilder";

/**
 * The website photos of ONE POS item on Cloudflare R2. The website finds them by file name
 * (lib/catalogBuilder.ts): "<item name>_<sku>.jpg" is the main photo, "_2", "_3" … the extra ones.
 * Used by /api/r2/item-photos (Item Catalog photo box) and /api/pos/staff-photos (photos by barcode).
 */
export type PhotoInfo = { file: string; url: string };

export const MAX_UPLOAD_BYTES = 3_000_000;

export async function itemFiles(s3: S3Client, key: string, sku: string): Promise<string[]> {
  const idx = buildPhotoIndex(await listProductPhotos(s3));
  return photoFilesFor(safeFileName(key), sku, idx);
}

export const info = (files: string[]): PhotoInfo[] => files.map(file => ({ file, url: photoUrl(file) }));

const extOf = (f: string) => (f.match(/\.(png|jpe?g|webp)$/i)?.[0] || ".jpg").toLowerCase();
const nameFor = (base: string, i: number, ext: string) => `${i === 0 ? base : `${base}_${i + 1}`}${ext}`;

export async function copy(s3: S3Client, from: string, to: string) {
  await s3.send(new CopyObjectCommand({
    Bucket: bucketName(),
    CopySource: `${bucketName()}/products/${encodeURIComponent(from)}`,
    Key: `products/${to}`,
  }));
}
export async function remove(s3: S3Client, file: string) {
  await s3.send(new DeleteObjectCommand({ Bucket: bucketName(), Key: `products/${file}` }));
}

// Renames `files` (in this order) to base, base_2, base_3 … Goes through temporary names
// first, so a file never overwrites another one that still has to move.
export async function renameInOrder(s3: S3Client, files: string[], base: string): Promise<string[]> {
  const targets = files.map((f, i) => nameFor(base, i, extOf(f)));
  if (files.every((f, i) => f === targets[i])) return targets;
  const stamp = Date.now().toString(36);
  const temps = files.map((f, i) => `tmp_${stamp}_${i}${extOf(f)}`);
  for (let i = 0; i < files.length; i++) await copy(s3, files[i], temps[i]);
  for (const f of files) await remove(s3, f);
  for (let i = 0; i < temps.length; i++) await copy(s3, temps[i], targets[i]);
  for (const t of temps) await remove(s3, t);
  return targets;
}


export const itemBase = (key: string, sku: string) => `${safeFileName(key)}_${sku.toLowerCase()}`;

/** Adds one JPEG to an item's photos (main = it becomes the first photo). Returns the item's files in order. */
export async function addItemPhoto(s3: S3Client, key: string, sku: string, bytes: Buffer, main: boolean): Promise<string[]> {
  if (!bytes.length) throw new Error("No photo received");
  if (bytes.length > MAX_UPLOAD_BYTES) throw new Error("Photo is too big (over 3 MB)");
  const base = itemBase(key, sku);
  const files = await itemFiles(s3, key, sku);
  const taken = new Set(files.map(f => f.toLowerCase()));
  let i = 0;
  while (taken.has(nameFor(base, i, ".jpg")) && i < 50) i++;
  const fresh = nameFor(base, i, ".jpg");
  await s3.send(new PutObjectCommand({ Bucket: bucketName(), Key: `products/${fresh}`, Body: bytes, ContentType: "image/jpeg" }));
  return renameInOrder(s3, main ? [fresh, ...files] : [...files, fresh], base);
}
