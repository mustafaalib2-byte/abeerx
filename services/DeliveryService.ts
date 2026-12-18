import { DeliverySettings, DEFAULT_DELIVERY, normalizeDeliverySettings } from "@/lib/delivery";

// Tiny node — safe to read often. Refreshed at most once a minute.
// abeerx-final is the POS database (admin.html saves the delivery charges there). abeerx-a9260
// is an old copy that no longer gets POS changes; it is only read if the POS has never saved.
const DELIVERY_URL = "https://abeerx-final-default-rtdb.firebaseio.com/abeerx/settings/delivery.json";
// Same-day promise times (lib/delivery.ts). A node of its own, because the POS saves
// settings/delivery as a whole ({ fee, freeThreshold }) and would wipe extra fields there.
const PROMISE_URL = "https://abeerx-final-default-rtdb.firebaseio.com/abeerx/settings/deliveryPromise.json";
const OLD_DELIVERY_URL = "https://abeerx-a9260-default-rtdb.firebaseio.com/abeerx/settings/delivery.json";

async function read(url: string): Promise<unknown> {
  const res = await fetch(url, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error("Firebase REST failed");
  return res.json();
}

export async function getDeliverySettings(): Promise<DeliverySettings> {
  try {
    const [fees, promise] = await Promise.all([read(DELIVERY_URL), read(PROMISE_URL).catch(() => null)]);
    const raw = fees ?? (await read(OLD_DELIVERY_URL));
    const obj = (x: unknown) => (x && typeof x === "object" ? (x as Record<string, unknown>) : {});
    return normalizeDeliverySettings({ ...obj(promise), ...obj(raw) });
  } catch (e) {
    console.error("Failed to fetch delivery settings, using defaults:", e);
    return DEFAULT_DELIVERY;
  }
}
