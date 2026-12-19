/**
 * Google Merchant Center flagged abeerx.com for "Misrepresentation" (Oct and Dec 2026). The
 * rules here keep the shop's product data from looking like counterfeits or careless data to
 * Google's checks. They run when the website reads the catalog (services/ProductService.ts),
 * so nothing in the POS has to change and every page, the sitemap and the feeds agree.
 *
 * 1. Brand names: one spelling per house ("ARMANI", "Armani" -> "Giorgio Armani";
 *    "CHRISTIAN DIOR" -> "Dior"; "HermÃ¨s" -> "Hermès").
 * 2. Typos in product names ("DAVID BECHAM" -> "DAVID BECKHAM").
 * 3. Designer perfume names on other houses' products. "CAPRIOLE Stronger With You
 *    Sandalwood" uses an Armani perfume name; next to an "authentic" claim Google reads that
 *    as a counterfeit. Inspired-by houses keep their products, minus the designer name, and
 *    those products stay out of the Google/Meta feed. A designer name on any other house is
 *    most likely a wrong brand in the POS; that product only leaves the feed.
 * 4. Descriptions: sentences that call a product a clone, dupe or "inspired by" a named
 *    designer perfume are dropped.
 */

import { cleanText } from "@/lib/productData";

// ---- brands ------------------------------------------------------------------------

// Same house, different name in the POS. Keys are brandKey() of the POS value.
const BRAND_ALIASES: Record<string, string> = {
  armani: "Giorgio Armani",
  giorgioarmani: "Giorgio Armani",
  christiandior: "Dior",
  dior: "Dior",
  ysl: "Yves Saint Laurent",
  yvessaintlaurent: "Yves Saint Laurent",
  dg: "Dolce & Gabbana",
  dolcegabbana: "Dolce & Gabbana",
  ch: "Carolina Herrera",
  ck: "Calvin Klein",
  hermes: "Hermès",
  chloe: "Chloé",
  lancome: "Lancôme",
  esteelauder: "Estée Lauder",
  gres: "Grès",
  volare: "Volaré",
  pretaporter: "Prêt à Porter",
  armaniprive: "Armani Privé",
  tomford: "Tom Ford",
  xerjoff: "Xerjoff",
  artemois: "Artemios",
  artemios: "Artemios",
  ardalzafaran: "Ard Al Zaafaran",
  ardalzaafaran: "Ard Al Zaafaran",
  gepralys: "Geparlys",
  geparlys: "Geparlys",
  lattafa: "Lattafa",
  lattafaperfumes: "Lattafa",
  qaedalfursanwhite: "Lattafa",
  lacoste: "Lacoste",
  lacostefragrances: "Lacoste",
  mercedes: "Mercedes-Benz",
  mercedesbenz: "Mercedes-Benz",
  stdupont: "S.T. Dupont",
  sherrer: "Jean-Louis Scherrer",
  jeanlouisscherrer: "Jean-Louis Scherrer",
  johanb: "Johan B",
  rosendomateu: "Rosendo Mateu",
  rosendomateuolfactiveexpressions: "Rosendo Mateu",
  thewoods: "The Woods Collection",
  thewoodscollection: "The Woods Collection",
  remymarquis: "Remy Marquis",
  remyforwomangold: "Remy Marquis",
  peryellis: "Perry Ellis",
  perryellis: "Perry Ellis",
  marly: "Parfums de Marly",
  parfumsdemarly: "Parfums de Marly",
  stella: "Stella McCartney",
  mfk: "Maison Francis Kurkdjian",
  maisonfranciskurkdjian: "Maison Francis Kurkdjian",
  jeanpaul: "Jean Paul Gaultier",
  jpg: "Jean Paul Gaultier",
  vr: "Viktor&Rolf",
  viktorrolf: "Viktor&Rolf",
  salvador: "Salvador Dali",
  nude: "Bill Blass",
  polo: "Ralph Lauren",
  safari: "Ralph Lauren",
  platinumpourhoome: "Platinum Pour Homme",
  maisonalhambra: "Maison Alhambra",
  alhambra: "Maison Alhambra",
  fragranceworld: "Fragrance World",
  fragrancedeluxe: "Fragrance Deluxe",
  unique: "Unique'e Luxury",
  uniqueeluxury: "Unique'e Luxury",
  stephanehumbertlucas777: "Stéphane Humbert Lucas 777",
  parfumsdenicolai: "Parfums de Nicolaï",
};

