/**
 * AI helpers for the POS (admin.html): Item Catalog / Supplier bill descriptions and
 * "New items from photos". Uses OpenAI (ChatGPT), like the Baker's POS, with the key in the
 * OPENAI_API_KEY Vercel environment variable (never in admin.html).
 *
 * The POS sends the logged-in admin's Firebase ID token in the body. It is checked with
 * Firebase Auth's own lookup service (no service account needed): only the shop's admin
 * email may use these routes, so nobody can spend the AI quota from outside.
 */

// Public web API key of the abeerx-final Firebase project (it is also in admin.html).
const FIREBASE_WEB_API_KEY = "AIzaSyB2E8CT49KwJQxs_-Uhmb5-p9GLXURIiK4";
const ADMIN_EMAILS = (process.env.POS_ADMIN_EMAILS || "mustafaalib2@gmail.com")
  .split(",").map(s => s.trim().toLowerCase()).filter(Boolean);

export const POS_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export class PosError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

const FIREBASE_DB = "https://abeerx-final-default-rtdb.firebaseio.com";

/** Admin, or an active staff login (abeerx/staffAccounts/<uid>, read with the user's own token). */
export async function requirePosUser(token: unknown): Promise<{ email: string; uid: string; admin: boolean; name: string }> {
  if (!token || typeof token !== "string") throw new PosError("Not allowed: log in first", 401);
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_WEB_API_KEY}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: token }), cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  const u = body?.users?.[0];
  const email = String(u?.email || "").toLowerCase(), uid = String(u?.localId || "");
  if (!res.ok || !uid) throw new PosError("Not allowed: log in again", 401);
  if (email && ADMIN_EMAILS.includes(email)) return { email, uid, admin: true, name: "Admin" };
  const rec = await fetch(`${FIREBASE_DB}/abeerx/staffAccounts/${encodeURIComponent(uid)}.json?auth=${encodeURIComponent(token)}`, { cache: "no-store" })
    .then(r => (r.ok ? r.json() : null)).catch(() => null);
  if (!rec || rec.active === false) throw new PosError("Not allowed: this login is not a staff account", 401);
  return { email, uid, admin: false, name: String(rec.name || email || "Staff") };
}

export async function requirePosAdmin(token: unknown): Promise<string> {
  if (!token || typeof token !== "string") throw new PosError("Not allowed: log in as Admin", 401);
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_WEB_API_KEY}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: token }), cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  const email = String(body?.users?.[0]?.email || "").toLowerCase();
  if (!res.ok || !email || !ADMIN_EMAILS.includes(email)) throw new PosError("Not allowed: log in as Admin", 401);
  return email;
}

// Models tried in order (the first one this OpenAI account can use answers). OPENAI_MODEL in
// Vercel can name another one.
const MODELS = [process.env.OPENAI_MODEL, "gpt-5-mini", "gpt-4.1-mini", "gpt-4o-mini"].filter(Boolean) as string[];

export type AiPart = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string; detail: "high" | "low" | "auto" } };

/** Ask OpenAI (ChatGPT) for one JSON object. Returns the parsed JSON and the model that answered. */
export async function aiJson(system: string, parts: AiPart[], maxTokens = 6000): Promise<{ data: unknown; model: string }> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new PosError("no-key: OPENAI_API_KEY is not set in Vercel", 503);
  let lastError = "";
  for (const model of [...new Set(MODELS)]) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: system }, { role: "user", content: parts }],
        response_format: { type: "json_object" },
        max_completion_tokens: maxTokens,
      }),
      cache: "no-store",
    });
    const body = await res.json().catch(() => ({}));
    const msg = String(body?.error?.message || "");
    if (res.status === 404 || body?.error?.code === "model_not_found") { lastError = `model ${model} not available`; continue; }
    if (res.status === 401) throw new PosError("OpenAI 401: the OpenAI key was refused", 502);
    if (res.status === 429) throw new PosError(`OpenAI 429: ${/quota|billing/i.test(msg) ? "no credit left on the OpenAI account" : "too many requests"}`, 429);
    if (!res.ok) throw new PosError(`OpenAI ${res.status}: ${msg.slice(0, 200)}`, 502);
    const text = String(body?.choices?.[0]?.message?.content || "");
    try {
      return { data: JSON.parse(text), model };
    } catch {
      throw new PosError("OpenAI: the answer could not be read", 502);
    }
  }
  throw new PosError(`OpenAI: ${lastError || "no model answered"}`, 502);
}

