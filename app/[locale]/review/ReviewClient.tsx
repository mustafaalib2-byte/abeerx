"use client";

import { useState } from "react";
import Link from "next/link";
import { db } from "@/firebase/clientApp";
import { ref, set } from "firebase/database";

// "Rate your order" (from the Baker's website). The link carries the order's key in
// abeerx/webOrders; the answer is saved once at abeerx/orderFeedback/<order key>
// = { rating 1-5, feedback, name (first name only), at }. The database rules only accept it
// for a real order that has no rating yet. The home page shows 4 and 5 star ratings that
// have a comment; set hide: true on one in Firebase to take it off the website.

export default function ReviewClient({ locale, orderKey }: { locale: string; orderKey: string }) {
  const ar = locale === "ar";
  const L = (en: string, a: string) => (ar ? a : en);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [name, setName] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "done" | "error">("idle");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderKey || rating < 1 || !db) return;
    setState("saving");
    try {
      await set(ref(db, `abeerx/orderFeedback/${orderKey}`), {
        rating,
        feedback: feedback.trim().slice(0, 500),
        name: name.trim().split(/\s+/)[0]?.slice(0, 40) || "",
        at: Date.now(),
      });
      setState("done");
    } catch (err) {
      console.warn("review not saved", err);
      setState("error");
    }
  };

  return (
    <div className="container mx-auto px-4 py-12 md:py-20 max-w-xl" dir={ar ? "rtl" : "ltr"}>
      <h1 className="text-3xl font-serif text-center text-foreground mb-3">{L("Rate your order", "قيّم طلبك")}</h1>
      {!orderKey ? (
        <p className="text-center text-muted-foreground">{L("This link is not complete. Please open the link we sent you again.", "هذا الرابط غير مكتمل. يرجى فتح الرابط الذي أرسلناه لك مرة أخرى.")}</p>
      ) : state === "done" ? (
        <div className="text-center">
          <p className="text-lg text-foreground mb-6">{L("Thank you! Your rating helps other customers.", "شكراً لك! تقييمك يساعد عملاءنا الآخرين.")}</p>
          <Link href={`/${locale}/shop`} className="inline-block bg-foreground text-background px-8 py-4 text-sm tracking-widest uppercase font-bold hover:bg-ring transition-colors">
            {L("Continue shopping", "مواصلة التسوق")}
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-6">
          <p className="text-center text-muted-foreground">{L("How was your perfume and the delivery?", "كيف كان عطرك والتوصيل؟")}</p>
          <div className="flex justify-center gap-2" dir="ltr" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`${n}`}
                onClick={() => setRating(n)}
                onMouseEnter={() => setHover(n)}
                className={`text-4xl leading-none transition-transform hover:scale-110 ${(hover || rating) >= n ? "text-ring" : "text-border"}`}
              >
                ★
              </button>
            ))}
          </div>
          <textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            maxLength={500}
            rows={4}
            placeholder={L("Tell us more (optional)", "أخبرنا المزيد (اختياري)")}
            className="w-full border border-border bg-background p-3 text-sm outline-none focus:border-ring"
          />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder={L("Your first name (optional, shown with your review)", "اسمك الأول (اختياري، يظهر مع تقييمك)")}
            className="w-full border border-border bg-background p-3 text-sm outline-none focus:border-ring"
          />
          {state === "error" && (
            <p className="text-sm text-red-600 text-center">{L("We couldn't save it. This order may already be rated.", "تعذر الحفظ. ربما تم تقييم هذا الطلب من قبل.")}</p>
          )}
          <button
            type="submit"
            disabled={rating < 1 || state === "saving"}
            className="w-full bg-ring text-white py-4 text-sm tracking-widest uppercase font-bold hover:bg-black transition-colors disabled:opacity-40"
          >
            {state === "saving" ? L("Sending...", "جارٍ الإرسال...") : L("Send rating", "إرسال التقييم")}
          </button>
        </form>
      )}
    </div>
  );
}
