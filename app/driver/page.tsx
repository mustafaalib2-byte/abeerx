"use client";

// ── Delivery drivers' phone app ─────────────────────────────────────────────
// Outside (freelance) drivers sign in with the username + PIN the owner made in
// the POS (Staff tab → Delivery Drivers). Behind the scenes that is a Firebase
// email/password login "<username>@drivers.abeerx.com".
// The database rules let a driver read ONLY abeerx/deliveries/<own uid>
// (a small copy of each bill the shop sent them) and write only the "d" part of
// each order: seen / on the way / delivered / problem, and how the customer
// paid. Drivers never see invoices, customers, stock or other drivers, and
// cannot change amounts. A driver switched off in the POS is signed out.
// Driver pay per delivery = the delivery charge on the bill (job.fee).
// Trips: orders wait "at the shop" until the driver taps Pick up and ticks the
// ones taken. After each delivery the app asks which one is next (nearest
// first). Going to an order sends that customer a WhatsApp (driver taps Send)
// with a tracking link: a map of the driver's position until it is delivered.
// The customer sees "ABEERX driver" and the driver's mobile, never the name.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getAuth,
  connectAuthEmulator,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import {
  ref,
  onValue,
  query,
  orderByChild,
  startAt,
  update,
  set,
  push,
  serverTimestamp,
} from "firebase/database";
import {
  Bike,
  Phone,
  MessageCircle,
  Navigation,
  CheckCircle2,
  AlertTriangle,
  LogOut,
  MapPin,
  Wallet,
  Loader2,
  Route,
  Link2,
  X,
  ArrowLeft,
  Package,
  Store,
} from "lucide-react";
import { app, db } from "@/lib/firebaseApp";
import {
  DRIVER_EMAIL_DOMAIN,
  DRIVER_PROBLEMS,
  PAY_LABEL,
  PAY_CHOICES,
  planOrder,
  type DriverJob,
  type Handover,
  cashWithDriver,
  askLocationMessage,
  areaGuess,
  destOf,
  etaMinutes,
  kmBetween,
  newTrackKey,
  trackUrl,
  type PayMethod,
  type ProblemType,
  isOpenJob,
  kwDay,
  kwTime,
  mapsLinkFor,
  onMyWayMessage,
  routeLink,
  waPhone,
} from "@/lib/driverJobs";
import { useShift, type ActiveTrack } from "./useShift";
import type { TrackLive } from "@/lib/driverJobs";

const DAYS_SHOWN = 7;

import { DRIVER_EMULATOR } from "@/lib/driverEmulator";

if (typeof window !== "undefined" && DRIVER_EMULATOR) {
  const w = window as unknown as { __drvAuthEmu?: boolean };
  if (!w.__drvAuthEmu) {
    w.__drvAuthEmu = true;
    connectAuthEmulator(getAuth(app), "http://127.0.0.1:9099", { disableWarnings: true });
  }
}

type Account = { name: string; active: boolean; mobile?: string; user?: string } | null;

function money(n: number) {
  return (Number(n) || 0).toFixed(3);
}

function beep() {
  try {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    [[880, 0], [1175, 0.18]].forEach(([f, d]) => {
      const t = ctx.currentTime + d;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.2, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.4);
    });
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    /* no sound */
  }
}

