import type { Metadata } from "next";
import { Inter, Playfair_Display, Noto_Kufi_Arabic } from "next/font/google";
import "@/app/globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { SITE_URL } from "@/lib/seo";

// Fonts
const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-heading" });
const kufiArabic = Noto_Kufi_Arabic({ subsets: ["arabic"], variable: "--font-arabic" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "ABEERX | Luxury Perfumes in Kuwait",
  description: "Discover your signature scent with ABEERX. Designer and Arabic perfumes, delivered across Kuwait.",
  // Google Merchant Center / Search Console site ownership (outputs <meta name="google-site-verification">)
  verification: { google: "fDI25SAyReAkHKEUIH8UEqFdTcdVDNz3A0FoBMHUNM4" },
  // Link previews (WhatsApp, Instagram, Facebook): the ABEERX logo unless a page sets its own.
  openGraph: { siteName: "ABEERX", type: "website", images: [{ url: "/og-default.jpg", width: 1200, height: 630, alt: "ABEERX Premium Perfumes" }] },
};

export async function generateStaticParams() {
  return [{ locale: 'en' }, { locale: 'ar' }];
}

import { CartProvider } from "@/features/cart/CartContext";
import { CartDrawer } from "@/features/cart/CartDrawer";
import { Analytics } from "@/components/Analytics";
import { AdClickTracker } from "@/components/AdClickTracker";
import { DeliveryProvider } from "@/features/delivery/DeliveryContext";
import { getDeliverySettings } from "@/services/DeliveryService";
import { getFestiveSettings, getStoreSale } from "@/services/PromoService";
import { saleWindowDays } from "@/lib/discounts";
import { FestiveProvider } from "@/lib/festiveContext";
import { FestiveBar } from "@/components/Festive";
import { FloatingButtons } from "@/components/FloatingButtons";
import { quizFaces } from "@/lib/scentQuiz";
import { TrustStrip } from "@/components/TrustStrip";

export default async function RootLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  const [delivery, festive, storeSale] = await Promise.all([getDeliverySettings(), getFestiveSettings(), getStoreSale()]);
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const fontVariables = `${inter.variable} ${playfair.variable} ${locale === 'ar' ? kufiArabic.variable : ''}`;

  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <body className={`${fontVariables} antialiased min-h-screen flex flex-col`}>
        <Analytics />
        <AdClickTracker />
        <DeliveryProvider value={delivery}>
        <FestiveProvider off={festive.off} hidden={festive.hidden} saleWindow={saleWindowDays(storeSale)}>
        <CartProvider>
          <Header locale={locale} />
          <FestiveBar locale={locale} />
          <CartDrawer locale={locale} />
          <main className="flex-grow pb-20 md:pb-0">
            {children}
          </main>
          <TrustStrip locale={locale} />
          <Footer />
          <FloatingButtons locale={locale} faces={quizFaces(locale)} />
        </CartProvider>
        </FestiveProvider>
        </DeliveryProvider>
      </body>
    </html>
  );
}
