// Shared helpers for the delivery drivers' phone app (src/app/driver).
// A "job" is the small copy of a bill the POS writes to
// abeerx/deliveries/<driverUid>/<invoiceId>; the driver writes only "d".

export const DRIVER_EMAIL_DOMAIN = "drivers.abeerx.com";

// "knet" is no longer offered (owner, 7 Dec 2026) but old deliveries may still have it.
export type PayMethod = "cash" | "wamd" | "link" | "due" | "prepaid" | "knet";
export type ProblemType = "noanswer" | "address" | "refused" | "later" | "other";

export const PAY_LABEL: Record<PayMethod, string> = {
  cash: "Cash",
  wamd: "WAMD",
  link: "Payment link",
  due: "Not paid (due)",
  prepaid: "Already paid",
  knet: "KNET machine",
};

/** What the driver can choose at the door. The shop decides whether the bill follows it (POS 🛵 Deliveries). */
export const PAY_CHOICES: PayMethod[] = ["cash", "wamd", "link", "due", "prepaid"];

export const DRIVER_PROBLEMS: Record<ProblemType, string> = {
  noanswer: "No answer",
  address: "Wrong address",
  refused: "Customer refused",
  later: "Asked for later",
  other: "Other",
};

export interface DriverJob {
  inv: number;
  num: string;
  at: number;
  by?: string;
  cust?: { n?: string; m?: string; a?: string; ar?: string; loc?: string };
  items?: { n: string; q: number }[];
  total: number;
  collect: number;
  payOpt?: string;
  payLink?: string;
  note?: string;
  fee?: number;
  web?: string;
  /** set by the POS when the shop has the cash for this bill */
  rcv?: number;
  /** set by the POS when the owner has checked the payment link was paid (time) */
  lp?: number;
  /** delivery order set by the shop (1 = first); none = shortest route */
  pr?: number;
  d?: {
    s: "seen" | "picked" | "onway" | "delivered" | "problem";
    at: number;
    /** taken from the shop on a trip */
    pickedAt?: number;
    /** key of the customer's tracking link (abeerx/trackLive/<tk>) */
    tk?: string;
    /** exact location the customer shared on their link */
    pin?: { lat: number; lng: number };
    onWayAt?: number;
    eta?: number;
    doneAt?: number;
    seq?: number;
    paid?: { m: PayMethod; amt: number };
    prob?: { t: ProblemType; note?: string; at?: number };
  };
}

export function isOpenJob(j: DriverJob) {
  return j.d?.s !== "delivered";
}

