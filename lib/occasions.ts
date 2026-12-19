/**
 * Festival / occasion calendar for the website's automatic festive look (from the Baker's website).
 *
 * - Every occasion knows how to work out its own dates for any year, so nobody
 *   has to type dates in. Islamic dates come from the Umm al-Qura calendar that
 *   browsers and Node already ship (Intl), with a small tabular fallback.
 * - Big occasions start showing 20+ days before, medium ones about 10, small
 *   ones 4. A bigger (higher priority) occasion always wins; the others that are
 *   on at the same time only show as small "also coming" chips.
 * - All dates are Kuwait dates (UTC+3, no daylight saving).
 */

export type Tier = "big" | "medium" | "small";

export type Motif =
  | "lantern"
  | "star"
  | "snow"
  | "heart"
  | "confetti"
  | "sparkle"
  | "egg"
  | "flower"
  | "ribbon"
  | "none";

export interface OccasionDef {
  id: string;
  tier: Tier;
  /** Higher wins when two occasions are on at the same time. */
  priority: number;
  /** Days before the start that the look switches on. */
  lead: number;
  name: { en: string; ar: string };
  /** Short greeting shown in the hero badge, footer and order confirmation. */
  greeting: { en: string; ar: string };
  /** Home page row heading and one-line description. */
  title: { en: string; ar: string };
  sub: { en: string; ar: string };
  emoji: string;
  motif: Motif;
  /** [main, second, light background] */
  colors: [string, string, string];
  /** Words looked for in product names, categories and colours. First = shop link search. */
  keywords: string[];
  /** Pick discounted products instead of keyword matches (sale events). */
  saleProducts?: boolean;
  /** Real dates of the occasion (Kuwait day numbers) that may touch gregorian year y. */
  dates: (y: number) => { start: number; end: number }[];
}

export interface ActiveOccasion {
  def: OccasionDef;
  start: number;
  end: number;
  /** Days until it starts (0 or less = it is on now). */
  daysToStart: number;
  /** Days left until the end (0 = last day). */
  daysToEnd: number;
}

/* ───────────────────────────── Day helpers ───────────────────────────── */

const DAY_MS = 86_400_000;
const KUWAIT_OFFSET_MS = 3 * 3_600_000;

/** Whole days since 1970-01-01 for a gregorian date. */
export function dayNum(y: number, m: number, d: number): number {
  return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS);
}

/** Today's day number in Kuwait. */
export function kuwaitToday(now = Date.now()): number {
  return Math.floor((now + KUWAIT_OFFSET_MS) / DAY_MS);
}

export function dayToDate(n: number): Date {
  return new Date(n * DAY_MS);
}

function dayParts(n: number) {
  const d = dayToDate(n);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), wd: d.getUTCDay() };
}

/** N-th weekday (0 = Sunday) of a month, e.g. 3rd Sunday of June. */
function nthWeekday(y: number, m: number, weekday: number, n: number): number {
  const first = dayNum(y, m, 1);
  const wd = dayParts(first).wd;
  return first + ((weekday - wd + 7) % 7) + (n - 1) * 7;
}

/* ───────────────────────────── Islamic (Hijri) dates ───────────────────────────── */

let hijriFmt: Intl.DateTimeFormat | null | undefined;

function getHijriFormatter(): Intl.DateTimeFormat | null {
  if (hijriFmt !== undefined) return hijriFmt;
  hijriFmt = null;
  for (const cal of ["islamic-umalqura", "islamic-civil", "islamic"]) {
    try {
      const f = new Intl.DateTimeFormat(`en-u-ca-${cal}-nu-latn`, {
        timeZone: "UTC",
        day: "numeric",
        month: "numeric",
        year: "numeric",
      });
      if (f.resolvedOptions().calendar.startsWith("islamic")) {
        hijriFmt = f;
        break;
      }
    } catch {
      /* try the next calendar */
    }
  }
  return hijriFmt;
}

/** Hijri {y, m, d} of a Kuwait day number, or null if the browser can't tell. */
function hijriOf(n: number): { y: number; m: number; d: number } | null {
  const f = getHijriFormatter();
  if (!f) return null;
  try {
    const parts = f.formatToParts(new Date(n * DAY_MS + 12 * 3_600_000));
    const get = (t: string) => parseInt(parts.find((p) => p.type === t)?.value ?? "", 10);
    const y = get("year");
    const m = get("month");
    const d = get("day");
    if (!y || !m || !d) return null;
    return { y, m, d };
  } catch {
    return null;
  }
}

