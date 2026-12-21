// Pages are rebuilt at most every 10 minutes. Every rebuild counts against the hosting plan,
// and Google crawls thousands of product pages, so 60 seconds used the plan up.
export const revalidate = 600;
import Link from "next/link";
import { ProductService } from "@/services/ProductService";
import { notFound, permanentRedirect } from "next/navigation";
import ProductPageClient from "./ProductPageClient";
import ProductLinkGrid from "@/components/ProductLinkGrid";
import { brandSlug, pageAlternates, SITE_URL } from "@/lib/seo";
import type { Metadata } from "next";

export async function generateMetadata({ params }: { params: Promise<{ locale: string, slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await ProductService.getProductBySlug(slug);
  if (!product) return { title: "Product Not Found" };
  
  return {
    title: product.seoTitle || `${product.name} | ABEERX`,
    description: product.seoDescription || product.shortDescription,
    alternates: pageAlternates(locale, `/product/${product.slug}`),
    openGraph: product.images?.[0] ? { images: [product.images[0]] } : undefined,
  };
}

export default async function ProductPage({ params }: { params: Promise<{ locale: string, slug: string }> }) {
  const { locale, slug } = await params;
  const isArabic = locale === 'ar';
  const products = await ProductService.getAllProducts();
  // An empty list means the catalog didn't load (e.g. right after a deploy). Throw instead of
  // answering 404: a 404 would be cached for 10 minutes, an error keeps the last good page.
  if (products.length === 0) throw new Error("Product catalog unavailable");
  const product = products.find(p => p.slug === slug);

  if (!product) {
    // Renamed product (lib/merchantSafety.ts): send old links and old search results on.
    const renamed = products.find(p => p.legacySlug === slug);
    if (renamed) permanentRedirect(`/${locale}/product/${renamed.slug}`);
    notFound();
  }

  // Links to other perfumes from the same house, so search engines can reach them too.
  const moreFromBrand = products
    .filter(p => p.brand === product.brand && p.slug !== product.slug)
    .slice(0, 8);

  // Product details for Google (schema.org), one offer per size, with the same price and link
  // as the Google Shopping feed, so Google can check that the page and the ad agree.
  const pageUrl = `${SITE_URL}/${locale}/product/${product.slug}`;
  const variants = product.variants?.length ? product.variants : [{ sku: product.sku, price: product.price, salePrice: product.salePrice, isAvailable: product.isAvailable, size: product.size || '' }];
  const offers = variants
    .map((v, i) => ({ v, i }))
    .filter(({ v }) => Number(v.price) > 0)
    .map(({ v, i }) => ({
      "@type": "Offer",
      sku: v.sku || product.sku,
      url: i === 0 ? pageUrl : `${pageUrl}?v=${i}`,
      price: Number(v.salePrice || v.price).toFixed(3),
      priceCurrency: product.currency || "KWD",
      availability: v.isAvailable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    }));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    gtin: /^\d{8,14}$/.test(product.sku) ? product.sku : undefined,
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
    image: product.images?.slice(0, 3),
    description: (product.description || product.shortDescription || '').slice(0, 500) || undefined,
    offers,
  };

  return (
    <>
      {offers.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      )}
      <ProductPageClient product={product} locale={locale} />
      {moreFromBrand.length > 0 && (
        <section className="container mx-auto px-4 pb-12">
          <div className="flex items-baseline justify-between mb-6">
            <h2 className="text-2xl font-serif text-foreground">
              {isArabic ? `المزيد من ${product.brand}` : `More from ${product.brand}`}
            </h2>
            <Link href={`/${locale}/brands/${brandSlug(product.brand)}`} className="text-sm text-ring hover:underline">
              {isArabic ? "عرض الكل" : "View all"}
            </Link>
          </div>
          <ProductLinkGrid products={moreFromBrand} locale={locale} />
        </section>
      )}
    </>
  );
}
