import type { Metadata } from "next";
import Link from "next/link";
import { pageAlternates } from "@/lib/seo";
import { getDeliverySettings } from "@/services/DeliveryService";
import { formatAmount } from "@/lib/delivery";
import { someAreasCostMore } from "@/lib/deliveryZones";

// Written from the live delivery settings (the same ones checkout charges), so the page,
// checkout and Google Merchant Center's shipping settings can't drift apart. It used to show
// text saved from the admin page, which still said "flat 1.90 KWD" after delivery went by area.
export const revalidate = 600;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'ar' ? "سياسة الشحن | ABEERX" : "Shipping Policy | ABEERX",
    alternates: pageAlternates(locale, '/shipping-policy'),
  };
}

export default async function ShippingPolicyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const isArabic = locale === 'ar';
  const s = await getDeliverySettings();
  const near = formatAmount(s.zoneFees.near);
  const free = formatAmount(s.freeThreshold);
  const varies = someAreasCostMore(s);
  const highest = formatAmount(Math.max(s.zoneFees.near, ...Object.values(s.zoneFees), ...Object.values(s.areaFees)));
  const h2 = "text-xl font-medium text-foreground mt-8 mb-3";

  return (
    <div className="container mx-auto px-4 py-16 max-w-4xl min-h-[60vh]">
      <h1 className="text-4xl font-serif text-foreground mb-8 text-center">{isArabic ? "سياسة الشحن" : "Shipping Policy"}</h1>
      <div className="bg-background border border-border p-8 md:p-12 shadow-sm text-muted-foreground leading-relaxed space-y-3">
        {isArabic ? (
          <>
            <p>نوصل عطور ABEERX بسرعة وأمان إلى باب منزلك.</p>
            <h2 className={h2}>مناطق التوصيل</h2>
            <p>نوصل إلى جميع المحافظات والمناطق في دولة الكويت. لا نشحن خارج الكويت.</p>
            <h2 className={h2}>مدة التجهيز والتوصيل</h2>
            <ul className="list-disc ps-6 space-y-2">
              <li>نجهز الطلبات خلال 24 ساعة.</li>
              <li>يصل الطلب عادة خلال 24 إلى 48 ساعة من تأكيده.</li>
              <li>يتم التوصيل خلال ساعات العمل العادية، ويتواصل معك السائق بالهاتف أو واتساب لتحديد الوقت.</li>
            </ul>
            <h2 className={h2}>رسوم التوصيل</h2>
            <ul className="list-disc ps-6 space-y-2">
              {varies ? (
                <>
                  <li>تعتمد رسوم التوصيل على منطقتك: من {near} د.ك للمناطق القريبة حتى {highest} د.ك لأبعد المناطق. تظهر الرسوم بالضبط في صفحة الدفع بعد كتابة منطقتك وقبل تأكيد الطلب.</li>
                  <li>للطلبات بقيمة {free} د.ك أو أكثر: التوصيل مجاني للمناطق القريبة، وتدفع المناطق البعيدة فقط الفرق فوق {near} د.ك.</li>
                </>
              ) : (
                <>
                  <li>للطلبات بقيمة {free} د.ك أو أكثر: التوصيل مجاني.</li>
                  <li>للطلبات الأقل من {free} د.ك: رسوم التوصيل {near} د.ك.</li>
                </>
              )}
            </ul>
            <h2 className={h2}>الدفع</h2>
            <p>الدفع عند الاستلام، نقداً أو عبر رابط دفع.</p>
          </>
        ) : (
          <>
            <p>We deliver ABEERX perfumes quickly and safely to your door.</p>
            <h2 className={h2}>Where we deliver</h2>
            <p>We deliver to all governorates and areas of the State of Kuwait. We don&apos;t ship outside Kuwait.</p>
            <h2 className={h2}>Processing and delivery times</h2>
            <ul className="list-disc ps-6 space-y-2">
              <li>Orders are prepared within 24 hours.</li>
              <li>Delivery usually takes 24 to 48 hours from order confirmation.</li>
              <li>We deliver during normal business hours; the driver calls or WhatsApps you to agree the time.</li>
            </ul>
            <h2 className={h2}>Delivery charges</h2>
            <ul className="list-disc ps-6 space-y-2">
              {varies ? (
                <>
                  <li>The delivery fee depends on your area: from {near} KWD for nearby areas up to {highest} KWD for the farthest areas. Checkout shows your exact fee as soon as you type your area, before you confirm the order.</li>
                  <li>Orders of {free} KWD or more: free delivery to nearby areas; farther areas pay only the part above {near} KWD.</li>
                </>
              ) : (
                <>
                  <li>Orders of {free} KWD or more: free delivery.</li>
                  <li>Orders below {free} KWD: {near} KWD delivery fee.</li>
                </>
              )}
            </ul>
            <h2 className={h2}>Payment</h2>
            <p>You pay on delivery, in cash or by payment link (KNET or card).</p>
          </>
        )}
        <p className="pt-6 text-sm">
          <Link href={`/${locale}/returns-refunds`} className="text-ring hover:underline">{isArabic ? "سياسة الاسترجاع والاسترداد" : "Returns & Refunds"}</Link>
          {" · "}
          <Link href={`/${locale}/contact`} className="text-ring hover:underline">{isArabic ? "اتصل بنا" : "Contact us"}</Link>
        </p>
      </div>
    </div>
  );
}
