import { NextRequest, NextResponse } from "next/server";
import { DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { bucketName, r2Client, R2_PUBLIC_BASE } from "@/lib/catalogBuilder";
import { addItemPhoto, info, MAX_UPLOAD_BYTES } from "@/lib/itemPhotos";
import { POS_CORS_HEADERS, PosError, requirePosAdmin, requirePosUser, str } from "@/lib/posAi";

export const maxDuration = 60;

/**
 * POST /api/pos/staff-photos (text/plain JSON body with the Firebase ID token)
 * "Photos by barcode": staff photograph a product (1-6 photos) and then its barcode; the phone page
 * (public/staff-photos.html) reads the barcode and sends the group here. Groups wait in the R2
 * folder staff-inbox/<id>/ until Admin checks them in the POS and puts them on the item.
 *
 *   add   { code, photos: [base64 jpeg] }   staff or admin -> { id }
 *   list                                    admin -> { groups: [{ id, code, by, at, photos: [url] }] }
 *   take  { id, key, sku, main? }           admin -> { files }  the photos join the item's website photos
 *   photos { id }                           admin -> { photos: [base64 jpeg] }
 *   delete { id }                           admin -> {}
 */
const INBOX = "staff-inbox/";

async function listInbox(id?: string) {
  const s3 = r2Client();
  const keys: string[] = [];
  let token: string | undefined;
  do {
    const out = await s3.send(new ListObjectsV2Command({ Bucket: bucketName(), Prefix: INBOX + (id ? id + "/" : ""), ContinuationToken: token }));
    for (const o of out.Contents || []) if (o.Key) keys.push(o.Key);
    token = out.IsTruncated ? out.NextContinuationToken : undefined;
  } while (token);
  return keys;
}
async function readJson(key: string) {
  const out = await r2Client().send(new GetObjectCommand({ Bucket: bucketName(), Key: key }));
  return JSON.parse(await out.Body!.transformToString());
}
const safeId = (v: unknown) => { const s = String(v || ""); if (!/^[0-9a-z_]{6,40}$/.test(s)) throw new PosError("bad group id"); return s; };

export async function POST(req: NextRequest) {
  try {
    const body = JSON.parse(await req.text());
    const action = String(body.action || "");
    const s3 = r2Client();

    if (action === "add") {
      const user = await requirePosUser(body.token);
      const code = str(body.code, 40).replace(/\s+/g, "");
      if (!/^[A-Za-z0-9-]{4,40}$/.test(code)) throw new PosError("No barcode: take the barcode photo again");
      const photos = (Array.isArray(body.photos) ? body.photos : []).slice(0, 8).map((p: unknown) => Buffer.from(String(p || "").replace(/^data:[^,]*,/, ""), "base64"));
      if (!photos.length) throw new PosError("No product photos: take 1 to 6 photos of the product first");
      if (photos.some((b: Buffer) => !b.length || b.length > MAX_UPLOAD_BYTES)) throw new PosError("A photo is empty or too big");
      const id = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      for (let i = 0; i < photos.length; i++) {
        await s3.send(new PutObjectCommand({ Bucket: bucketName(), Key: `${INBOX}${id}/${i + 1}.jpg`, Body: photos[i], ContentType: "image/jpeg" }));
      }
      await s3.send(new PutObjectCommand({
        Bucket: bucketName(), Key: `${INBOX}${id}/meta.json`, ContentType: "application/json",
        Body: JSON.stringify({ code, by: user.name, at: Date.now(), n: photos.length }),
      }));
      return NextResponse.json({ success: true, id }, { headers: POS_CORS_HEADERS });
    }

    await requirePosAdmin(body.token);
    if (action === "list") {
      const keys = await listInbox();
      const byId = new Map<string, string[]>();
      for (const k of keys) {
        const [id, file] = k.slice(INBOX.length).split("/");
        if (!id || !file) continue;
        if (!byId.has(id)) byId.set(id, []);
        byId.get(id)!.push(file);
      }
      const groups = [];
      for (const [id, files] of byId) {
        let meta: Record<string, unknown> = {};
        try { meta = await readJson(`${INBOX}${id}/meta.json`); } catch { /* group still being written */ continue; }
        const pics = files.filter(f => /\.jpg$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b));
        groups.push({ id, code: meta.code, by: meta.by, at: meta.at, photos: pics.map(f => `${R2_PUBLIC_BASE}/${INBOX}${id}/${f}`) });
      }
      groups.sort((a, b) => Number(a.at) - Number(b.at));
      return NextResponse.json({ success: true, groups }, { headers: POS_CORS_HEADERS });
    }
    if (action === "take") {
      const id = safeId(body.id), key = str(body.key, 300), sku = str(body.sku, 60);
      if (!key || !sku) throw new PosError("Item name and SKU are needed");
      const keys = (await listInbox(id)).filter(k => /\.jpg$/.test(k)).sort((a, b) => parseInt(a.split("/").pop()!) - parseInt(b.split("/").pop()!));
      if (!keys.length) throw new PosError("These photos are no longer in the inbox");
      let files: string[] = [];
      for (let i = 0; i < keys.length; i++) {
        const out = await s3.send(new GetObjectCommand({ Bucket: bucketName(), Key: keys[i] }));
        const bytes = Buffer.from(await out.Body!.transformToByteArray());
        files = await addItemPhoto(s3, key, sku, bytes, !!body.main && i === 0);
      }
      for (const k of await listInbox(id)) await s3.send(new DeleteObjectCommand({ Bucket: bucketName(), Key: k }));
      return NextResponse.json({ success: true, files: info(files) }, { headers: POS_CORS_HEADERS });
    }
    if (action === "photos") { // the group's photos as base64, so the POS can clean / name them with AI
      const id = safeId(body.id);
      const keys = (await listInbox(id)).filter(k => /\.jpg$/.test(k)).sort((a, b) => parseInt(a.split("/").pop()!) - parseInt(b.split("/").pop()!));
      const photos: string[] = [];
      for (const k of keys) {
        const out = await s3.send(new GetObjectCommand({ Bucket: bucketName(), Key: k }));
        photos.push(Buffer.from(await out.Body!.transformToByteArray()).toString("base64"));
      }
      return NextResponse.json({ success: true, photos }, { headers: POS_CORS_HEADERS });
    }
    if (action === "delete") {
      const id = safeId(body.id);
      for (const k of await listInbox(id)) await s3.send(new DeleteObjectCommand({ Bucket: bucketName(), Key: k }));
      return NextResponse.json({ success: true }, { headers: POS_CORS_HEADERS });
    }
    throw new PosError(`Unknown action "${action}"`);
  } catch (error: unknown) {
    const status = error instanceof PosError ? error.status : 500;
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status, headers: POS_CORS_HEADERS });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: POS_CORS_HEADERS });
}
