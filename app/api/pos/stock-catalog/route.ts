import { NextRequest, NextResponse } from "next/server";
import { buildPhotoIndex, listProductPhotos, photoFilesFor, photoUrl, r2Client, safeFileName } from "@/lib/catalogBuilder";
import { POS_CORS_HEADERS, PosError, requirePosUser } from "@/lib/posAi";

export const maxDuration = 60;

/**
 * POST /api/pos/stock-catalog { token, have? }  (staff or admin login)
 * The small item list the stock-counting phones keep for working without internet:
 *   { version, items: [[name, sku, [barcodes], photoUrl | ""]] }   or { version, same: true }
 * Names, codes and one photo only: no stock, prices or cost, so a counter never sees what the POS expects.
 */
const DB = "https://abeerx-final-default-rtdb.firebaseio.com/abeerx";
const KEEP_MS = 20 * 60 * 1000; // itemDetails is about 5 MB, so it is not downloaded for every phone

type Row = [string, string, string[], string];
type Details = { sku?: unknown; barcodes?: unknown };
type Loaded = { at: number; version: string; items: Row[] };
let cache: Loaded | null = null;
let loading: Promise<Loaded> | null = null;

const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v) : []);
// The database key of a name with a dot was saved with "․" or an unreadable character instead.
const plain = (s: string) => s.replace(/[\u2024\uFFFD]/g, ".");

async function getJson(path: string) {
  const res = await fetch(`${DB}/${path}.json`, { cache: "no-store" });
  if (!res.ok) throw new Error(`${path} could not be read (${res.status})`);
  return res.json();
}

async function load(): Promise<Loaded> {
  const [details, names, files] = await Promise.all([
    getJson("itemDetails") as Promise<Record<string, Details> | null>,
    getJson("items"),
    listProductPhotos(r2Client()).catch((e: unknown) => { console.warn("stock-catalog photos", e); return [] as string[]; }),
  ]);
  const byPlain = new Map<string, Details>();
  for (const [k, d] of Object.entries(details || {})) byPlain.set(plain(k), d || {});
  const photos = buildPhotoIndex(files);
  const seen = new Set<string>();
  const items: Row[] = [];
  for (const raw of [...list(names), ...Object.keys(details || {})]) {
    const name = plain(String(raw || "")).trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const d = byPlain.get(name) || {};
    const sku = String(d.sku || "").trim();
    const barcodes = list(d.barcodes).map(b => String(b || "").trim()).filter(Boolean);
    const file = photoFilesFor(safeFileName(name), sku, photos)[0];
    items.push([name, sku, barcodes, file ? photoUrl(file) : ""]);
  }
  const at = Date.now();
  return { at, version: String(at), items };
}

export async function POST(req: NextRequest) {
  try {
    const body = JSON.parse((await req.text()) || "{}");
    await requirePosUser(body.token);
    if (!cache || Date.now() - cache.at > KEEP_MS) {
      loading = loading || load().finally(() => { loading = null; });
      cache = await loading;
    }
    if (body.have && body.have === cache.version) return NextResponse.json({ version: cache.version, same: true }, { headers: POS_CORS_HEADERS });
    return NextResponse.json({ version: cache.version, items: cache.items }, { headers: POS_CORS_HEADERS });
  } catch (error: unknown) {
    const status = error instanceof PosError ? error.status : 500;
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status, headers: POS_CORS_HEADERS });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: POS_CORS_HEADERS });
}
