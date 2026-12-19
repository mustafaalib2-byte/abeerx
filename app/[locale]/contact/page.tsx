import type { Metadata } from "next";
import Link from "next/link";
import { pageAlternates, SITE_URL } from "@/lib/seo";
import { BUSINESS, storeJsonLd, whatsappLink } from "@/lib/business";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === "ar" ? "اتصل بنا | ABEERX" : "Contact Us | ABEERX Perfumes, Mubarakiya, Kuwait",
    description: locale === "ar"
      ? "زورونا في محلنا في المباركية أو تواصلوا معنا عبر الهاتف أو واتساب أو البريد الإلكتروني."
      : "Visit our perfume shop in Al-Mubarakiya, Kuwait City, or reach us by phone, WhatsApp or email.",
    alternates: pageAlternates(locale, "/contact"),
  };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const isArabic = locale === "ar";
  const hours = isArabic ? BUSINESS.hours.ar : BUSINESS.hours.en;
  const mapSrc = `https://www.google.com/maps?q=${encodeURIComponent(BUSINESS.mapQuery)}&output=embed`;
  const mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(BUSINESS.mapQuery)}`;

  const rows: { label: string; value: React.ReactNode }[] = [
    {
      label: isArabic ? "العنوان" : "Shop address",
      value: (
        <a href={mapLink} target="_blank" rel="noopener noreferrer" className="hover:text-ring">
          {isArabic ? BUSINESS.address.ar : BUSINESS.address.en}
        </a>
      ),
    },
    {
      label: isArabic ? "الهاتف" : "Phone",
      value: <a href={`tel:${BUSINESS.phoneE164}`} dir="ltr" className="hover:text-ring">{BUSINESS.phone}</a>,
    },
    {
      label: isArabic ? "واتساب" : "WhatsApp",
      value: (
        <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" dir="ltr" className="hover:text-ring">
          {BUSINESS.phone}
        </a>
      ),
    },
    {
      label: isArabic ? "البريد الإلكتروني" : "Email",
      value: <a href={`mailto:${BUSINESS.email}`} className="hover:text-ring">{BUSINESS.email}</a>,
    },
  ];
  if (hours) rows.push({ label: isArabic ? "ساعات العمل" : "Opening hours", value: hours });
  if (BUSINESS.licenceNumber) {
    rows.push({ label: isArabic ? "رقم الرخصة التجارية" : "Commercial licence no.", value: BUSINESS.licenceNumber });
  }

  return (
    <div className="container mx-auto px-4 py-16 max-w-5xl min-h-[60vh]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(storeJsonLd(SITE_URL)).replace(/</g, "\\u003c") }}
      />
      <h1 className="text-4xl font-serif text-foreground mb-4 text-center">{isArabic ? "اتصل بنا" : "Contact Us"}</h1>
      <p className="text-center text-muted-foreground mb-12 max-w-2xl mx-auto">
        {isArabic
          ? "ABEERX محل عطور في سوق المباركية بمدينة الكويت. زورونا لتجربة العطور قبل الشراء، أو تواصلوا معنا لأي سؤال عن طلب أو إرجاع."
          : "ABEERX is a perfume shop in the Al-Mubarakiya market in Kuwait City. Visit us to try any perfume before you buy, or contact us about an order, a return or a refund."}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
        <dl className="space-y-6 bg-background border border-border p-8 shadow-sm">
          {rows.map((r) => (
            <div key={r.label}>
              <dt className="text-sm uppercase tracking-widest text-muted-foreground mb-1">{r.label}</dt>
              <dd className="text-foreground leading-relaxed">{r.value}</dd>
            </div>
          ))}
          <div className="pt-2 flex flex-wrap gap-3">
            <a
              href={whatsappLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block bg-ring text-white px-6 py-3 text-sm tracking-widest uppercase font-bold hover:bg-black transition-colors"
            >
              {isArabic ? "راسلنا على واتساب" : "Message us on WhatsApp"}
            </a>
            <a
              href={`tel:${BUSINESS.phoneE164}`}
              className="inline-block border border-border px-6 py-3 text-sm tracking-widest uppercase font-bold hover:border-ring transition-colors"
            >
              {isArabic ? "اتصل الآن" : "Call us"}
            </a>
          </div>
        </dl>

        <div className="border border-border shadow-sm min-h-[320px]">
          <iframe
            title={isArabic ? "موقع المحل على الخريطة" : "Shop location on the map"}
            src={mapSrc}
            className="w-full h-full min-h-[320px]"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>

      <p className="text-center text-sm text-muted-foreground mt-12">
        {isArabic ? "للاسترجاع والاسترداد اقرأ " : "For returns and refunds, see our "}
        <Link href={`/${locale}/returns-refunds`} className="text-ring hover:underline">
          {isArabic ? "سياسة الاسترجاع والاسترداد" : "Returns & Refunds policy"}
        </Link>
        {isArabic ? "." : "."}
      </p>
    </div>
  );
}
