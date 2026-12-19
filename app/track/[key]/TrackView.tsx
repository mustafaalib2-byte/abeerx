"use client";

// Customer tracking page. Reads ONE record, abeerx/trackLive/<key>, which
// the database rules let anyone read by its exact (random) key but nobody list.
// It holds only: status, order number, the driver's mobile, arrival estimate and,
// while the order is on its way, the driver's latest position. No names, no address.

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { onValue, ref, serverTimestamp, set } from "firebase/database";
import type { Map as LMap, Marker } from "leaflet";
import { Bike, CheckCircle2, Clock, Loader2, MapPin, MessageCircle, Phone } from "lucide-react";
import { db } from "@/lib/firebaseApp";
import "@/lib/driverEmulator";
import { TRACK_KEY_RE, etaMinutes, kwTime, waPhone, type TrackLive } from "@/lib/driverJobs";
import { SHOP_WHATSAPP } from "@/lib/shop";

const STALE_MS = 3 * 60_000;

export default function TrackView({ trackKey }: { trackKey: string }) {
  const valid = TRACK_KEY_RE.test(trackKey);
  const [t, setT] = useState<TrackLive | null | undefined>(valid ? undefined : null);
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!valid) return;
    const off1 = onValue(
      ref(db, `abeerx/trackLive/${trackKey}`),
      (s) => setT((s.val() as TrackLive) || null),
      () => setT(null)
    );
    const off2 = onValue(ref(db, ".info/serverTimeOffset"), (s) => setOffset(Number(s.val()) || 0));
    const tick = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => {
      off1();
      off2();
      window.clearInterval(tick);
    };
  }, [trackKey, valid]);

  const serverNow = now + offset;
  const hasPos = !!t && t.st === "go" && typeof t.lat === "number" && typeof t.lng === "number";
  const stale = !!t && t.st === "go" && serverNow - (t.at || 0) > STALE_MS;
  let mins: number | null = null;
  if (t && t.st === "go") {
    if (typeof t.km === "number") mins = etaMinutes(t.km);
    else if (t.eta && t.goAt) mins = Math.max(2, Math.round(t.eta - (serverNow - t.goAt) / 60000));
    else if (t.eta) mins = t.eta;
  }
  const phone = t?.ph ? waPhone(t.ph) : "";

  return (
    <div className="min-h-screen bg-cream text-brown">
      <header className="bg-white border-b border-cream-line px-4 py-3 flex items-center gap-2">
        <Bike className="text-pink" />
        <div className="font-bold">ABEERX delivery</div>
      </header>

      {t === undefined ? (
        <Box>
          <Loader2 className="animate-spin mx-auto" />
        </Box>
      ) : t === null ? (
        <Box>
          <p className="font-bold">This tracking link is not active.</p>
          <p dir="rtl" className="opacity-70">رابط التتبع هذا غير فعال.</p>
          <ShopLinks />
        </Box>
      ) : t.st === "done" ? (
        <Box>
          <CheckCircle2 className="mx-auto text-green-600" size={48} />
          <p className="text-xl font-bold mt-2">Delivered{t.at ? ` at ${kwTime(t.at)}` : ""}</p>
          <p>Order {t.num}. Thank you for shopping with ABEERX!</p>
          <p dir="rtl" className="opacity-80">تم توصيل طلبك. شكراً لتسوقك من <bdi>ABEERX</bdi>!</p>
          <ShopLinks />
        </Box>
      ) : (
        <main className="max-w-xl mx-auto p-4 space-y-3">
          <div className="bg-white rounded-2xl border border-cream-line p-4">
            {t.st === "ask" ? (
              <>
                <p className="text-lg font-bold">Your order {t.num} will be delivered soon</p>
                <p className="mt-1">Please share your exact location so ABEERX driver can reach you easily.</p>
                <p dir="rtl" className="opacity-80 mt-1">طلبك {t.num} سيصل قريباً. يرجى مشاركة موقعك ليصل إليك السائق بسهولة.</p>
              </>
            ) : t.st === "go" ? (
              <>
                <p className="text-lg font-bold">Your order {t.num} is on the way</p>
                <p dir="rtl" className="opacity-80">طلبك {t.num} في الطريق إليك</p>
                {mins !== null && (
                  <p className="mt-2 flex items-center gap-2 text-2xl font-bold text-pink">
                    <Clock /> About {mins} min
                    <span className="text-sm font-normal text-brown opacity-70">(around {kwTime(serverNow + mins * 60000)})</span>
                  </p>
                )}
                {typeof t.km === "number" && <p className="text-sm opacity-70">{t.km < 1 ? "Less than 1 km" : `${t.km.toFixed(1)} km`} away</p>}
              </>
            ) : (
              <>
                <p className="text-lg font-bold">Your order {t.num} is with ABEERX driver</p>
                <p className="mt-1">The driver is finishing another delivery first. The map shows them again when they head to you.</p>
                <p dir="rtl" className="opacity-80 mt-1">السائق يُنهي توصيلاً آخر أولاً، وستظهر الخريطة عندما يتوجه إليك.</p>
              </>
            )}
          </div>

          <SharePin trackKey={trackKey} shared={!!t.pin} />
          {hasPos && <LiveMap lat={t.lat!} lng={t.lng!} home={t.pin || null} />}
          {hasPos && (
            <p className={`text-xs ${stale ? "text-amber-700 font-semibold" : "opacity-60"}`}>
              {stale
                ? `Last location ${Math.round((serverNow - t.at) / 60000)} min ago. The driver's phone may be busy, it will update again.`
                : `Updated ${kwTime(t.at)} · refreshes by itself`}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            {phone ? (
              <>
                <a href={`tel:+${phone}`} className="flex items-center justify-center gap-2 rounded-xl bg-green-600 text-white py-3 font-bold">
                  <Phone size={18} /> Call driver
                </a>
                <a
                  href={`https://wa.me/${phone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 rounded-xl border border-cream-line bg-white py-3 font-bold"
                >
                  <MessageCircle size={18} /> WhatsApp driver
                </a>
              </>
            ) : (
              <a
                href={`https://wa.me/${SHOP_WHATSAPP}`}
                target="_blank"
                rel="noopener noreferrer"
                className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-cream-line bg-white py-3 font-bold"
              >
                <MessageCircle size={18} /> WhatsApp ABEERX
              </a>
            )}
          </div>
          <p className="text-xs opacity-60 text-center">
            The driver&apos;s location is shown only while your order is on its way and stops when it is delivered.
          </p>
        </main>
      )}
    </div>
  );
}

// The customer chooses to share their own location for this delivery (browser asks first).
// Written to trackLive/<key>/pin; the driver's app uses it for directions and arrival time.
function SharePin({ trackKey, shared }: { trackKey: string; shared: boolean }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  const share = () => {
    if (!navigator.geolocation) {
      setState("error");
      setMsg("This browser can't share location. Please send your location to the driver on WhatsApp.");
      return;
    }
    setState("busy");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        set(ref(db, `abeerx/trackLive/${trackKey}/pin`), {
          lat: Math.round(p.coords.latitude * 1e6) / 1e6,
          lng: Math.round(p.coords.longitude * 1e6) / 1e6,
          acc: Math.min(100000, Math.round(p.coords.accuracy || 0)),
          at: serverTimestamp(),
        })
          .then(() => setState("done"))
          .catch(() => {
            setState("error");
            setMsg("Could not send. Check your internet and try again.");
          });
      },
      (e) => {
        setState("error");
        setMsg(
          e.code === e.PERMISSION_DENIED
            ? "Location was not allowed. Allow location for this site in your browser, or send your location to the driver on WhatsApp."
            : "Can't get your location. Turn on location (GPS) and try again."
        );
      },
      { enableHighAccuracy: true, timeout: 30_000, maximumAge: 0 }
    );
  };
  if (shared || state === "done") {
    return (
      <div className="bg-green-50 border border-green-200 rounded-2xl p-3 text-sm text-green-800 font-semibold flex items-center gap-2">
        <MapPin size={18} />
        <span className="flex-1">
          Your location was shared with the driver. Thank you!
          <span dir="rtl" className="block font-normal">تمت مشاركة موقعك مع السائق. شكراً!</span>
        </span>
        <button onClick={share} className="text-xs underline font-normal">
          Update
        </button>
      </div>
    );
  }
  return (
    <div className="bg-white border border-cream-line rounded-2xl p-3 space-y-2">
      <button
        onClick={share}
        disabled={state === "busy"}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-pink text-white py-3 font-bold disabled:opacity-60"
      >
        <MapPin size={18} /> {state === "busy" ? "Getting your location…" : "Share my exact location"}
        <span dir="rtl" className="font-normal opacity-90">· مشاركة موقعي</span>
      </button>
      <p className="text-xs opacity-60">
        Only used for this delivery. Please tap it where the order should be delivered.
      </p>
      {state === "error" && <p className="text-sm text-red-700 font-semibold">{msg}</p>}
    </div>
  );
}

