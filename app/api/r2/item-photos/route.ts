import { NextRequest, NextResponse } from "next/server";
import { CopyObjectCommand, DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { isAuthorizedAdminRequest, CORS_HEADERS } from "@/lib/adminAuth";
import {
  bucketName, buildPhotoIndex, listProductPhotos, photoFilesFor, photoUrl, r2Client, safeFileName,
} from "@/lib/catalogBuilder";

export const maxDuration = 60;

/**
 * POST /api/r2/item-photos — the photos of ONE POS item, for the admin Item Catalog.
 *
 * The website finds an item's photos by their file names on R2 (lib/catalogBuilder.ts:
 * "<item name>_<sku>.jpg" is the main photo, "_2", "_3" … the extra ones), so this route
 * keeps that naming: an upload gets the next free number, and "order" renames the files so
 * the chosen photo is "<name>_<sku>" (main) and the rest follow in order.
 *
 * Body: { action, key, sku, ... }
 *   list                              -> { files }
 *   upload  { data (base64), main }   -> { files }   main: true = new photo becomes the main one
 *   delete  { file }                  -> { files }
 *   order   { files, newKey?, newSku? } -> { files }  also used to move photos after a rename / SKU change
 */

type PhotoInfo = { file: string; url: string };

const MAX_UPLOAD_BYTES = 3_000_000;

async function itemFiles(s3: S3Client, key: string, sku: string): Promise<string[]> {
  const idx = buildPhotoIndex(await listProductPhotos(s3));
  return photoFilesFor(safeFileName(key), sku, idx);
}

const info = (files: string[]): PhotoInfo[] => files.map(file => ({ file, url: photoUrl(file) }));

const extOf = (f: string) => (f.match(/\.(png|jpe?g|webp)$/i)?.[0] || ".jpg").toLowerCase();
const nameFor = (base: string, i: number, ext: string) => `${i === 0 ? base : `${base}_${i + 1}`}${ext}`;

async function copy(s3: S3Client, from: string, to: string) {
  await s3.send(new CopyObjectCommand({
    Bucket: bucketName(),
    CopySource: `${bucketName()}/products/${encodeURIComponent(from)}`,
    Key: `products/${to}`,
  }));
}
async function remove(s3: S3Client, file: string) {
  await s3.send(new DeleteObjectCommand({ Bucket: bucketName(), Key: `products/${file}` }));
}

// Renames `files` (in this order) to base, base_2, base_3 … Goes through temporary names
// first, so a file never overwrites another one that still has to move.
async function renameInOrder(s3: S3Client, files: string[], base: string): Promise<string[]> {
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

export async function POST(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: CORS_HEADERS });
  }
  try {
    const body = await req.json();
    const action = String(body.action || "list");
    const key = String(body.key || "").trim();
    const sku = String(body.sku || "").trim();
    if (!key || !sku) {
      return NextResponse.json({ error: "Item name and SKU are needed" }, { status: 400, headers: CORS_HEADERS });
    }
    const s3 = r2Client();
    const base = `${safeFileName(key)}_${sku.toLowerCase()}`;
    let files = await itemFiles(s3, key, sku);

    if (action === "upload") {
      const data = String(body.data || "").replace(/^data:[^,]*,/, "");
      const bytes = Buffer.from(data, "base64");
      if (!bytes.length) throw new Error("No photo received");
      if (bytes.length > MAX_UPLOAD_BYTES) throw new Error("Photo is too big (over 3 MB)");
      const taken = new Set(files.map(f => f.toLowerCase()));
      let i = 0;
      while (taken.has(nameFor(base, i, ".jpg")) && i < 50) i++;
      const fresh = nameFor(base, i, ".jpg");
      await s3.send(new PutObjectCommand({
        Bucket: bucketName(), Key: `products/${fresh}`, Body: bytes, ContentType: "image/jpeg",
      }));
      const ordered = body.main ? [fresh, ...files] : [...files, fresh];
      files = await renameInOrder(s3, ordered, base);
    } else if (action === "delete") {
      const file = String(body.file || "");
      if (!files.includes(file)) throw new Error("That photo is not one of this item's photos");
      await remove(s3, file);
      files = await renameInOrder(s3, files.filter(f => f !== file), base);
    } else if (action === "order") {
      const wanted: string[] = Array.isArray(body.files) ? body.files.map(String) : files;
      const known = new Set(files);
      if (wanted.some(f => !known.has(f))) throw new Error("The photo list changed. Reload the photos and try again.");
      const ordered = [...wanted, ...files.filter(f => !wanted.includes(f))];
      const newKey = String(body.newKey || key).trim();
      const newSku = String(body.newSku || sku).trim();
      files = await renameInOrder(s3, ordered, `${safeFileName(newKey)}_${newSku.toLowerCase()}`);
    } else if (action !== "list") {
      throw new Error(`Unknown action "${action}"`);
    }

    return NextResponse.json({ success: true, files: info(files) }, { headers: CORS_HEADERS });
  } catch (error: unknown) {
    console.error("Item photos error:", error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ success: false, error: message }, { status: 500, headers: CORS_HEADERS });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}
