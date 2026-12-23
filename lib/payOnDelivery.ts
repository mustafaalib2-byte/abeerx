// Pay on Delivery: the customer pays when the order arrives, by payment link or in cash.
// Nothing is charged on the website (no payment gateway is connected).
//
// The choice is saved on the web order as payOption, which the POS (public/admin.html), the
// bank's payment links Excel and the driver app already read. paymentMethod stays
// "Cash on Delivery" in the database: the POS uses that exact text to know the money is still
// to be collected, and any other text makes it treat the order as already paid.
export type PayOption = "cash" | "link";

export const PAY_ON_DELIVERY_VALUE = "Cash on Delivery";

export const PAY_OPTIONS: { id: PayOption; en: string; ar: string; hintEn: string; hintAr: string }[] = [
  {
    id: "cash", en: "Cash", ar: "نقداً",
    hintEn: "Pay the driver in cash when your order arrives.",
    hintAr: "ادفع نقداً للسائق عند وصول طلبك.",
  },
  {
    id: "link", en: "Payment link", ar: "رابط دفع",
    hintEn: "Pay by KNET or card with a payment link when your order arrives.",
    hintAr: "ادفع بكي نت أو بالبطاقة عبر رابط دفع عند وصول طلبك.",
  },
];

/** "Pay on delivery · Payment link". Orders from before the choice existed were all cash. */
export function payOnDeliveryLabel(payOption: string | undefined, isArabic: boolean): string {
  const o = PAY_OPTIONS.find((x) => x.id === payOption) || PAY_OPTIONS[0];
  return isArabic ? `الدفع عند الاستلام · ${o.ar}` : `Pay on delivery · ${o.en}`;
}
