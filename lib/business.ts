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
  mapQuery: "ABEERX Perfumes, Gharabally Street, Al-Mubarakiya, Kuwait City",
  // Commercial licence number. Shown in the footer and on the About and Contact pages when set.
  licenceNumber: "",
  // Photos of the shop, in public/store/ (e.g. "/store/front.jpg"). Shown on the About page.
  storePhotos: [] as string[],
  // Opening hours. Shown on the Contact page when set.
  hours: {
    en: "",
    ar: "",
  },
};

/** Returns and refunds. The Returns page, the FAQ and Merchant Center must all say this. */
export const RETURNS = {
  returnDays: 3, // days after delivery to ask for a return or exchange
  damagedReportHours: 12, // hours after delivery to report a damaged or wrong item
  refundDays: 7, // days to pay the refund after the returned item reaches the shop
};

export const whatsappLink = (text?: string) =>
  `https://wa.me/${BUSINESS.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/** schema.org data for the physical shop (Contact and About pages). */
export function storeJsonLd(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Store",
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