/** The perfume details the website shows (types/product.ts), as the AI is asked to give them. */
export const PERFUME_FIELDS_SPEC = `
- "brand": brand name in CAPITALS (e.g. "CHRISTIAN DIOR"), "" if unknown
- "gender": "Men", "Women" or "Unisex"
- "concentration": one of "EDP", "EDT", "EDC", "Parfum", "Extrait de Parfum", "Parfum de Toilette", "Perfume Oil", "Hair Mist", "Body Mist", or ""
- "size": like "100 ML", "" if unknown
- "tester": true only if it is a tester
- "scentFamily": e.g. "Woody Aromatic", "Amber Floral"
- "mainAccord": 2-4 main accords, comma separated, e.g. "Fresh Spicy, Woody, Aromatic"
- "topNotes", "heartNotes", "baseNotes": comma separated notes of THIS perfume as published by the brand
- "occasion": e.g. "Daytime, Evening" or "Evening, Fall, Winter"
- "origin": country where the brand makes it, e.g. "France"
- "en": English product description, 60-110 words, factual, no prices, no claims you are not sure of, ends with "100% original, at ABEERX with fast delivery across Kuwait."
- "ar": the same description in natural Modern Standard Arabic (Arabic script)
- "category" and "subCategory": from the shop's list given below
Only give notes, accords and family you actually know for this exact perfume; if you do not know the perfume, leave those "" rather than guess.`;

export function str(v: unknown, max = 2000): string {
  return String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

// Photo clean-up (15 Dec 2026): OpenAI image edit. The product must stay exactly as photographed;
// only the background, light and framing change. Models are tried in order (OPENAI_IMAGE_MODEL first).
// gpt-image-1 was shut down on 23 Oct 2026; gpt-image-2 reads input photos at high fidelity by itself.
const IMAGE_MODELS = [process.env.OPENAI_IMAGE_MODEL, "gpt-image-2", "gpt-image-1.5"].filter(Boolean) as string[];
export const CLEAN_PROMPT = `This is a real photo of a product we sell. It will be shown on our shop's website, and the customer receives exactly what the photo shows, so the product must not change in any way.

Only do this: replace the background with plain pure white (#FFFFFF) and make the light even.

Strict rules:
- Keep ONLY the objects that are in the photo. If the photo shows only a box, the result shows only that box. Never add a bottle, cap, box, second item, decoration or anything else that is not in the photo.
- Do not change the product: same shape, same proportions, same colours (cap, bottle, box, liquid, label), same materials, same angle and side facing the camera.
- Copy every letter, number and symbol exactly as printed: brand, product name, size (ml), EDP/EDT/parfum, barcodes, small print. Never fix, complete, translate, redraw or invent text. If some text is blurry, leave it blurry.
- Do not change the size or count of anything. Do not straighten or reshape the product.
- Only remove what is not part of the product: background, hands and fingers holding it, shelves, price stickers that are not printed on the box.
- If you are not sure about a detail, keep it exactly as it is in the photo. A plain result that is exactly faithful is better than a nicer picture.`;

export async function aiCleanPhoto(bytes: Buffer, mime: string): Promise<{ data: string; mime: string; model: string }> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new PosError("no-key: OPENAI_API_KEY is not set in Vercel", 503);
  let lastError = "";
  for (const model of [...new Set(IMAGE_MODELS)]) {
    for (const fidelity of model.startsWith("gpt-image-1") ? [true, false] : [false]) {
      const form = new FormData();
      form.append("model", model);
      form.append("prompt", CLEAN_PROMPT);
      form.append("image", new Blob([new Uint8Array(bytes)], { type: mime }), mime === "image/png" ? "photo.png" : "photo.jpg");
      form.append("size", "1024x1024");
      form.append("quality", "medium");
      form.append("output_format", "jpeg");
      if (fidelity) form.append("input_fidelity", "high");
      const res = await fetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form, cache: "no-store" });
      const body = await res.json().catch(() => ({}));
      const msg = String(body?.error?.message || "");
      if (res.status === 400 && fidelity && /input_fidelity/i.test(msg)) continue; // model without that option
      if (res.status === 404 || body?.error?.code === "model_not_found" || (res.status === 400 && /model/i.test(msg) && /(not|invalid|unsupported)/i.test(msg))) { lastError = `${model}: ${msg.slice(0, 160) || "not available"}`; break; }
      if (res.status === 401) throw new PosError("OpenAI 401: the OpenAI key was refused", 502);
      if (res.status === 403 && /verif/i.test(msg)) throw new PosError("OpenAI 403: the OpenAI organisation must be verified for image models (platform.openai.com → Settings → Organization → Verify)", 502);
      if (res.status === 429) throw new PosError(`OpenAI 429: ${/quota|billing/i.test(msg) ? "no credit left on the OpenAI account" : "too many requests"}`, 429);
      if (!res.ok) throw new PosError(`OpenAI ${res.status}: ${msg.slice(0, 200)}`, 502);
      const b64 = String(body?.data?.[0]?.b64_json || "");
      if (!b64) throw new PosError("OpenAI: no picture came back", 502);
      return { data: b64, mime: "image/jpeg", model };
    }
  }
  throw new PosError(`OpenAI: ${lastError || "no image model answered"}`, 502);
}

