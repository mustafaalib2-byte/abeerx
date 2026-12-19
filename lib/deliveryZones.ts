// Delivery fee by area (owner, 19 Dec 2026: "fee by distance zone is better ... keep the same one").
// Same rules and rates as the Baker's website (TheBakers src/lib/deliveryZones.ts):
//   up to 40 km -> "near" fee, 40 to 50 km -> "mid", 50 to 65 km -> "far", over 65 km -> "farthest".
// An area with a rate in the driver's approved rate list (areaFees) uses that rate instead.
// The fees and the rate list are read live from the Baker's settings (the driver enters them in
// his app, the owner approves them in the Baker's admin) unless the website control page saved
// Abeerx's own copy at abeerx/settings/deliveryZones { source: "own", fees, areaFees }.
// Distances are the Baker's (straight line from its shop pin to the middle of each area).
// Orders at/over the free-delivery amount: the shop pays the near fee of the delivery, so near
// areas are free and farther areas pay only the difference (Baker's owner rule, 5 Dec 2026).
// An area that is not in the list is charged the near fee and saved with zone "unknown".

import { KUWAIT_AREAS } from "./kuwaitAddress";

export type DeliveryZone = "near" | "mid" | "far" | "farthest";
export const ZONES: DeliveryZone[] = ["near", "mid", "far", "farthest"];
export const ZONE_LIMITS_KM = { near: 40, mid: 50, far: 65 } as const;
export const DEFAULT_ZONE_FEES: Record<DeliveryZone, number> = { near: 1.99, mid: 2.99, far: 3.99, farthest: 5.99 };

export type ZoneSettings = {
  zoneFees: Record<DeliveryZone, number>;
  /** Driver's approved rate per area (English area name -> KWD). */
  areaFees: Record<string, number>;
  /** Orders at or above this (KWD): the shop pays the near fee of the delivery. */
  freeThreshold: number;
};

const num = (v: unknown, d: number) => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && isFinite(n) && n >= 0 && n <= 50 ? Math.round(n * 1000) / 1000 : d;
};

/** Zone fees + area rates from a settings object shaped like the Baker's appSettings
 *  ({ deliveryFee, deliveryFeeMid, deliveryFeeFar, deliveryFeeFarthest, areaFees }) or
 *  Abeerx's own copy ({ fees: { near, mid, far, farthest }, areaFees }). */
export function normalizeZones(raw: unknown): Pick<ZoneSettings, "zoneFees" | "areaFees"> {
  const d = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const f = (d.fees && typeof d.fees === "object" ? d.fees : {}) as Record<string, unknown>;
  const zoneFees: Record<DeliveryZone, number> = {
    near: num(f.near ?? d.deliveryFee, DEFAULT_ZONE_FEES.near),
    mid: num(f.mid ?? d.deliveryFeeMid, DEFAULT_ZONE_FEES.mid),
    far: num(f.far ?? d.deliveryFeeFar, DEFAULT_ZONE_FEES.far),
    farthest: num(f.farthest ?? d.deliveryFeeFarthest, DEFAULT_ZONE_FEES.farthest),
  };
  const areaFees: Record<string, number> = {};
  const a = d.areaFees && typeof d.areaFees === "object" ? (d.areaFees as Record<string, unknown>) : {};
  for (const [k, v] of Object.entries(a)) {
    const n = num(v, NaN);
    if (!Number.isNaN(n)) areaFees[k] = n;
  }
  return { zoneFees, areaFees };
}

