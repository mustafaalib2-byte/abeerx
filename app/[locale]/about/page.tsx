import type { Metadata } from "next";
import { pageAlternates, SITE_URL } from "@/lib/seo";
import Link from "next/link";
import { BUSINESS, storeJsonLd, whatsappLink } from "@/lib/business";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'ar' ? "من نحن | ABEERX" : "About ABEERX | Online Perfume Store in Kuwait",
    description: locale === 'ar'
      ? "ABEERX متجر عطور إلكتروني في الكويت يبيع العطور العالمية والعربية مع التوصيل لجميع المناطق."
      : "ABEERX is an online perfume store in Kuwait selling designer and Arabic perfumes, delivered across Kuwait.",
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
            ? "ABEERX متجر عطور إلكتروني في الكويت. نوصل العطور إلى جميع مناطق الكويت خلال 24 إلى 48 ساعة، مع الدفع عند الاستلام نقداً أو عبر رابط دفع."
            : "ABEERX is an online perfume store in Kuwait. We deliver to every area of Kuwait within 24 to 48 hours, and you pay on delivery, in cash or by payment link."}
        </p>
        <p className={p}>
          {isArabic
            ? "نبيع نوعين من العطور: عطور الدور العالمية (مثل ديور وشانيل وأرماني وتوم فورد)، وعطور الدور العربية والخليجية (مثل لطافة وأفنان وأرماف وأرض الزعفران). كل عطر يُعرض باسم الدار التي صنعته، ويحمل كل منتج على الموقع اسم ماركته الحقيقية."
            : "We sell two kinds of perfume: designer houses (such as Dior, Chanel, Armani and Tom Ford) and Arabic and Gulf houses (such as Lattafa, Afnan, Armaf and Ard Al Zaafaran). Every perfume is listed under the house that makes it, and each product on this site shows its real brand."}
        </p>
        <p className={p}>
          {isArabic
            ? "نحدّث الأسعار والكميات مباشرة من مخزوننا، لذلك ما تراه متوفراً هنا متوفر لدينا فعلاً وجاهز للتوصيل."
            : "Prices and stock on this site come straight from our own inventory, so what you see in stock here is really in stock and ready to deliver."}
        </p>
      </section>

      <section className="mb-12">
        <h2 className={h2}>{isArabic ? "بيانات الشركة" : "Company details"}</h2>
        <p className={p}>{isArabic ? `العنوان المسجل: ${BUSINESS.address.ar}` : `Registered address: ${BUSINESS.address.en}`}</p>
        <p className={p}>
          {isArabic ? "خدمة العملاء (هاتف وواتساب): " : "Customer service (phone and WhatsApp): "}
          <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" dir="ltr" className="text-ring hover:underline">{BUSINESS.phone}</a>
          {` (${isArabic ? BUSINESS.hours.ar : BUSINESS.hours.en})`}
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
          <li>{isArabic ? "الدفع عند الاستلام، نقداً أو عبر رابط دفع." : "You pay on delivery, in cash or by payment link."}</li>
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
