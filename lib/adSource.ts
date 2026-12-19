// From the Baker's website. The POS (admin.html, webOrderSource) shows the "From Ads" badge.
// Remembers whether a visitor came from a Google Ads click, so each web order
// can be saved as "ads" or "direct" and the POS can show it.
//
// When someone clicks an ad, Google adds ?gclid=... (or gbraid / wbraid on
// iPhone) to the landing URL. We keep the latest click for 90 days in this
// browser, the same window Google Ads uses to credit a purchase to a click.
// A later visit without an ad click keeps the saved click; a new ad click
// replaces it.
const KEY = "abeerx_ad_click_v1";
const KEEP_MS = 90 * 24 * 60 * 60 * 1000;
const PAID_MEDIUMS = ["cpc", "ppc", "paid", "paidsearch", "paid_search", "paid-search", "display", "cpm"];

export interface AdClick {
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  landing?: string; // page they landed on (path only)
  at: number; // when they clicked (ms)
}

const clip = (v: string | null, n = 200) => (v ? v.trim().slice(0, n) : "");

function isPaid(c: Partial<AdClick>): boolean {
  if (c.gclid || c.gbraid || c.wbraid) return true;
  return PAID_MEDIUMS.includes(String(c.utm_medium || "").toLowerCase());
}

/** Run once per page load: saves the ad click if the URL has one. */
export function captureAdClick(): void {
  if (typeof window === "undefined") return;
  try {
    const p = new URLSearchParams(window.location.search);
    const c: AdClick = { at: Date.now() };
    (["gclid", "gbraid", "wbraid", "utm_source", "utm_medium", "utm_campaign"] as const).forEach((k) => {
      const v = clip(p.get(k));
      if (v) c[k] = v;
    });
    if (!isPaid(c)) return; // not an ad click: keep whatever was saved before
    c.landing = clip(window.location.pathname, 150);
    window.localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    /* storage blocked: the order is simply saved as direct */
  }
}

/** The saved ad click if it is less than 90 days old, else null. */
export function getAdClick(): AdClick | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as AdClick;
    if (!c || typeof c.at !== "number" || Date.now() - c.at > KEEP_MS || !isPaid(c)) {
      window.localStorage.removeItem(KEY);
      return null;
    }
    return c;
  } catch {
    return null;
  }
}
