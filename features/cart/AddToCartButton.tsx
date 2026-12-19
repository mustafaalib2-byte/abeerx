"use client";

import React, { useState } from "react";
import { createPortal } from "react-dom";
import { useCart } from "./CartContext";
import { Product, ProductVariant } from "@/types/product";

const priceOf = (v: ProductVariant) => (v.salePrice || v.price);
const sizeLabel = (v: ProductVariant, ar: boolean) =>
  `${String(v.size || "").toUpperCase()}${v.isTester ? (ar ? " تستر" : " TESTER") : ""}`.trim() || (ar ? "قياسي" : "Standard");

// Size picker (from the Baker's website): when a perfume comes in more than one size (or as a
// tester), "Add to Cart" on a card first asks which one, instead of always adding the first.
function SizePicker({ product, locale, onClose }: { product: Product; locale: string; onClose: () => void }) {
  const { items, addToCart, updateQuantity } = useCart();
  const ar = locale === "ar";
  const variants = (product.variants || []).filter(v => v.isAvailable !== false);
  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center" dir={ar ? "rtl" : "ltr"} onClick={onClose}>
      <div className="absolute inset-0 bg-black/50" />
      <div className="relative w-full sm:max-w-md bg-background p-5 shadow-2xl animate-in slide-in-from-bottom-4 duration-200" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{product.brand}</p>
            <p className="font-serif text-lg text-foreground leading-tight">{product.name}</p>
            <p className="text-xs text-muted-foreground mt-1">{ar ? "اختر الحجم" : "Choose a size"}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={ar ? "إغلاق" : "Close"} className="text-2xl leading-none text-muted-foreground hover:text-foreground">×</button>
        </div>
        <ul className="space-y-2">
          {variants.map(v => {
            const qty = items.find(i => i.variant?.sku === v.sku)?.quantity || 0;
            return (
              <li key={v.sku} className={`flex items-center justify-between gap-3 border px-3 py-3 ${qty ? "border-ring" : "border-border"}`}>
                <div>
                  <p className="text-sm font-bold text-foreground">{sizeLabel(v, ar)}</p>
                  <p className="text-sm" dir="ltr">
                    {v.salePrice ? (
                      <><span className="text-red-600">{priceOf(v).toFixed(2)} KWD</span> <span className="text-xs text-muted-foreground line-through">{v.price.toFixed(2)}</span></>
                    ) : <span className="text-foreground">{v.price.toFixed(2)} KWD</span>}
                  </p>
                </div>
                {qty === 0 ? (
                  <button type="button" onClick={() => addToCart(product, v, 1, false)} className="bg-ring text-white text-xs uppercase tracking-wider font-bold px-4 py-2 hover:bg-black transition-colors">
                    {ar ? "أضف" : "Add"}
                  </button>
                ) : (
                  <div className="flex items-center border border-border text-foreground" dir="ltr">
                    <button type="button" onClick={() => updateQuantity(v.sku, qty - 1)} className="px-3 py-1 hover:bg-secondary">−</button>
                    <span className="px-2 py-1 text-xs min-w-[2rem] text-center font-bold">{qty}</span>
                    <button type="button" onClick={() => updateQuantity(v.sku, qty + 1)} className="px-3 py-1 hover:bg-secondary">+</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <button type="button" onClick={onClose} className="mt-4 w-full border border-foreground py-3 text-xs uppercase tracking-widest font-bold hover:bg-secondary">
          {ar ? "تم" : "Done"}
        </button>
      </div>
    </div>,
    document.body
  );
}

// "Add to Cart" control for product cards (e.g. homepage Featured Fragrances).
// First click adds the first listed size (the size/price the card shows) WITHOUT opening
// the side cart; the button then turns into a − qty + stepper right on the card.
// Pressing − at 1 removes the item and brings the "Add to Cart" button back.
export function AddToCartButton({ product, locale }: { product: Product; locale: string }) {
  const { items, addToCart, updateQuantity } = useCart();
  const isArabic = locale === "ar";
  const [picking, setPicking] = useState(false);
  const choices = (product.variants || []).filter(v => v.isAvailable !== false);
  const variant = product.variants?.[0];
  const sku = variant ? variant.sku : product.sku;
  const isAvailable = variant ? variant.isAvailable !== false : product.isAvailable !== false;

  const inCart = items.find(i => (i.variant ? i.variant.sku : i.product.sku) === sku);
  const qty = inCart ? inCart.quantity : 0;

  // Keep clicks on this control from ever triggering a surrounding card link.
  const stop = (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); };

  // More than one size: the button opens the size picker and shows how many are in the cart.
  if (choices.length > 1) {
    const inCartAll = items.filter(i => i.product.id === product.id).reduce((n, i) => n + i.quantity, 0);
    return (
      <>
        <button
          type="button"
          onClick={(e) => { stop(e); setPicking(true); }}
          className="text-xs uppercase tracking-wider font-bold hover:text-ring transition-colors text-end"
        >
          {inCartAll > 0
            ? (isArabic ? `في السلة (${inCartAll})` : `In cart (${inCartAll})`)
            : (isArabic ? `${choices.length} أحجام` : `${choices.length} sizes`)}
        </button>
        {picking && <SizePicker product={product} locale={locale} onClose={() => setPicking(false)} />}
      </>
    );
  }

  if (!isAvailable) {
    return (
      <button type="button" disabled className="text-xs uppercase tracking-wider font-bold opacity-40 cursor-not-allowed">
        {isArabic ? "نفدت الكمية" : "Out of Stock"}
      </button>
    );
  }

  if (qty === 0) {
    return (
      <button
        type="button"
        onClick={(e) => { stop(e); addToCart(product, variant, 1, false); }}
        className="text-xs uppercase tracking-wider font-bold hover:text-ring transition-colors"
      >
        {isArabic ? "أضف للسلة" : "Add to Cart"}
      </button>
    );
  }

  return (
    <div className="flex items-center border border-border text-foreground" dir="ltr">
      <button
        type="button"
        aria-label={isArabic ? "تقليل الكمية" : "Decrease quantity"}
        onClick={(e) => { stop(e); updateQuantity(sku, qty - 1); }}
        className="px-3 py-1 hover:bg-secondary transition-colors"
      >
        −
      </button>
      <span className="px-2 py-1 text-xs min-w-[2rem] text-center font-bold" aria-live="polite">{qty}</span>
      <button
        type="button"
        aria-label={isArabic ? "زيادة الكمية" : "Increase quantity"}
        onClick={(e) => { stop(e); updateQuantity(sku, qty + 1); }}
        className="px-3 py-1 hover:bg-secondary transition-colors"
      >
        +
      </button>
    </div>
  );
}
