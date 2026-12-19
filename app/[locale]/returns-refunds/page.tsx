import type { Metadata } from "next";
import Link from "next/link";
import { pageAlternates } from "@/lib/seo";
import { BUSINESS, RETURNS, whatsappLink } from "@/lib/business";

// This page used to show text saved from the admin page (Firebase abeerx/content). Google
// Merchant Center compares it with the return policy entered there, so it is now written
// here from lib/business.ts, and the Merchant Center settings must say the same.
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'ar' ? "الاسترجاع والاسترداد | ABEERX" : "Returns & Refunds | ABEERX",
    description: locale === 'ar'
      ? `إرجاع خلال ${RETURNS.returnDays} أيام، واسترداد المبلغ نقداً أو بتحويل بنكي خلال ${RETURNS.refundDays} أيام.`
      : `Return within ${RETURNS.returnDays} days of delivery. Refunds are paid in cash or by bank transfer within ${RETURNS.refundDays} days.`,
    alternates: pageAlternates(locale, '/returns-refunds'),
  };
}

export default async function ReturnsRefundsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const isArabic = locale === 'ar';
  const { returnDays, damagedReportHours, refundDays } = RETURNS;
  const h2 = "text-xl font-medium text-foreground mt-8 mb-3";
  const contact = (
    <>
      <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="text-ring hover:underline" dir="ltr">{BUSINESS.phone}</a>
      {isArabic ? " (هاتف وواتساب)، أو " : " (phone and WhatsApp), "}
      <a href={`mailto:${BUSINESS.email}`} className="text-ring hover:underline">{BUSINESS.email}</a>
      {isArabic ? "، أو زيارة محلنا في المباركية" : ", or visit our shop in Al-Mubarakiya"}
    </>
  );

  return (
    <div className="container mx-auto px-4 py-16 max-w-4xl min-h-[60vh]">
      <h1 className="text-4xl font-serif text-foreground mb-8 text-center">
        {isArabic ? `الاسترجاع والاسترداد` : `Returns & Refunds`}
      </h1>
      <div className="bg-background border border-border p-8 md:p-12 shadow-sm text-muted-foreground leading-relaxed space-y-3">
        {isArabic ? (
          <>
            <p>نريدك أن تكون راضياً تماماً عن طلبك من ABEERX. تتوافق هذه السياسة مع قانون حماية المستهلك في دولة الكويت.</p>

            <h2 className={h2}>1. مدة الإرجاع</h2>
            <p>يمكنك طلب إرجاع أو استبدال المنتج خلال <strong>{returnDays} أيام</strong> من تاريخ استلامه.</p>

            <h2 className={h2}>2. شروط الإرجاع</h2>
            <ul className="list-disc ps-6 space-y-2">
              <li>أن يكون العطر غير مستخدم وغير مفتوح، وفي عبوته الأصلية مع بقاء غلاف الحماية سليماً.</li>
              <li>أن يكون معه رقم الطلب أو إثبات الشراء.</li>
            </ul>
            <p>لأسباب صحية لا يمكننا قبول إرجاع العطور التي فُتحت أو استُخدمت، إلا إذا كانت تالفة أو غير صحيحة (انظر البند 3).</p>

            <h2 className={h2}>3. المنتجات التالفة أو الخاطئة</h2>
            <p>يرجى فحص الطلب عند استلامه. إذا وصلك منتج تالف أو معيب أو غير الذي طلبته، تواصل معنا خلال <strong>{damagedReportHours} ساعة</strong> من التوصيل مع صورة للمنتج. نستلمه منك مجاناً، ولك الاختيار بين استبداله بنفس المنتج أو استرداد كامل المبلغ بما فيه رسوم التوصيل.</p>

            <h2 className={h2}>4. كيفية طلب الإرجاع</h2>
            <p>تواصل معنا مع رقم الطلب عبر {contact}. يمكنك إحضار المنتج إلى المحل، أو نرتب استلامه من عنوانك.</p>

            <h2 className={h2}>5. تكلفة توصيل الإرجاع</h2>
            <ul className="list-disc ps-6 space-y-2">
              <li>المنتج التالف أو الخاطئ: الإرجاع مجاني.</li>
              <li>تغيير الرأي: الإرجاع مجاني إذا أحضرت المنتج إلى محلنا. إذا طلبت أن نستلمه من عنوانك، يدفع العميل رسوم التوصيل لمنطقته.</li>
            </ul>

            <h2 className={h2}>6. الاسترداد</h2>
            <ul className="list-disc ps-6 space-y-2">
              <li>نفحص المنتج المرتجع خلال يوم عمل واحد من وصوله إلينا ونبلغك بالنتيجة.</li>
              <li>بعد الموافقة، نرد لك ثمن المنتج كاملاً خلال <strong>{refundDays} أيام</strong>، نقداً في المحل أو بتحويل بنكي إلى حسابك (لأن الدفع يكون نقداً عند الاستلام).</li>
              <li>رسوم التوصيل الأصلية تُرد فقط إذا كان المنتج تالفاً أو خاطئاً.</li>
            </ul>

            <h2 className={h2}>7. الاستبدال</h2>
            <p>بدلاً من الاسترداد يمكنك استبدال المنتج بعطر آخر. إذا كان الجديد أغلى تدفع الفرق، وإذا كان أرخص نرد لك الفرق.</p>
          </>
        ) : (
          <>
            <p>We want you to be completely happy with your order from ABEERX. This policy follows the consumer protection law of the State of Kuwait.</p>

            <h2 className={h2}>1. Return period</h2>
            <p>You can ask to return or exchange an item within <strong>{returnDays} days</strong> of receiving it.</p>

            <h2 className={h2}>2. Conditions</h2>
            <ul className="list-disc ps-6 space-y-2">
              <li>The perfume must be unused and unopened, in its original packaging with the protective seal intact.</li>
              <li>You need your order number or proof of purchase.</li>
            </ul>
            <p>For hygiene reasons we can&apos;t take back a perfume that has been opened or used, unless it is damaged or wrong (see section 3).</p>

            <h2 className={h2}>3. Damaged or wrong items</h2>
            <p>Please check your order when it arrives. If an item is damaged, faulty or not what you ordered, contact us within <strong>{damagedReportHours} hours</strong> of delivery with a photo. We collect it free of charge, and you choose between a replacement of the same product or a full refund, including the delivery fee.</p>

            <h2 className={h2}>4. How to return an item</h2>
            <p>Contact us with your order number on {contact}. You can bring the item to our shop, or we arrange to collect it from your address.</p>

            <h2 className={h2}>5. Who pays for return delivery</h2>
            <ul className="list-disc ps-6 space-y-2">
              <li>Damaged or wrong item: the return is free.</li>
              <li>Change of mind: the return is free if you bring the item to our shop. If you ask us to collect it, you pay the delivery fee for your area.</li>
            </ul>

            <h2 className={h2}>6. Refunds</h2>
            <ul className="list-disc ps-6 space-y-2">
              <li>We inspect the returned item within one working day of receiving it and tell you the result.</li>
              <li>Once approved, we refund the full price of the item within <strong>{refundDays} days</strong>, in cash at our shop or by bank transfer to your account (orders are paid cash on delivery, so there is no card to refund to).</li>
              <li>The original delivery fee is refunded only when the item was damaged or wrong.</li>
            </ul>

            <h2 className={h2}>7. Exchanges</h2>
            <p>Instead of a refund you can exchange the item for another perfume. If the new one costs more you pay the difference; if it costs less we refund the difference.</p>
          </>
        )}
        <p className="pt-6 text-sm">
          <Link href={`/${locale}/contact`} className="text-ring hover:underline">{isArabic ? "اتصل بنا" : "Contact us"}</Link>
        </p>
      </div>
    </div>
  );
}