/** Straight-line km from the Baker's shop pin to the middle of each area in KUWAIT_AREAS (English name). */
export const AREA_KM: Record<string, number> = {
  "Kuwait City": 8.4, "Sharq": 9.2, "Mirqab": 7.9, "Qibla": 7.4, "Dasman": 10.4,
  "Bneid Al Qar": 9.4, "Dasma": 8.7, "Daiya": 9.3, "Shaab": 9.5, "Abdullah Al Salem": 6.3,
  "Mansouriya": 7.6, "Nuzha": 6.1, "Faiha": 5.0, "Qadsiya": 7.6, "Kaifan": 3.9,
  "Shamiya": 5.3, "Rawda": 6.1, "Adailiya": 4.5, "Khaldiya": 3.0, "Qurtuba": 4.6,
  "Surra": 6.6, "Yarmouk": 2.9, "Shuwaikh": 5.0, "Shuwaikh Industrial": 1.6, "Granada": 6.6,
  "Sulaibikhat": 9.1, "Doha": 14.3, "Nahda": 7.8, "Qairawan": 14.2, "Jaber Al Ahmad": 17.8,
  "Hawalli": 9.2, "Salmiya": 12.8, "Jabriya": 9.0, "Rumaithiya": 12.7, "Salwa": 13.9,
  "Mishref": 12.7, "Bayan": 10.6, "Shaab Al Bahri": 10.4, "Shuhada": 9.8, "Hitteen": 8.4,
  "Siddiq": 5.4, "Salam": 7.4, "Zahra": 7.0, "Mubarak Al Abdullah (West Mishref)": 11.1, "Maidan Hawalli": 10.5,
  "Farwaniya": 3.9, "Khaitan": 4.5, "Jleeb Al Shuyoukh": 5.6, "Abbasiya": 5.6, "Hasawi": 5.6,
  "Ardiya": 4.9, "Rabiya": 1.6, "Rehab": 2.8, "Andalous": 4.1, "Ishbiliya": 4.1,
  "Omariya": 2.2, "Riggae": 3.7, "Ferdous": 6.9, "Sabah Al Nasser": 6.7, "Abdullah Al Mubarak": 7.7,
  "Dhajeej": 5.8, "Rai": 0.5, "West Abdullah Al Mubarak": 11.5, "Mubarak Al Kabeer": 19.5, "Qurain": 18.0,
  "Adan": 15.4, "Qusour": 16.6, "Sabah Al Salem": 13.9, "Messila": 16.4, "Abu Fatira": 20.1,
  "Fnaitees": 18.6, "Abu Al Hasaniya": 20.5, "Masayel": 16.6, "Ahmadi": 27.2, "Fahaheel": 31.1,
  "Mangaf": 29.1, "Abu Halifa": 27.0, "Fintas": 23.1, "Egaila": 22.1, "Mahboula": 25.1,
  "Sabahiya": 27.8, "Riqqa": 24.2, "Hadiya": 23.6, "Fahad Al Ahmad": 25.8, "Dhaher": 20.2,
  "Jaber Al Ali": 21.1, "Ali Sabah Al Salem": 44.1, "Sabah Al Ahmad": 60.6, "Khairan": 81.3, "Wafra": 78.5,
  "Zour": 67.0, "Mina Abdullah": 43.1, "West Abu Fatira": 17.7, "Jahra": 26.3, "Saad Al Abdullah": 21.2,
  "Naeem": 23.8, "Oyoun": 27.7, "Qasr": 24.1, "Waha": 27.5, "Taima": 25.2,
  "Nasseem": 25.5, "Sulaibiya": 11.8, "Amghara": 18.5, "Mutlaa": 35.7, "Kabd": 29.8,
  "Dhubaiya": 56.5, "Julaia": 61.3, "Bnaider": 66.8, "Nuwaiseeb": 93.2, "Abdali": 85.0,
};

