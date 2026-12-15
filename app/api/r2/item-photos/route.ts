import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedAdminRequest, CORS_HEADERS } from "@/lib/adminAuth";
import { r2Client } from "@/lib/catalogBuilder";
import { addItemPhoto, info, itemBase, itemFiles, remove, renameInOrder } from "@/lib/itemPhotos";

export const maxDuration = 60;

/**
 * POST /api/r2/item-photos — the photos of ONE POS item, for the admin Item Catalog.
 * Naming rules: lib/itemPhotos.ts.
 *
 * Body: { action, key, sku, ... }
 *   list                              -> { files }
 *   upload  { data (base64), main }   -> { files }   main: true = new photo becomes the main one
 *   delete  { file }                  -> { files }
 *   order   { files, newKey?, newSku? } -> { files }  also used to move photos after a rename / SKU change
 */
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
    const base = itemBase(key, sku);
    let files = await itemFiles(s3, key, sku);

    if (action === "upload") {
      const data = String(body.data || "").replace(/^data:[^,]*,/, "");
      files = await addItemPhoto(s3, key, sku, Buffer.from(data, "base64"), !!body.main);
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
      files = await renameInOrder(s3, ordered, itemBase(newKey, newSku));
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
