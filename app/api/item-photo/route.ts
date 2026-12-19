import { NextResponse } from "next/server";
import { ProductService } from "@/services/ProductService";

// GET /api/item-photo?key=<POS item name>&sku=<barcode> -> { url } : the item's first website
// photo, for the staff packing list (/staff/tasks). Only public catalog photos.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const key = (q.get("key") || "").trim().toLowerCase();
  const sku = (q.get("sku") || "").trim().toLowerCase();
  if (!key && !sku) return NextResponse.json({ url: "" });
  const products = await ProductService.getAllProducts();
  for (const p of products) {
    for (const v of p.variants || []) {
      const hit = (key && (String(v.key || "").toLowerCase() === key)) || (sku && [v.sku, v.barcode].some((x) => String(x || "").toLowerCase() === sku));
      if (hit) return NextResponse.json({ url: v.imageUrl || p.images[0] || "" }, { headers: { "Cache-Control": "public, max-age=3600" } });
    }
    if ((key && (p.id.toLowerCase() === key || p.name.toLowerCase() === key)) || (sku && p.sku.toLowerCase() === sku)) {
      return NextResponse.json({ url: p.images[0] || "" }, { headers: { "Cache-Control": "public, max-age=3600" } });
    }
  }
  return NextResponse.json({ url: "" }, { headers: { "Cache-Control": "public, max-age=600" } });
}