/**
 * Second opinion after a clean-up (owner, 15 Dec 2026: "I cannot afford a mistake"): a vision model
 * compares the original photo with the cleaned one. Anything added, removed or changed on the product
 * (text, size, numbers, colours, shape, number of items) = rejected, and the POS keeps the original.
 */
export async function aiCheckSame(originalB64: string, cleanedB64: string): Promise<{ same: boolean; why: string }> {
  const { data } = await aiJson(
    `You check product photos for an online shop. Photo A is the original photo. Photo B is an edited copy that was only allowed to change the background to white and the light.
Compare them very carefully and strictly:
1. Objects: does B show exactly the same items as A, no more and no fewer? (Example of a failure: A shows only a box, B shows a box AND a bottle.) Hands, fingers, shelves and background may be removed.
2. Text: every word, number and symbol readable on the product in A (brand, name, size like 75 ml or 100 ml, EDP/EDT, small print) must be the same in B. Any changed, added, missing or invented text is a failure. Text that is unreadable in both is fine.
3. Colours: cap, bottle, liquid, box and label colours must be the same (example of a failure: a black cap became white).
4. Shape and proportions of every item must be the same.
If you are not sure, answer same=false.
Answer JSON only: {"same": true|false, "differences": ["short description of each difference"]}`,
    [
      { type: "text", text: "Photo A (original):" },
      { type: "image_url", image_url: { url: `data:image/jpeg;base64,${originalB64}`, detail: "high" } },
      { type: "text", text: "Photo B (edited):" },
      { type: "image_url", image_url: { url: `data:image/jpeg;base64,${cleanedB64}`, detail: "high" } },
    ],
    3000,
  );
  const d = (data || {}) as { same?: unknown; differences?: unknown };
  const diffs = Array.isArray(d.differences) ? d.differences.map(x => String(x)).filter(Boolean) : [];
  return { same: d.same === true && !diffs.length, why: diffs.join("; ").slice(0, 300) || (d.same === true ? "" : "the checker was not sure it is the same product") };
}
