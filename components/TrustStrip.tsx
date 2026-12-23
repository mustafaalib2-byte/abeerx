"use client";

// "Why you can buy with confidence": only promises the shop really keeps (Merchant Center
// suspended the site once for misrepresentation, so every line here must stay true).
// "100% original" everywhere: owner's choice (21 Dec 2026); every bottle is the genuine
// product of the brand on its label (inspired-by houses included, under their own names).
// Wide row above the footer on every page; compact 2x2 under Add to Cart on product pages.
import { Banknote, MessageCircle, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { usePathname } from "next/navigation";
import { BUSINESS, RETURNS } from "@/lib/business";

type Item = { icon: typeof Truck; title: string; sub: string };

export function trustItems(ar: boolean): Item[] {
  const items: Item[] = [
    { icon: Banknote, title: ar ? "الدفع عند الاستلام" : "Pay on delivery", sub: ar ? "نقداً أو برابط دفع، عند وصول طلبك" : "Cash or payment link, when it arrives" },
    { icon: RotateCcw, title: ar ? `إرجاع خلال ${RETURNS.returnDays} يوماً` : `${RETURNS.returnDays}-day returns`, sub: ar ? "للعبوات غير المفتوحة" : "On unopened bottles" },
    { icon: Truck, title: ar ? "توصيل في نفس اليوم" : "Same-day delivery", sub: ar ? "إلى كل مناطق الكويت" : "Anywhere in Kuwait" },
    { icon: MessageCircle, title: ar ? "خبير عطور على واتساب" : "A perfume expert on WhatsApp", sub: ar ? `أشخاص حقيقيون، ${BUSINESS.hours.ar}` : `Real people, ${BUSINESS.hours.en}` },
  ];
  items.unshift({ icon: ShieldCheck, title: ar ? "عطور أصلية 100%" : "100% original perfumes", sub: ar ? "كل عبوة أصلية من الماركة المكتوبة عليها" : "Every bottle genuine, from the brand on the label" });
  return items;
}

export function TrustStrip({ locale }: { locale: string }) {
  const ar = locale === "ar";
  // The home page has its own "100% Original / Fast Delivery / …" row already.
  const path = usePathname() || "";
  if (path === `/${locale}` || path === "/") return null;
  return (
    <section className="border-t border-border bg-secondary/40 px-4 py-8">
      <h2 className="mb-6 text-center font-serif text-xl md:text-2xl">{ar ? "تسوّق بثقة" : "Shop with confidence"}</h2>
      <div className="container mx-auto grid grid-cols-2 gap-6 md:grid-cols-5">
        {trustItems(ar).map(({ icon: Icon, title, sub }, i) => (
          <div key={title} className={`flex flex-col items-center text-center ${i === 0 ? "col-span-2 md:col-span-1" : ""}`}>
            <Icon className="mb-2 h-7 w-7 text-amber-600" strokeWidth={1.5} />
            <span className="text-sm font-semibold">{title}</span>
            <span className="text-xs text-muted-foreground">{sub}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function TrustCompact({ locale }: { locale: string }) {
  const ar = locale === "ar";
  return (
    <div className="mb-6 grid grid-cols-2 gap-3 border border-border p-3">
      {trustItems(ar).map(({ icon: Icon, title, sub }, i) => (
        <div key={title} className={`flex items-start gap-2 ${i === 0 ? "col-span-2" : ""}`}>
          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" strokeWidth={1.5} />
          <span className="leading-tight">
            <span className="block text-xs font-semibold">{title}</span>
            <span className="block text-[11px] text-muted-foreground">{sub}</span>
          </span>
        </div>
      ))}
    </div>
  );
}