export default function DriverPage() {
  const auth = useMemo(() => getAuth(app), []);
  const [user, setUser] = useState<User | null | undefined>(undefined);
  // Kept with the uid they belong to, so a sign-out / another login never shows stale data.
  const [acct, setAcct] = useState<{ uid: string; v: Account } | null>(null);
  const [jobsState, setJobsState] = useState<{ uid: string; v: Record<string, DriverJob> } | null>(null);
  const [today, setToday] = useState(() => kwDay(Date.now()));
  const [tab, setTab] = useState<"todo" | "done" | "cash">("todo");
  // Done tab: which day to show (Kuwait date); "" = today.
  const [dayPick, setDayPick] = useState("");
  const [hoState, setHoState] = useState<{ uid: string; v: Record<string, Handover> } | null>(null);
  // Parcels the shop has assigned but not yet handed over: only how many (no details) can be read.
  const [heldState, setHeldState] = useState<{ uid: string; n: number } | null>(null);
  const heldKnown = useRef<number | null>(null);
  const [toast, setToast] = useState("");
  const [sheet, setSheet] = useState<
    | { kind: "go"; id: string }
    | { kind: "problem"; id: string }
    | { kind: "delivered"; id: string }
    | { kind: "pickup" }
    | null
  >(null);
  const knownIds = useRef<Set<string> | null>(null);
  const jobsRef = useRef<Record<string, DriverJob> | null>(null);

  const say = useCallback((t: string) => {
    setToast(t);
    window.setTimeout(() => setToast(""), 3500);
  }, []);

  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u)), [auth]);

  // Back: the app's own Back button and the phone's back button close the top thing on screen
  // (a sheet, then an older day, then the Done / Cash tab). On the main list the phone's back
  // button no longer closes the app: a guard entry is kept in the browser history.
  const backState = useRef({ sheet: false, day: false, tab: false });
  useEffect(() => {
    backState.current = { sheet: !!sheet, day: !!dayPick, tab: tab !== "todo" };
  }, [sheet, dayPick, tab]);
  const goBack = useCallback(() => {
    const b = backState.current;
    if (b.sheet) setSheet(null);
    else if (b.day) setDayPick("");
    else if (b.tab) setTab("todo");
    else return false;
    return true;
  }, []);
  useEffect(() => {
    // Keep Next.js's own history state on the entry, or Next reloads the page on back.
    const guard = () => window.history.pushState({ ...(window.history.state || {}), abeerxDriver: Date.now() }, "");
    guard();
    const onPop = () => {
      const handled = goBack();
      guard();
      if (!handled) {
        setToast("To leave the app, use Sign out (top right).");
        window.setTimeout(() => setToast(""), 3000);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [goBack]);
  useEffect(() => {
    const t = window.setInterval(() => setToday(kwDay(Date.now())), 60000);
    return () => window.clearInterval(t);
  }, []);

  const account: Account | undefined = user && acct && acct.uid === user.uid ? acct.v : undefined;
  const accountOn = !!account && account.active === true;
  const jobs = user && jobsState && jobsState.uid === user.uid ? jobsState.v : null;
  useEffect(() => {
    jobsRef.current = jobs;
  }, [jobs]);
  const handovers = useMemo<Record<string, Handover>>(
    () => (user && hoState && hoState.uid === user.uid ? hoState.v : {}),
    [user, hoState]
  );
  const shift = useShift(user && accountOn ? user.uid : null);
  const held = user && heldState && heldState.uid === user.uid ? heldState.n : 0;

  // Parcels waiting at the shop for this driver. The shop keeps the address and every other
  // detail back until it hands the parcels over (then they arrive in deliveries/<uid>).
  useEffect(() => {
    heldKnown.current = null;
    if (!user || !accountOn) return;
    const uid = user.uid;
    return onValue(
      ref(db, `abeerx/driverHold/${uid}`),
      (s) => {
        const n = s.exists() ? Object.keys(s.val() || {}).length : 0;
        if (heldKnown.current !== null && n > heldKnown.current) {
          beep();
          setToast(`📦 New parcel for you at the shop (${n} waiting)`);
          window.setTimeout(() => setToast(""), 5000);
        }
        heldKnown.current = n;
        setHeldState({ uid, n });
      },
      () => setHeldState({ uid, n: 0 })
    );
  }, [user, accountOn]);

  // Own cash handovers (last 14 days).
  useEffect(() => {
    if (!user || !accountOn) return;
    const uid = user.uid;
    const q = query(ref(db, `abeerx/driverHandovers/${uid}`), orderByChild("at"), startAt(Date.now() - 14 * 86400000));
    return onValue(
      q,
      (s) => setHoState({ uid, v: (s.val() || {}) as Record<string, Handover> }),
      () => setHoState({ uid, v: {} })
    );
  }, [user, accountOn]);

  // Own account: switched off in the POS → signed out here at once.
  useEffect(() => {
    if (!user) return;
    const uid = user.uid;
    return onValue(
      ref(db, `abeerx/driverAccounts/${uid}`),
      (s) => {
        const v = s.val() as Account;
        setAcct({ uid, v });
        if (!v || v.active !== true) {
          window.setTimeout(() => signOut(auth), 2500);
        }
      },
      () => setAcct({ uid, v: null })
    );
  }, [user, auth]);

  // Own orders from the last 7 days.
  useEffect(() => {
    knownIds.current = null;
    if (!user || !accountOn) return;
    const uid = user.uid;
    const since = Date.now() - DAYS_SHOWN * 86400000;
    const q = query(ref(db, `abeerx/deliveries/${uid}`), orderByChild("at"), startAt(since));
    return onValue(
      q,
      (s) => {
        const v = (s.val() || {}) as Record<string, DriverJob>;
        const ids = new Set(Object.keys(v));
        if (knownIds.current) {
          const fresh = [...ids].filter((id) => !knownIds.current!.has(id));
          if (fresh.length) {
            beep();
            setToast(`📦 Handed to you: ${fresh.map((id) => v[id]?.num).join(", ")}`);
            window.setTimeout(() => setToast(""), 5000);
          }
        }
        knownIds.current = ids;
        setJobsState({ uid, v });
        // Tell the shop the driver has seen each new order.
        Object.entries(v).forEach(([id, j]) => {
          if (!j.d) {
            update(ref(db, `abeerx/deliveries/${uid}/${id}/d`), {
              s: "seen",
              at: serverTimestamp(),
            }).catch(() => {});
          }
        });
      },
      () => setJobsState({ uid, v: {} })
    );
  }, [user, accountOn]);

  const writeD = useCallback(
    async (id: string, patch: Record<string, unknown>) => {
      if (!user) return false;
      try {
        await update(ref(db, `abeerx/deliveries/${user.uid}/${id}/d`), {
          ...patch,
          at: serverTimestamp(),
        });
        return true;
      } catch (e) {
        say("Could not save. Check your internet and try again.");
        console.warn(e);
        return false;
      }
    },
    [user, say]
  );

  // Start of the route: where the driver is (rounded to ~1 km so the list doesn't jump about).
  const fixLat = shift.fix ? Math.round(shift.fix.lat * 100) / 100 : null;
  const fixLng = shift.fix ? Math.round(shift.fix.lng * 100) / 100 : null;
  const list = useMemo(() => {
    const all = Object.entries(jobs || {}).map(([id, j]) => ({ id, ...j }));
    // On the way first, then the ones with the driver, then the ones still at the shop; inside each,
    // the shop's own order (dragged in the POS) or else the shortest route.
    const rank = (j: DriverJob) => (j.d?.s === "onway" ? 0 : j.d?.s === "picked" ? 1 : j.d?.s === "problem" ? 3 : 2);
    const start = fixLat !== null && fixLng !== null ? { lat: fixLat, lng: fixLng } : null;
    const planned = planOrder(all.filter(isOpenJob), start);
    const pos = new Map(planned.map((j, i) => [j.id, i]));
    const open = planned.slice().sort((a, b) => rank(a) - rank(b) || pos.get(a.id)! - pos.get(b.id)!);
    const atShop = open.filter((j) => !j.d || j.d.s === "seen");
    const withMe = open.filter((j) => j.d?.s === "picked");
    const onWay = open.filter((j) => j.d?.s === "onway");
    const done = all
      .filter((j) => j.d?.s === "delivered" && j.d.doneAt && kwDay(j.d.doneAt) === today)
      .sort((a, b) => (b.d?.doneAt || 0) - (a.d?.doneAt || 0));
    const shownDay = dayPick || today;
    const dayDone = all
      .filter((j) => j.d?.s === "delivered" && j.d.doneAt && kwDay(j.d.doneAt) === shownDay)
      .sort((a, b) => (a.d?.doneAt || 0) - (b.d?.doneAt || 0));
    const inHandover: Record<string, { ok: boolean }> = {};
    Object.values(handovers || {}).forEach((h) => Object.keys(h.bills || {}).forEach((k) => (inHandover[k] = { ok: !!h.ok })));
    const cash = cashWithDriver(all, handovers);
    const week: { day: string; n: number; fees: number }[] = [];
    all
      .filter((j) => j.d?.s === "delivered" && j.d.doneAt)
      .forEach((j) => {
        const day = kwDay(j.d!.doneAt!);
        let w = week.find((x) => x.day === day);
        if (!w) week.push((w = { day, n: 0, fees: 0 }));
        w.n++;
        w.fees += Number(j.fee) || 0;
      });
    week.sort((a, b) => b.day.localeCompare(a.day));
    return { open, done, cash, week, atShop, withMe, onWay, shownDay, dayDone, inHandover };
  }, [jobs, today, handovers, dayPick, fixLat, fixLng]);

  // The customer's tracking link follows the driver only while their order is on the way.
  const trackSig = list.onWay.map((j) => `${j.d?.tk || ""}:${j.cust?.loc || ""}:${j.d?.pin ? `${j.d.pin.lat},${j.d.pin.lng}` : ""}`).join("|");
  const setTracks = shift.setTracks;
  useEffect(() => {
    const t: ActiveTrack[] = list.onWay.filter((j) => j.d?.tk).map((j) => ({ key: j.d!.tk!, dest: destOf(j) }));
    setTracks(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackSig, setTracks]);

  // A customer shared their exact location on their link: save it on the order (the shop sees it
  // too) and use it for Navigate, nearest-first and the arrival time.
  const pinWatch = list.open.filter((j) => j.d?.tk).map((j) => `${j.id}:${j.d!.tk}`).join("|");
  useEffect(() => {
    if (!user || !pinWatch) return;
    const uid = user.uid;
    const offs = pinWatch.split("|").map((pair) => {
      const [id, tk] = pair.split(":");
      return onValue(ref(db, `abeerx/trackLive/${tk}/pin`), (s) => {
        const p = s.val() as TrackLive["pin"] | null;
        const cur = jobsRef.current?.[id];
        if (!p || !cur || cur.d?.s === "delivered") return;
        const lat = Math.round(p.lat * 1e6) / 1e6, lng = Math.round(p.lng * 1e6) / 1e6;
        if (cur.d?.pin && Math.abs(cur.d.pin.lat - lat) < 1e-6 && Math.abs(cur.d.pin.lng - lng) < 1e-6) return;
        update(ref(db, `abeerx/deliveries/${uid}/${id}/d`), { pin: { lat, lng }, at: serverTimestamp() })
          .then(() => {
            beep();
            setToast(`📍 ${cur.cust?.n || cur.num} shared their exact location`);
            window.setTimeout(() => setToast(""), 5000);
          })
          .catch(() => {});
      });
    });
    return () => offs.forEach((o) => o());
  }, [user, pinWatch]);

  // ── Screens ──
  if (user === undefined) {
    return <Center><Loader2 className="animate-spin" /></Center>;
  }
  if (!user) return <Login onError={say} toast={toast} />;
  if (account === undefined) {
    return <Center><Loader2 className="animate-spin" /></Center>;
  }
  if (!account || account.active !== true) {
    return (
      <Center>
        <AlertTriangle className="text-pink mb-2" size={36} />
        <p className="font-bold">This login is switched off.</p>
        <p className="text-sm opacity-70">Please contact ABEERX.</p>
      </Center>
    );
  }

  if (shift.onShift === null) {
    return <Center><Loader2 className="animate-spin" /></Center>;
  }
  if (!shift.onShift) {
    return (
      <StartShift
        name={account.name}
        waiting={list.open.length + held}
        error={shift.gpsError}
        onStart={async () => {
          const ok = await shift.startShift();
          if (ok) say("Shift started. Drive safe!");
        }}
        onSignOut={() => signOut(auth)}
      />
    );
  }

  const needLocation = () => {
    if (shift.locationOk) return true;
    say(shift.gpsError || "Turn location on to continue.");
    return false;
  };
  const here = () =>
    shift.fix ? { lat: Math.round(shift.fix.lat * 1e6) / 1e6, lng: Math.round(shift.fix.lng * 1e6) / 1e6 } : {};
  const trackRef = (k: string) => ref(db, `abeerx/trackLive/${k}`);
  // Customer's link stops showing the driver (another stop first / problem).
  const pauseTrack = (j: DriverJob) => {
    if (j.d?.tk) update(trackRef(j.d.tk), { st: "wait", at: serverTimestamp(), lat: null, lng: null, km: null }).catch(() => {});
  };
  const pickUp = async (ids: string[]) => {
    setSheet(null);
    const results = await Promise.all(ids.map((id) => writeD(id, { s: "picked", pickedAt: serverTimestamp() })));
    const n = results.filter(Boolean).length;
    if (!n) return;
    say(`${n} order(s) with you. Choose where you are going first.`);
  };
  // Start driving to one order: its customer gets a WhatsApp with the tracking link.
  const goTo = (j: DriverJob & { id: string }, eta: number) => {
    if (!user || !account) return;
    const key = j.d?.tk || newTrackKey();
    const pos = here();
    const dest = destOf(j);
    // Another order on its way goes back to "with me"; its customer's map pauses.
    list.onWay.filter((o) => o.id !== j.id).forEach((o) => {
      writeD(o.id, { s: "picked" });
      pauseTrack(o);
    });
    const live: Record<string, unknown> = {
      uid: user.uid,
      st: "go",
      at: serverTimestamp(),
      goAt: serverTimestamp(),
      num: String(j.web ? `#${j.web}` : j.num).slice(0, 30),
      eta,
    };
    if (account.mobile) live.ph = String(account.mobile).slice(0, 25);
    if (shift.fix) {
      live.lat = Math.round(shift.fix.lat * 1e5) / 1e5;
      live.lng = Math.round(shift.fix.lng * 1e5) / 1e5;
      if (dest) live.km = Math.round(kmBetween(shift.fix, dest) * 10) / 10;
    }
    // Writes are fired before WhatsApp opens (the page pauses once WhatsApp is in front).
    // update, not set: keeps the location the customer may already have shared on this link
    const w1 = update(trackRef(key), live);
    const w2 = writeD(j.id, { s: "onway", onWayAt: serverTimestamp(), eta, tk: key, ...pos });
    const phone = waPhone(j.cust?.m || "");
    if (phone) {
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(onMyWayMessage(j, eta, trackUrl(key)))}`, "_blank", "noopener");
    }
    setSheet(null);
    Promise.all([w1, w2]).then(([, ok]) => ok && say(phone ? "On the way. Tap Send in WhatsApp." : "On the way. No mobile on this order to send the link."))
      .catch(() => say("Could not start the tracking link. Check your internet."));
  };
  // Before leaving: WhatsApp the customer a link to share their exact location.
  const askLocation = (j: DriverJob & { id: string }) => {
    if (!user || !account) return;
    const phone = waPhone(j.cust?.m || "");
    if (!phone) return say("No mobile number on this order.");
    const key = j.d?.tk || newTrackKey();
    if (!j.d?.tk) {
      const live: Record<string, unknown> = { uid: user.uid, st: "ask", at: serverTimestamp(), num: String(j.web ? `#${j.web}` : j.num).slice(0, 30) };
      if (account.mobile) live.ph = String(account.mobile).slice(0, 25);
      set(trackRef(key), live).catch(() => say("Could not make the link. Check your internet."));
      writeD(j.id, { s: j.d?.s || "seen", tk: key });
    }
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(askLocationMessage(j, trackUrl(key)))}`, "_blank", "noopener");
    say("Tap Send in WhatsApp. You'll see 📍 here when they share it.");
  };
  const endShift = async () => {
    const out = list.open.filter((j) => j.d?.s !== "problem");
    if (out.length) {
      say(`You still have ${out.length} order(s) out. Deliver them, or tap Problem on them, before ending the shift.`);
      return;
    }
    if (!confirm("End your shift? Location sharing stops now.")) return;
    await shift.endShift();
    say("Shift ended. Location sharing is off.");
  };
  const cashTotal = list.cash.reduce((s, j) => s + (Number(j.d?.paid?.amt) || 0), 0);
  const pendingHo = Object.entries(handovers)
    .filter(([, h]) => !h.ok)
    .sort((a, b) => b[1].at - a[1].at);
  const doneHo = Object.entries(handovers)
    .filter(([, h]) => h.ok)
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, 5);
  const handOver = async () => {
    if (!user || !list.cash.length) return;
    const amt = Math.round(cashTotal * 1000) / 1000;
    if (!confirm(`Hand over KD ${money(amt)} cash for ${list.cash.length} bill(s) to the shop?`)) return;
    const bills: Record<string, number> = {};
    list.cash.forEach((j) => (bills[j.id] = Math.round((Number(j.d?.paid?.amt) || 0) * 1000) / 1000));
    try {
      await push(ref(db, `abeerx/driverHandovers/${user.uid}`), { amt, at: serverTimestamp(), bills });
      say("Sent. The shop will confirm when they count it.");
    } catch {
      say("Could not send. Check your internet and try again.");
    }
  };

  const cur = sheet && "id" in sheet ? (jobs || {})[sheet.id] : null;
  const mustPickNext = list.withMe.length > 0 && !list.onWay.length;
  const route = routeLink(list.open);

  return (
    <div className="min-h-screen bg-cream text-brown pb-24">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-cream-line px-4 py-3 flex items-center gap-3">
        {tab !== "todo" || dayPick ? (
          <button onClick={goBack} className="p-2 -ml-2 rounded-full border border-cream-line" aria-label="Back">
            <ArrowLeft size={18} />
          </button>
        ) : (
          <Bike className="text-pink" />
        )}
        <div className="flex-1 min-w-0">
          <div className="font-bold leading-tight truncate">Hi {account.name}</div>
          <div className="text-xs opacity-60">ABEERX deliveries</div>
        </div>
        <button
          onClick={() => {
            if (confirm("Sign out of the driver app?")) signOut(auth);
          }}
          className="p-2 rounded-full border border-cream-line"
          aria-label="Sign out"
        >
          <LogOut size={18} />
        </button>
      </header>
      {shift.locationOk ? (
        <div className="bg-green-600 text-white text-sm px-4 py-2 flex items-center gap-2">
          <MapPin size={16} />
          <span className="flex-1">On shift · sharing your location with ABEERX</span>
          <button onClick={endShift} className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
            End shift
          </button>
        </div>
      ) : (
        <div className="bg-red-600 text-white text-sm px-4 py-2 flex items-center gap-2">
          <AlertTriangle size={16} />
          <span className="flex-1">{shift.gpsError || "Waiting for your location… keep this page open with location on."}</span>
          <button onClick={endShift} className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
            End shift
          </button>
        </div>
      )}

      <div className="px-4 pt-3 flex gap-2">
        <TabBtn on={tab === "todo"} onClick={() => setTab("todo")}>
          To deliver ({list.open.length})
        </TabBtn>
        <TabBtn on={tab === "done"} onClick={() => setTab("done")}>
          Done ({list.done.length})
        </TabBtn>
        <TabBtn on={tab === "cash"} onClick={() => setTab("cash")}>
          Cash{list.cash.length ? ` KD ${money(cashTotal)}` : ""}
        </TabBtn>
      </div>

      {jobs === null ? (
        <Center><Loader2 className="animate-spin" /></Center>
      ) : tab === "todo" ? (
        <main className="px-4 pt-3 space-y-3">
          {list.atShop.length > 0 && (
            <button
              onClick={() => setSheet({ kind: "pickup" })}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-pink text-white py-4 font-bold text-lg"
            >
              <Package size={20} /> Pick up orders ({list.atShop.length} at the shop)
            </button>
          )}
          {held > 0 && (
            <div className="rounded-xl border-2 border-dashed border-pink bg-white p-4 text-center">
              <div className="flex items-center justify-center gap-2 font-bold text-lg">
                <Package size={20} className="text-pink" /> {held} parcel{held === 1 ? "" : "s"} waiting for you at the shop
              </div>
              <p className="text-sm opacity-70 mt-1">
                The addresses show here when the shop hands the parcels to you.
              </p>
            </div>
          )}
          {route && list.open.length > 1 && (
            <a
              href={route.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl bg-brown text-white py-3 font-bold"
            >
              <Route size={18} /> Open whole route in Google Maps ({route.stops} stops)
            </a>
          )}
          {!list.open.length && !held && (
            <p className="text-center opacity-60 py-16">No orders to deliver right now.</p>
          )}
          {list.open.map((j, i) => (
            <JobCard
              key={j.id}
              job={j}
              stop={i + 1}
              locked={!shift.locationOk}
              onOnWay={() => needLocation() && setSheet({ kind: "go", id: j.id })}
              onProblem={() => setSheet({ kind: "problem", id: j.id })}
              onDelivered={() => needLocation() && setSheet({ kind: "delivered", id: j.id })}
              onAskLocation={() => askLocation(j)}
            />
          ))}
        </main>
      ) : tab === "cash" ? (
        <main className="px-4 pt-3 space-y-3">
          <div className="bg-white rounded-2xl border border-cream-line p-4">
            <div className="flex items-center gap-2 font-bold">
              <Wallet size={18} /> Cash with me: KD {money(cashTotal)}
            </div>
            <ul className="mt-2 text-sm space-y-1">
              {list.cash.map((j) => (
                <li key={j.id} className="flex justify-between gap-2">
                  <span>{j.num} · {j.cust?.n}</span>
                  <b>KD {money(Number(j.d?.paid?.amt) || 0)}</b>
                </li>
              ))}
            </ul>
            {list.cash.length ? (
              <button onClick={handOver} className="mt-3 w-full rounded-xl bg-brown text-white py-3 font-bold">
                Hand over KD {money(cashTotal)} to the shop
              </button>
            ) : (
              <p className="text-sm opacity-60 mt-2">No cash waiting to hand over.</p>
            )}
          </div>
          {pendingHo.map(([id, h]) => (
            <div key={id} className="bg-amber-50 rounded-xl border border-amber-300 p-3 text-sm">
              <b>KD {money(h.amt)}</b> handed over {h.at ? kwTime(h.at) : ""} · {Object.keys(h.bills || {}).length} bill(s)
              <div className="text-amber-800">Waiting for the shop to confirm</div>
            </div>
          ))}
          {doneHo.map(([id, h]) => (
            <div key={id} className="bg-white rounded-xl border border-cream-line p-3 text-sm">
              <b>KD {money(h.amt)}</b> · {h.at ? `${kwDay(h.at)} ${kwTime(h.at)}` : ""}
              <div className="text-green-700 font-semibold">✓ Confirmed by {h.ok?.by || "the shop"}</div>
            </div>
          ))}
        </main>
      ) : (
        <DayView
          day={list.shownDay}
          today={today}
          jobs={list.dayDone}
          week={list.week}
          inHandover={list.inHandover}
          onDay={(d) => setDayPick(d === today ? "" : d)}
        />
      )}

      {sheet && sheet.kind === "pickup" && (
        <Sheet onClose={() => setSheet(null)}>
          <PickupSheet jobs={list.atShop} onDone={pickUp} />
        </Sheet>
      )}
      {/* Where next is a must: as soon as a trip starts, and after every delivery or problem,
          this stays on screen (no close, phone back does not close it) until one is chosen. */}
      {!sheet && mustPickNext && (
        <Sheet>
          <NextSheet
            jobs={list.withMe}
            fix={shift.fix}
            waiting={list.atShop.length + held}
            onPick={(id) => needLocation() && setSheet({ kind: "go", id })}
            onProblem={(id) => setSheet({ kind: "problem", id })}
          />
        </Sheet>
      )}
      {sheet && sheet.kind !== "pickup" && cur && (
        <Sheet onClose={() => setSheet(null)}>
          {sheet.kind === "go" && (
            <GoSheet
              job={{ id: sheet.id, ...cur }}
              fix={shift.fix}
              other={list.onWay.find((o) => o.id !== sheet.id)?.num}
              onGo={(eta) => goTo({ id: sheet.id, ...cur }, eta)}
              onAsk={() => {
                askLocation({ id: sheet.id, ...cur });
                setSheet(null);
              }}
            />
          )}
          {sheet.kind === "problem" && (
            <ProblemSheet
              onDone={async (t, note) => {
                const prob: Record<string, unknown> = { t, at: serverTimestamp() };
                if (note) prob.note = note.slice(0, 200);
                const ok = await writeD(sheet.id, { s: "problem", prob });
                if (ok && cur.d?.s === "onway") pauseTrack(cur);
                setSheet(null);
                if (ok) say("The shop has been told");
              }}
            />
          )}
          {sheet.kind === "delivered" && (
            <DeliveredSheet
              job={cur}
              onDone={async (m, amt) => {
                const ok = await writeD(sheet.id, {
                  s: "delivered",
                  doneAt: serverTimestamp(),
                  paid: { m, amt: Math.round(amt * 1000) / 1000 },
                  prob: null,
                  ...here(),
                });
                setSheet(null);
                if (!ok) return;
                if (cur.d?.tk) {
                  // The customer's own pin is removed too: nothing about their place stays on the link.
                  update(trackRef(cur.d.tk), { st: "done", at: serverTimestamp(), lat: null, lng: null, km: null, pin: null }).catch(() => {});
                }
                const rest = list.withMe.filter((o) => o.id !== sheet.id).length + list.onWay.filter((o) => o.id !== sheet.id).length;
                if (list.withMe.some((o) => o.id !== sheet.id) && !list.onWay.some((o) => o.id !== sheet.id)) {
                  say("Delivered. Choose where you are going next.");
                } else if (!rest) {
                  const wait = list.atShop.length + held;
                  say(wait ? `Delivered. Trip done: ${wait} order(s) waiting at the shop.` : "Delivered. Trip done, thank you!");
                } else say("Delivered. Thank you!");
              }}
            />
          )}
        </Sheet>
      )}

      {toast && (
        <div className="fixed bottom-6 left-4 right-4 z-50 rounded-xl bg-brown text-white px-4 py-3 text-center shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

// ── Pieces ──

function StartShift(props: { name: string; waiting: number; error: string; onStart: () => void; onSignOut: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="min-h-screen bg-cream text-brown flex items-center justify-center px-6">
      <div className="w-full max-w-sm bg-white rounded-2xl border border-cream-line p-6 space-y-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Bike className="text-pink" />
          <h1 className="text-xl font-bold">Hi {props.name}</h1>
        </div>
        <p className="text-sm">
          {props.waiting ? `${props.waiting} order(s) are waiting for you.` : "No orders waiting right now."}
        </p>
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm space-y-1">
          <p className="font-bold flex items-center gap-1">
            <MapPin size={16} /> Location while you work
          </p>
          <p>
            While you are on shift, this app shares your location live with ABEERX so the shop can see
            deliveries on a map. It stops when you end your shift. Location must stay on to mark orders on the
            way or delivered. Keep this page open while you deliver.
          </p>
          <p>
            When you go to an order, that customer gets a link to follow you on a map until it is delivered.
            They see &ldquo;ABEERX driver&rdquo; and your mobile number, not your name.
          </p>
          <p dir="rtl" className="opacity-80">
            أثناء العمل يشارك التطبيق موقعك مع <bdi>ABEERX</bdi>، ويتوقف عند إنهاء الوردية. عند التوجه إلى طلب،
            يستطيع ذلك العميل فقط متابعة موقعك على الخريطة حتى التسليم، ويرى رقم هاتفك دون اسمك.
          </p>
        </div>
        {props.error && <p className="text-sm text-red-700 font-semibold">{props.error}</p>}
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await props.onStart();
            setBusy(false);
          }}
          className="w-full rounded-xl bg-green-600 text-white py-4 font-bold text-lg disabled:opacity-60"
        >
          {busy ? "Getting your location…" : "Start shift"}
        </button>
        <button onClick={props.onSignOut} className="w-full text-sm opacity-60 underline">
          Sign out
        </button>
      </div>
    </div>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-6 text-brown">
      {children}
    </div>
  );
}

function TabBtn({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 rounded-full py-2 text-sm font-bold border ${on ? "bg-pink text-white border-pink" : "bg-white border-cream-line"}`}
    >
      {children}
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white rounded-xl border border-cream-line p-2">
      <div className="text-[11px] uppercase opacity-60">{label}</div>
      <div className="font-bold text-sm">{value}</div>
    </div>
  );
}

