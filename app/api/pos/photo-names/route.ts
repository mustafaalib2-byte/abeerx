import { NextRequest, NextResponse } from "next/server";
import { aiJson, AiPart, PERFUME_FIELDS_SPEC, POS_CORS_HEADERS, PosError, requirePosAdmin, str } from "@/lib/posAi";

export const maxDuration = 120;

/**
 * POST /api/pos/photo-names (text/plain JSON body)
 * { token, items: [{ photos: [dataUrl, ...up to 3], hint }], examples: [item names], categories, takenNames }
 * -> { items: [{ name, labelText, check, ...perfume fields, en, ar, category, subCategory }], model }
 * "📸 New items from photos": ChatGPT reads the box / bottle photos and suggests the item.
 */
export async function POST(req: NextRequest) {
  try {
    const body = JSON.parse(await req.text());
    await requirePosAdmin(body.token);
    const item = Array.isArray(body.items) ? body.items[0] : null;
    const photos: string[] = (item && Array.isArray(item.photos) ? item.photos : [])
      .filter((p: unknown) => typeof p === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(p)).slice(0, 3);
    if (!photos.length) throw new PosError("no photo received");
    const examples = (Array.isArray(body.examples) ? body.examples : []).slice(0, 300).map((n: unknown) => str(n, 120));
    const taken = (Array.isArray(body.takenNames) ? body.takenNames : []).slice(0, 100).map((n: unknown) => str(n, 120));
    const categories = body.categories && typeof body.categories === "object" ? body.categories : null;

    const system = `You identify perfume products from photos for ABEERX, a perfume shop in Kuwait.
Read the text on the box / bottle carefully (brand, perfume name, concentration, ml, "tester").
Answer with JSON only: {"items": [ one object ]} with:
- "name": the item name in the shop's style: CAPITALS, BRAND + PERFUME NAME + CONCENTRATION + SIZE (+ TESTER), e.g. "CHRISTIAN DIOR SAUVAGE EDP 100 ML"
- "labelText": the main words you can read on the label
- "check": anything the shop should check (unreadable size, two possible perfumes…), "" if sure
${PERFUME_FIELDS_SPEC}`;
    const parts: AiPart[] = [
      { type: "text", text: [
        str(item.hint, 300) ? `Shop's hint: ${str(item.hint, 300)}` : "",
        examples.length ? `Examples of the shop's item names: ${examples.join(" | ")}` : "",
        taken.length ? `These names are already used by other photos in this batch, give a different one only if it is a different product: ${taken.join(" | ")}` : "",
        categories ? `Shop categories (category: sub categories): ${JSON.stringify(categories)}` : "",
      ].filter(Boolean).join("\n\n") || "Identify this product." },
      ...photos.map(url => ({ type: "image_url" as const, image_url: { url, detail: "high" as const } })),
    ];
    const { data, model } = await aiJson(system, parts, 4000);
    const out = (data as { items?: unknown[] })?.items;
    if (!Array.isArray(out) || !out.length) throw new PosError("the AI gave no name", 502);
    return NextResponse.json({ items: [out[0]], model }, { headers: POS_CORS_HEADERS });
  } catch (error: unknown) {
    const status = error instanceof PosError ? error.status : 500;
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status, headers: POS_CORS_HEADERS });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: POS_CORS_HEADERS });
}
