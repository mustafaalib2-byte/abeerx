import type { Metadata } from "next";
import { pageAlternates } from "@/lib/seo";
// Rebuilt at most every 5 minutes (each rebuild counts against the hosting plan).
export const revalidate = 300;
import { ProductService } from "@/services/ProductService";
import Link from "next/link";
import Image from "next/image";
import { AddToCartButton } from "@/features/cart/AddToCartButton";
import HeroSlideshow from "@/components/HeroSlideshow";
import { dailyShuffle } from "@/lib/dailyPick";
import ProductRow from "@/components/ProductRow";
import Reviews from "@/components/Reviews";
import { DeliveryPromiseSection } from "@/components/DeliveryPromise";
import { brandSlug } from "@/lib/seo";
import OccasionSection from "@/components/OccasionSection";
import QuizTeaser from "@/components/QuizTeaser";
import { quizCandidates } from "@/lib/scentQuiz";
import { getFestiveSettings, getStoreSale } from "@/services/PromoService";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    alternates: pageAlternates(locale, ''),
  };
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const isArabic = locale === 'ar';
  
  // A fresh selection every day (changes at midnight Kuwait time).
  // Only in-stock perfumes with a photo and a price are in the catalogue to begin with.
  const [allProducts, festive, storeSale] = await Promise.all([ProductService.getAllProducts(), getFestiveSettings(), getStoreSale()]);
  const todays = dailyShuffle(allProducts.filter(p => p.images?.[0]));
  const featuredProducts = todays.slice(0, 8);

  // Hero slideshow: 10 different perfumes from today's selection (not the same as the featured grid)
  const heroPool = todays.length > 18 ? todays.slice(8, 18) : todays.slice(0, 10);
  const heroSlides = heroPool
    .map(p => ({ image: p.images[0], name: p.name, brand: p.brand, href: `/${locale}/product/${p.slug}` }));

  // Best Sellers: what the shop really sells most (POS bills of the last 90 days).
  const bestSellers = allProducts
    .filter(p => (p.salesScore || 0) > 0 && p.images?.[0])
    .sort((a, b) => (b.salesScore || 0) - (a.salesScore || 0))
    .slice(0, 12);

  // One swipe row per brand: brands with at least 6 perfumes on the website, a different
  // set of brands (and perfumes inside each) every day.
  const byBrand = new Map<string, typeof allProducts>();
  for (const p of allProducts) {
    if (!p.brand || !p.images?.[0]) continue;
    const list = byBrand.get(p.brand) || [];
    list.push(p);
    byBrand.set(p.brand, list);
  }
  const brandRows = dailyShuffle([...byBrand.entries()].filter(([, list]) => list.length >= 6), "brands")
    .slice(0, 5)
    .map(([brand, list]) => ({ brand, products: dailyShuffle(list, brand).slice(0, 12) }));

  return (
    <div className="flex flex-col w-full">
      {/* 1. Hero: slideshow of our own product photos */}
      {heroSlides.length > 0 ? (
        <HeroSlideshow slides={heroSlides} locale={locale} />
      ) : (
        <section className="relative w-full h-[60vh] bg-black flex flex-col items-center justify-between py-12 px-4 text-center">
          <h1 className="text-4xl md:text-6xl font-serif text-white">{isArabic ? "اكتشف عطرك المميز" : "Discover Your Signature Scent"}</h1>
          <Link href={`/${locale}/shop`} className="bg-ring text-white px-10 py-4 text-sm tracking-widest uppercase font-bold">{isArabic ? "تسوق الآن" : "Shop Now"}</Link>
        </section>
      )}

      {/* Same-day delivery promise (times from abeerx/settings/deliveryPromise) */}
      <DeliveryPromiseSection locale={locale} />

      {/* Scent personality quiz: the invitation, or "Picked for <personality>" after taking it */}
      <QuizTeaser locale={locale} candidates={quizCandidates(allProducts, 6)} />

      {/* Festival / occasion collection (only while an occasion is coming up or on) */}
      <OccasionSection products={allProducts} locale={locale} festive={festive} storeSale={storeSale} />

      {/* 2. Featured Categories */}
      <section className="py-20 px-4 container mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-8">
            {['Women', 'Men', 'Unisex', 'Oud'].map((category) => {
              const href = category === 'Oud' 
                ? `/${locale}/shop?family=Oud` 
                : `/${locale}/shop?gender=${category.toLowerCase()}`;
                
              return (
                <Link href={href} key={category} className="group cursor-pointer">
                  <div className="aspect-square bg-secondary flex items-center justify-center relative overflow-hidden mb-4 border border-border group-hover:border-ring transition-colors">
                    <div className="absolute inset-0 bg-foreground/5 group-hover:bg-foreground/10 transition-all duration-300 z-10" />
                    <span className="text-xl font-serif z-20 relative text-foreground">{category}</span>
                  </div>
                </Link>
              );
            })}
          </div>
      </section>

      {/* 2.5. Shop By Notes */}
      <section className="py-20 px-4 container mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-serif mb-4 text-foreground">
            {isArabic ? "تسوق حسب العائلة العطرية" : "Shop By Notes"}
          </h2>
          <div className="w-16 h-[1px] bg-ring mx-auto" />
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-5xl mx-auto">
          {[
            { name: 'Aquatic Fresh', label: 'Aquatic' },
            { name: 'Citrus', label: 'Citrus' },
            { name: 'Aromatic', label: 'Aromatic' },
            { name: 'Woody', label: 'Woody' },
            { name: 'Floral', label: 'Floral' },
            { name: 'Sweet Spicy', label: 'Spicy' },
            { name: 'Chypre Fruity', label: 'Fruity' },
            { name: 'Amber Oriental', label: 'Oriental' }
          ].map((note) => (
            <Link href={`/${locale}/shop?note=${note.label.toLowerCase()}`} key={note.name} className="group cursor-pointer flex flex-col items-center">
              <div className="w-40 h-40 md:w-48 md:h-48 rounded-full bg-secondary relative overflow-hidden mb-4 border-4 border-transparent group-hover:border-ring transition-colors shadow-lg">
                <Image 
                  src={`/images/notes/${note.label.toLowerCase()}.jpg`}
                  alt={note.name} 
                  fill 
                  sizes="(max-width: 768px) 192px, 192px"
                  className="object-cover group-hover:scale-110 transition-transform duration-700" 
                />
                {/* Translucent Banner */}
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 bg-black/40 backdrop-blur-sm py-2">
                  <p className="text-center text-white font-serif tracking-widest uppercase text-lg">{note.label}</p>
                </div>
              </div>
              <span className="text-xs uppercase tracking-widest text-muted-foreground">{note.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Best Sellers / Featured Products (Data from Firebase Adapter) */}
      <section className="py-20 bg-secondary px-4 border-t border-border">
        <div className="container mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-serif mb-4 text-foreground">
              {isArabic ? "العطور المميزة" : "Featured Fragrances"}
            </h2>
            <div className="w-16 h-[1px] bg-ring mx-auto" />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-8">
            {featuredProducts.map(product => (
              <div key={product.id} className="group flex flex-col bg-card p-2 sm:p-4 hover:shadow-lg transition-shadow border border-border">
                <Link href={`/${locale}/product/${product.slug}`} className="relative block aspect-square bg-secondary mb-2 sm:mb-4 overflow-hidden">
                  <Image 
                  src={product.images[0] || '/placeholder.jpg'} 
                  alt={product.name} 
                  fill 
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-500" 
                />
                  {product.salePrice ? (
                    <span className="absolute top-2 right-2 bg-red-600 text-white text-[10px] uppercase font-bold tracking-wider px-2 py-1 z-10">
                      {product.discountLabel || `-${product.discountPercentage}%`}
                    </span>
                  ) : null}
                  {product.isNewArrival && (
                    <span className="absolute top-2 left-2 bg-primary text-primary-foreground text-[10px] uppercase tracking-wider px-2 py-1 z-10">
                      New
                    </span>
                  )}
                </Link>
                <div className="flex-grow flex flex-col">
                  <span className="text-xs text-muted-foreground uppercase tracking-widest mb-1">{product.brand}</span>
                  <Link href={`/${locale}/product/${product.slug}`} className="text-sm sm:text-lg font-serif mb-1 sm:mb-2 group-hover:text-ring transition-colors line-clamp-2 sm:line-clamp-1 text-foreground">
                    {product.name}
                  </Link>
                  <div className="mt-auto flex items-center justify-between text-foreground">
                    {product.salePrice ? (
                      <span className="flex flex-col leading-tight">
                        <span className="font-medium text-red-600">{product.salePrice.toFixed(2)} {product.currency}</span>
                        <span className="text-xs text-muted-foreground line-through">{product.price.toFixed(2)}</span>
                      </span>
                    ) : (
                      <span className="font-medium">{product.price.toFixed(2)} {product.currency}</span>
                    )}
                    <AddToCartButton product={product} locale={locale} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3.5 Best Sellers (POS sales) and one row per brand */}
      <ProductRow
        title={isArabic ? "الأكثر مبيعاً" : "Best Sellers"}
        products={bestSellers}
        locale={locale}
        moreHref={`/${locale}/shop?sort=best-sellers`}
      />
      {brandRows.map((row, i) => (
        <ProductRow
          key={row.brand}
          title={row.brand}
          products={row.products}
          locale={locale}
          moreHref={`/${locale}/brands/${brandSlug(row.brand)}`}
          tinted={i % 2 === 0}
        />
      ))}

      {/* 3.6 Real customer reviews (hidden until there are some) */}
      <Reviews locale={locale} />

      {/* 4. Trust Section */}
      <section className="py-20 border-t border-border px-4 bg-background">
        <div className="container mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 text-center text-foreground">
          <div>
            <h3 className="font-serif text-lg mb-2">{isArabic ? "عطور أصلية 100%" : "100% Original Perfumes"}</h3>
            <p className="text-sm text-muted-foreground">
              {isArabic
                ? "كل عبوة أصلية، من الماركة المكتوبة عليها."
                : "Every bottle is genuine, from the brand on the label."}
            </p>
          </div>
          <div>
            <h3 className="font-serif text-lg mb-2">Fast Delivery</h3>
            <p className="text-sm text-muted-foreground">Express delivery across all of Kuwait.</p>
          </div>
          <div>
            <h3 className="font-serif text-lg mb-2">Pay on Delivery</h3>
            <p className="text-sm text-muted-foreground">Pay in cash or by payment link when your order arrives.</p>
          </div>
          <div>
            <h3 className="font-serif text-lg mb-2">Expert Support</h3>
            <p className="text-sm text-muted-foreground">Dedicated perfume specialists via WhatsApp.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