// Short names that are written in capitals on purpose.
const KEEP_UPPER = new Set(["mpf", "bdk", "dkny", "abeerx", "cr7"]);

// "Hermès" / "HERMES" / "Herm\u00e8s" -> "hermes"
export function brandKey(brand: string): string {
  return brand
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s\-.&'(/])([a-z])/g, (_, a, b) => a + b.toUpperCase());
}

/** One house, one spelling: alias first, otherwise ALL CAPS becomes Title Case. */
export function normalizeBrand(raw: unknown): string {
  const b = cleanText(raw);
  if (!b) return "";
  const key = brandKey(b);
  if (BRAND_ALIASES[key]) return BRAND_ALIASES[key];
  if (KEEP_UPPER.has(key)) return b.toUpperCase();
  if (b === b.toUpperCase() && /[A-Z]{2}/.test(b)) return titleCase(b);
  return b;
}

/**
 * After normalizeBrand, the same house can still appear as "Xerjoff" and "XERJOFF"-turned-
 * "Xerjoff" (fine) or "Hermès" and "Hermes" (not). Give every product of one house the
 * spelling most products already use, preferring one with accents or mixed case.
 */
export function unifyBrandSpellings<T extends { brand: string }>(products: T[]): void {
  const counts = new Map<string, Map<string, number>>();
  for (const p of products) {
    if (!p.brand) continue;
    const k = brandKey(p.brand);
    const m = counts.get(k) ?? new Map<string, number>();
    m.set(p.brand, (m.get(p.brand) ?? 0) + 1);
    counts.set(k, m);
  }
  const best = new Map<string, string>();
  for (const [k, m] of counts) {
    const score = (s: string) => (m.get(s) ?? 0) + (/[^\x00-\x7f]/.test(s) ? 1000 : 0) + (s !== s.toUpperCase() ? 100 : 0);
    best.set(k, [...m.keys()].sort((a, b) => score(b) - score(a))[0]);
  }
  for (const p of products) if (p.brand) p.brand = best.get(brandKey(p.brand)) ?? p.brand;
}

// ---- product name typos --------------------------------------------------------------

// Whole words in POS names (upper case). Only clear misspellings of a real word or name.
const NAME_TYPOS: Record<string, string> = {
  BECHAM: "BECKHAM",
  ARTEMOIS: "ARTEMIOS",
  HOOME: "HOMME",
  GEVECHY: "GIVENCHY",
  GIVENCY: "GIVENCHY",
  GIVENCHYANGE: "GIVENCHY ANGE",
  IRRESIATIBLE: "IRRESISTIBLE",
  "L'NTERDIT": "L'INTERDIT",
  ORGENZA: "ORGANZA",
  SUPERMACY: "SUPREMACY",
  PAEFUMS: "PARFUMS",
  ESSNTAL: "ESSENTIAL",
  COBLAT: "COBALT",
  WHTIE: "WHITE",
  SCULPHTURE: "SCULPTURE",
  RIVIRA: "RIVIERA",
  VELEVT: "VELVET",
  OCCEAN: "OCEAN",
  CHERY: "CHERRY",
  VOILET: "VIOLET",
  VALLY: "VALLEY",
  FEMMI: "FEMME",
  LATAFA: "LATTAFA",
  FURSHAN: "FURSAN",
  BADEAL: "BADEEL",
  AMOUGE: "AMOUAGE",
  AZAARO: "AZZARO",
  ASSEVCE: "ESSENCE",
  EXTRAITDEPARFUM: "EXTRAIT DE PARFUM",
  EAUDMOISELLE: "EAUDEMOISELLE",
  NASOMAT: "NASAMAT",
  EDPN: "EDP",
  PROFUME: "PROFUMO",
  INTENSLY: "INTENSELY",
};
const MULTI_WORD_TYPOS: [RegExp, string][] = [
  [/\bSUPRE MACY\b/g, "SUPREMACY"],
  [/\bFRANK OLIVER\b/g, "FRANCK OLIVIER"],
];