const KW_TZ = "Asia/Kuwait";
export function kwDay(ts: number) {
  return new Date(ts).toLocaleDateString("en-CA", { timeZone: KW_TZ });
}
export function kwTime(ts: number) {
  return new Date(ts).toLocaleTimeString("en-GB", {
    timeZone: KW_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

/** Kuwait mobile in wa.me / tel form (digits, with 965). */
export function waPhone(m: string) {
  let d = String(m || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 8) d = "965" + d;
  return d.length >= 8 ? d : "";
}

/** lat,lng from a saved location link such as https://maps.google.com/?q=29.37,47.97 */
export function coordsFromLink(u?: string): string | null {
  const m = String(u || "").match(/(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/);
  return m ? `${m[1]},${m[2]}` : null;
}

/** Google Maps link for one order: the saved location, else a search of the address. */
export function mapsLinkFor(j: DriverJob): string {
  const d = destOf(j);
  const c = d ? `${d.lat},${d.lng}` : null;
  if (c) return `https://www.google.com/maps/dir/?api=1&destination=${c}&travelmode=driving`;
  if (j.cust?.loc && /^https:\/\//.test(j.cust.loc)) return j.cust.loc;
  const addr = [j.cust?.a, j.cust?.ar, "Kuwait"].filter(Boolean).join(", ");
  return j.cust?.a ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}` : "";
}

/** One Google Maps route through every open order that has a saved location (max 10 stops). */
export function routeLink(jobs: DriverJob[]): { url: string; stops: number } | null {
  const pts = jobs
    .map((j) => destOf(j))
    .filter((x): x is { lat: number; lng: number } => !!x)
    .map((d) => `${d.lat},${d.lng}`)
    .slice(0, 10);
  if (pts.length < 1) return null;
  const dest = pts[pts.length - 1];
  const way = pts.slice(0, -1).join("|");
  return {
    url: `https://www.google.com/maps/dir/?api=1&destination=${dest}${way ? `&waypoints=${encodeURIComponent(way)}` : ""}&travelmode=driving`,
    stops: pts.length,
  };
}

/** Straight-line distance in km. */
export function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** The order's saved location as numbers, if it has one. */
export function destOf(j: DriverJob): { lat: number; lng: number } | null {
  const p = j.d?.pin;
  if (p && Number.isFinite(p.lat) && Number.isFinite(p.lng)) return { lat: p.lat, lng: p.lng };
  const c = coordsFromLink(j.cust?.loc);
  if (!c) return null;
  const [lat, lng] = c.split(",").map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

// Rough centre of common Kuwait areas, ONLY for an approximate arrival time / nearest-first
// order when the customer has not shared a map pin. Never used for navigation.
const AREA_CENTRES: [RegExp, number, number][] = [
  [/salmiy|salmiya|السالمية/i, 29.334, 48.071],
  [/jabriy|الجابرية/i, 29.322, 48.025],
  [/hawall?y|حولي/i, 29.339, 48.029],
  [/rumaith|الرميثية/i, 29.311, 48.077],
  [/salwa|سلوى/i, 29.295, 48.078],
  [/mishref|مشرف/i, 29.276, 48.059],
  [/bayan|بيان/i, 29.300, 48.049],
  [/surra|السرة/i, 29.313, 48.000],
  [/yarmouk|اليرموك/i, 29.311, 47.966],
  [/shaab|الشعب/i, 29.351, 48.024],
  [/dasma|الدسمة/i, 29.364, 48.006],
  [/sharq|شرق/i, 29.383, 47.989],
  [/kuwait city|capital|العاصمة|mirqab|qibla|madinat al kuwait/i, 29.376, 47.977],
  [/shuwaikh|الشويخ/i, 29.350, 47.940],
  [/khaldiya|الخالدية/i, 29.326, 47.962],
  [/adailiya|العديلية/i, 29.329, 47.984],
  [/qurtuba|قرطبة/i, 29.310, 47.980],
  [/khaitan|خيطان/i, 29.283, 47.973],
  [/farwaniya|الفروانية/i, 29.277, 47.958],
  [/jleeb|shuyoukh|جليب/i, 29.262, 47.938],
  [/abbasiya|العباسية/i, 29.268, 47.940],
  [/ardiya|العارضية/i, 29.293, 47.906],
  [/rabiya|الرابية/i, 29.294, 47.935],
  [/andalous|الأندلس/i, 29.304, 47.892],
  [/sabah al.?salem|صباح السالم/i, 29.258, 48.067],
  [/messila|المسيلة/i, 29.243, 48.088],
  [/mubarak al.?kabeer|مبارك الكبير/i, 29.193, 48.064],
  [/qurain|القرين/i, 29.198, 48.074],
  [/adan|العدان/i, 29.214, 48.066],
  [/egaila|eqaila|العقيلة/i, 29.169, 48.103],
  [/abu halifa|أبو حليفة/i, 29.125, 48.123],
  [/mangaf|المنقف/i, 29.101, 48.130],
  [/fahaheel|الفحيحيل/i, 29.082, 48.133],
  [/fintas|الفنطاس/i, 29.174, 48.120],
  [/ahmadi|الأحمدي/i, 29.077, 48.085],
  [/sabahiya|الصباحية/i, 29.112, 48.104],
  [/jahra|الجهراء/i, 29.337, 47.660],
  [/mutlaa|المطلاع/i, 29.400, 47.640],
  [/abdullah al.?mubarak|عبدالله المبارك/i, 29.246, 47.904],
  [/sabah al.?ahmad|صباح الأحمد/i, 28.770, 48.030],
  [/wafra|الوفرة/i, 28.636, 47.937],
];

/** Approximate centre of the order's area from its address text (rough, not for navigation). */
export function areaGuess(j: DriverJob): { lat: number; lng: number } | null {
  const text = `${j.cust?.ar || ""} ${j.cust?.a || ""}`;
  for (const [re, lat, lng] of AREA_CENTRES) if (re.test(text)) return { lat, lng };
  return null;
}

/** Rough driving minutes in Kuwait from a straight-line distance: roads ~1.3x longer,
 *  ~30 km/h for the first 5 km (town streets), ~70 km/h beyond (motorways), +3 min to park. */
export function etaMinutes(km: number) {
  const road = km * 1.3;
  const mins = 3 + Math.min(road, 5) * 2 + Math.max(0, road - 5) * (60 / 70);
  return Math.max(3, Math.min(120, Math.round(mins)));
}

/** A random key for a customer's tracking link (20 characters, about 120 bits, URL safe). */
export function newTrackKey() {
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const a = new Uint8Array(20);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => abc[b & 63]).join("");
}

export const TRACK_KEY_RE = /^[A-Za-z0-9_-]{20}$/;

/** The customer's tracking page: what the driver sends on WhatsApp. */
export function trackUrl(key: string) {
  const base = typeof window !== "undefined" && !/abeerx\.com$/.test(window.location.hostname)
    ? window.location.origin
    : "https://www.abeerx.com";
  return `${base}/track/${key}`;
}

/** Customer's view of one delivery: abeerx/trackLive/<key>. No names, no address. */
export interface TrackLive {
  uid: string;
  /** ask = link sent to get the customer's location, go = on the way to this customer,
   *  wait = another stop first, done = delivered */
  st: "ask" | "go" | "wait" | "done";
  at: number;
  num: string;
  ph?: string;
  eta?: number;
  goAt?: number;
  lat?: number;
  lng?: number;
  km?: number;
  /** written by the customer: their exact location */
  pin?: { lat: number; lng: number; acc?: number; at: number };
}

// The driver's name is never put in the message or on the tracking page (owner's decision):
// it always says "ABEERX driver".
export function onMyWayMessage(j: DriverJob, eta: number, link?: string) {
  const name = (j.cust?.n || "").split(" ")[0];
  const order = j.web ? `#${j.web}` : j.num;
  const pay =
    j.collect > 0
      ? `\nAmount to pay: KD ${Number(j.collect).toFixed(3)}${j.payOpt === "link" ? " (payment link)" : j.payOpt === "wamd" ? " (WAMD)" : ""}`
      : "";
  const follow = link ? `\n\nFollow your driver live: ${link}` : "";
  const followAr = link ? `\nتابع السائق مباشرة: ${link}` : "";
  return (
    `Hello ${name}, ABEERX driver is on the way with your order ${order} ` +
    `and will arrive in about ${eta} minutes.${pay}${follow}\n\n` +
    `مرحباً ${name}، مندوب التوصيل من ABEERX في الطريق إليك بطلبك ${order} ` +
    `وسيصل خلال ${eta} دقيقة تقريباً.${followAr}`
  );
}

/** Before leaving: ask the customer to share their exact location on the link. */
export function askLocationMessage(j: DriverJob, link: string) {
  const name = (j.cust?.n || "").split(" ")[0];
  const order = j.web ? `#${j.web}` : j.num;
  return (
    `Hello ${name}, this is ABEERX driver with your order ${order}. ` +
    `Please open this link and tap "Share my location" so I can reach you exactly:\n${link}\n\n` +
    `مرحباً ${name}، معك مندوب التوصيل من ABEERX بطلبك ${order}. ` +
    `يرجى فتح الرابط والضغط على "مشاركة موقعي" لنصل إليك بدقة:\n${link}`
  );
}

export interface Handover {
  amt: number;
  at: number;
  bills?: Record<string, number>;
  note?: string;
  ok?: { at: number; by: string };
}

/** Cash the driver still holds: delivered, paid in cash, not received by the shop, not in a handover. */
export function cashWithDriver(jobs: (DriverJob & { id: string })[], handovers: Record<string, Handover>) {
  const inHandover = new Set<string>();
  Object.values(handovers || {}).forEach((h) => Object.keys(h.bills || {}).forEach((k) => inHandover.add(k)));
  return jobs.filter(
    // WAMD goes straight to the owner's account, so it is never cash with the driver.
    (j) => j.d?.s === "delivered" && j.d.paid?.m === "cash" && Number(j.d.paid.amt) > 0 && !j.rcv && !inHandover.has(j.id)
  );
}

// ── Delivery order ──
// The shop's own order (pr, set by dragging in the POS) comes first. Orders without one follow
// the shortest route: from the start point, always the nearest next stop (by map pin, else the
// rough centre of the area; unknown places go last). The POS draws the same order on its map.
export const SHOP_POINT = { lat: 29.3098718, lng: 47.9396341 };
export function planOrder<T extends DriverJob>(jobs: T[], start?: { lat: number; lng: number } | null): T[] {
  const withPr = jobs.filter((j) => Number(j.pr) > 0).sort((a, b) => Number(a.pr) - Number(b.pr) || a.at - b.at);
  const rest = jobs.filter((j) => !(Number(j.pr) > 0));
  const out: T[] = [...withPr];
  let here = start || SHOP_POINT;
  const lastPr = withPr.length ? destOf(withPr[withPr.length - 1]) || areaGuess(withPr[withPr.length - 1]) : null;
  if (lastPr) here = lastPr;
  const left = rest.map((j) => ({ j, p: destOf(j) || areaGuess(j) }));
  while (left.length) {
    let best = -1, bestKm = Infinity;
    left.forEach((x, i) => {
      const km = x.p ? kmBetween(here, x.p) : Infinity;
      if (km < bestKm || (best === -1 && km === Infinity)) { best = i; bestKm = km; }
    });
    const [x] = left.splice(best, 1);
    out.push(x.j);
    if (x.p) here = x.p;
  }
  return out;
}
