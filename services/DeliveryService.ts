import { DeliverySettings, DEFAULT_DELIVERY, normalizeDeliverySettings } from "@/lib/delivery";
import { normalizeZones } from "@/lib/deliveryZones";

// Tiny node — safe to read often. Refreshed at most once a minute.
// abeerx-final is the POS database (admin.html saves the delivery charges there). abeerx-a9260
// is an old copy that no longer gets POS changes; it is only read if the POS has never saved.
const DELIVERY_URL = "https://abeerx-final-default-rtdb.firebaseio.com/abeerx/settings/delivery.json";
// Same-day promise times (lib/delivery.ts). A node of its own, because the POS saves
// settings/delivery as a whole ({ fee, freeThreshold }) and would wipe extra fields there.
const PROMISE_URL = "https://abeerx-final-default-rtdb.firebaseio.com/abeerx/settings/deliveryPromise.json";
// Delivery by area (lib/deliveryZones.ts): Abeerx's own copy if the website control page saved
// one with source "own", otherwise the Baker's live zone fees + driver's approved area rates.
const ZONES_URL = "https://abeerx-final-default-rtdb.firebaseio.com/abeerx/settings/deliveryZones.json";
const BAKERS_SETTINGS_URL = "https://bakers-village-db-adc82-default-rtdb.firebaseio.com/bakersVillage/appSettings.json";
const OLD_DELIVERY_URL = "https://abeerx-a9260-default-rtdb.firebaseio.com/abeerx/settings/delivery.json";

async function read(url: string, revalidate = 60): Promise<unknown> {
  const res = await fetch(url, { next: { revalidate } });
  if (!res.ok) throw new Error("Firebase REST failed");
  return res.json();
}

export async function getDeliverySettings(): Promise<DeliverySettings> {
  try {
    const [fees, promise] = await Promise.all([read(DELIVERY_URL), read(PROMISE_URL).catch(() => null)]);
    const raw = fees ?? (await read(OLD_DELIVERY_URL));
    const base = normalizeDeliverySettings({ ...obj(promise), ...obj(raw) });
    return { ...base, ...(await getZones(base)) };
  } catch (e) {
    console.error("Failed to fetch delivery settings, using defaults:", e);
    return DEFAULT_DELIVERY;
  }
}

async function getZones(base: DeliverySettings): Promise<Pick<DeliverySettings, "fee" | "zoneFees" | "areaFees" | "zoneSource">> {
  const own = obj(await read(ZONES_URL).catch(() => null));
  if (own.source === "own") {
    const z = normalizeZones(own);
    return { ...z, fee: z.zoneFees.near, zoneSource: "own" };
  }
  // The Baker's settings node holds a big list of other things; read it every 5 minutes at most.
  const bakers = await read(BAKERS_SETTINGS_URL, 300).catch(() => null);
  if (bakers && typeof bakers === "object") {
    const z = normalizeZones(bakers);
    return { ...z, fee: z.zoneFees.near, zoneSource: "bakers" };
  }
  // Neither can be read: one fee everywhere, as before.
  return { fee: base.fee, zoneFees: { near: base.fee, mid: base.fee, far: base.fee, farthest: base.fee }, areaFees: {}, zoneSource: "default" };
}

function obj(x: unknown): Record<string, unknown> {
  return x && typeof x === "object" ? (x as Record<string, unknown>) : {};
}
