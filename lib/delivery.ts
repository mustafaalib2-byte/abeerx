// The fee itself now depends on the area (lib/deliveryZones.ts); the fee saved in
// settings/delivery is only used if the area rates can't be read.
//
// Delivery pricing rules, shared by the server (layout) and the browser (header, checkout).
// The live values are edited in the admin panel (Data & Settings → Delivery Charges) and
// stored in Firebase at abeerx/settings/delivery = { fee, freeThreshold }.
//
// The same-day delivery promise (lib/deliveryPromise.ts) is in abeerx/settings/deliveryPromise:
//   sameDayCutoff "18:00"  orders before this are delivered today (Kuwait time)
//   deliveryOpenTime "10:00" first deliveries of the day
//   deliveryHours 0        "within N hours" (0 = don't promise a number of hours)
//   closedWeekdays []      0 = Sunday ... 5 = Friday, 6 = Saturday
//   promiseOff false       true hides the promise everywhere

import { DEFAULT_ZONE_FEES, type DeliveryZone } from "./deliveryZones";

export type DeliverySettings = {
  fee: number;           // KWD charged when the order is below freeThreshold (= the near-zone fee)
  freeThreshold: number; // orders at or above this amount (KWD) get free delivery
  sameDayCutoff: string;
  deliveryOpenTime: string;
  deliveryHours: number;
  closedWeekdays: number[];
  promiseOff: boolean;
  // Delivery by area (lib/deliveryZones.ts). fee above = zoneFees.near.
  zoneFees: Record<DeliveryZone, number>;
  areaFees: Record<string, number>;
  zoneSource: "bakers" | "own" | "default";
};

// Used until the admin saves values (or if Firebase can't be reached).
export const DEFAULT_DELIVERY: DeliverySettings = {
  fee: DEFAULT_ZONE_FEES.near, freeThreshold: 19,
  zoneFees: DEFAULT_ZONE_FEES, areaFees: {}, zoneSource: "default",
  sameDayCutoff: "18:00", deliveryOpenTime: "10:00", deliveryHours: 0, closedWeekdays: [], promiseOff: false,
};

export function deliveryFeeFor(orderAmount: number, s: DeliverySettings): number {
  if (orderAmount <= 0) return 0;
  return orderAmount >= s.freeThreshold ? 0 : s.fee;
}

// 19 -> "19", 19.5 -> "19.5", 1.9 -> "1.9" (for sentences like "orders of 19 KWD and above")
export function formatAmount(n: number): string {
  return String(Number(n.toFixed(3)));
}

export function normalizeDeliverySettings(raw: unknown): DeliverySettings {
  const d = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const fee = Number(d.fee);
  const freeThreshold = Number(d.freeThreshold);
  const hhmm = (v: unknown, def: string) => (typeof v === "string" && /^\d{1,2}:\d{2}$/.test(v.trim()) ? v.trim() : def);
  const hours = Number(d.deliveryHours);
  const closedRaw = Array.isArray(d.closedWeekdays)
    ? d.closedWeekdays
    : d.closedWeekdays && typeof d.closedWeekdays === "object" ? Object.values(d.closedWeekdays) : [];
  const closed = closedRaw.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  return {
    fee: Number.isFinite(fee) && fee >= 0 ? fee : DEFAULT_DELIVERY.fee,
    freeThreshold: Number.isFinite(freeThreshold) && freeThreshold >= 0 ? freeThreshold : DEFAULT_DELIVERY.freeThreshold,
    sameDayCutoff: hhmm(d.sameDayCutoff, DEFAULT_DELIVERY.sameDayCutoff),
    deliveryOpenTime: hhmm(d.deliveryOpenTime, DEFAULT_DELIVERY.deliveryOpenTime),
    deliveryHours: Number.isFinite(hours) && hours > 0 && hours <= 24 ? hours : 0,
    // Never treat every day as closed (the "next day" search would never end).
    closedWeekdays: closed.length >= 7 ? [] : closed,
    promiseOff: d.promiseOff === true,
    zoneFees: DEFAULT_DELIVERY.zoneFees,
    areaFees: {},
    zoneSource: "default",
  };
}
