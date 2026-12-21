"use client";

import { RETURNS } from "@/lib/business";
import { useCart } from "./CartContext";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useDeliverySettings } from "@/features/delivery/DeliveryContext";
import { formatAmount } from "@/lib/delivery";
import { someAreasCostMore } from "@/lib/deliveryZones";
import { DeliveryPromiseCard } from "@/components/DeliveryPromise";
import { FestiveGreeting } from "@/components/Festive";

// A short burst of confetti when the cart reaches free delivery (once per visit).
function Confetti() {
  const colors = ["#c9a227", "#111111", "#e11d48", "#2563eb", "#16a34a"];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden z-10" aria-hidden>
      <style>{`@keyframes abx-fall{0%{transform:translateY(-20px) rotate(0)}100%{transform:translateY(110vh) rotate(720deg);opacity:.2}}`}</style>
      {Array.from({ length: 36 }, (_, i) => (
        <span
          key={i}
          style={{
            position: "absolute", top: 0, left: `${(i * 37) % 100}%`, width: 7, height: 11,
            background: colors[i % colors.length],
            animation: `abx-fall ${1.6 + (i % 5) * 0.25}s ease-in ${(i % 7) * 0.08}s forwards`,
          }}
        />
      ))}
    </div>
  );
}

export function CartDrawer({ locale }: { locale: string }) {
  const { items, isCartOpen, setIsCartOpen, removeFromCart, updateQuantity, cartTotal } = useCart();
  const isArabic = locale === 'ar';
  const delivery = useDeliverySettings();
  const threshold = delivery.freeThreshold;
  const reached = cartTotal > 0 && cartTotal >= threshold;
  // Some areas cost more than the near fee: there the shop pays only part of the delivery.
  const farAreasPay = someAreasCostMore(delivery);
  const progress = threshold > 0 ? Math.min(100, (cartTotal / threshold) * 100) : 100;

  // Confetti only when the cart crosses the free-delivery line, not every time it opens.
  const [burst, setBurst] = useState(false);
  const wasReached = useRef<boolean | null>(null);
  useEffect(() => {
    if (wasReached.current === false && reached) {
      let shown = false;
      try { shown = sessionStorage.getItem("abeerx_free_delivery_party") === "1"; } catch { /* ignore */ }
      if (!shown) {
        try { sessionStorage.setItem("abeerx_free_delivery_party", "1"); } catch { /* ignore */ }
        setBurst(true);
        const t = setTimeout(() => setBurst(false), 3000);
        wasReached.current = reached;
        return () => clearTimeout(t);
      }
    }
    wasReached.current = reached;
  }, [reached]);

  if (!isCartOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/50 z-50 transition-opacity"
        onClick={() => setIsCartOpen(false)}
      />
      
      {/* Drawer */}
      <div className={`fixed top-0 bottom-0 ${isArabic ? 'left-0' : 'right-0'} w-[75%] sm:w-96 bg-background z-50 shadow-2xl flex flex-col transition-transform transform translate-x-0`}>
        <div className="p-6 border-b border-border flex justify-between items-center bg-secondary">
          <div>
            <h2 className="text-xl font-serif text-foreground">{isArabic ? "سلة المشتريات" : "Your Cart"}</h2>
            <FestiveGreeting locale={locale} className="mt-1" />
          </div>
          <button onClick={() => setIsCartOpen(false)} className="text-muted-foreground hover:text-foreground">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>

        {burst && <Confetti />}

        {items.length > 0 && threshold > 0 && (
          <div className="px-6 pt-4 pb-3 border-b border-border">
            <p className="text-xs text-foreground mb-2">
              {reached
                ? (farAreasPay
                    ? (isArabic
                        ? `🎉 ندفع عنك ${formatAmount(delivery.zoneFees.near)} د.ك من التوصيل (مجاني للمناطق القريبة)`
                        : `🎉 We pay ${formatAmount(delivery.zoneFees.near)} KWD of your delivery (free to nearby areas)`)
                    : (isArabic ? "🎉 حصلت على توصيل مجاني!" : "🎉 You've got free delivery!"))
                : farAreasPay
                  ? (isArabic
                      ? <>أضف <strong>{formatAmount(threshold - cartTotal)} د.ك</strong> وندفع عنك {formatAmount(delivery.zoneFees.near)} د.ك من التوصيل</>
                      : <>Add <strong>{formatAmount(threshold - cartTotal)} KWD</strong> more and we pay {formatAmount(delivery.zoneFees.near)} KWD of the delivery</>)
                  : (isArabic
                      ? <>أضف <strong>{formatAmount(threshold - cartTotal)} د.ك</strong> للحصول على توصيل مجاني</>
                      : <>Add <strong>{formatAmount(threshold - cartTotal)} KWD</strong> more for free delivery</>)}
            </p>
            <div className="h-2 w-full bg-secondary overflow-hidden" dir="ltr">
              <div className={`h-full transition-all duration-500 ${reached ? "bg-green-600" : "bg-ring"}`} style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        <div className="flex-grow overflow-y-auto p-6 space-y-6">
          {items.length === 0 ? (
            <div className="text-center text-muted-foreground mt-12">
              <svg className="mx-auto w-12 h-12 mb-4 opacity-20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line></svg>
              <p>{isArabic ? "سلة المشتريات فارغة" : "Your cart is empty."}</p>
              <button 
                onClick={() => setIsCartOpen(false)}
                className="mt-6 text-sm tracking-widest uppercase font-bold text-ring hover:text-foreground"
              >
                {isArabic ? "مواصلة التسوق" : "Continue Shopping"}
              </button>
            </div>
          ) : (
            items.map(item => {
              const sku = item.variant ? item.variant.sku : item.product.sku;
              const price = item.variant ? (item.variant.salePrice || item.variant.price) : (item.product.salePrice || item.product.price);
              
              return (
                <div key={sku} className="flex gap-4 border-b border-border pb-4">
                  <Link
                    href={`/${locale}/product/${item.product.slug}`}
                    onClick={() => setIsCartOpen(false)}
                    className="relative w-20 h-20 bg-secondary flex-shrink-0 border border-border overflow-hidden"
                  >
                    {(item.variant?.imageUrl || item.product.images?.[0]) ? (
                      <Image src={item.variant?.imageUrl || item.product.images[0]} alt={item.product.name} fill sizes="80px" className="object-cover" />
                    ) : null}
                  </Link>
                  <div className="flex-grow flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start">
                        <h3 className="text-sm font-serif font-bold text-foreground line-clamp-1">{item.product.name}</h3>
                        <button onClick={() => removeFromCart(sku)} className="text-muted-foreground hover:text-destructive">×</button>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {item.variant ? (item.variant.size || (item.variant.isTester ? 'Tester' : 'Standard')) : 'Standard'}
                      </p>
                    </div>
                    <div className="flex justify-between items-end mt-2">
                      <div className="flex items-center border border-border">
                        <button className="px-2 py-1 hover:bg-secondary text-foreground" onClick={() => updateQuantity(sku, item.quantity - 1)}>-</button>
                        <span className="px-2 py-1 text-xs w-8 text-center text-foreground">{item.quantity}</span>
                        <button className="px-2 py-1 hover:bg-secondary text-foreground" onClick={() => updateQuantity(sku, item.quantity + 1)}>+</button>
                      </div>
                      <span className="text-sm font-bold text-foreground">{price.toFixed(2)} KWD</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-border bg-secondary">
            <DeliveryPromiseCard locale={locale} className="mb-4 bg-background" />
            <div className="flex justify-between items-center mb-6 text-foreground font-medium">
              <span>{isArabic ? "المجموع الفرعي" : "Subtotal"}</span>
              <span>{cartTotal.toFixed(2)} KWD</span>
            </div>
            <Link 
              href={`/${locale}/checkout`}
              onClick={() => setIsCartOpen(false)}
              className="block w-full text-center bg-ring text-white py-4 text-sm tracking-widest uppercase font-bold hover:bg-black transition-colors"
            >
              {isArabic ? "إتمام الطلب" : "Secure Checkout"}
            </Link>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              {isArabic ? `عطور أصلية 100% · الدفع عند الاستلام · إرجاع خلال ${RETURNS.returnDays} يوماً` : `100% original · Pay on delivery · ${RETURNS.returnDays}-day returns`}
            </p>
          </div>
        )}
      </div>
    </>
  );
}
