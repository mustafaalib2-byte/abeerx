// "Quiz & Spray" activity for the owner (abeerx.com/webadmin > Quiz & Spray): one small record each
// time a visitor starts, finishes or shares the scent quiz, or presses a spray bottle.
// Saved in Firebase abeerx/funLog (visitors can only add, only the owner can read).
// Nothing about the visitor is saved: no name, no phone, no id.
export type FunEvent = {
  k: "start" | "quiz" | "share" | "spray";
  n?: string; // what they got: the personality, or the perfume sprayed
  p?: string; // its key: personality key, or product slug
  a?: string; // quiz audience: men / women / giftHim / giftHer
  l: "en" | "ar";
};

// Set by /webadmin in the owner's own browser, so the owner's tests are marked and not counted.
const OWNER_KEY = "abeerx-owner";

export async function logFun(e: FunEvent) {
  try {
    const rec: Record<string, unknown> = { k: e.k, l: e.l };
    if (e.n) rec.n = e.n.slice(0, 200);
    if (e.p) rec.p = e.p.slice(0, 250);
    if (e.a) rec.a = e.a;
    try { if (window.localStorage.getItem(OWNER_KEY)) rec.me = 1; } catch { /* storage blocked */ }
    // Loaded only now, so product pages don't get heavier.
    const [{ ref, push, serverTimestamp }, { db }] = await Promise.all([import("firebase/database"), import("./firebaseApp")]);
    await push(ref(db, "abeerx/funLog"), { ...rec, at: serverTimestamp() });
  } catch {
    /* a nice-to-have: it must never disturb the visitor */
  }
}
