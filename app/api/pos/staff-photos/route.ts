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
 *
 * Every photo sent with "add" is also kept for good under own-photos/<SKU or barcode>/, the tag for
 * "taken by us" (owner, 24 Dec 2026: later the website should show only our own photos). Nothing
 * here deletes from it. With inbox: false (the item already has a website photo) only this copy is
 * saved. `ref` is the phone's own id for the photos, so sending them twice does not make copies.
 *   own    { codes: [SKU, barcodes...] }    admin -> { photos: [{ key, url, at }] }  newest first
 *   ownUse { file, key, sku }               admin -> { files }  a copy becomes the item's main photo
 */
const INBOX = "staff-inbox/";
const OWN = "own-photos/";

const listInbox = async (id?: string) => (await listKeys(INBOX + (id ? id + "/" : ""))).map(o => o.key);
async function listKeys(prefix: string) {
  const s3 = r2Client();
  const keys: { key: string; at: number }[] = [];
  let token: string | undefined;
  do {
    const out = await s3.send(new ListObjectsV2Command({ Bucket: bucketName(), Prefix: prefix, ContinuationToken: token }));
    for (const o of out.Contents || []) if (o.Key) keys.push({ key: o.Key, at: o.LastModified ? o.LastModified.getTime() : 0 });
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
      const ref = /^[0-9a-z_]{6,60}$/.test(String(body.ref || "")) ? String(body.ref) : id;
      await Promise.all(photos.map((b: Buffer, i: number) => s3.send(new PutObjectCommand({
        Bucket: bucketName(), Key: `${OWN}${code.toLowerCase()}/${ref}_${i + 1}.jpg`, Body: b, ContentType: "image/jpeg",
        Metadata: { tag: "own", by: encodeURIComponent(user.name || ""), at: String(Date.now()) },
      }))));
      if (body.inbox === false) return NextResponse.json({ success: true, id }, { headers: POS_CORS_HEADERS });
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
      const metas = new Map<string, Record<string, unknown>>(), ids = [...byId.keys()];
      for (let i = 0; i < ids.length; i += 40) { // a stock count can leave hundreds of groups here
        await Promise.all(ids.slice(i, i + 40).map(async id => { try { metas.set(id, await readJson(`${INBOX}${id}/meta.json`)); } catch { /* group still being written */ } }));
      }
      for (const [id, files] of byId) {
        const meta = metas.get(id);
        if (!meta) continue;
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
    if (action === "own") {
      const codes = [...new Set((Array.isArray(body.codes) ? body.codes : []).map((c: unknown) => str(c, 40).toLowerCase()))].filter(c => /^[a-z0-9-]{4,40}$/.test(c as string)).slice(0, 20);
      const found = (await Promise.all(codes.map(c => listKeys(`${OWN}${c}/`)))).flat().sort((a, b) => b.at - a.at || a.key.localeCompare(b.key));
      return NextResponse.json({ success: true, photos: found.map(o => ({ key: o.key, at: o.at, url: `${R2_PUBLIC_BASE}/${o.key}` })) }, { headers: POS_CORS_HEADERS });
    }
    if (action === "ownUse") {
      const file = str(body.file, 160), key = str(body.key, 300), sku = str(body.sku, 60);
      if (!key || !sku) throw new PosError("Item name and SKU are needed");
      if (!/^own-photos\/[a-z0-9-]{4,40}\/[0-9a-z_]{6,70}\.jpg$/.test(file)) throw new PosError("bad photo");
      const out = await s3.send(new GetObjectCommand({ Bucket: bucketName(), Key: file }));
      const files = await addItemPhoto(s3, key, sku, Buffer.from(await out.Body!.transformToByteArray()), true);
      return NextResponse.json({ success: true, files: info(files) }, { headers: POS_CORS_HEADERS });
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