export function fixNameTypos(name: string): string {
  let n = name;
  for (const [re, to] of MULTI_WORD_TYPOS) n = n.replace(re, to);
  return n.replace(/[A-Za-z']+/g, (w) => NAME_TYPOS[w.toUpperCase()] ?? w);
}

// ---- designer perfume names ------------------------------------------------------------

// Houses that sell "inspired-by" versions of designer perfumes under their own name.
const INSPIRED_BY_HOUSES = new Set(
  [
    "Fragrance World", "Fragrance Deluxe", "Fragrance", "Maison Alhambra", "Capriole", "Paris Bleu", "Armaf",
    "Lattafa", "Afnan", "Artemios", "Geparlys", "Yves de Sistelle", "Riiffs", "Zimaya", "Emper", "Camara Perfumes",
    "Cavalier", "MPF", "Ard Al Zaafaran", "Al Wataniah", "Reyane Tradition", "Johan B", "Louis Oliver", "Pendora",
    "Jarrar", "Legend", "Bujairami", "Bendi", "Maison", "Mayson Legend", "Marc Avento", "Pacoma", "Volaré",
    "Tad Angel", "Estiara", "Elsatys", "Nusuk", "Khadlaj", "Asdaaf", "Al Rehab", "Arabiyat Perfumes", "Alezz Oud",
    "Ard Al Zafaran", "Amaran", "Superz.", "Shaya", "Emir", "Caporal", "Paradise", "Oops", "Iven", "Brandy",
  ].map(brandKey),
);

// Designer house and perfume names (upper case), and the houses allowed to use them.
// Puns ("STRANGER WITH YOU") count when they are one letter away from the real name.
const ARMANI = ["Giorgio Armani", "Emporio Armani", "Armani Privé"];
const DESIGNER_NAMES: [string[], string[]][] = [
  [["ARMANI", "STRONGER WITH YOU", "STRANGER WITH YOU", "STRONG WITH YOU", "ACQUA DI GIO", "SI PASSIONE"], ARMANI],
  [["SAUVAGE"], ["Dior", "Creed"]], // Creed's own "Neroli Sauvage"
  [["DIOR", "J'ADORE", "JADORE", "FAHRENHEIT", "OUD ISPAHAN"], ["Dior"]],
  [["CHANEL", "COCO MADEMOISELLE", "EGOISTE"], ["Chanel"]],
  [["YSL", "YVES SAINT LAURENT", "BLACK OPIUM", "LA NUIT DE L'HOMME", "YSL LIBRE"], ["Yves Saint Laurent"]],
  [["CREED", "AVENTUS", "SILVER MOUNTAIN WATER", "GREEN IRISH TWEED"], ["Creed"]],
  [["LAYTON", "PEGASUS", "DELINA", "HALTANE", "PARFUMS DE MARLY"], ["Parfums de Marly"]],
  [["BACCARAT ROUGE", "BACCARAT", "KURKDJIAN", "MFK"], ["Maison Francis Kurkdjian"]],
  [["TOM FORD", "TOMFORD", "TOBACCO VANILLE", "OUD WOOD", "LOST CHERRY", "NOIR EXTREME", "BITTER PEACH", "ROSE PRICK"], ["Tom Ford"]],
  [["ANGELS SHARE", "ANGELS' SHARE", "KILIAN"], ["Kilian"]],
  [["XERJOFF", "ERBA PURA", "NAXOS"], ["Xerjoff"]],
  [["HACIVAT"], ["Nishane"]],
  [["VERSACE", "DYLAN BLUE"], ["Versace"]],
  [["PACO RABANNE", "1 MILLION", "ONE MILLION", "LADY MILLION", "INVICTUS"], ["Paco Rabanne", "Rabanne"]],
  [["CAROLINA HERRERA", "BAD BOY", "212 VIP"], ["Carolina Herrera"]],
  [["GOOD GIRL"], ["Carolina Herrera", "Kilian"]], // Kilian's own "Good Girl Gone Bad"
  [["LANCOME", "LA VIE EST BELLE"], ["Lancôme"]],
  [["JEAN PAUL GAULTIER", "LE MALE", "ULTRA MALE"], ["Jean Paul Gaultier"]],
  [["SPICEBOMB", "FLOWERBOMB"], ["Viktor&Rolf", "Viktor & Rolf"]],
  [["DOLCE & GABBANA", "DOLCE&GABBANA"], ["Dolce & Gabbana"]],
  [["GUCCI"], ["Gucci"]],
  [["VALENTINO", "BORN IN ROMA"], ["Valentino"]],
  [["PRADA", "LUNA ROSSA"], ["Prada"]],
  [["GIVENCHY", "L'INTERDIT", "ANGE OU DEMON"], ["Givenchy"]],
  [["HERMES", "TERRE D'HERMES"], ["Hermès"]],
  [["MUGLER"], ["Mugler"]],
  [["MONTBLANC"], ["Montblanc"]],
  [["BVLGARI", "BULGARI"], ["Bvlgari"]],
  [["BURBERRY", "BUERBBERY"], ["Burberry"]],
  [["MIDNIGHT IN PARIS", "VAN CLEEF"], ["Van Cleef & Arpels"]],
  [["CARTIER"], ["Cartier"]],
  [["AMOUAGE"], ["Amouage"]],
  [["INITIO", "OUD FOR GREATNESS"], ["Initio"]],
  [["ROJA"], ["Roja Dove", "Roja"]],
  [["MANCERA", "RED TOBACCO"], ["Mancera"]],
  [["MONTALE", "INTENSE CAFE"], ["Montale"]],
  [["BYREDO"], ["Byredo"]],
  [["LE LABO", "SANTAL 33"], ["Le Labo"]],
  [["JO MALONE"], ["Jo Malone"]],
  [["HUGO BOSS"], ["Hugo Boss"]],
  [["DAVIDOFF", "COOL WATER"], ["Davidoff"]],
  [["YES I AM"], ["Cacharel"]],
];

const NAME_RULES = DESIGNER_NAMES.flatMap(([names, owners]) =>
  names.map((n) => ({
    name: n,
    re: new RegExp(`(?<![A-Z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['\u2019]?")}(?![A-Z0-9])`, "i"),
    owners: new Set(owners.map(brandKey)),
  })),
);

/** Designer names in `text` that the product's own brand does not own. */
export function foreignDesignerNames(text: string, brand: string): string[] {
  const own = brandKey(brand);
  return NAME_RULES.filter((r) => !r.owners.has(own) && r.re.test(text)).map((r) => r.name);
}

export function isInspiredByHouse(brand: string): boolean {
  return INSPIRED_BY_HOUSES.has(brandKey(brand));
}

/** "STRONGER WITH YOU SANDALWOOD EDP" minus "STRONGER WITH YOU" -> "SANDALWOOD EDP". */
export function removeNames(text: string, names: string[]): string {
  let t = text;
  // Longest first, so "YSL LIBRE" goes before "YSL".
  for (const n of [...names].sort((a, b) => b.length - a.length)) {
    const rule = NAME_RULES.find((r) => r.name === n);
    if (rule) t = t.replace(new RegExp(rule.re.source, "gi"), " ");
  }
  return t.replace(/\s*[-–|:]\s*$/, "").replace(/^\s*[-–|:]\s*/, "").replace(/\s+/g, " ").trim();
}

/**
 * The product's name without other houses' designer names. When little is left ("PEGASUS
 * EDP" -> "EDP"), the house's own name goes in front: "LEGEND EDP".
 */
export function nameWithoutDesignerNames(name: string, brand: string, names: string[]): string {
  const rest = removeNames(name, names);
  const own = brandKey(brand);
  const words = rest.split(/\s+/).filter((w) =>
    /[A-Za-z]{3,}/.test(w) && !/^(EDP|EDT|EDC|EDO|PARFUM|PERFUM|EXTRAIT|INTENSE|FOR|MEN|WOMEN|THE|BODY|MIST)$/i.test(w) && brandKey(w) !== own);
  if (words.length > 0) return rest;
  const b = brand.toUpperCase();
  return rest.toUpperCase().startsWith(b) ? rest : `${b} ${rest}`.trim();
}

// ---- descriptions -----------------------------------------------------------------------

const DUPE_WORDS = /\b(clones?|cloned|dupes?|knock-?offs?|replicas? of|copy of|alternative to|smells like|DNA of)\b/i;
const INSPIRED_BY = /\binspired by\b/i;

/**
 * Drops sentences that present the product as a copy of another house's perfume. "Inspired
 * by the energy of New York" stays; "inspired by Orto Parisi's Megamare" goes.
 */
export function cleanDescription(text: string, brand: string): string {
  if (!text) return text;
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text];
  const kept = sentences.filter((s) => {
    if (DUPE_WORDS.test(s)) return false;
    if (INSPIRED_BY.test(s) && foreignDesignerNames(s, brand).length > 0) return false;
    if (/\binspired by (legendary|iconic|famous|a famous|an iconic|a legendary)\b/i.test(s)) return false;
    // "100% original" only belongs on the designer houses' own bottles.
    if (/\b100\s*% (original|authentic)\b/i.test(s) && isInspiredByHouse(brand)) return false;
    return true;
  });
  return kept.join("").trim();
}
