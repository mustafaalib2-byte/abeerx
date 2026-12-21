"use client";

import { useCart } from "@/features/cart/CartContext";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { db } from "@/firebase/clientApp";
import { ref, push, set } from "firebase/database";
import { use } from "react";
import { useDeliverySettings } from "@/features/delivery/DeliveryContext";
import { formatAmount } from "@/lib/delivery";
import { quoteDelivery, zoneFeeFor, qualifiesForDeliveryHelp, someAreasCostMore } from "@/lib/deliveryZones";
import { saveLastOrder } from "@/lib/orderTracking";
import { getAdClick } from "@/lib/adSource";
import { trackBeginCheckout } from "@/lib/analytics";
import { KUWAIT_AREAS, composeAddress } from "@/lib/kuwaitAddress";
import { DeliveryPromiseCard } from "@/components/DeliveryPromise";

// Payment options shown at checkout.
const PAYMENT_METHODS = ['Cash on Delivery'];

export default function CheckoutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  const { items, cartTotal, clearCart } = useCart();
  const delivery = useDeliverySettings();
  const isArabic = locale === 'ar';
  
  const [formData, setFormData] = useState({
    name: '', mobile: '', email: '', area: '', block: '', street: '', house: '', flat: '', notes: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Only cash on delivery for now. Online payment (KNET / cards) was never connected to a
  // payment gateway, so it must not be offered. To bring it back, add the methods to
  // PAYMENT_METHODS (top of this file) once /api/payment/create really takes the payment.
  const [paymentMethod, setPaymentMethod] = useState('Cash on Delivery');
  const [couponCode, setCouponCode] = useState('');
  const [couponError, setCouponError] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{code: string, type: string, value: number, min: number} | null>(null);
  // The scent quiz (/quiz) leaves its reward code here, so it's already typed in at checkout.
  useEffect(() => {
    try {
      const quizCode = window.localStorage.getItem('abeerx-quiz-coupon');
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after the page loads in the browser
      if (quizCode) setCouponCode((c) => c || quizCode);
    } catch { /* storage blocked */ }
  }, []);

  // ---- Precise delivery location (ticked by default) ----
  // Saved on the order as a Google Maps link; the POS prints it as a QR code on the delivery label.
  type GeoFix = { lat: number; lng: number; accuracy: number };
  const [shareLocation, setShareLocation] = useState(true);
  const [geo, setGeo] = useState<GeoFix | null>(null);
  const [geoStatus, setGeoStatus] = useState<'idle' | 'fetching' | 'ok' | 'denied' | 'error' | 'unsupported'>('idle');
  const geoRequest = useRef<Promise<GeoFix | null> | null>(null);

  const requestLocation = (): Promise<GeoFix | null> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('unsupported');
      return Promise.resolve(null);
    }
    if (geoRequest.current) return geoRequest.current; // one request at a time
    setGeoStatus('fetching');
    geoRequest.current = new Promise<GeoFix | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const fix = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: Math.round(pos.coords.accuracy) };
          setGeo(fix);
          setGeoStatus('ok');
          geoRequest.current = null;
          resolve(fix);
        },
        (err) => {
          setGeoStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'error');
          geoRequest.current = null;
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
      );
    });
    return geoRequest.current;
  };

  // GA4 "begin_checkout", once per visit to this page.
  const checkoutTracked = useRef(false);
  useEffect(() => {
    if (checkoutTracked.current || items.length === 0) return;
    checkoutTracked.current = true;
    trackBeginCheckout(items, cartTotal);
  }, [items, cartTotal]);

  // The browser's location prompt is NOT shown when checkout opens (user asked, 2026-12-20).
  // It appears only when the customer places the order (handleSubmit) or ticks the box again.

  const mapsUrlFor = (fix: GeoFix) => `https://www.google.com/maps?q=${fix.lat.toFixed(6)},${fix.lng.toFixed(6)}`;

  const applyCoupon = async () => {
    setCouponError('');
    if (!couponCode) return;
    try {
      const code = couponCode.toUpperCase().replace(/\s+/g, '');
      // Coupons are made in the website control page (abeerx.com/webadmin → Coupons), which
      // saves them in the POS database (abeerx-final). Older coupons live in the old copy
      // (abeerx-a9260), so look there when the code isn't in the new one.
      const read = (db: string) => fetch(`https://${db}-default-rtdb.firebaseio.com/abeerx/coupons/${encodeURIComponent(code)}.json`).then(r => r.ok ? r.json() : null).catch(() => null);
      const snap = (await read('abeerx-final')) || (await read('abeerx-a9260'));
      if (!snap || !snap.active) {
        setCouponError(isArabic ? 'كوبون غير صالح أو منتهي الصلاحية' : 'Invalid or expired coupon');
        setAppliedCoupon(null);
        return;
      }
      if (snap.min_order_value && cartTotal < snap.min_order_value) {
        setCouponError(isArabic ? `يجب أن يكون الطلب أكثر من ${snap.min_order_value} د.ك لاستخدام هذا الكوبون` : `Minimum order ${snap.min_order_value} KWD required`);
        setAppliedCoupon(null);
        return;
      }
      setAppliedCoupon({ code, type: snap.type, value: snap.value, min: snap.min_order_value || 0 });
      setCouponCode('');
    } catch (e) {
      setCouponError('Error verifying coupon');
    }
  };

  const calculateFinalTotal = () => {
    if (!appliedCoupon) return cartTotal;
    const minVal = Number(appliedCoupon.min) || 0;
    const cVal = Number(appliedCoupon.value) || 0;
    if (cartTotal < minVal) return cartTotal; // Security check
    if (appliedCoupon.type === 'percentage') {
      return Math.max(0, cartTotal - (cartTotal * (cVal / 100)));
    }
    return Math.max(0, cartTotal - cVal);
  };
  
  const finalTotal = calculateFinalTotal();
  // Fee by area (lib/deliveryZones.ts), picked from the Area box. Free delivery is judged on what
  // the customer pays for the goods (after any coupon): over the amount the shop pays the near
  // fee, so near areas are free and farther areas pay only the difference.
  const deliveryQuote = quoteDelivery(formData.area, delivery);
  const deliveryFee = zoneFeeFor(deliveryQuote, finalTotal, delivery);
  const deliveryHelped = qualifiesForDeliveryHelp(finalTotal, delivery);
  const grandTotal = finalTotal + deliveryFee;
  const amountToFreeDelivery = !deliveryHelped && finalTotal > 0 ? delivery.freeThreshold - finalTotal : 0;
  const areaTyped = formData.area.trim();
  // Some areas cost more than the near fee, so "free delivery" would not be true everywhere.
  const farAreasPay = someAreasCostMore(delivery);


  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return alert("Your cart is empty!");
    
    setIsSubmitting(true);
    
    try {
      let fix = shareLocation ? geo : null;
      if (shareLocation && !fix) {
        fix = await Promise.race([
          requestLocation(),
          // Longer wait: the customer may still be answering the browser's permission prompt.
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 25000)),
        ]);
      }

      const adClick = getAdClick();

      // Create the exact schema the POS expects for "Web Orders"
      const orderRef = push(ref(db, 'abeerx/webOrders'));
      const orderId = Date.now(); // We use timestamp for the numeric ID just like the POS does internally
      const orderNum = `W-${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`;
      
      const posOrder = {
        id: orderId,
        orderNum: orderNum,
        date: new Date().toISOString().split('T')[0],
        status: 'Pending',
        paymentMethod: paymentMethod === 'Cash on Delivery' ? 'Cash on Delivery' : 'Online Payment',
        total: grandTotal, deliveryFee,
        // Which area price was used (POS / driver can check it). Firebase rejects undefined values.
        deliveryZone: deliveryQuote.zone,
        ...(deliveryQuote.area ? { deliveryArea: deliveryQuote.area } : {}),
        ...(deliveryQuote.km !== null ? { deliveryKm: deliveryQuote.km } : {}),
        discount: appliedCoupon ? { code: appliedCoupon.code, value: cartTotal - finalTotal } : null, subtotal: cartTotal,
        customer: {
          name: formData.name,
          mobile: formData.mobile,
          email: formData.email,
          area: formData.area,
          // Kuwait Finder order: Block, Street, House, Flat (one line for the POS, labels and drivers)
          address: composeAddress({ block: formData.block, street: formData.street, house: formData.house, flat: formData.flat }),
          notes: formData.notes,
          // Only present when the customer shared their location (Firebase rejects undefined values)
          ...(fix ? { locationUrl: mapsUrlFor(fix), location: fix } : {})
        },
        // Google Ads click in the last 90 days -> the POS shows "From Ads" (admin.html webOrderSource)
        ...(adClick ? { trafficSource: 'ads', adClick } : { trafficSource: 'direct' }),
        items: items.map(i => ({
          item: i.product.name,
          qty: i.quantity,
          rate: i.variant ? (i.variant.salePrice || i.variant.price) : (i.product.salePrice || i.product.price),
          amount: i.quantity * (i.variant ? (i.variant.salePrice || i.variant.price) : (i.product.salePrice || i.product.price))
        }))
      };

      // Summary for the "Order confirmed" page (also used to report the sale to Google Ads / GA4 / Meta)
      const summary = {
        orderId, orderKey: orderRef.key || undefined, orderNum, date: posOrder.date,
        paymentMethod: paymentMethod === 'Cash on Delivery' ? 'Cash on Delivery' : paymentMethod,
        subtotal: cartTotal, discount: cartTotal - finalTotal, couponCode: appliedCoupon?.code,
        deliveryFee, total: grandTotal, currency: 'KWD' as const,
        customer: { name: formData.name, mobile: formData.mobile, email: formData.email, area: formData.area, address: posOrder.customer.address },
        items: items.map(i => ({
          sku: i.variant ? i.variant.sku : i.product.sku,
          name: i.product.name,
          brand: i.product.brand,
          size: i.variant ? (i.variant.isTester ? `${i.variant.size} Tester` : i.variant.size) : undefined,
          qty: i.quantity,
          price: i.variant ? (i.variant.salePrice || i.variant.price) : (i.product.salePrice || i.product.price),
          image: i.variant?.imageUrl || i.product.images?.[0],
        })),
      };

      // A secret key for the "tap to confirm" link the POS sends on WhatsApp
      // (abeerx/webOrderConfirm/<order key>/<secret key>; the confirm page saves the answer there).
      const makeConfirmKey = () => {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        const bytes = new Uint8Array(24);
        crypto.getRandomValues(bytes);
        return Array.from(bytes, b => chars[b % chars.length]).join('');
      };
      const saveConfirmKey = () => orderRef.key
        ? set(ref(db, `abeerx/webOrderConfirm/${orderRef.key}/${makeConfirmKey()}`), { s: 'new', at: Date.now() }).catch(err => console.warn('confirm key not saved', err))
        : Promise.resolve();
      // Ring the owner's phone (ntfy / Pushover). keepalive lets it finish while the page moves on.
      const ringOwner = () => {
        if (!orderRef.key) return;
        fetch('/api/order-alert', { method: 'POST', body: JSON.stringify({ key: orderRef.key }), keepalive: true })
          .catch(err => console.warn('order alert not sent', err));
      };

      if (paymentMethod === 'Cash on Delivery') {
        await set(orderRef, posOrder);
        await saveConfirmKey();
        ringOwner();
        saveLastOrder(summary);
        clearCart();
        window.location.href = `/${locale}/checkout/success?order=${encodeURIComponent(orderNum)}`;
      } else {
        // Here we would call our server-side MyFatoorah integration
        // const res = await fetch('/api/payment/create', { method: 'POST', body: JSON.stringify(posOrder) });
        // const { paymentUrl } = await res.json();
        // saveLastOrder(summary);  // keep this before leaving for the payment page
        // window.location.href = paymentUrl;

        // Mocking success for now
        await set(orderRef, posOrder);
        await saveConfirmKey();
        ringOwner();
        saveLastOrder(summary);
        clearCart();
        window.location.href = `/${locale}/checkout/success?order=${encodeURIComponent(orderNum)}`;
      }
    } catch (error) {
      console.error(error);
      alert("Failed to submit order. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <h1 className="text-3xl font-serif mb-6">{isArabic ? "سلة المشتريات فارغة" : "Your Cart is Empty"}</h1>
        <Link href={`/${locale}/shop`} className="text-ring hover:text-foreground font-medium underline uppercase tracking-widest text-sm">
          {isArabic ? "مواصلة التسوق" : "Continue Shopping"}
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-12 flex flex-col lg:flex-row gap-12">
      {/* Checkout Form */}
      <div className="flex-grow max-w-2xl">
        <h1 className="text-3xl font-serif mb-8 text-foreground">{isArabic ? "إتمام الطلب كزائر" : "Guest Checkout"}</h1>
        
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Customer Details */}
          <section>
            <h2 className="text-sm font-bold tracking-widest uppercase mb-4 text-muted-foreground border-b border-border pb-2">
              {isArabic ? "بيانات التواصل" : "Contact Information"}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input required name="name" onChange={handleInputChange} placeholder={isArabic ? "الاسم الكامل" : "Full Name"} className="w-full p-4 border border-border bg-background text-foreground focus:outline-none focus:border-ring" />
              <input required name="mobile" onChange={handleInputChange} placeholder="+965 " className="w-full p-4 border border-border bg-background text-foreground focus:outline-none focus:border-ring" />
              <input type="email" name="email" onChange={handleInputChange} placeholder={isArabic ? "البريد الإلكتروني (اختياري)" : "Email (Optional)"} className="w-full p-4 border border-border bg-background text-foreground focus:outline-none focus:border-ring md:col-span-2" />
            </div>
          </section>

          {/* Delivery Details */}
          <section>
            <h2 className="text-sm font-bold tracking-widest uppercase mb-4 text-muted-foreground border-b border-border pb-2">
              {isArabic ? "عنوان التوصيل" : "Delivery Address (Kuwait)"}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input required name="area" list="kuwait-areas" autoComplete="off" onChange={handleInputChange} placeholder={isArabic ? "المنطقة" : "Area (e.g. Salmiya)"} className="w-full p-4 border border-border bg-background text-foreground focus:outline-none focus:border-ring md:col-span-3" />
              {/* Area suggestions (free text still allowed) */}
              <datalist id="kuwait-areas">
                {KUWAIT_AREAS.map(([en, ar]) => <option key={en} value={isArabic ? ar : en} />)}
              </datalist>
              {areaTyped && finalTotal > 0 && (
                <p className="md:col-span-3 -mt-2 text-xs text-muted-foreground" aria-live="polite">
                  🚚 {!deliveryQuote.area
                    ? (isArabic
                        ? `رسوم التوصيل ${deliveryQuote.fee.toFixed(3)} د.ك (اختر منطقتك من القائمة إن وجدت)`
                        : `Delivery ${deliveryQuote.fee.toFixed(3)} KWD (pick your area from the list if it is there)`)
                    : deliveryFee === 0
                      ? (isArabic ? `توصيل مجاني إلى ${areaTyped} 🎉` : `Free delivery to ${deliveryQuote.area} 🎉`)
                      : deliveryHelped
                        ? (isArabic
                            ? `التوصيل إلى ${areaTyped}: ${deliveryFee.toFixed(3)} د.ك (ندفع عنك ${delivery.zoneFees.near.toFixed(3)} من ${deliveryQuote.fee.toFixed(3)} د.ك)`
                            : `Delivery to ${deliveryQuote.area}: ${deliveryFee.toFixed(3)} KWD (we pay ${delivery.zoneFees.near.toFixed(3)} of ${deliveryQuote.fee.toFixed(3)} KWD)`)
                        : (isArabic
                            ? `رسوم التوصيل إلى ${areaTyped}: ${deliveryFee.toFixed(3)} د.ك`
                            : `Delivery to ${deliveryQuote.area}: ${deliveryFee.toFixed(3)} KWD`)}
                </p>
              )}
              <input required name="block" onChange={handleInputChange} placeholder={isArabic ? "قطعة" : "Block"} className="w-full p-4 border border-border bg-background text-foreground focus:outline-none focus:border-ring" />
              <input required name="street" onChange={handleInputChange} placeholder={isArabic ? "شارع" : "Street"} className="w-full p-4 border border-border bg-background text-foreground focus:outline-none focus:border-ring" />
              <input required name="house" onChange={handleInputChange} placeholder={isArabic ? "منزل / مبنى" : "House/Bldg"} className="w-full p-4 border border-border bg-background text-foreground focus:outline-none focus:border-ring" />
              <input name="flat" onChange={handleInputChange} placeholder={isArabic ? "شقة / دور (اختياري)" : "Flat / Floor (optional)"} className="w-full p-4 border border-border bg-background text-foreground focus:outline-none focus:border-ring md:col-span-3" />
              <textarea name="notes" onChange={handleInputChange} placeholder={isArabic ? "ملاحظات التوصيل (اختياري)" : "Additional Directions (Optional)"} className="w-full p-4 border border-border bg-background text-foreground focus:outline-none focus:border-ring md:col-span-3 resize-none h-24" />
            </div>

            <div className="mt-4 p-4 border border-border bg-secondary">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareLocation}
                  onChange={(e) => { setShareLocation(e.target.checked); if (e.target.checked && !geo) requestLocation(); }}
                  className="mt-1 accent-ring w-4 h-4"
                />
                <span className="text-sm text-foreground">
                  {isArabic ? "📍 مشاركة موقعي الدقيق لتوصيل أسرع (موصى به)" : "📍 Share my exact location for faster delivery (recommended)"}
                  <span className="block text-xs text-muted-foreground mt-1">
                    {isArabic ? "يُستخدم فقط لمساعدة السائق في الوصول إليك." : "Only used to help our driver find you."}
                  </span>
                </span>
              </label>
              {shareLocation && (
                <div className="mt-2 text-xs pl-7">
                  {geoStatus === 'idle' && <span className="text-muted-foreground">{isArabic ? "سنطلب موقعك عند تأكيد الطلب." : "We'll ask for your location when you place the order."}</span>}
                  {geoStatus === 'fetching' && <span className="text-muted-foreground">{isArabic ? "جارٍ تحديد موقعك…" : "Getting your location…"}</span>}
                  {geoStatus === 'ok' && geo && (
                    <span className={geo.accuracy > 100 ? "text-amber-700" : "text-green-700"}>
                      {isArabic ? `✓ تم تحديد الموقع (±${geo.accuracy} م)` : `✓ Location captured (±${geo.accuracy} m)`}{" · "}
                      <a href={mapsUrlFor(geo)} target="_blank" rel="noopener noreferrer" className="underline">{isArabic ? "عرض على الخريطة" : "View on map"}</a>
                      {geo.accuracy > 100 && (
                        <span className="block mt-1">{isArabic ? "الموقع تقريبي. للحصول على موقع دقيق، اطلب من هاتفك مع تشغيل GPS." : "This looks approximate. For a precise pin, order from your phone with location/GPS on."}</span>
                      )}
                    </span>
                  )}
                  {(geoStatus === 'denied' || geoStatus === 'error') && (
                    <span className="text-red-600">
                      {geoStatus === 'denied'
                        ? (isArabic ? "تم رفض إذن الموقع. اسمح بالوصول إلى الموقع لهذا الموقع من إعدادات المتصفح، أو ألغِ تحديد هذا الخيار." : "Location permission is blocked. Allow location for this site in your browser settings, or untick this box.")
                        : (isArabic ? "تعذر تحديد موقعك." : "Couldn't get your location.")}{" "}
                      <button type="button" onClick={() => requestLocation()} className="underline font-bold">{isArabic ? "حاول مرة أخرى" : "Try again"}</button>
                    </span>
                  )}
                  {geoStatus === 'unsupported' && <span className="text-muted-foreground">{isArabic ? "متصفحك لا يدعم تحديد الموقع." : "Your browser doesn't support location sharing."}</span>}
                </div>
              )}
            </div>
          </section>

          {/* Payment Method */}
          <section>
            <h2 className="text-sm font-bold tracking-widest uppercase mb-4 text-muted-foreground border-b border-border pb-2">
              {isArabic ? "طريقة الدفع" : "Payment Method"}
            </h2>
            <div className="space-y-3">
              {PAYMENT_METHODS.map(method => (
                <label key={method} className={`flex items-center p-4 border cursor-pointer transition-colors ${paymentMethod === method ? 'border-ring bg-secondary' : 'border-border'}`}>
                  <input type="radio" name="payment" value={method} checked={paymentMethod === method} onChange={(e) => setPaymentMethod(e.target.value)} className="mr-4 accent-ring" />
                  <span className="font-medium text-foreground">{method === 'Cash on Delivery' && isArabic ? 'الدفع عند الاستلام' : method}</span>
                </label>
              ))}
            </div>
          </section>

          <DeliveryPromiseCard locale={locale} />

          <button 
            type="submit" 
            disabled={isSubmitting}
            className="w-full bg-ring text-white py-4 text-sm tracking-widest uppercase font-bold hover:bg-black transition-colors disabled:opacity-50"
          >
            {isSubmitting ? "Processing..." : (isArabic ? `دفع ${grandTotal.toFixed(2)} د.ك` : `Pay ${grandTotal.toFixed(2)} KWD`)}
          </button>
        </form>
      </div>

      {/* Order Summary */}
      <div className="w-full lg:w-96 flex-shrink-0">
        <div className="bg-secondary p-6 border border-border sticky top-24">
          <h2 className="text-xl font-serif mb-6 text-foreground border-b border-border pb-4">{isArabic ? "ملخص الطلب" : "Order Summary"}</h2>
          
          <div className="space-y-4 mb-6 max-h-[40vh] overflow-y-auto pr-2">
            {items.map(item => {
              const sku = item.variant ? item.variant.sku : item.product.sku;
              const price = item.variant ? (item.variant.salePrice || item.variant.price) : (item.product.salePrice || item.product.price);
              
              return (
                <div key={sku} className="flex justify-between items-center text-sm">
                  <div className="flex items-center gap-3">
                    <span className="text-muted-foreground font-bold">{item.quantity}x</span>
                    <div className="flex flex-col">
                      <span className="font-bold text-foreground">{item.product.name}</span>
                      {item.variant && <span className="text-xs text-muted-foreground">{item.variant.size}</span>}
                    </div>
                  </div>
                  <span className="text-foreground font-medium">{(price * item.quantity).toFixed(2)}</span>
                </div>
              );
            })}
          </div>

          <div className="border-t border-border pt-4 space-y-2 text-sm text-foreground">
            <div className="flex justify-between">
              <span>{isArabic ? "المجموع الفرعي" : "Subtotal"}</span>
              <span>{cartTotal.toFixed(2)} KWD</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>{isArabic ? "التوصيل" : "Delivery"}{areaTyped ? ` · ${isArabic ? areaTyped : (deliveryQuote.area || areaTyped)}` : (isArabic ? " (حسب المنطقة)" : " (by area)")}</span>
              <span>{deliveryFee === 0 ? (isArabic ? "مجاني" : "Free") : `${deliveryFee.toFixed(2)} KWD`}</span>
            </div>
            {amountToFreeDelivery > 0 && (
              <p className="text-xs text-ring">
                {isArabic
                  ? (farAreasPay
                      ? `أضف ${amountToFreeDelivery.toFixed(2)} د.ك وندفع عنك ${formatAmount(delivery.zoneFees.near)} د.ك من التوصيل (للطلبات بقيمة ${formatAmount(delivery.freeThreshold)} د.ك فأكثر)`
                      : `أضف ${amountToFreeDelivery.toFixed(2)} د.ك للحصول على توصيل مجاني (للطلبات بقيمة ${formatAmount(delivery.freeThreshold)} د.ك فأكثر)`)
                  : (farAreasPay
                      ? `Add ${amountToFreeDelivery.toFixed(2)} KWD more and we pay ${formatAmount(delivery.zoneFees.near)} KWD of the delivery (orders of ${formatAmount(delivery.freeThreshold)} KWD and above)`
                      : `Add ${amountToFreeDelivery.toFixed(2)} KWD more for free delivery (orders of ${formatAmount(delivery.freeThreshold)} KWD and above)`)}
              </p>
            )}
          </div>

          
            {/* Coupon UI */}
            <div className="pt-4 border-t border-border mt-4">
              <div className="flex gap-2">
                <input type="text" placeholder={isArabic ? "كود الخصم" : "Coupon Code"} value={couponCode} onChange={e => setCouponCode(e.target.value)} className="flex-1 bg-secondary border border-border p-2 text-sm" />
                <button type="button" onClick={applyCoupon} className="bg-ring text-white px-4 py-2 text-sm font-medium hover:bg-ring/90">{isArabic ? "تطبيق" : "Apply"}</button>
              </div>
              {couponError && <p className="text-red-500 text-xs mt-2">{couponError}</p>}
              {appliedCoupon && (
                <div className="flex justify-between items-center mt-3 text-sm text-ring font-medium bg-ring/10 p-2 rounded">
                  <span>{isArabic ? "تم تطبيق الكوبون:" : "Coupon applied:"} {appliedCoupon.code}</span>
                  <button type="button" onClick={() => setAppliedCoupon(null)} className="text-muted-foreground hover:text-foreground text-xs underline">Remove</button>
                </div>
              )}
            </div>

            <div className="border-t border-black mt-4 pt-4 flex justify-between items-end font-bold text-foreground">
              <span className="uppercase tracking-wider">{isArabic ? "الإجمالي" : "Total"}</span>
              <div className="text-right">
                {appliedCoupon && <div className="text-sm line-through text-muted-foreground font-normal">{(cartTotal + zoneFeeFor(deliveryQuote, cartTotal, delivery)).toFixed(2)} KWD</div>}
                <span className="text-xl">{grandTotal.toFixed(2)} KWD</span>
              </div>
            </div>

        </div>
      </div>
    </div>
  );
}