function Login({ onError, toast }: { onError: (t: string) => void; toast: string }) {
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = u.trim().toLowerCase();
    if (!name || !p) return;
    setBusy(true);
    try {
      await signInWithEmailAndPassword(getAuth(app), `${name}@${DRIVER_EMAIL_DOMAIN}`, p.trim());
    } catch {
      onError("Wrong username or PIN.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="min-h-screen bg-cream text-brown flex items-center justify-center px-6">
      <form onSubmit={go} className="w-full max-w-sm bg-white rounded-2xl border border-cream-line p-6 space-y-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Bike className="text-pink" />
          <h1 className="text-xl font-bold">ABEERX · Driver</h1>
        </div>
        <label className="block text-sm font-semibold">
          Username
          <input
            value={u}
            onChange={(e) => setU(e.target.value)}
            autoCapitalize="none"
            autoComplete="username"
            className="mt-1 w-full rounded-lg border border-cream-line px-3 py-3 text-base"
          />
        </label>
        <label className="block text-sm font-semibold">
          PIN
          <input
            value={p}
            onChange={(e) => setP(e.target.value)}
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            className="mt-1 w-full rounded-lg border border-cream-line px-3 py-3 text-base"
          />
        </label>
        <button disabled={busy} className="w-full rounded-xl bg-pink text-white py-3 font-bold disabled:opacity-60">
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <p className="text-xs opacity-60">Your username and PIN come from ABEERX.</p>
        {toast && <p className="text-sm text-pink font-semibold">{toast}</p>}
      </form>
    </div>
  );
}

function JobCard(props: {
  job: DriverJob & { id: string };
  stop: number;
  onOnWay: () => void;
  onProblem: () => void;
  onDelivered: () => void;
  onAskLocation: () => void;
  locked?: boolean;
}) {
  const { job: j } = props;
  const [open, setOpen] = useState(false);
  const phone = waPhone(j.cust?.m || "");
  const maps = mapsLinkFor(j);
  const status = j.d?.s;
  return (
    <div className={`bg-white rounded-2xl border p-4 ${status === "problem" ? "border-red-400" : "border-cream-line"}`}>
      <div className="flex items-start gap-2">
        <div
          className={`mt-0.5 w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-sm font-bold ${j.pr ? "bg-pink text-white" : "bg-cream text-brown border border-cream-line"}`}
          title={j.pr ? "Order set by the shop" : "Shortest route"}
        >
          {props.stop}
        </div>
        <button className="flex-1 min-w-0 text-left" onClick={() => setOpen((o) => !o)}>
          <div className="flex justify-between gap-2">
            <b className="font-mono">{j.num}</b>
            {j.collect > 0 ? (
              <span className="rounded-full bg-red-50 text-red-700 border border-red-200 px-2 text-sm font-bold whitespace-nowrap">
                Collect KD {money(j.collect)}
              </span>
            ) : (
              <span className="rounded-full bg-green-50 text-green-700 border border-green-200 px-2 text-sm font-bold">Paid</span>
            )}
          </div>
          <div className="font-semibold truncate">{j.cust?.n}</div>
          <div className="text-sm opacity-70 truncate">{[j.cust?.ar, j.cust?.a].filter(Boolean).join(" · ")}</div>
          <div className="text-xs opacity-60 mt-0.5">
            {(j.items || []).reduce((s, x) => s + (Number(x.q) || 0), 0)} items · sent {kwTime(j.at)}
            {j.collect > 0 && j.payOpt === "link" ? " · pays by link" : ""}
            {status === "picked" ? " · with you" : ""}
          </div>
          {status === "onway" && (
            <div className="text-sm text-amber-700 font-semibold mt-1">
              🛵 On the way{j.d?.tk ? " · customer can follow you on the map" : ""}
            </div>
          )}
          {(!status || status === "seen") && (
            <div className="text-xs text-pink font-semibold mt-1 flex items-center gap-1">
              <Store size={12} /> At the shop
            </div>
          )}
          {status === "problem" && (
            <div className="text-sm text-red-700 font-semibold mt-1">
              ⚠ {DRIVER_PROBLEMS[(j.d?.prob?.t || "other") as ProblemType]}
              {j.d?.prob?.note ? `: ${j.d.prob.note}` : ""}
            </div>
          )}
          {j.note && <div className="text-sm bg-amber-50 rounded-lg px-2 py-1 mt-2">📝 {j.note}</div>}
        </button>
      </div>

      {open && (
        <ul className="mt-3 text-sm border-t border-cream-line pt-2 space-y-0.5">
          {(j.items || []).map((x, i) => (
            <li key={i} className="flex justify-between gap-2">
              <span>{x.n}</span>
              <b>× {x.q}</b>
            </li>
          ))}
          <li className="flex justify-between pt-1 border-t border-dashed border-cream-line">
            <span>Bill total</span>
            <b>KD {money(j.total)}</b>
          </li>
        </ul>
      )}

      <div className="grid grid-cols-3 gap-2 mt-3">
        <ActionLink href={maps} icon={<Navigation size={18} />} label="Navigate" disabled={!maps} />
        <ActionLink href={phone ? `tel:+${phone}` : ""} icon={<Phone size={18} />} label="Call" disabled={!phone} />
        <ActionLink href={phone ? `https://wa.me/${phone}` : ""} icon={<MessageCircle size={18} />} label="WhatsApp" disabled={!phone} />
      </div>
      {j.d?.pin ? (
        <div className="mt-2 text-xs font-semibold text-green-700 flex items-center gap-1">
          <MapPin size={14} /> Customer shared their exact location
        </div>
      ) : (
        phone && (
          <button
            onClick={props.onAskLocation}
            className="mt-2 w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-pink text-pink py-2 text-sm font-semibold"
          >
            <MapPin size={16} /> {j.d?.tk ? "Ask again for exact location" : "Ask customer for exact location"}
          </button>
        )
      )}
      {j.payLink && j.collect > 0 && (
        <a
          href={j.payLink}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 flex items-center justify-center gap-2 rounded-xl border border-cream-line py-2 text-sm font-semibold"
        >
          <Link2 size={16} /> Open payment link
        </a>
      )}
      <div className="grid grid-cols-3 gap-2 mt-2">
        <button onClick={props.onOnWay} className={`rounded-xl border border-amber-400 text-amber-700 py-3 text-sm font-bold ${props.locked ? "opacity-40" : ""}`}>
          {status === "onway" ? "Resend link" : "Go now"}
        </button>
        <button onClick={props.onProblem} className="rounded-xl border border-red-300 text-red-700 py-3 text-sm font-bold">
          Problem
        </button>
        <button onClick={props.onDelivered} className={`rounded-xl bg-green-600 text-white py-3 text-sm font-bold ${props.locked ? "opacity-40" : ""}`}>
          Delivered
        </button>
      </div>
    </div>
  );
}

function ActionLink({ href, icon, label, disabled }: { href: string; icon: React.ReactNode; label: string; disabled?: boolean }) {
  if (disabled || !href) {
    return (
      <span className="flex flex-col items-center gap-0.5 rounded-xl border border-cream-line py-2 text-xs opacity-30">
        {icon}
        {label}
      </span>
    );
  }
  const ext = href.startsWith("http");
  return (
    <a
      href={href}
      {...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="flex flex-col items-center gap-0.5 rounded-xl border border-cream-line py-2 text-xs font-semibold active:bg-cream"
    >
      {icon}
      {label}
    </a>
  );
}

/** A bottom sheet. Without onClose it can't be closed (a choice must be made). */
function Sheet({ onClose, children }: { onClose?: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 bg-black/40 flex items-end" onClick={onClose}>
      <div className="w-full bg-white rounded-t-3xl p-5 pb-8 max-h-[85vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
        {onClose && (
          <div className="flex justify-end -mt-2 -mr-2">
            <button onClick={onClose} className="p-2" aria-label="Close">
              <X size={20} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

type Fix = { lat: number; lng: number; t: number } | null;

function kmText(km: number) {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}

function PickupSheet({ jobs, onDone }: { jobs: (DriverJob & { id: string })[]; onDone: (ids: string[]) => void }) {
  const [ticked, setTicked] = useState<Set<string>>(() => new Set(jobs.map((j) => j.id)));
  const toggle = (id: string) =>
    setTicked((t) => {
      const n = new Set(t);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const ids = jobs.filter((j) => ticked.has(j.id)).map((j) => j.id);
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-bold">Which orders are you taking?</h2>
      <p className="text-sm opacity-70">Tick the parcels you have in your hands.</p>
      <ul className="space-y-2">
        {jobs.map((j) => (
          <li key={j.id}>
            <label className={`flex items-center gap-3 rounded-xl border p-3 ${ticked.has(j.id) ? "border-pink bg-pink/5" : "border-cream-line"}`}>
              <input type="checkbox" checked={ticked.has(j.id)} onChange={() => toggle(j.id)} className="w-5 h-5 accent-pink" />
              <span className="flex-1 min-w-0">
                <b className="font-mono">{j.num}</b> · {j.cust?.n}
                <span className="block text-xs opacity-60 truncate">{[j.cust?.ar, j.cust?.a].filter(Boolean).join(" · ")}</span>
              </span>
              {j.collect > 0 && <span className="text-xs font-bold text-red-700 whitespace-nowrap">KD {money(j.collect)}</span>}
            </label>
          </li>
        ))}
      </ul>
      <button
        disabled={!ids.length}
        onClick={() => onDone(ids)}
        className="w-full rounded-xl bg-pink text-white py-4 font-bold text-lg disabled:opacity-40"
      >
        I have {ids.length} order(s), start the trip
      </button>
    </div>
  );
}

function NextSheet({
  jobs,
  fix,
  waiting,
  onPick,
  onProblem,
}: {
  jobs: (DriverJob & { id: string })[];
  fix: Fix;
  waiting: number;
  onPick: (id: string) => void;
  onProblem: (id: string) => void;
}) {
  // The shop's order first (if it set one), then the shortest route from here.
  const rows = planOrder(jobs, fix).map((j) => {
    const d = destOf(j) || areaGuess(j);
    return { j, km: d && fix ? kmBetween(fix, d) : null, rough: !destOf(j) && !!d };
  });
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-bold">Where are you going next?</h2>
      {rows.length ? (
        <p className="text-sm opacity-70">
          Choose one to continue. The green one is next on your route. The customer gets a WhatsApp with a link to follow you.
        </p>
      ) : (
        <p className="text-sm">No orders with you right now.{waiting ? ` ${waiting} waiting at the shop.` : ""}</p>
      )}
      <ul className="space-y-2">
        {rows.map(({ j, km, rough }, i) => (
          <li key={j.id} className="flex gap-2 items-stretch">
            <button
              onClick={() => onPick(j.id)}
              className={`flex-1 min-w-0 text-left flex items-center gap-3 rounded-xl border p-3 ${i === 0 ? "border-green-600 bg-green-50" : "border-cream-line"}`}
            >
              <span className="flex-1 min-w-0">
                <b className="font-mono">{j.num}</b> · {j.cust?.n}
                {j.pr ? <span className="ml-1 text-xs font-bold text-pink">⭐ shop order</span> : null}
                <span className="block text-xs opacity-60 truncate">{[j.cust?.ar, j.cust?.a].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="text-right text-sm whitespace-nowrap">
                {km !== null ? (
                  <>
                    <b>{kmText(km)}</b>
                    <span className="block text-xs opacity-60">{etaMinutes(km)} min{rough ? " (area)" : ""}</span>
                  </>
                ) : (
                  <span className="text-xs opacity-60">no map pin</span>
                )}
              </span>
            </button>
            <button
              onClick={() => onProblem(j.id)}
              className="rounded-xl border border-red-300 text-red-700 px-3 text-xs font-bold"
              aria-label={`Problem with ${j.num}`}
            >
              Problem
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GoSheet({
  job,
  fix,
  other,
  onGo,
  onAsk,
}: {
  job: DriverJob & { id: string };
  fix: Fix;
  other?: string;
  onGo: (eta: number) => void;
  onAsk: () => void;
}) {
  const phone = waPhone(job.cust?.m || "");
  const dest = destOf(job);
  const area = dest ? null : areaGuess(job);
  const km = dest && fix ? kmBetween(fix, dest) : null;
  const areaKm = area && fix ? kmBetween(fix, area) : null;
  // Arrival time is worked out from the distance; the driver only changes it if they want.
  const auto = km !== null ? etaMinutes(km) : areaKm !== null ? etaMinutes(areaKm) : null;
  const [eta, setEta] = useState(auto ?? job.d?.eta ?? 20);
  const [pick, setPick] = useState(auto === null);
  const choices = Array.from(new Set([...(auto ? [auto] : []), 10, 15, 20, 30, 45, 60])).sort((a, b) => a - b).slice(0, 8);
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-bold">Going to {job.cust?.n}</h2>
      <p className="text-sm opacity-70">
        {job.num}
        {job.cust?.ar ? ` · ${job.cust.ar}` : ""}
        {km !== null ? ` · ${kmText(km)} away` : areaKm !== null ? ` · about ${kmText(areaKm)} (area)` : ""}
      </p>
      {auto !== null && !pick ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-center gap-3">
          <div className="flex-1">
            <div className="text-2xl font-bold text-amber-700">About {eta} min</div>
            <div className="text-xs opacity-70">
              {km !== null ? "Worked out from the distance to the customer's pin" : "Rough, from the area name (no pin yet)"}
            </div>
          </div>
          <button onClick={() => setPick(true)} className="text-sm underline">
            Change
          </button>
        </div>
      ) : (
        <>
          <div className="text-sm font-semibold">{auto === null ? "No location for this order. Arriving in about:" : "Arriving in about:"}</div>
          <div className="grid grid-cols-4 gap-2">
            {choices.map((m) => (
              <button
                key={m}
                onClick={() => setEta(m)}
                className={`rounded-xl border py-3 font-bold ${eta === m ? "bg-amber-500 text-white border-amber-500" : "border-cream-line"}`}
              >
                {m} min
              </button>
            ))}
          </div>
        </>
      )}
      {!dest && phone && (
        <button onClick={onAsk} className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-pink text-pink py-2 text-sm font-semibold">
          <MapPin size={16} /> Ask customer for exact location first
        </button>
      )}
      {other && <p className="text-sm text-amber-800">{other} goes back to &ldquo;with you&rdquo; and its customer&apos;s map pauses.</p>}
      <button onClick={() => onGo(eta)} className="w-full rounded-xl bg-green-600 text-white py-4 font-bold text-lg flex items-center justify-center gap-2">
        <MessageCircle /> {phone ? "Go · send tracking link" : "Go"}
      </button>
      <p className="text-xs opacity-60">
        {phone
          ? "WhatsApp opens with the message and link ready. Tap Send. The customer sees your location until you mark it delivered, as \u201cABEERX driver\u201d with your mobile number, not your name. On the same link they can share their exact location."
          : "No mobile number on this order, so no link can be sent."}
      </p>
    </div>
  );
}

function dayLabel(day: string, today: string) {
  if (day === today) return "Today";
  const y = kwDay(Date.parse(`${today}T12:00:00+03:00`) - 86400000);
  if (day === y) return "Yesterday";
  return new Date(`${day}T12:00:00+03:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

// One day's deliveries with how each was paid and where that money is now, so the driver and
// the shop can check them together when the cash is handed over.
function DayView({
  day,
  today,
  jobs,
  week,
  inHandover,
  onDay,
}: {
  day: string;
  today: string;
  jobs: (DriverJob & { id: string })[];
  week: { day: string; n: number; fees: number }[];
  inHandover: Record<string, { ok: boolean }>;
  onDay: (d: string) => void;
}) {
  const yesterday = kwDay(Date.parse(`${today}T12:00:00+03:00`) - 86400000);
  const days = Array.from(new Set([today, yesterday, ...week.map((w) => w.day)])).sort((a, b) => b.localeCompare(a));
  let cash = 0, cashWithMe = 0, linkOpen = 0, linkOpenAmt = 0, fees = 0;
  const rows: { j: DriverJob & { id: string }; p: { m: PayMethod; amt: number } | undefined; amt: number; note: string; tone: string }[] = [];
  for (const j of jobs) {
    const p = j.d?.paid;
    const amt = Number(p?.amt) || 0;
    fees += Number(j.fee) || 0;
    let note = "", tone = "text-green-700";
    if (!p) note = "Delivered";
    else if (p.m === "cash") {
      cash += amt;
      if (j.rcv) note = "✓ The shop has this cash";
      else if (inHandover[j.id]?.ok) note = "✓ Handed over, shop confirmed";
      else if (inHandover[j.id]) { note = "Handed over, waiting for the shop to confirm"; tone = "text-amber-700"; }
      else { note = "Cash still with you"; tone = "text-red-700"; cashWithMe += amt; }
    } else if (p.m === "link") {
      if (j.lp) note = "✓ Link paid (checked by the shop)";
      else { note = "Link payment not confirmed by the shop yet"; tone = "text-amber-700"; linkOpen++; linkOpenAmt += amt || Number(j.collect) || 0; }
    } else if (p.m === "wamd") note = "WAMD to the owner (no cash with you)";
    else if (p.m === "due") { note = "Not paid: on the customer's account"; tone = "text-amber-700"; }
    else if (p.m === "knet") note = "Paid on the KNET machine";
    else note = "Was already paid";
    rows.push({ j, p, amt, note, tone });
  }
  return (
    <main className="px-4 pt-3 space-y-3">
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {days.map((d) => (
          <button
            key={d}
            onClick={() => onDay(d)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-bold border ${d === day ? "bg-brown text-white border-brown" : "bg-white border-cream-line"}`}
          >
            {dayLabel(d, today)}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Delivered" value={String(jobs.length)} />
        <Stat label="Cash taken" value={`KD ${money(cash)}`} />
        <Stat label="Delivery charges" value={`KD ${money(fees)}`} />
      </div>
      {(cashWithMe > 0 || linkOpen > 0) && (
        <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 text-sm space-y-0.5">
          {cashWithMe > 0 && <div className="font-bold text-red-700">Cash still with you from this day: KD {money(cashWithMe)}</div>}
          {linkOpen > 0 && (
            <div className="font-semibold text-amber-800">
              {linkOpen} payment link(s) not confirmed yet (KD {money(linkOpenAmt)})
            </div>
          )}
        </div>
      )}
      {rows.map(({ j, p, amt, note, tone }) => (
        <div key={j.id} className="bg-white rounded-xl border border-cream-line p-3 text-sm">
          <div className="flex justify-between gap-2">
            <b className="font-mono">{j.num}</b>
            <span className="opacity-60">{j.d?.doneAt ? kwTime(j.d.doneAt) : ""}</span>
          </div>
          <div>{j.cust?.n} {j.cust?.ar ? `· ${j.cust.ar}` : ""}</div>
          <div className="flex justify-between gap-2 mt-0.5">
            <span className="font-semibold">{p ? `${PAY_LABEL[p.m]}${amt > 0 ? ` KD ${money(amt)}` : ""}` : ""}</span>
            <span className={`text-right font-semibold ${tone}`}>{note}</span>
          </div>
        </div>
      ))}
      {!jobs.length && <p className="text-center opacity-60 py-10">No deliveries on this day.</p>}
    </main>
  );
}

function ProblemSheet({ onDone }: { onDone: (t: ProblemType, note: string) => void }) {
  const [t, setT] = useState<ProblemType | null>(null);
  const [note, setNote] = useState("");
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-bold">What is the problem?</h2>
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(DRIVER_PROBLEMS) as ProblemType[]).map((k) => (
          <button
            key={k}
            onClick={() => setT(k)}
            className={`rounded-xl border py-3 text-sm font-bold ${t === k ? "bg-red-600 text-white border-red-600" : "border-cream-line"}`}
          >
            {DRIVER_PROBLEMS[k]}
          </button>
        ))}
      </div>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={200}
        placeholder="Short note for the shop (optional)"
        className="w-full rounded-lg border border-cream-line p-3 text-base"
        rows={2}
      />
      <button disabled={!t} onClick={() => t && onDone(t, note.trim())} className="w-full rounded-xl bg-red-600 text-white py-3 font-bold disabled:opacity-40">
        Tell the shop
      </button>
    </div>
  );
}

function DeliveredSheet({ job, onDone }: { job: DriverJob; onDone: (m: PayMethod, amt: number) => void }) {
  const first: PayMethod =
    job.collect > 0 ? (job.payOpt === "link" ? "link" : job.payOpt === "wamd" ? "wamd" : "cash") : "prepaid";
  const [m, setM] = useState<PayMethod>(first);
  const [amt, setAmt] = useState(job.collect > 0 ? money(job.collect) : "0");
  const [busy, setBusy] = useState(false);
  const noAmount = m === "prepaid" || m === "due";
  const n = noAmount ? 0 : Number(amt);
  const ok = noAmount || (Number.isFinite(n) && n > 0 && n < 5000);
  const short = !noAmount && job.collect > 0 && Number.isFinite(n) && n < job.collect - 0.0005;
  const over = !noAmount && job.collect > 0 && Number.isFinite(n) && n > job.collect + 0.0005;
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-bold">Delivered {job.num}</h2>
      <p className="text-sm">
        {job.collect > 0 ? (
          <>
            To collect: <b>KD {money(job.collect)}</b>. How did the customer pay?
          </>
        ) : (
          <>This order is <b>already paid</b>.</>
        )}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {PAY_CHOICES.map((k) => (
          <button
            key={k}
            onClick={() => {
              setM(k);
              if ((k === "cash" || k === "wamd" || k === "link") && !(Number(amt) > 0) && job.collect > 0) setAmt(money(job.collect));
            }}
            className={`rounded-xl border py-3 text-sm font-bold ${m === k ? (k === "due" ? "bg-red-600 text-white border-red-600" : "bg-green-600 text-white border-green-600") : "border-cream-line"}`}
          >
            {PAY_LABEL[k]}
          </button>
        ))}
      </div>
      <p className="text-xs opacity-70">
        {m === "cash" && "You keep this cash and hand it over to the shop."}
        {m === "wamd" && "Paid by WAMD to the owner's number. No cash with you."}
        {m === "link" && "Paid by the payment link. No cash with you."}
        {m === "due" && "Customer did not pay. It goes on their account at the shop."}
        {m === "prepaid" && "Nothing to collect."}
        {job.collect > 0 && m !== first && m !== "prepaid" ? " The shop will check this against the bill." : ""}
      </p>
      {!noAmount && (
        <label className="block text-sm font-semibold">
          Amount received (KD)
          <input
            value={amt}
            onChange={(e) => setAmt(e.target.value)}
            inputMode="decimal"
            className="mt-1 w-full rounded-lg border border-cream-line px-3 py-3 text-lg font-bold"
          />
        </label>
      )}
      {short && (
        <p className="text-sm text-amber-800 font-semibold">
          KD {money(job.collect - n)} not paid: it goes on the customer&rsquo;s account.
        </p>
      )}
      {over && <p className="text-sm text-red-700 font-semibold">More than KD {money(job.collect)}. Please check the amount.</p>}
      <button
        disabled={!ok || busy}
        onClick={() => {
          if (m === "due" && !confirm(`Customer did not pay KD ${money(job.collect)}? It goes on their account.`)) return;
          setBusy(true);
          onDone(m, n);
        }}
        className="w-full rounded-xl bg-green-600 text-white py-4 font-bold text-lg disabled:opacity-40 flex items-center justify-center gap-2"
      >
        <CheckCircle2 /> Confirm delivered
      </button>
    </div>
  );
}

