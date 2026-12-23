"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { db } from "@/firebase/clientApp";
import { ref, get, set } from "firebase/database";
import { payOnDeliveryLabel } from "@/lib/payOnDelivery";

/* ------------------------------------------------------------------------------------------
   Web order confirmation. The POS sends the customer a WhatsApp link:
     /checkout/confirm?o=<order key>&k=<secret key made at checkout>
   The customer taps Confirm (or asks for a change), and the answer is saved to
   abeerx/webOrderConfirm/<order key>/<secret key> = { s: 'confirmed' | 'change', note?, at, via: 'page' }.
   The POS listens to that node and marks the order straight away.
------------------------------------------------------------------------------------------- */

type OrderItem = { item: string; qty: number; rate: number; amount: number };
type WebOrder = { orderNum?: string; total?: number; deliveryFee?: number; status?: string; payOption?: string; items?: OrderItem[]; customer?: { name?: string; area?: string; address?: string } };

const SAFE_KEY = /^[A-Za-z0-9_-]{1,64}$/;
const money = (n: unknown) => `${(Number(n) || 0).toFixed(3)} KWD`;

export default function ConfirmClient({ locale, orderKey, confirmKey }: { locale: string; orderKey: string; confirmKey: string }) {
  const isArabic = locale === "ar";
  const L = (en: string, ar: string) => (isArabic ? ar : en);
  const valid = SAFE_KEY.test(orderKey) && /^[A-Za-z0-9_-]{20,40}$/.test(confirmKey);
  const [order, setOrder] = useState<WebOrder | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "saving" | "confirmed" | "change" | "error">(valid ? "loading" : "missing");
  const [askChange, setAskChange] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!valid || !db) return;
    Promise.all([
      get(ref(db, `abeerx/webOrders/${orderKey}`)),
    ])
      .then(([o]) => {
        if (!o.exists()) { setState("missing"); return; }
        setOrder(o.val() as WebOrder);
        setState("ready");
      })
      .catch(() => setState("error"));
  }, [valid, orderKey]);

  const answer = (s: "confirmed" | "change") => {
    if (!db) return;
    if (s === "change" && !note.trim()) return;
    setState("saving");
    const rec: Record<string, unknown> = { s, at: Date.now(), via: "page" };
    if (s === "change") rec.note = note.trim().slice(0, 500);
    set(ref(db, `abeerx/webOrderConfirm/${orderKey}/${confirmKey}`), rec)
      .then(() => setState(s))
      .catch(() => setState("error"));
  };

  const c = order?.customer || {};
  return (
    <div className="container mx-auto px-4 py-10 md:py-16 max-w-2xl" dir={isArabic ? "rtl" : "ltr"}>
      <p className="text-xs tracking-[0.3em] uppercase text-muted-foreground mb-3 text-center">ABEERX</p>
      <h1 className="text-3xl font-serif text-foreground mb-6 text-center">{L("Confirm your order", "تأكيد طلبك")}</h1>

      {state === "loading" && <p className="text-center text-muted-foreground">{L("Loading your order…", "جارٍ تحميل طلبك…")}</p>}

      {state === "missing" && (
        <p className="text-center text-muted-foreground">
          {L("We could not find this order. Please reply to our WhatsApp message instead.", "لم نتمكن من العثور على هذا الطلب. يرجى الرد على رسالتنا في واتساب.")}
        </p>
      )}

      {state === "error" && (
        <p className="text-center text-muted-foreground">
          {L("Something went wrong. Please try again, or reply YES to our WhatsApp message.", "حدث خطأ. حاول مرة أخرى أو رد بـ نعم على رسالتنا في واتساب.")}
        </p>
      )}

      {order && (state === "ready" || state === "saving") && (
        <>
          <div className="border border-border p-5 mb-6">
            <div className="flex justify-between mb-3">
              <span className="text-xs tracking-widest uppercase text-muted-foreground">{L("Order no.", "رقم الطلب")}</span>
              <span className="font-serif" dir="ltr">#{order.orderNum}</span>
            </div>
            <ul className="divide-y divide-border mb-3">
              {(order.items || []).map((i, n) => (
                <li key={n} className="flex justify-between py-2 text-sm gap-4">
                  <span>{i.qty} × {i.item}</span>
                  <span dir="ltr" className="whitespace-nowrap">{money(i.amount)}</span>
                </li>
              ))}
            </ul>
            {Number(order.deliveryFee) > 0 && (
              <div className="flex justify-between text-sm text-muted-foreground"><span>{L("Delivery", "التوصيل")}</span><span dir="ltr">{money(order.deliveryFee)}</span></div>
            )}
            <div className="flex justify-between font-semibold mt-2"><span>{L("Total", "الإجمالي")} ({payOnDeliveryLabel(order.payOption, isArabic)})</span><span dir="ltr">{money(order.total)}</span></div>
            {(c.area || c.address) && (
              <p className="text-sm text-muted-foreground mt-3">{L("Deliver to", "التوصيل إلى")}: {[c.area, c.address].filter(Boolean).join(", ")}</p>
            )}
          </div>

          {!askChange ? (
            <div className="flex flex-col sm:flex-row gap-3">
              <button type="button" disabled={state === "saving"} onClick={() => answer("confirmed")}
                className="flex-1 bg-foreground text-background py-3 uppercase tracking-widest text-sm disabled:opacity-50">
                {L("Yes, confirm my order", "نعم، أؤكد طلبي")}
              </button>
              <button type="button" disabled={state === "saving"} onClick={() => setAskChange(true)}
                className="flex-1 border border-foreground py-3 uppercase tracking-widest text-sm disabled:opacity-50">
                {L("I want a change", "أريد تعديلاً")}
              </button>
            </div>
          ) : (
            <div>
              <label className="block text-sm mb-2">{L("What should we change?", "ما الذي تريد تعديله؟")}</label>
              <textarea value={note} onChange={e => setNote(e.target.value)} rows={3} maxLength={500}
                className="w-full border border-border p-3 mb-3 bg-background" />
              <div className="flex gap-3">
                <button type="button" disabled={state === "saving" || !note.trim()} onClick={() => answer("change")}
                  className="flex-1 bg-foreground text-background py-3 uppercase tracking-widest text-sm disabled:opacity-50">
                  {L("Send", "إرسال")}
                </button>
                <button type="button" onClick={() => setAskChange(false)} className="flex-1 border border-foreground py-3 uppercase tracking-widest text-sm">
                  {L("Back", "رجوع")}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {state === "confirmed" && (
        <p className="text-center text-lg">{L("Thank you! Your order is confirmed. We will deliver it soon.", "شكراً لك! تم تأكيد طلبك وسنقوم بتوصيله قريباً.")}</p>
      )}
      {state === "change" && (
        <p className="text-center text-lg">{L("Thank you. We received your change and will contact you shortly.", "شكراً لك. استلمنا طلب التعديل وسنتواصل معك قريباً.")}</p>
      )}

      <div className="text-center mt-10">
        <Link href={`/${locale}`} className="text-sm underline text-muted-foreground hover:text-foreground">{L("Back to the shop", "العودة إلى المتجر")}</Link>
      </div>
    </div>
  );
}
