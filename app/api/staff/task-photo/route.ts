import { NextResponse } from "next/server";
import crypto from "crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { bucketName, r2Client, R2_PUBLIC_BASE } from "@/lib/catalogBuilder";
import { requirePosUser } from "@/lib/posAi";

// Staff phone -> proof photo of a finished packing task ("📸 Take photo & submit" on
// /staff/tasks), from the Baker's website. Saved in R2 under task-photos/<staff uid>/ and the
// link is returned; the phone writes it into the task, and the POS Staff Tasks board shows it.

const MAX_BYTES = 3 * 1024 * 1024;

function sniffImage(buf: Uint8Array): "jpg" | "png" | "webp" | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 && buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) return "webp";
  return null;
}

export async function POST(req: Request) {
  const m = (req.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i);
  let uid = "";
  try {
    uid = (await requirePosUser(m ? m[1].trim() : "")).uid;
  } catch {
    return NextResponse.json({ error: "Log in again." }, { status: 401 });
  }
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof Blob) || file.size === 0) return NextResponse.json({ error: "No photo sent" }, { status: 400 });
    if (file.size > MAX_BYTES) return NextResponse.json({ error: "Photo too large" }, { status: 413 });
    const buf = new Uint8Array(await file.arrayBuffer());
    const ext = sniffImage(buf);
    if (!ext) return NextResponse.json({ error: "Not a JPEG, PNG or WebP photo" }, { status: 415 });
    const safeUid = uid.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 128) || "staff";
    const key = `task-photos/${safeUid}/${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
    await r2Client().send(new PutObjectCommand({
      Bucket: bucketName(),
      Key: key,
      Body: Buffer.from(buf),
      ContentType: ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg",
    }));
    return NextResponse.json({ url: `${R2_PUBLIC_BASE}/${key}` });
  } catch (err) {
    console.error("Task photo upload failed:", err);
    return NextResponse.json({ error: "Could not save the photo. Try again." }, { status: 500 });
  }
}
