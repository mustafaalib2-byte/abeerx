"use client";

import QuizNudge from "@/components/QuizNudge";
import { TrustCompact } from "@/components/TrustStrip";
import Image from "next/image";
import { useEffect, useState } from "react";
import { Product } from "@/types/product";
import { useCart } from "@/features/cart/CartContext";
import SprayExperience from "@/components/SprayExperience";
import StockRequest from "@/components/StockRequest";
import { DeliveryPromiseCard } from "@/components/DeliveryPromise";
import { trackViewItem } from "@/lib/analytics";

export default function ProductPageClient({ product, locale }: { product: Product, locale: string }) {
  const isArabic = locale === 'ar';
  
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  // Start on the first size that can be bought, not a sold-out or unpriced one.
  const firstAvailable = Math.max(0, (product.variants || []).findIndex(v => v.isAvailable && v.price > 0));
  const [selectedVariantIndex, setSelectedVariantIndex] = useState(firstAvailable);
  // ?v=2 opens that size. Google Shopping links each size (e.g. the tester) this way, so the
  // page shows the same price as the ad; a different price gets the store flagged by Google.
  useEffect(() => {
    const v = Number(new URLSearchParams(window.location.search).get('v'));
    if (Number.isInteger(v) && v >= 0 && v < (product.variants?.length || 0)) setSelectedVariantIndex(v);
  }, [product.variants]);
  const [quantity, setQuantity] = useState(1);
  const { addToCart } = useCart();

  const currentVariant = product.variants?.[selectedVariantIndex];
  const displayPrice = currentVariant ? currentVariant.price : product.price;
  const displaySalePrice = currentVariant ? currentVariant.salePrice : product.salePrice;
  const isAvailable = currentVariant ? currentVariant.isAvailable : product.isAvailable;

  // Meta Pixel: content_ids must match the catalog feed's g:id (variant sku, see api/feeds/google-shopping).
  const contentId = String(currentVariant?.sku || currentVariant?.key || product.sku);
  const pixelData = () => ({
    content_ids: [contentId],
    content_type: 'product',
    content_name: product.name,
    value: Number(displaySalePrice || displayPrice) || 0,
    currency: 'KWD',
  });
  // Snap Pixel: item_ids must match the catalog feed's g:id too (same as Meta).
  const snapData = (qty: number) => ({
    item_ids: [contentId],
    item_category: product.brand || 'Perfume',
    price: (Number(displaySalePrice || displayPrice) || 0) * qty,
    currency: 'KWD',
    number_items: qty,
  });
  useEffect(() => {
    trackViewItem(product, currentVariant); // GA4
    const w = window as unknown as { fbq?: (...args: unknown[]) => void; snaptr?: (...args: unknown[]) => void };
    let tries = 0, fbDone = false, snapDone = false;
    const t = setInterval(() => {
      if (!fbDone && typeof w.fbq === 'function') { w.fbq('track', 'ViewContent', pixelData()); fbDone = true; }
      if (!snapDone && typeof w.snaptr === 'function') { w.snaptr('track', 'VIEW_CONTENT', snapData(1)); snapDone = true; }
      if ((fbDone && snapDone) || ++tries > 20) clearInterval(t);
    }, 500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentId]);

  const handleAddToCart = () => {
    addToCart(product, currentVariant, quantity);
    const w = window as unknown as { fbq?: (...args: unknown[]) => void; snaptr?: (...args: unknown[]) => void };
    if (typeof w.fbq === 'function') w.fbq('track', 'AddToCart', { ...pixelData(), value: (Number(displaySalePrice || displayPrice) || 0) * quantity });
    if (typeof w.snaptr === 'function') w.snaptr('track', 'ADD_CART', snapData(quantity));
  };

  return (
    <div className="container mx-auto px-4 py-3 md:py-12">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-12">
        
        {/* Left: Image Gallery */}
        <div className="flex flex-col space-y-2 md:space-y-4">
          <div data-spray-anchor className="h-[30vh] min-h-[190px] md:h-auto md:aspect-square bg-secondary w-full relative border border-border">
            <Image 
              src={product.images[selectedImageIndex] || product.images[0] || '/placeholder.jpg'} 
              alt={product.name} 
              fill 
              priority 
              className="object-contain md:object-cover" 
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto md:grid md:grid-cols-4 md:gap-4 md:overflow-visible">
              {product.images.map((img, idx) => (
                <div 
                  key={idx} 
                  onClick={() => setSelectedImageIndex(idx)}
                  className={`h-12 w-12 shrink-0 md:h-auto md:w-auto md:aspect-square bg-secondary relative border cursor-pointer hover:opacity-80 transition-opacity ${
                    selectedImageIndex === idx ? 'border-ring' : 'border-border'
                  }`}
                >
                  <Image src={img} alt={`${product.name} ${idx + 1}`} fill className="object-cover" />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Info */}
        <div className="flex flex-col">
          <span className="text-xs md:text-sm tracking-widest uppercase text-muted-foreground mb-1 md:mb-2">
            {product.brand}
          </span>
          <h1 className="text-2xl md:text-4xl font-serif text-foreground mb-2 md:mb-4 pe-[150px] md:pe-[170px]">{product.name}</h1>
          
          <div className="text-xl md:text-2xl font-medium mb-3 md:mb-6 flex items-center gap-4">
            {displaySalePrice ? (
              <>
                <span className="text-red-600">{displaySalePrice.toFixed(2)} {product.currency}</span>
                <span className="text-lg text-muted-foreground line-through">{displayPrice.toFixed(2)} {product.currency}</span>
                <span className="text-sm bg-red-600 text-white px-2 py-1 uppercase tracking-wider font-bold">
                  {(currentVariant?.discountLabel || product.discountLabel) || `-${Math.round((1 - displaySalePrice / displayPrice) * 100)}% OFF`}
                </span>
              </>
            ) : (
              <span className="text-foreground">{displayPrice.toFixed(2)} {product.currency}</span>
            )}
          </div>

          {/* Variants */}
          {product.variants && product.variants.length > 0 && (
            <div className="mb-4 md:mb-8">
              <span className="block text-xs md:text-sm font-medium tracking-wider uppercase mb-2 md:mb-3 text-foreground">
                {isArabic ? "الحجم" : "Size"}
              </span>
              <div className="flex flex-wrap gap-2 md:gap-4">
                {product.variants.map((variant, idx) => (
                  <button
                    key={variant.sku}
                    onClick={() => setSelectedVariantIndex(idx)}
                    disabled={!variant.isAvailable}
                    className={`px-4 md:px-6 py-2 text-xs md:text-sm tracking-wider uppercase transition-colors border ${
                      selectedVariantIndex === idx
                        ? 'border-foreground bg-foreground text-background'
                        : 'border-border text-foreground hover:border-foreground'
                    } ${!variant.isAvailable ? 'opacity-40 cursor-not-allowed' : ''}`}
                  >
                    {variant.size
                      ? `${variant.size}${variant.isTester ? ` (${isArabic ? "تيستر" : "Tester"})` : ''}`
                      : (variant.isTester ? (isArabic ? "تيستر" : "Tester") : (isArabic ? "قياسي" : "Standard"))}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Spray & Smell bottle - sits just above Add to Cart */}
          <SprayExperience product={product} isArabic={isArabic} />

          {/* Quantity & Add to Cart */}
          <div className="flex items-center gap-3 md:gap-4 mb-6 md:mb-8">
            <div className="flex items-center border border-border">
              <button 
                className="px-4 py-3 text-foreground hover:bg-secondary transition-colors"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
              >-</button>
              <span className="px-4 py-3 min-w-[3rem] text-center text-foreground">{quantity}</span>
              <button 
                className="px-4 py-3 text-foreground hover:bg-secondary transition-colors"
                onClick={() => setQuantity(quantity + 1)}
              >+</button>
            </div>
            
            <button 
              onClick={handleAddToCart}
              disabled={!isAvailable}
              className={`flex-grow py-3 md:py-4 px-4 md:px-8 text-sm tracking-widest uppercase font-bold transition-colors ${
                isAvailable 
                  ? 'bg-ring text-white hover:bg-black' 
                  : 'bg-muted text-muted-foreground cursor-not-allowed'
              }`}
            >
              {!isAvailable 
                ? (isArabic ? "نفدت الكمية" : "Out of Stock")
                : (isArabic ? "أضف للسلة" : "Add to Cart")}
            </button>
          </div>

          {isAvailable && <DeliveryPromiseCard locale={locale} className="mb-6" />}
          <TrustCompact locale={locale} />

          {!isAvailable && (
            <StockRequest item={currentVariant?.key || product.name} sku={currentVariant?.sku || product.sku} size={currentVariant?.size} isArabic={isArabic} />
          )}

          <p className="text-muted-foreground mb-6 leading-relaxed">
            {(isArabic && product.descriptionAr) ? product.descriptionAr : product.description}
          </p>

          {/* Scent personality quiz: "a match for you" or the invitation to take it */}
          <QuizNudge product={product} locale={locale} />

          {/* Fragrance Profile Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8 bg-secondary p-6 border border-border">
            {product.gender && (
              <div>
                <span className="block text-xs uppercase tracking-widest text-muted-foreground mb-1">Gender</span>
                <span className="text-sm font-medium">{product.gender}</span>
              </div>
            )}
            {product.concentration && (
              <div>
                <span className="block text-xs uppercase tracking-widest text-muted-foreground mb-1">Concentration</span>
                <span className="text-sm font-medium">{product.concentration}</span>
              </div>
            )}
            {product.fragranceFamily && (
              <div>
                <span className="block text-xs uppercase tracking-widest text-muted-foreground mb-1">Scent Family</span>
                <span className="text-sm font-medium">{product.fragranceFamily}</span>
              </div>
            )}
            {product.mainAccord && (
              <div>
                <span className="block text-xs uppercase tracking-widest text-muted-foreground mb-1">Main Accord</span>
                <span className="text-sm font-medium">{product.mainAccord}</span>
              </div>
            )}
            {product.occasion && (
              <div>
                <span className="block text-xs uppercase tracking-widest text-muted-foreground mb-1">Occasion</span>
                <span className="text-sm font-medium">{product.occasion}</span>
              </div>
            )}
            {product.origin && (
              <div>
                <span className="block text-xs uppercase tracking-widest text-muted-foreground mb-1">Origin</span>
                <span className="text-sm font-medium">{product.origin}</span>
              </div>
            )}
          </div>

          {(product.topNotes || product.heartNotes || product.baseNotes) && (
            <div className="mb-8 border-t border-border pt-6">
              <h3 className="text-lg font-serif mb-4 uppercase tracking-widest">Fragrance Notes</h3>
              <div className="space-y-3">
                {product.topNotes && (
                  <div>
                    <span className="font-semibold text-sm uppercase tracking-wider">Top: </span>
                    <span className="text-sm text-muted-foreground">{product.topNotes}</span>
                  </div>
                )}
                {product.heartNotes && (
                  <div>
                    <span className="font-semibold text-sm uppercase tracking-wider">Heart: </span>
                    <span className="text-sm text-muted-foreground">{product.heartNotes}</span>
                  </div>
                )}
                {product.baseNotes && (
                  <div>
                    <span className="font-semibold text-sm uppercase tracking-wider">Base: </span>
                    <span className="text-sm text-muted-foreground">{product.baseNotes}</span>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}