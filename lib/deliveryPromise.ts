"use client";

// Same-day delivery promise (from the Baker's website).
// All times are Kuwait time (UTC+3, no daylight saving), whatever the visitor's own clock zone.
// The times live in abeerx/settings/delivery (see lib/delivery.ts). This only changes what the
// website SAYS; it does not change checkout, orders or delivery fees.

import { useEffect, useMemo, useState } from "react";
import { useDeliverySettings } from "@/features/delivery/DeliveryContext";

export interface DeliveryConfig {
  cutoffMinutes: number;
  openMinutes: number;
  deliveryHours: number; // 0 = don't promise a number of hours
  closedWeekdays: number[];
  off: boolean;
}

export type DeliveryMode = "today" | "before-open" | "next-day";

export interface DeliveryStatus {
  mode: DeliveryMode;
  secondsLeft: number;     // until today's cutoff ("today" / "before-open")
  nextIsTomorrow: boolean;
  nextWeekday: number;     // next delivery day when mode is "next-day"
}

/** "18:00" -> 1080 */
export function parseTimeHHMM(value: string, fallback: number): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec((value || "").trim());
  if (!m) return fallback;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h > 23 || min > 59 ? fallback : h * 60 + min;
}

const KUWAIT_OFFSET_MS = 3 * 60 * 60 * 1000;

export function getDeliveryStatus(cfg: DeliveryConfig, now: Date = new Date()): DeliveryStatus {
  const k = new Date(now.getTime() + KUWAIT_OFFSET_MS);
  const weekday = k.getUTCDay();
  const secOfDay = k.getUTCHours() * 3600 + k.getUTCMinutes() * 60 + k.getUTCSeconds();
  const cutoffSec = cfg.cutoffMinutes * 60;
  const openSec = cfg.openMinutes * 60;
  const closed = cfg.closedWeekdays;

  if (!closed.includes(weekday) && secOfDay < cutoffSec) {
    return { mode: secOfDay < openSec ? "before-open" : "today", secondsLeft: cutoffSec - secOfDay, nextIsTomorrow: false, nextWeekday: weekday };
  }
  let next = (weekday + 1) % 7;
  let daysAhead = 1;
  while (closed.includes(next) && daysAhead < 7) {
    next = (next + 1) % 7;
    daysAhead++;
  }
  return { mode: "next-day", secondsLeft: 0, nextIsTomorrow: daysAhead === 1, nextWeekday: next };
}

/** 1080 -> "6:00 PM" / "6:00 م" */
export function formatClock(minutes: number, ar: boolean) {
  const h24 = Math.floor(minutes / 60);
  const m = minutes % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const mm = m.toString().padStart(2, "0");
  return ar ? `${h12}:${mm} ${h24 < 12 ? "ص" : "م"}` : `${h12}:${mm} ${h24 < 12 ? "AM" : "PM"}`;
}

/** "2h 14m", or "14m 05s" in the last hour. */
export function formatCountdown(totalSeconds: number, ar: boolean) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (ar) return h > 0 ? `${h} س ${m} د` : `${m} د ${sec.toString().padStart(2, "0")} ث`;
  return h > 0 ? `${h}h ${m}m` : `${m}m ${sec.toString().padStart(2, "0")}s`;
}

const DAY_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

/** "tomorrow" / "on Saturday" (and Arabic). */
export function nextDayLabel(status: DeliveryStatus, ar: boolean) {
  if (ar) return status.nextIsTomorrow ? "غداً" : `يوم ${DAY_AR[status.nextWeekday]}`;
  return status.nextIsTomorrow ? "tomorrow" : `on ${DAY_EN[status.nextWeekday]}`;
}

export function useDeliveryConfig(): DeliveryConfig {
  const s = useDeliverySettings();
  return useMemo(() => ({
    cutoffMinutes: parseTimeHHMM(s.sameDayCutoff, 18 * 60),
    openMinutes: parseTimeHHMM(s.deliveryOpenTime, 10 * 60),
    deliveryHours: s.deliveryHours || 0,
    closedWeekdays: s.closedWeekdays || [],
    off: !!s.promiseOff,
  }), [s]);
}

/** Live status, ticking every second. null until mounted, so the server HTML never shows a stale countdown. */
export function useDeliveryStatus(): { status: DeliveryStatus | null; cfg: DeliveryConfig } {
  const cfg = useDeliveryConfig();
  const [status, setStatus] = useState<DeliveryStatus | null>(null);
  useEffect(() => {
    const tick = () => setStatus(getDeliveryStatus(cfg));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [cfg]);
  return { status, cfg };
}