function Box({ children }: { children: React.ReactNode }) {
  return <div className="max-w-md mx-auto mt-16 px-6 text-center space-y-2">{children}</div>;
}

function ShopLinks() {
  return (
    <div className="pt-4 flex flex-col gap-2 items-center">
      <Link href="/" className="rounded-full bg-pink text-white px-6 py-3 font-bold">
        Shop at ABEERX
      </Link>
      <a href={`https://wa.me/${SHOP_WHATSAPP}`} target="_blank" rel="noopener noreferrer" className="text-sm underline opacity-70">
        WhatsApp the shop
      </a>
    </div>
  );
}

// OpenStreetMap through Leaflet (free). The map follows the driver until the
// customer moves it themselves.
function LiveMap({ lat, lng, home }: { lat: number; lng: number; home: { lat: number; lng: number } | null }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const homeMarker = useRef<Marker | null>(null);
  const lib = useRef<typeof import("leaflet") | null>(null);
  const userMoved = useRef(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let dead = false;
    import("leaflet").then((L) => {
      if (dead || !box.current || map.current) return;
      const m = L.map(box.current, { zoomControl: true, attributionControl: true }).setView([lat, lng], 15);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      const icon = L.divIcon({
        className: "",
        html: '<div style="font-size:30px;line-height:30px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.4))">🛵</div>',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });
      marker.current = L.marker([lat, lng], { icon, title: "ABEERX driver" }).addTo(m);
      m.on("dragstart", () => (userMoved.current = true));
      map.current = m;
      lib.current = L;
      setReady(true);
    });
    return () => {
      dead = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
      homeMarker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready || !map.current || !marker.current) return;
    marker.current.setLatLng([lat, lng]);
    const L = lib.current;
    if (home && L) {
      if (!homeMarker.current) {
        const icon = L.divIcon({ className: "", html: '<div style="font-size:26px;line-height:26px">🏠</div>', iconSize: [26, 26], iconAnchor: [13, 13] });
        homeMarker.current = L.marker([home.lat, home.lng], { icon, title: "You" }).addTo(map.current);
      } else homeMarker.current.setLatLng([home.lat, home.lng]);
    }
    if (!userMoved.current) {
      if (home) map.current.fitBounds(L!.latLngBounds([[lat, lng], [home.lat, home.lng]]), { padding: [40, 40], maxZoom: 16 });
      else map.current.panTo([lat, lng]);
    }
  }, [lat, lng, ready, home]);

  return <div ref={box} className="h-[55vh] w-full rounded-2xl border border-cream-line overflow-hidden z-0" />;
}
