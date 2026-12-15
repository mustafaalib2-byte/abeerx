import { NextRequest, NextResponse } from "next/server";
import { POS_CORS_HEADERS, PosError, aiCheckSame, aiCleanPhoto, requirePosAdmin } from "@/lib/posAi";
import { MAX_UPLOAD_BYTES } from "@/lib/itemPhotos";

export const maxDuration = 300;

/**
 * POST /api/pos/photos (text/plain JSON body with the Admin's Firebase ID token)
 *   list  -> { photos: [], aiClean }   (the POS asks this to know if AI clean-up is on)
 *   clean { data: base64 jpeg/png } -> { data: base64 jpeg, mime, model }   ChatGPT image edit:
 *         white background, product unchanged. Costs OpenAI credit per photo. Every result is then
 *         compared with the original by a vision model; if anything on the product changed the answer
 *         is { rejected: true, why } and the POS keeps the original photo.
 */
export async function POST(req: NextRequest) {
  try {
    const body = JSON.parse(await req.text());
    await requirePosAdmin(body.token);
    const action = String(body.action || "");
    if (action === "list") return NextResponse.json({ success: true, photos: [], aiClean: !!process.env.OPENAI_API_KEY }, { headers: POS_CORS_HEADERS });
    if (action === "clean") {
      const raw = String(body.data || "").replace(/^data:[^,]*,/, "");
      const bytes = Buffer.from(raw, "base64");
      if (!bytes.length || bytes.length > MAX_UPLOAD_BYTES) throw new PosError("The photo is empty or too big");
      const png = bytes[0] === 0x89 && bytes[1] === 0x50;
      const out = await aiCleanPhoto(bytes, png ? "image/png" : "image/jpeg");
      const check = await aiCheckSame(raw, out.data);
      if (!check.same) return NextResponse.json({ success: true, rejected: true, why: check.why, model: out.model }, { headers: POS_CORS_HEADERS });
      return NextResponse.json({ success: true, ...out, checked: true }, { headers: POS_CORS_HEADERS });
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
