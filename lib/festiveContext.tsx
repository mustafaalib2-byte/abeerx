"use client";

// Which occasion sets the website's festive look right now (from the Baker's website).
// Worked out in the visitor's browser from the calendar in lib/occasions.ts.
// Settings: abeerx/settings/festive = { off, hidden: [ids] } (read by the layout).
//
// Preview links for the owner (nothing is saved anywhere; stays while browsing in that tab):
//   /en?festival=ramadan           show the Ramadan look now
//   /en?festivalDate=2027-02-20    show whatever would be on that day
//   /en?festival=off               back to normal

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { type ActiveOccasion, getOccasion, kuwaitToday, nextDates, occasionsOn, parseDayParam } from "./occasions";

type Ctx = { main: ActiveOccasion | null; others: ActiveOccasion[]; preview: boolean };
const FestiveContext = createContext<Ctx>({ main: null, others: [], preview: false });
const PREVIEW_KEY = "abeerx_festival_preview";

function readPreview(): { id: string | null; day: number | null } {
  try {
    const q = new URLSearchParams(window.location.search);
    const id = q.get("festival");
    const date = q.get("festivalDate");
    if (id === "off") {
      sessionStorage.removeItem(PREVIEW_KEY);
      return { id: null, day: null };
    }
    if (id || date) {
      const p = { id: id || null, day: parseDayParam(date) };
      sessionStorage.setItem(PREVIEW_KEY, JSON.stringify(p));
      return p;
    }
    const saved = sessionStorage.getItem(PREVIEW_KEY);
    if (saved) {
      const p = JSON.parse(saved) as { id: string | null; day: number | null };
      return { id: p.id ?? null, day: typeof p.day === "number" ? p.day : null };
    }
  } catch {
    /* ignore */
  }
  return { id: null, day: null };
}

export function FestiveProvider({
  off, hidden, saleWindow, children,
}: {
  off: boolean;
  hidden: string[];
  /** Store sale days (Kuwait day numbers): White Friday follows the sale's own dates. */
  saleWindow: { from: number; to: number } | null;
  children: ReactNode;
}) {
  const [today, setToday] = useState<number | null>(null);
  const [preview, setPreview] = useState<{ id: string | null; day: number | null }>({ id: null, day: null });

  useEffect(() => {
    const first = setTimeout(() => {
      setPreview(readPreview());
      setToday(kuwaitToday());
    }, 0);
    const t = setInterval(() => setToday(kuwaitToday()), 30 * 60 * 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);

  const value = useMemo<Ctx>(() => {
    if (today === null) return { main: null, others: [], preview: false };
    try {
      const isPreview = Boolean(preview.id || preview.day !== null);
      const day = preview.day ?? today;
      if (preview.id) {
        const def = getOccasion(preview.id);
        const r = def && nextDates(def, day);
        if (def && r) {
          return { main: { def, start: r.start, end: r.end, daysToStart: r.start - day, daysToEnd: r.end - day }, others: [], preview: true };
        }
      }
      if (!isPreview && off) return { main: null, others: [], preview: false };
      const on = occasionsOn(day, isPreview ? [] : hidden, false, saleWindow);
      return { main: on[0] ?? null, others: on.slice(1, 3), preview: isPreview };
    } catch {
      return { main: null, others: [], preview: false };
    }
  }, [today, preview, off, hidden, saleWindow]);

  return <FestiveContext.Provider value={value}>{children}</FestiveContext.Provider>;
}

export function useFestive() {
  return useContext(FestiveContext);
}
