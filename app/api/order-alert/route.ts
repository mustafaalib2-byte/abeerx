import { NextRequest, NextResponse } from "next/server";
import { payOnDeliveryLabel } from "@/lib/payOnDelivery";

export const maxDuration = 15;

/**
 * POST /api/order-alert  { key: "<webOrders push key>" }
 *
 * Called by the checkout right after a web order is saved. It reads the order back from
 * Firebase (so nobody can make the phone ring for an order that does not exist) and sends a
 * top-priority alert to the owner's phone, so it rings even when the phone is locked:
 *
 *  - ntfy (free, Android + iPhone): set NTFY_TOPIC (a long secret name) in Vercel. Optional:
 *    NTFY_SERVER (default https://ntfy.sh) and NTFY_TOKEN (if the topic is protected).
 *  - Pushover (one-time purchase, best for iPhone "Critical Alerts"): set PUSHOVER_TOKEN and
 *    PUSHOVER_USER. Sent as an emergency alert that repeats every 30 s until acknowledged.
 *
 * Either, both, or none can be set; with none the route does nothing.
 */

const DB_URL = (process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL || "https://abeerx-a9260-default-rtdb.firebaseio.com").replace(/\/$/, "");
const ADMIN_URL = process.env.ORDER_ALERT_CLICK_URL || "https://abeerx.com/webadmin";
const SAFE_KEY = /^[A-Za-z0-9_-]{10,40}$/;
const MAX_AGE_MS = 15 * 60 * 1000; // only ring for orders placed in the last 15 minutes

// Orders already alerted by this server instance (stops repeat calls for the same order).
const alerted = new Set<string>();

type WebOrder = {
  id?: number;
  orderNum?: string;
  total?: number;
  payOption?: string;
  customer?: { name?: string; area?: string; mobile?: string };
  items?: { item?: string; qty?: number }[];
};

function describe(o: WebOrder) {
  const items = Array.isArray(o.items) ? o.items : [];
  const lines = items.slice(0, 5).map(i => `• ${i.qty || 1} × ${String(i.item || "").slice(0, 60)}`);
  if (items.length > 5) lines.push(`… +${items.length - 5} more`);
  const total = typeof o.total === "number" ? `${o.total.toFixed(3)} KWD` : "";
  const who = [o.customer?.name, o.customer?.area].filter(Boolean).join(", ");
  return {
    title: `🛒 New web order ${o.orderNum || ""}`.trim(),
    message: [[total, payOnDeliveryLabel(o.payOption, false)].filter(Boolean).join(" · "), who, ...lines].filter(Boolean).join("\n"),
  };
}

async function sendNtfy(title: string, message: string) {
  const topic = process.env.NTFY_TOPIC;
  if (!topic) return null;
  const server = (process.env.NTFY_SERVER || "https://ntfy.sh").replace(/\/$/, "");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (process.env.NTFY_TOKEN) headers.Authorization = `Bearer ${process.env.NTFY_TOKEN}`;
  const res = await fetch(server, {
    method: "POST",
    headers,
    body: JSON.stringify({ topic, title, message, priority: 5, tags: ["rotating_light"], click: ADMIN_URL }),
  });
  return res.ok ? "ntfy" : `ntfy failed ${res.status}`;
}

async function sendPushover(title: string, message: string) {
  const token = process.env.PUSHOVER_TOKEN, user = process.env.PUSHOVER_USER;
  if (!token || !user) return null;
  const body = new URLSearchParams({
    token, user, title, message,
    priority: "2",   // emergency: bypasses quiet hours, repeats until acknowledged
    retry: "30",     // ring again every 30 seconds
    expire: "1800",  // for up to 30 minutes
    sound: process.env.PUSHOVER_SOUND || "persistent",
    url: ADMIN_URL,
    url_title: "Open web orders",
  });
  const res = await fetch("https://api.pushover.net/1/messages.json", { method: "POST", body });
  return res.ok ? "pushover" : `pushover failed ${res.status}`;
}

export async function POST(req: NextRequest) {
  try {
    const { key } = JSON.parse(await req.text() || "{}");
    if (typeof key !== "string" || !SAFE_KEY.test(key)) return NextResponse.json({ error: "bad key" }, { status: 400 });
    if (alerted.has(key)) return NextResponse.json({ sent: [], note: "already alerted" });

    const res = await fetch(`${DB_URL}/abeerx/webOrders/${key}.json`, { cache: "no-store" });
    const order = res.ok ? ((await res.json()) as WebOrder | null) : null;
    if (!order) return NextResponse.json({ error: "order not found" }, { status: 404 });
    if (typeof order.id !== "number" || Date.now() - order.id > MAX_AGE_MS) {
      return NextResponse.json({ sent: [], note: "order too old" });
    }
    alerted.add(key);

    const { title, message } = describe(order);
    const results = await Promise.allSettled([sendNtfy(title, message), sendPushover(title, message)]);
    const sent = results.map(r => (r.status === "fulfilled" ? r.value : `error ${String(r.reason)}`)).filter(Boolean);
    return NextResponse.json({ sent });
  } catch (error: unknown) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}
