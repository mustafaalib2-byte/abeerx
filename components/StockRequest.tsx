"use client";

import { useEffect, useState } from "react";
import { db } from "@/firebase/clientApp";
import { ref, push } from "firebase/database";

// "Request this perfume" for an out-of-stock size (same flow as the Baker's site):
// the tap is saved at once as abeerx/stockRequests/{pushId} = {item, sku, packSize, device, at, lang, path},
// then the customer may leave a WhatsApp number (saved as a second entry from the same device).
// The POS lists the requests (Stock → customer requests) and can WhatsApp them when it is back.
const DEVICE_KEY = "abeerx_device_id";
const DONE_KEY = "abeerx_requested";

function deviceId(): string {
  try {
    let d = localStorage.getItem(DEVICE_KEY);
    if (!d) {
      d = (typeof crypto !== "undefined" && "randomUUID" in crypto) ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(DEVICE_KEY, d);
    }
    return d;
  } catch { return `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
}
function doneList(): string[] {
  try { return JSON.parse(localStorage.getItem(DONE_KEY) || "[]"); } catch { return []; }
}
function phoneDigits(raw: string): string {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 8) d = "965" + d; // a Kuwait number typed without the country code
  return d;
}

export default function StockRequest({ item, sku, size, isArabic }: { item: string; sku: string; size?: string; isArabic: boolean }) {
  const [step, setStep] = useState<"idle" | "asked" | "phoneSent">("idle");
  const [phone, setPhone] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { setStep(doneList().includes(sku) ? "asked" : "idle"); setPhone(""); setErr(""); }, [sku]);

  const base = () => ({
    item, sku, packSize: size || "", device: deviceId(), at: Date.now(),
    lang: isArabic ? "ar" : "en", path: typeof window !== "undefined" ? window.location.pathname.replace(/^\/(en|ar)(?=\/)/, "") : "",
  });

  const ask = async () => {
    if (!db || busy) return;
    setBusy(true); setErr("");
    try {
      await push(ref(db, "abeerx/stockRequests"), base());
      try { localStorage.setItem(DONE_KEY, JSON.stringify([...doneList().filter(x => x !== sku), sku].slice(-100))); } catch {}
      setStep("asked");
    } catch {
      setErr(isArabic ? "لم يتم الإرسال، حاول مرة أخرى." : "Could not send. Please try again.");
    } finally { setBusy(false); }
  };

  const sendPhone = async () => {
    const d = phoneDigits(phone);
    if (d.length < 8 || d.length > 15) { setErr(isArabic ? "أدخل رقم واتساب صحيح." : "Please enter a valid WhatsApp number."); return; }
    if (!db || busy) return;
    setBusy(true); setErr("");
    try { await push(ref(db, "abeerx/stockRequests"), { ...base(), phone: d }); setStep("phoneSent"); }
    catch { setErr(isArabic ? "لم يتم الإرسال، حاول مرة أخرى." : "Could not send. Please try again."); }
    finally { setBusy(false); }
  };

  if (step === "idle") {
    return (
      <div className="mb-6 md:mb-8">
        <button onClick={ask} disabled={busy}
          className="w-full py-3 md:py-4 px-4 md:px-8 text-sm tracking-widest uppercase font-bold border-2 border-ring text-ring hover:bg-ring hover:text-white transition-colors">
          {isArabic ? "🔔 اطلب هذا العطر" : "🔔 Request this perfume"}
        </button>
        <p className="text-xs text-muted-foreground mt-2">
          {isArabic ? "نفد من المخزون. اضغط لنعرف أنك تريده." : "Out of stock right now. Tap to let us know you want it."}
        </p>
        {err && <p className="text-xs text-red-600 mt-1">{err}</p>}
      </div>
    );
  }

  return (
    <div className="mb-6 md:mb-8 p-4 border border-border bg-secondary">
      <p className="text-sm font-semibold mb-2">
        {isArabic ? "✅ تم استلام طلبك. شكراً!" : "✅ Request received. Thank you!"}
      </p>
      {step === "asked" ? (
        <>
          <p className="text-xs text-muted-foreground mb-2">
            {isArabic ? "اترك رقم واتساب لنخبرك عند توفره (اختياري)." : "Leave your WhatsApp number and we will tell you when it is back (optional)."}
          </p>
          <div className="flex gap-2">
            <input type="tel" inputMode="tel" dir="ltr" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+965 ..."
              className="flex-grow border border-border px-3 py-2 text-sm bg-background" />
            <button onClick={sendPhone} disabled={busy} className="px-4 py-2 text-xs uppercase tracking-widest font-bold bg-ring text-white hover:bg-black transition-colors">
              {isArabic ? "إرسال" : "Send"}
            </button>
          </div>
          {err && <p className="text-xs text-red-600 mt-1">{err}</p>}
        </>
      ) : (
        <p className="text-xs text-muted-foreground">
          {isArabic ? "سنرسل لك رسالة واتساب عند توفره." : "We will WhatsApp you when it is back in stock."}
        </p>
      )}
    </div>
  );
}
