import Link from "next/link";
import Image from "next/image";
import { Product } from "@/types/product";
import { AddToCartButton } from "@/features/cart/AddToCartButton";

// One swipeable row of products (home page Best Sellers and the brand rows, from the
// Baker's website). Server-rendered, so every product link is in the HTML.
export default function ProductRow({
  title, products, locale, moreHref, moreLabel, tinted = false,
}: {
  title: string;
  products: Product[];
  locale: string;
  moreHref?: string;
  moreLabel?: string;
  tinted?: boolean;
}) {
  if (products.length === 0) return null;
  return (
    <section className={`py-10 md:py-14 border-t border-border ${tinted ? "bg-secondary" : ""}`}>
      <div className="container mx-auto px-4">
        <div className="flex items-end justify-between gap-4 mb-5">
          <h2 className="text-2xl md:text-3xl font-serif text-foreground">{title}</h2>
          {moreHref && (
            <Link href={moreHref} className="text-xs uppercase tracking-widest text-ring hover:underline whitespace-nowrap">
              {moreLabel || (locale === "ar" ? "عرض الكل" : "See all")}
            </Link>
          )}
        </div>
        <div className="flex gap-3 sm:gap-6 overflow-x-auto snap-x snap-mandatory pb-3 -mx-4 px-4 [scrollbar-width:thin]">
          {products.map((product) => (
            <div key={product.id} className="group snap-start shrink-0 w-[44%] sm:w-[30%] lg:w-[22%] flex flex-col bg-card p-2 sm:p-4 border border-border hover:shadow-lg transition-shadow">
              <Link href={`/${locale}/product/${product.slug}`} className="relative block aspect-square bg-secondary mb-2 sm:mb-4 overflow-hidden">
                <Image
                  src={product.images[0] || "/placeholder.jpg"}
                  alt={product.name}
                  fill
                  sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 22vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </Link>
              <span className="text-[10px] sm:text-xs text-muted-foreground uppercase tracking-widest mb-1 line-clamp-1">{product.brand}</span>
              <Link href={`/${locale}/product/${product.slug}`} className="text-sm sm:text-base font-serif mb-2 group-hover:text-ring transition-colors line-clamp-2 text-foreground">
                {product.name}
              </Link>
              <div className="mt-auto flex items-center justify-between gap-2 text-foreground">
                <span className="text-sm font-medium whitespace-nowrap">{(product.salePrice || product.price).toFixed(2)} {product.currency}</span>
                <AddToCartButton product={product} locale={locale} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