/** Arithmetic (tabular) Islamic calendar: within a day or two of the real one. */
function tabularHijriToDay(hy: number, hm: number, hd: number): number {
  const jd =
    hd +
    Math.ceil(29.5 * (hm - 1)) +
    (hy - 1) * 354 +
    Math.floor((3 + 11 * hy) / 30) +
    1948439.5 -
    1;
  return Math.round(jd - 2440587.5);
}

const hijriCache = new Map<string, number>();

/** Kuwait day number of a Hijri date (Umm al-Qura when available). */
export function hijriToDay(hy: number, hm: number, hd: number): number {
  const key = `${hy}-${hm}-${hd}`;
  const hit = hijriCache.get(key);
  if (hit !== undefined) return hit;
  const guess = tabularHijriToDay(hy, hm, hd);
  let result = guess;
  for (const off of [0, -1, 1, -2, 2, -3, 3]) {
    const h = hijriOf(guess + off);
    if (h && h.y === hy && h.m === hm && h.d === hd) {
      result = guess + off;
      break;
    }
  }
  hijriCache.set(key, result);
  return result;
}

/** Hijri years that overlap gregorian year y. */
function hijriYearsFor(y: number): number[] {
  const hy = Math.floor((y - 622) * (33 / 32));
  return [hy - 1, hy, hy + 1, hy + 2];
}

/** Hijri-dated occasion: start (month, day), length in days. */
function hijri(month: number, day: number, lengthDays: number) {
  return (y: number) =>
    hijriYearsFor(y).map((hy) => {
      const start = hijriToDay(hy, month, day);
      return { start, end: start + lengthDays - 1 };
    });
}

/** Fixed gregorian date (month, day) lasting lengthDays. */
function fixed(month: number, day: number, lengthDays = 1) {
  return (y: number) => {
    const start = dayNum(y, month, day);
    return [{ start, end: start + lengthDays - 1 }];
  };
}

/* ───────────────────────────── The occasions (perfume shop) ───────────────────────────── */

const GIFT_WORDS = ["gift", "set", "coffret"];

