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
