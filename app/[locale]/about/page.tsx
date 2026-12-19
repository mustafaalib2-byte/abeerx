import type { Metadata } from "next";
import { pageAlternates, SITE_URL } from "@/lib/seo";
import Link from "next/link";
import { BUSINESS, storeJsonLd, whatsappLink } from "@/lib/business";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'ar' ? "من نحن | ABEERX" : "About ABEERX | Perfume Shop in Mubarakiya, Kuwait",
    description: locale === 'ar'
      ? "ABEERX محل عطور في سوق المباركية بمدينة الكويت، يبيع العطور العالمية والعربية في المحل وعبر الإنترنت."
      : "ABEERX is a perfume shop in the Al-Mubarakiya market, Kuwait City, selling designer and Arabic perfumes in store and online.",
    alternates: pageAlternates(locale, '/about'),
  };
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const isArabic = locale === 'ar';
  const h2 = "text-2xl font-serif text-foreground mb-4";
  const p = "text-muted-foreground leading-relaxed mb-4";

  return (
    <div className="container mx-auto px-4 py-16 md:py-24 max-w-4xl">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(storeJsonLd(SITE_URL)).replace(/</g, "\\u003c") }}
      />
      <h1 className="text-4xl md:text-5xl font-serif mb-8 text-foreground text-center">
        {isArabic ? "من نحن" : "About ABEERX"}
      </h1>

      <section className="mb-12">
        <p className={p}>
          {isArabic
            ? "ABEERX محل عطور في سوق المباركية التاريخي بمدينة الكويت. في محلنا يمكنك تجربة أي عطر قبل شرائه، ومن خلال هذا الموقع نوصل نفس العطور إلى جميع مناطق الكويت مع الدفع عند الاستلام."
            : "ABEERX is a perfume shop in the historic Al-Mubarakiya market in Kuwait City. In our shop you can try any perfume before you buy it, and through this website we deliver the same perfumes to every area of Kuwait, with cash on delivery."}
        </p>
        <p className={p}>
          {isArabic
            ? "نبيع نوعين من العطور: عطور الدور العالمية (مثل ديور وشانيل وأرماني وتوم فورد)، وعطور الدور العربية والخليجية (مثل لطافة وأفنان وأرماف وأرض الزعفران). كل عطر يُعرض باسم الدار التي صنعته، ويحمل كل منتج على الموقع اسم ماركته الحقيقية."
            : "We sell two kinds of perfume: designer houses (such as Dior, Chanel, Armani and Tom Ford) and Arabic and Gulf houses (such as Lattafa, Afnan, Armaf and Ard Al Zaafaran). Every perfume is listed under the house that makes it, and each product on this site shows its real brand."}
        </p>
        <p className={p}>
          {isArabic
            ? "المنتجات على الموقع هي نفس المخزون الموجود على رفوف محلنا، ونحدّث الأسعار والكميات من نظام البيع في المحل، لذلك ما تراه متوفراً هنا متوفر لدينا فعلاً."
            : "The products on this site are the same stock that sits on our shop shelves. Prices and stock come straight from the shop's till system, so what you see in stock here is really in stock."}
        </p>
      </section>

      {BUSINESS.storePhotos.length > 0 && (
        <section className="mb-12 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {BUSINESS.storePhotos.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt={isArabic ? `محل ABEERX في المباركية ${i + 1}` : `ABEERX shop in Mubarakiya, photo ${i + 1}`} className="w-full h-64 object-cover border border-border" loading="lazy" />
          ))}
        </section>
      )}

      <section className="mb-12">
        <h2 className={h2}>{isArabic ? "زورونا" : "Visit our shop"}</h2>
        <p className={p}>{isArabic ? BUSINESS.address.ar : BUSINESS.address.en}</p>
        {(isArabic ? BUSINESS.hours.ar : BUSINESS.hours.en) && (
          <p className={p}>{isArabic ? `ساعات العمل: ${BUSINESS.hours.ar}` : `Opening hours: ${BUSINESS.hours.en}`}</p>
        )}
        <p className={p}>
          {isArabic ? "الهاتف وواتساب: " : "Phone and WhatsApp: "}
          <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" dir="ltr" className="text-ring hover:underline">{BUSINESS.phone}</a>
          {" · "}
          <a href={`mailto:${BUSINESS.email}`} className="text-ring hover:underline">{BUSINESS.email}</a>
        </p>
        {BUSINESS.licenceNumber && (
          <p className={p}>{isArabic ? `رقم الرخصة التجارية: ${BUSINESS.licenceNumber}` : `Commercial licence no. ${BUSINESS.licenceNumber}`}</p>
        )}
      </section>

      <section className="mb-12">
        <h2 className={h2}>{isArabic ? "طلبك معنا" : "Ordering from us"}</h2>
        <ul className="list-disc ps-6 space-y-2 text-muted-foreground">
          <li>{isArabic ? "الدفع نقداً عند الاستلام." : "Payment is cash on delivery."}</li>
          <li>
            {isArabic ? "التوصيل لجميع مناطق الكويت. التفاصيل في " : "We deliver across Kuwait. Details are in our "}
            <Link href={`/${locale}/shipping-policy`} className="text-ring hover:underline">{isArabic ? "سياسة الشحن" : "Shipping Policy"}</Link>.
          </li>
          <li>
            {isArabic ? "الإرجاع والاسترداد موضحان في " : "Returns and refunds are explained in our "}
            <Link href={`/${locale}/returns-refunds`} className="text-ring hover:underline">{isArabic ? "سياسة الاسترجاع والاسترداد" : "Returns & Refunds policy"}</Link>.
          </li>
        </ul>
      </section>

      <div className="flex flex-wrap gap-4 justify-center">
        <Link href={`/${locale}/shop`} className="inline-block bg-ring text-white px-8 py-4 text-sm tracking-widest uppercase font-bold hover:bg-black transition-colors">
          {isArabic ? "تسوق الآن" : "Shop now"}
        </Link>
        <Link href={`/${locale}/contact`} className="inline-block border border-border px-8 py-4 text-sm tracking-widest uppercase font-bold hover:border-ring transition-colors">
          {isArabic ? "اتصل بنا" : "Contact us"}
        </Link>
      </div>
    </div>
  );
}