export const OCCASIONS: OccasionDef[] = [
  {
    id: "eid-fitr",
    tier: "big",
    priority: 120,
    lead: 3, // takes over from Ramadan in its last days
    name: { en: "Eid al-Fitr", ar: "عيد الفطر" },
    greeting: { en: "Eid Mubarak", ar: "عيد مبارك" },
    title: { en: "Perfumes for Eid", ar: "عطور العيد" },
    sub: { en: "Oud, musk and amber for Eid visits, and gift sets for the family.", ar: "عود ومسك وعنبر لزيارات العيد، وأطقم هدايا للعائلة." },
    emoji: "✨",
    motif: "star",
    colors: ["#b8902f", "#1f6f6b", "#fbf6ea"],
    keywords: ["oud", ...GIFT_WORDS, "musk", "amber", "saffron", "rose", "oriental"],
    dates: hijri(10, 1, 4), // 3 days of Eid + 1 day buffer for the moon sighting
  },
  {
    id: "eid-adha",
    tier: "big",
    priority: 115,
    lead: 20,
    name: { en: "Eid al-Adha", ar: "عيد الأضحى" },
    greeting: { en: "Eid al-Adha Mubarak", ar: "عيد أضحى مبارك" },
    title: { en: "Perfumes for Eid al-Adha", ar: "عطور عيد الأضحى" },
    sub: { en: "Rich oud and amber scents and gift sets for family gatherings.", ar: "عطور العود والعنبر الفاخرة وأطقم الهدايا لتجمعات العائلة." },
    emoji: "🌙",
    motif: "star",
    colors: ["#b8862f", "#245b4a", "#fbf6ea"],
    keywords: ["oud", ...GIFT_WORDS, "musk", "amber", "saffron", "oriental"],
    dates: hijri(12, 9, 6), // Arafat day + 4 days of Eid + 1 day buffer
  },
  {
    id: "ramadan",
    tier: "big",
    priority: 110,
    lead: 20,
    name: { en: "Ramadan", ar: "رمضان" },
    greeting: { en: "Ramadan Kareem", ar: "رمضان كريم" },
    title: { en: "Ramadan & Ghabga scents", ar: "عطور رمضان والغبقة" },
    sub: { en: "Warm oud, amber and musk for Ramadan evenings and Ghabga gatherings.", ar: "عود وعنبر ومسك دافئ لليالي رمضان وتجمعات الغبقة." },
    emoji: "🌙",
    motif: "lantern",
    colors: ["#1f2a5a", "#c9a24a", "#f3f1fa"],
    keywords: ["oud", "amber", "musk", "oriental", "saffron", "incense", "rose", ...GIFT_WORDS],
    dates: (y) =>
      hijriYearsFor(y).map((hy) => ({
        start: hijriToDay(hy, 9, 1),
        end: hijriToDay(hy, 10, 1) - 1,
      })),
  },
  {
    id: "national",
    tier: "big",
    priority: 100,
    lead: 24, // the whole of "Hala February"
    name: { en: "Kuwait National Day", ar: "العيد الوطني" },
    greeting: { en: "Happy National Day, Kuwait", ar: "عيد وطني سعيد يا كويت" },
    title: { en: "National & Liberation Day", ar: "العيد الوطني وعيد التحرير" },
    sub: { en: "Celebrate Kuwait's big days with a signature scent.", ar: "احتفل بأيام الكويت بعطرك المميز." },
    emoji: "🇰🇼",
    motif: "confetti",
    colors: ["#007a3d", "#ce1126", "#f1f8f3"],
    keywords: ["oud", "musk", "amber", ...GIFT_WORDS],
    dates: fixed(2, 25, 2),
  },
  {
    id: "newyear",
    tier: "medium",
    priority: 80,
    lead: 10,
    name: { en: "New Year", ar: "رأس السنة" },
    greeting: { en: "Happy New Year", ar: "سنة سعيدة" },
    title: { en: "New Year night scents", ar: "عطور ليلة رأس السنة" },
    sub: { en: "Evening fragrances and gift sets to start the year.", ar: "عطور السهرة وأطقم الهدايا لبداية العام." },
    emoji: "🎉",
    motif: "confetti",
    colors: ["#b8902f", "#2b2b2b", "#faf6ec"],
    keywords: [...GIFT_WORDS, "evening", "night", "intense", "noir"],
    dates: (y) => [{ start: dayNum(y, 12, 31), end: dayNum(y + 1, 1, 1) }],
  },
  {
    id: "valentines",
    tier: "medium",
    priority: 75,
    lead: 10,
    name: { en: "Valentine's Day", ar: "عيد الحب" },
    greeting: { en: "Happy Valentine's", ar: "عيد حب سعيد" },
    title: { en: "Scents to say I love you", ar: "عطور تقول أحبك" },
    sub: { en: "Rose, floral and sweet fragrances, and gift sets for your loved one.", ar: "عطور الورد والزهور والحلوة، وأطقم هدايا لمن تحب." },
    emoji: "💗",
    motif: "heart",
    colors: ["#c2185b", "#ff7aa2", "#fff1f4"],
    keywords: ["rose", "love", "floral", "romance", ...GIFT_WORDS, "sweet"],
    dates: fixed(2, 14),
  },
  {
    id: "mothers",
    tier: "medium",
    priority: 75,
    lead: 10,
    name: { en: "Mother's Day", ar: "عيد الأم" },
    greeting: { en: "Happy Mother's Day", ar: "كل عام وأمي بخير" },
    title: { en: "A perfume for Mum", ar: "عطر لأمي" },
    sub: { en: "Floral, rose and musk perfumes she will love, and pretty gift sets.", ar: "عطور الزهور والورد والمسك التي ستحبها، وأطقم هدايا جميلة." },
    emoji: "💐",
    motif: "flower",
    colors: ["#b03a6f", "#8e6bbf", "#fdf2f7"],
    keywords: ["floral", "rose", "musk", "jasmine", ...GIFT_WORDS, "women"],
    dates: fixed(3, 21),
  },
  {
    id: "blackfriday",
    tier: "medium",
    priority: 60,
    lead: 7,
    name: { en: "White Friday", ar: "الجمعة البيضاء" },
    greeting: { en: "White Friday deals", ar: "عروض الجمعة البيضاء" },
    title: { en: "White Friday deals", ar: "عروض الجمعة البيضاء" },
    sub: { en: "Our best prices of the season on original perfumes.", ar: "أفضل أسعار الموسم على العطور الأصلية." },
    emoji: "🏷️",
    motif: "none",
    colors: ["#222222", "#c9a24a", "#f6f4ef"],
    keywords: ["offer", "sale"],
    saleProducts: true,
    dates: (y) => {
      const fri = nthWeekday(y, 11, 4, 4) + 1; // day after the 4th Thursday
      return [{ start: fri, end: fri + 3 }];
    },
  },
  {
    id: "fathers",
    tier: "small",
    priority: 35,
    lead: 4,
    name: { en: "Father's Day", ar: "يوم الأب" },
    greeting: { en: "Happy Father's Day", ar: "يوم أب سعيد" },
    title: { en: "A perfume for Dad", ar: "عطر لأبي" },
    sub: { en: "Woody, fresh and oud scents for him.", ar: "عطور خشبية ومنعشة وعود له." },
    emoji: "👔",
    motif: "none",
    colors: ["#24508f", "#6b4a3a", "#f1f5fb"],
    keywords: ["men", "woody", "oud", "leather", "fresh", ...GIFT_WORDS],
    dates: (y) => {
      const d = nthWeekday(y, 6, 0, 3);
      return [{ start: d, end: d }];
    },
  },
];

