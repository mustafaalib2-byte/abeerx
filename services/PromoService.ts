import { normalizeDiscounts, normalizeStoreSale, type Discount, type StoreSaleConfig } from "@/lib/discounts";

// Discounts, the store-wide sale and the festive-look settings. All small nodes in the POS
// database (abeerx-final), read at most once a minute. If one can't be read the site simply
// shows no discount / the automatic festive look.
const BASE = "https://abeerx-final-default-rtdb.firebaseio.com/abeerx";

async function read(path: string): Promise<unknown> {
  try {
    const res = await fetch(`${BASE}/${path}.json`, { next: { revalidate: 60 } });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    console.error(`Failed to read ${path}:`, e);
    return null;
  }
}

export async function getDiscounts(): Promise<Discount[]> {
  return normalizeDiscounts(await read("discounts"));
}

export async function getStoreSale(): Promise<StoreSaleConfig | null> {
  return normalizeStoreSale(await read("settings/storeSale"));
}

/** abeerx/settings/festive = { off: true } switches the look off; hidden: ["valentines", ...] skips some. */
export type FestiveSettings = { off: boolean; hidden: string[] };

export async function getFestiveSettings(): Promise<FestiveSettings> {
  const raw = (await read("settings/festive")) as Record<string, unknown> | null;
  const hiddenRaw = raw?.hidden;
  const hidden = (Array.isArray(hiddenRaw) ? hiddenRaw : hiddenRaw && typeof hiddenRaw === "object" ? Object.values(hiddenRaw) : [])
    .map(String);
  return { off: raw?.off === true, hidden };
}
