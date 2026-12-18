"use client";

import { Zap, Sunrise } from "lucide-react";
import { useDeliveryStatus, formatClock, formatCountdown, nextDayLabel, type DeliveryStatus, type DeliveryConfig } from "@/lib/deliveryPromise";

// Same-day delivery promise: a compact card (product page, cart, checkout) and a home page band.
// Times come from abeerx/settings/delivery (lib/delivery.ts); promiseOff hides both.

function headline(cfg: DeliveryConfig, ar: boolean) {
  const H = cfg.deliveryHours;
  if (H > 0) return ar ? `توصيل في نفس اليوم · خلال ${H} ساعة` : `Same-day delivery · within ${H} hours`;
  return ar ? "توصيل في نفس اليوم" : "Same-day delivery";
}

function cardText(status: DeliveryStatus | null, cfg: DeliveryConfig, ar: boolean) {
  const cut = formatClock(cfg.cutoffMinutes, ar);
  const open = formatClock(cfg.openMinutes, ar);
  if (!status) {
    return { title: headline(cfg, ar), sub: ar ? `الطلبات قبل ${cut} تصل اليوم` : `Orders before ${cut} arrive today`, countdown: null as string | null };
  }
  if (status.mode === "today") {
    return { title: headline(cfg, ar), sub: ar ? "يصلك اليوم · اطلب خلال" : "Get it today · order within", countdown: formatCountdown(status.secondsLeft, ar) };
  }
  if (status.mode === "before-open") {
    return { title: headline(cfg, ar), sub: ar ? `اطلب الآن ليصلك اليوم · نبدأ التوصيل ${open}` : `Order now for delivery today · we start at ${open}`, countdown: null };
  }
  const day = nextDayLabel(status, ar);
  return { title: ar ? `يصلك ${day}` : `Get it ${day}`, sub: ar ? `اطلب الآن ونوصله من ${open}` : `Order now, we deliver from ${open}`, countdown: null };
}

export function DeliveryPromiseCard({ locale, className = "" }: { locale: string; className?: string }) {
  const ar = locale === "ar";
  const { status, cfg } = useDeliveryStatus();
  if (cfg.off) return null;
  const { title, sub, countdown } = cardText(status, cfg, ar);
  const nextDay = status?.mode === "next-day";
  return (
    <div className={`flex items-center gap-3 border border-ring/40 bg-ring/5 px-3 py-2.5 ${className}`}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-foreground text-background">
        {nextDay ? <Sunrise size={18} /> : <Zap size={18} />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold leading-tight text-foreground">{title}</p>
        <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
          {sub}
          {countdown && <> <strong className="tabular-nums text-ring">{countdown}</strong></>}
        </p>
      </div>
    </div>
  );
}

export function DeliveryPromiseSection({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const { status, cfg } = useDeliveryStatus();
  if (cfg.off) return null;
  const cut = formatClock(cfg.cutoffMinutes, ar);
  const open = formatClock(cfg.openMinutes, ar);

  let live: React.ReactNode = ar ? `الطلبات قبل ${cut} تصل اليوم` : `Orders before ${cut} arrive today`;
  if (status?.mode === "today") {
    live = <>{ar ? "اطلب خلال " : "Order within "}<span className="tabular-nums text-ring">{formatCountdown(status.secondsLeft, ar)}</span>{ar ? " ليصلك اليوم" : " to get it today"}</>;
  } else if (status?.mode === "before-open") {
    live = ar ? `اطلب الآن ليصلك اليوم · نبدأ ${open}` : `Order now for delivery today · we start at ${open}`;
  } else if (status?.mode === "next-day") {
    live = <>{ar ? "اطلب الآن ويصلك " : "Order now, get it "}<span className="text-ring">{nextDayLabel(status, ar)}</span></>;
  }

  return (
    <section className="bg-foreground text-background px-4 py-10 sm:py-14" dir={ar ? "rtl" : "ltr"}>
      <div className="container mx-auto flex flex-col items-center text-center">
        <span className="inline-flex items-center gap-1.5 bg-ring px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
          <Zap size={14} />
          {ar ? "نفس اليوم · كل الكويت" : "Same day · All Kuwait"}
        </span>
        <h2 className="mt-3 font-serif text-3xl leading-tight sm:text-5xl">{headline(cfg, ar)}</h2>
        <p className="mt-2 max-w-xl text-sm opacity-75 sm:text-base">
          {ar ? `اطلب قبل ${cut} ويصلك عطرك اليوم في أي مكان في الكويت.` : `Order before ${cut} and get your perfume today, anywhere in Kuwait.`}
        </p>
        <p className="mt-4 border border-ring/50 bg-white/5 px-4 py-2 text-base font-bold sm:text-lg">⏱ {live}</p>
      </div>
    </section>
  );
}
