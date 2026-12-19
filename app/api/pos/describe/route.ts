import { NextRequest, NextResponse } from "next/server";
import { aiJson, PERFUME_FIELDS_SPEC, POS_CORS_HEADERS, PosError, requirePosAdmin, str } from "@/lib/posAi";

export const maxDuration = 60;

/**
 * POST /api/pos/describe (text/plain JSON body, so the POS file needs no CORS preflight)
 * { token, items: [{ name, brand?, gender?, concentration?, size?, tester?, category?, subCategory?, ... }],
 *   categories?: { Category: [sub, ...] }, examples?: [{ name, en, ar }] }
 * -> { items: [{ en, ar, brand, gender, concentration, size, scentFamily, mainAccord, topNotes,
 *                heartNotes, baseNotes, occasion, origin, category, subCategory }], model }
 * Used by Item Catalog "✨ Write with AI" and Supplier bill → items "Write descriptions".
 */
export async function POST(req: NextRequest) {
  try {
    const body = JSON.parse(await req.text());
    await requirePosAdmin(body.token);
    const items = (Array.isArray(body.items) ? body.items : []).slice(0, 4);
    if (!items.length) throw new PosError("no items");
    const categories = body.categories && typeof body.categories === "object" ? body.categories : null;
    const examples = (Array.isArray(body.examples) ? body.examples : []).slice(0, 3)
      .map((e: Record<string, unknown>) => ({ name: str(e.name, 120), en: str(e.en, 900), ar: str(e.ar, 900) }));

    const system = `You write product details for ABEERX, a perfume shop in Kuwait (Mubarakiya) selling designer and Arabic perfumes.
Answer with JSON only: {"items": [ one object per input item, same order ]}. Each object has:${PERFUME_FIELDS_SPEC}
What the shop already typed for an item (brand, gender, size…) is correct: keep it.`;
    const user = [
      categories ? `Shop categories (category: sub categories): ${JSON.stringify(categories)}` : "",
      examples.length ? `Examples of the shop's descriptions: ${JSON.stringify(examples)}` : "",
      `Items: ${JSON.stringify(items.map((it: Record<string, unknown>) => Object.fromEntries(
        Object.entries(it).filter(([, v]) => v !== "" && v !== null && v !== undefined).map(([k, v]) => [k, typeof v === "string" ? str(v, 400) : v]))))}`,
    ].filter(Boolean).join("\n\n");

    const { data, model } = await aiJson(system, [{ type: "text", text: user }], 2500 * items.length);
    const out = (data as { items?: unknown[] })?.items;
    if (!Array.isArray(out) || out.length !== items.length) throw new PosError("unexpected answer from the AI", 502);
    return NextResponse.json({ items: out, model }, { headers: POS_CORS_HEADERS });
  } catch (error: unknown) {
    const status = error instanceof PosError ? error.status : 500;
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status, headers: POS_CORS_HEADERS });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: POS_CORS_HEADERS });
}
