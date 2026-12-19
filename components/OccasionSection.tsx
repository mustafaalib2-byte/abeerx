import type { Product } from "@/types/product";
import { kuwaitToday, occasionsOn, formatDay, type OccasionDef } from "@/lib/occasions";
import { saleWindowDays, type StoreSaleConfig } from "@/lib/discounts";
import { dailyShuffle } from "@/lib/dailyPick";
import type { FestiveSettings } from "@/services/PromoService";
import ProductRow from "./ProductRow";
import { FestiveArt } from "./Festive";

// Home page row for the occasion that is coming up or on (from the Baker's website):
// perfumes whose name, notes or accords match the occasion's words, mixed daily.
// For sale events (White Friday) it shows products that are on sale instead.

function productText(p: Product): string {
  const parts = [p.name, p.brand, p.gender, p.fragranceFamily, p.mainAccord, p.topNotes, p.heartNotes, p.baseNotes, p.occasion, ...(p.tags || [])];
  return ` ${parts.filter(Boolean).join(" ").toLowerCase().replace(/[^a-z0-9]+/g, " ")} `;
}

function pick(def: OccasionDef, products: Product[], limit = 12): Product[] {
  if (def.saleProducts) return dailyShuffle(products.filter((p) => p.salePrice && p.salePrice < p.price), def.id).slice(0, limit);
  const n = def.keywords.length;
  const regs = def.keywords.map((k) => new RegExp(` ${k.toLowerCase()}s? `));
  const scored: { p: Product; score: number }[] = [];
  for (const p of products) {
    const text = productText(p);
    let score = 0;
    regs.forEach((r, i) => { if (r.test(text)) score += n - i; }); // earlier words are the more specific ones
    if (score > 0) scored.push({ p, score: score + Math.min(5, (p.salesScore || 0) / 200) });
  }
  scored.sort((a, b) => b.score - a.score);
  return dailyShuffle(scored.slice(0, limit * 3).map((s) => s.p), def.id).slice(0, limit);
}

export default function OccasionSection({
  products, locale, festive, storeSale,
}: {
  products: Product[];
  locale: string;
  festive: FestiveSettings;
  storeSale: StoreSaleConfig | null;
}) {
  if (festive.off) return null;
  const today = kuwaitToday();
  const main = occasionsOn(today, festive.hidden, false, saleWindowDays(storeSale))[0];
  if (!main) return null;
  const items = pick(main.def, products.filter((p) => p.images?.[0]));
  if (items.length < 4) return null;
  const d = main.def;
  const ar = locale === "ar";
  const L = ar ? "ar" : "en";
  const when = main.daysToStart > 0
    ? (ar ? `يبدأ ${formatDay(main.start, L)}` : `from ${formatDay(main.start, L)}`)
    : (ar ? `حتى ${formatDay(main.end, L)}` : `until ${formatDay(main.end, L)}`);

  return (
    <div id="occasion" className="scroll-mt-28" style={{ background: d.colors[2] }}>
      <div className="container mx-auto px-4 pt-10">
        <span className="inline-flex items-center gap-2 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-white" style={{ background: d.colors[0] }}>
          <FestiveArt id={d.id} size={18} className="-my-1" />
          {d.name[L]} · <span className="font-normal normal-case tracking-normal">{when}</span>
        </span>
        <p className="mt-3 max-w-xl text-sm text-muted-foreground">{d.sub[L]}</p>
      </div>
      <ProductRow
        title={d.title[L]}
        titleColor={d.colors[0]}
        products={items}
        locale={locale}
        moreHref={d.saleProducts ? `/${locale}/shop` : `/${locale}/shop?q=${encodeURIComponent(d.keywords[0])}`}
        bare
      />
    </div>
  );
}
