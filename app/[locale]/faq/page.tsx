import type { Metadata } from "next";
import Link from "next/link";
import { pageAlternates } from "@/lib/seo";
import { BUSINESS, RETURNS, arDays } from "@/lib/business";
import { getDeliverySettings } from "@/services/DeliveryService";
import { formatAmount } from "@/lib/delivery";
import { someAreasCostMore } from "@/lib/deliveryZones";

// Written here rather than from the admin page's saved text: the saved FAQ offered KNET/Visa
// online payment, which checkout doesn't have (orders are paid on delivery), and Google Merchant
// Center treats a mismatch like that as misrepresentation.
export const revalidate = 600;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'ar' ? "الأسئلة الشائعة | ABEERX" : "FAQs | ABEERX",
    alternates: pageAlternates(locale, '/faq'),
  };
}

export default async function FAQPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const isArabic = locale === 'ar';
  const s = await getDeliverySettings();
  const near = formatAmount(s.zoneFees.near);
  const free = formatAmount(s.freeThreshold);
  const varies = someAreasCostMore(s);
  const shipping = <Link href={`/${locale}/shipping-policy`} className="text-ring hover:underline">{isArabic ? "سياسة الشحن" : "Shipping Policy"}</Link>;
  const returns = <Link href={`/${locale}/returns-refunds`} className="text-ring hover:underline">{isArabic ? "سياسة الاسترجاع والاسترداد" : "Returns & Refunds policy"}</Link>;

  const qa: [string, React.ReactNode][] = isArabic ? [
    ["أين توصلون؟", "نوصل إلى جميع المحافظات والمناطق في دولة الكويت."],
    ["كم رسوم التوصيل؟", varies
      ? <>تبدأ من {near} د.ك وتعتمد على منطقتك، وتظهر بالضبط في صفحة الدفع قبل تأكيد الطلب. للطلبات بقيمة {free} د.ك أو أكثر التوصيل مجاني للمناطق القريبة. التفاصيل في {shipping}.</>
      : <>التوصيل مجاني للطلبات بقيمة {free} د.ك أو أكثر، وللطلبات الأقل الرسوم {near} د.ك. التفاصيل في {shipping}.</>],
    ["كم يستغرق التوصيل؟", "عادة من 24 إلى 48 ساعة داخل الكويت."],
    ["ما طرق الدفع المتاحة؟", "الدفع عند الاستلام: نقداً، أو بكي نت أو بالبطاقة عبر رابط دفع. تختار الطريقة في صفحة الدفع، ولا تدفع شيئاً قبل وصول طلبك."],
    ["كيف أتواصل معكم؟", <>بالهاتف أو واتساب على <span dir="ltr">{BUSINESS.phone}</span> ({BUSINESS.hours.ar})، أو بالبريد الإلكتروني {BUSINESS.email}.</>],
    ["ما نوع العطور التي تبيعونها؟", "نبيع عطور الدور العالمية وعطور الدور العربية والخليجية. كل منتج معروض باسم الدار التي صنعته، ولا نبيع عطراً باسم دار أخرى."],
    ["هل يمكنني إرجاع عطر؟", <>نعم، خلال {RETURNS.returnDays} {arDays(RETURNS.returnDays)} من الاستلام إذا كان غير مفتوح وفي عبوته الأصلية، ونرد المبلغ نقداً أو بتحويل بنكي خلال {RETURNS.refundDays} أيام. التفاصيل في {returns}.</>],
  ] : [
    ["Where do you deliver?", "We deliver to all governorates and areas of the State of Kuwait."],
    ["What does delivery cost?", varies
      ? <>From {near} KWD, depending on your area; checkout shows the exact fee before you confirm. Orders of {free} KWD or more get free delivery to nearby areas. Details are in our {shipping}.</>
      : <>Delivery is free on orders of {free} KWD or more; below that it is {near} KWD. Details are in our {shipping}.</>],
    ["How long does delivery take?", "Usually 24 to 48 hours inside Kuwait."],
    ["How can I pay?", "On delivery: in cash, or by KNET or card with a payment link. You choose at checkout and pay nothing until your order arrives."],
    ["How do I contact you?", <>Phone or WhatsApp {BUSINESS.phone} ({BUSINESS.hours.en}), or email {BUSINESS.email}.</>],
    ["What kind of perfumes do you sell?", "Perfumes from designer houses and from Arabic and Gulf houses. Every product is listed under the house that makes it, and we don't sell any perfume under another house's name."],
    ["Can I return a perfume?", <>Yes, within {RETURNS.returnDays} days of delivery if it is unopened and in its original packaging. Refunds are paid in cash or by bank transfer within {RETURNS.refundDays} days. See our {returns}.</>],
  ];

  return (
    <div className="container mx-auto px-4 py-16 max-w-4xl min-h-[60vh]">
      <h1 className="text-4xl font-serif text-foreground mb-8 text-center">
        {isArabic ? `الأسئلة الشائعة` : `Frequently Asked Questions (FAQs)`}
      </h1>
      <div className="bg-background border border-border p-8 md:p-12 shadow-sm text-muted-foreground leading-relaxed space-y-6">
        {qa.map(([q, a], i) => (
          <div key={i}>
            <h2 className="text-xl font-medium text-foreground mb-2">{i + 1}. {q}</h2>
            <p>{a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
