/**
 * The shop's business details, in one place. The footer, the Contact, About, Returns and FAQ
 * pages and the schema.org data for Google all read them from here, so they always agree.
 * Google Merchant Center (Settings → Business info, Shipping and returns) must show exactly
 * the same details.
 */
export const BUSINESS = {
  name: "ABEERX",
  legalName: "ABEERX Perfumes",
  phone: "+965 98521807",
  phoneE164: "+96598521807",
  whatsapp: "96598521807",
  email: "abeerxperfumes@gmail.com",
  address: {
    en: "Shop No. 7, Qsar Ali Building, Gharabally Street (near Luluwa Center), Al-Mubarakiya, Kuwait City, Kuwait",
    ar: "محل رقم 7، عمارة قصر علي، شارع الغربللي (بالقرب من مركز لؤلؤة)، المباركية، مدينة الكويت، الكويت",
    street: "Shop No. 7, Qsar Ali Building, Gharabally Street, Al-Mubarakiya",
    city: "Kuwait City",
    country: "KW",
  },
  // Commercial licence number. Shown in the footer and on the About and Contact pages when set.
  licenceNumber: "",
  // Hours when customer service answers phone and WhatsApp. The website is an online shop:
  // the owner doesn't want it to invite walk-in customers (19 Dec 2026), so the address is
  // shown only as the registered business address, with no map, photos or "visit us".
  hours: {
    en: "10 AM to 10 PM",
    ar: "من 10 صباحاً إلى 10 مساءً",
  },
};

/** Returns and refunds. The Returns page, the FAQ and Merchant Center must all say this. */
export const RETURNS = {
  returnDays: 15, // days after delivery to ask for a return or exchange
  damagedReportHours: 12, // hours after delivery to report a damaged or wrong item
  refundDays: 7, // days to pay the refund after the returned item reaches the shop
};

/** Arabic word for "days" after a number: أيام for 3 to 10, يوماً for 11 and up. */
export const arDays = (n: number) => (n >= 3 && n <= 10 ? "أيام" : "يوماً");

export const whatsappLink = (text?: string) =>
  `https://wa.me/${BUSINESS.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/** schema.org data for the business (Contact and About pages). */
export function storeJsonLd(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: BUSINESS.name,
    legalName: BUSINESS.legalName,
    url: siteUrl,
    telephone: BUSINESS.phoneE164,
    email: BUSINESS.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: BUSINESS.address.street,
      addressLocality: BUSINESS.address.city,
      addressCountry: BUSINESS.address.country,
    },
    ...(BUSINESS.licenceNumber ? { identifier: { "@type": "PropertyValue", name: "Commercial licence", value: BUSINESS.licenceNumber } } : {}),
  };
}