export const OCCASION_IDS = OCCASIONS.map((o) => o.id);

export function getOccasion(id: string): OccasionDef | undefined {
  return OCCASIONS.find((o) => o.id === id);
}

/* ───────────────────────────── Picking what's on ───────────────────────────── */

/**
 * Days before the start that an occasion shows. Sale events (White Friday)
 * get no lead unless the owner turns the sale countdown on: announcing a sale
 * days ahead makes buyers hold their orders until it starts.
 */
export function leadDays(def: OccasionDef, saleCountdownOn = false): number {
  return def.saleProducts && !saleCountdownOn ? 0 : def.lead;
}

/** Every occasion window (showFrom..end) that includes `today`, best first. */
export function occasionsOn(
  today: number,
  hidden: string[] = [],
  saleCountdownOn = false,
  /** A store sale set in admin (day numbers). A sale event it overlaps shows for the sale's days instead. */
  saleWindow: { from: number; to: number } | null = null,
): ActiveOccasion[] {
  const y = dayParts(today).y;
  const found: ActiveOccasion[] = [];
  for (const def of OCCASIONS) {
    if (hidden.includes(def.id)) continue;
    let best: ActiveOccasion | null = null;
    for (const yy of [y - 1, y, y + 1]) {
      let list: { start: number; end: number }[] = [];
      try {
        list = def.dates(yy);
      } catch {
        list = [];
      }
      for (const { start, end } of list) {
        if (def.saleProducts && saleWindow && saleWindow.from <= end && saleWindow.to >= start) {
          // The owner started this sale early (or moved it): follow the sale's own days.
          if (today >= saleWindow.from && today <= saleWindow.to) {
            const a: ActiveOccasion = {
              def,
              start: saleWindow.from,
              end: saleWindow.to,
              daysToStart: saleWindow.from - today,
              daysToEnd: saleWindow.to - today,
            };
            if (!best || a.start < best.start) best = a;
          }
          continue;
        }
        if (today >= start - leadDays(def, saleCountdownOn) && today <= end) {
          const a: ActiveOccasion = {
            def,
            start,
            end,
            daysToStart: start - today,
            daysToEnd: end - today,
          };
          if (!best || a.start < best.start) best = a;
        }
      }
    }
    if (best) found.push(best);
  }
  // Highest priority first; on a tie, the one happening sooner.
  found.sort((a, b) => b.def.priority - a.def.priority || a.start - b.start);
  return found;
}

/** Next real dates of one occasion from `today` (for the admin list). */
export function nextDates(def: OccasionDef, today: number): { start: number; end: number } | null {
  const y = dayParts(today).y;
  let best: { start: number; end: number } | null = null;
  for (const yy of [y - 1, y, y + 1, y + 2]) {
    let list: { start: number; end: number }[] = [];
    try {
      list = def.dates(yy);
    } catch {
      list = [];
    }
    for (const r of list) {
      if (r.end >= today && (!best || r.start < best.start)) best = r;
    }
  }
  return best;
}

/** "25 Dec" / "٢٥ ديسمبر" style short date. */
export function formatDay(n: number, lang: string): string {
  try {
    return dayToDate(n).toLocaleDateString(lang === "ar" ? "ar-KW" : "en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  } catch {
    const p = dayParts(n);
    return `${p.d}/${p.m}`;
  }
}

/** Countdown wording for the badge: "in 12 days", "tomorrow", "today", "now". */
export function countdownText(a: ActiveOccasion, lang: string): string {
  const ar = lang === "ar";
  const d = a.daysToStart;
  if (d > 1) return ar ? `بعد ${d} يوم` : `in ${d} days`;
  if (d === 1) return ar ? "غداً" : "tomorrow";
  if (d === 0) return ar ? "اليوم" : "today";
  return "";
}

/** Parse YYYY-MM-DD to a day number (used by the preview link). */
export function parseDayParam(s: string | null): number | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s.trim());
  if (!m) return null;
  return dayNum(+m[1], +m[2], +m[3]);
}