// ── Matching what the customer typed to an area ──
const norm = (s: string) =>
  String(s || "")
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "") // Arabic marks + tatweel
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z0-9؀-ۿ]+/g, " ")
    .replace(/\b(al|el|area|block|city)\b/g, " ")
    .replace(/^ال|\sال/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Other common spellings -> the English name used in KUWAIT_AREAS. */
const ALIASES: Record<string, string> = {
  "salmiyah": "Salmiya", "salmia": "Salmiya", "hawally": "Hawalli", "jabriyah": "Jabriya",
  "rumaithya": "Rumaithiya", "rumaithiyah": "Rumaithiya", "mishrif": "Mishref", "farwaniyah": "Farwaniya",
  "jleeb": "Jleeb Al Shuyoukh", "jleeb shuyoukh": "Jleeb Al Shuyoukh", "jaleeb": "Jleeb Al Shuyoukh",
  "khaitan": "Khaitan", "kheitan": "Khaitan", "fahaheel": "Fahaheel", "fahahil": "Fahaheel",
  "mangaf": "Mangaf", "manqaf": "Mangaf", "mahboulah": "Mahboula", "mahbula": "Mahboula",
  "abu halifa": "Abu Halifa", "abuhalifa": "Abu Halifa", "egaila": "Egaila", "eqaila": "Egaila", "uqaila": "Egaila",
  "sabahiyah": "Sabahiya", "fintas": "Fintas", "funaitees": "Fnaitees", "fnaitis": "Fnaitees",
  "mubarak kabeer": "Mubarak Al Kabeer", "mubarak kabir": "Mubarak Al Kabeer",
  "qurain": "Qurain", "qurtoba": "Qurtuba", "qortuba": "Qurtuba", "yarmuk": "Yarmouk",
  "kaifan": "Kaifan", "keifan": "Kaifan", "adailiyah": "Adailiya", "khaldiyah": "Khaldiya",
  "rawdah": "Rawda", "shamiyah": "Shamiya", "qadsiyah": "Qadsiya", "faihaa": "Faiha",
  "mansouriyah": "Mansouriya", "dasmah": "Dasma", "daiyah": "Daiya",
  "ardiyah": "Ardiya", "ardhiya": "Ardiya", "rabiyah": "Rabiya", "andalus": "Andalous",
  "ishbilia": "Ishbiliya", "eshbelia": "Ishbiliya", "omariyah": "Omariya", "riggai": "Riggae", "reggae": "Riggae",
  "abbasiyah": "Abbasiya", "hasawy": "Hasawi", "sabah nasser": "Sabah Al Nasser",
  "sabah salem": "Sabah Al Salem", "sabah ahmad": "Sabah Al Ahmad", "sabah al ahmed": "Sabah Al Ahmad",
  "ali sabah salem": "Ali Sabah Al Salem", "umm al hayman": "Ali Sabah Al Salem", "umm hayman": "Ali Sabah Al Salem",
  "jaber ali": "Jaber Al Ali", "jaber ahmad": "Jaber Al Ahmad", "fahad ahmad": "Fahad Al Ahmad",
  "saad abdullah": "Saad Al Abdullah", "jahraa": "Jahra", "jahrah": "Jahra",
  "sulaibiyah": "Sulaibiya", "sulaibikhat": "Sulaibikhat", "mutla": "Mutlaa", "mutlaa": "Mutlaa",
  "khiran": "Khairan", "wafrah": "Wafra", "zor": "Zour", "messilah": "Messila", "masayil": "Masayel",
  "abu fatira": "Abu Fatira", "abu futaira": "Abu Fatira", "west mishref": "Mubarak Al Abdullah (West Mishref)", "sea city": "Khairan", "sabah al ahmad sea city": "Khairan",
  "mutlaa city": "Mutlaa", "dubaiya": "Dhubaiya", "julaiaa": "Julaia", "nuwaiseeb": "Nuwaiseeb", "umm al aish": "Abdali",
  "mubarak abdullah": "Mubarak Al Abdullah (West Mishref)", "shuwaikh industrial": "Shuwaikh Industrial",
  "shuwaikh industrial area": "Shuwaikh Industrial", "shuwaikh": "Shuwaikh", "rai": "Rai",
  "kuwait": "Kuwait City", "capital": "Kuwait City", "sharq": "Sharq", "bnaid gar": "Bneid Al Qar", "bneid gar": "Bneid Al Qar",
};

type Entry = { key: string; area: string };
let ENTRIES: Entry[] | null = null;
function entries(): Entry[] {
  if (ENTRIES) return ENTRIES;
  const out: Entry[] = [];
  for (const [en, ar] of KUWAIT_AREAS) {
    out.push({ key: norm(en), area: en });
    out.push({ key: norm(ar), area: en });
  }
  for (const [k, v] of Object.entries(ALIASES)) out.push({ key: norm(k), area: v });
  // Longest first, so "West Abdullah Al Mubarak" wins over "Abdullah Al Mubarak",
  // and "Shuwaikh Industrial" over "Shuwaikh".
  ENTRIES = out.filter((e) => e.key).sort((a, b) => b.key.length - a.key.length);
  return ENTRIES;
}

/** The KUWAIT_AREAS English name the customer means, or "" when it cannot be told. */
export function matchArea(typed: string): string {
  const t = norm(typed);
  if (!t) return "";
  const list = entries();
  const exact = list.find((e) => e.key === t);
  if (exact) return exact.area;
  // The typed text holds an area name as whole words ("Salmiya block 10").
  const padded = ` ${t} `;
  const inside = list.find((e) => e.key.length >= 3 && padded.includes(` ${e.key} `));
  return inside ? inside.area : "";
}

export interface DeliveryQuote {
  /** English area name from the list ("" when unknown). */
  area: string;
  km: number | null;
  zone: DeliveryZone | "unknown";
  /** Fee before the free-delivery rule. */
  fee: number;
  /** True when the fee comes from the driver's rate list. */
  fromRateList?: boolean;
}

export function zoneForKm(km: number): DeliveryZone {
  if (km <= ZONE_LIMITS_KM.near) return "near";
  if (km <= ZONE_LIMITS_KM.mid) return "mid";
  if (km <= ZONE_LIMITS_KM.far) return "far";
  return "farthest";
}

/** Fee for what the customer typed in the Area box. Unknown area = near fee. */
export function quoteDelivery(typedArea: string, s: ZoneSettings): DeliveryQuote {
  const area = matchArea(typedArea);
  const km = area && typeof AREA_KM[area] === "number" ? AREA_KM[area] : null;
  const rate = area && typeof s.areaFees[area] === "number" ? s.areaFees[area] : null;
  const zone = km === null ? "unknown" : zoneForKm(km);
  if (rate !== null) return { area, km, zone, fee: rate, fromRateList: true };
  return { area, km, zone, fee: zone === "unknown" ? s.zoneFees.near : s.zoneFees[zone] };
}

/** True when the order is big enough for the shop to pay the near fee of the delivery. */
export function qualifiesForDeliveryHelp(subtotal: number, s: ZoneSettings): boolean {
  return subtotal > 0 && subtotal >= s.freeThreshold;
}

/** Fee the customer pays for this quote: on orders at/over the threshold the shop pays the near fee. */
export function zoneFeeFor(q: DeliveryQuote, subtotal: number, s: ZoneSettings): number {
  if (subtotal <= 0) return 0;
  if (!qualifiesForDeliveryHelp(subtotal, s)) return q.fee;
  const left = Math.round((q.fee - s.zoneFees.near) * 1000) / 1000;
  // A few fils left over (rate 1.999 - help 1.990) count as free delivery.
  return left < 0.05 ? 0 : left;
}

/** True when some area costs more than the near fee (so "free delivery" is not free everywhere). */
export function someAreasCostMore(s: ZoneSettings): boolean {
  const near = s.zoneFees.near;
  if (Object.values(s.areaFees).some((v) => v - near >= 0.05)) return true;
  // A zone fee only matters if some listed area without its own rate falls in that zone.
  return KUWAIT_AREAS.some(([en]) => {
    const km = AREA_KM[en];
    if (typeof km !== "number" || typeof s.areaFees[en] === "number") return false;
    return s.zoneFees[zoneForKm(km)] - near >= 0.05;
  });
}
