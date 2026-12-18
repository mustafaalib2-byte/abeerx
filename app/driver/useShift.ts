"use client";

// Open, consent-based live location for the drivers' app.
// While an order is "on the way", that one customer can follow the same
// position on their tracking link (abeerx/trackLive/<key>); it stops at
// delivery, when the driver goes to another stop first, or at end of shift.
// Location is shared ONLY between "Start shift" and "End shift", the driver is
// told so on screen, and a green bar shows while it is on. Only the latest
// position is kept (abeerx/driverLive/<uid>), plus the spot where an
// order was marked on the way / delivered. The owner's POS shows it on a map
// and warns when a driver on shift has sent nothing for 3 minutes.
// A web page can only read location while it is open on screen: when the
// phone is locked or another app is in front, updates pause (that is what the
// owner's "location dark" alert shows). The screen is kept awake while on shift.

import { useCallback, useEffect, useRef, useState } from "react";
import { onValue, ref, serverTimestamp, set, update } from "firebase/database";
import { db } from "@/lib/firebaseApp";
import { kmBetween } from "@/lib/driverJobs";

export type Fix = { lat: number; lng: number; acc: number; t: number };

const SEND_EVERY_MS = 30_000; // at most one position write per 30 s while moving
const HEARTBEAT_MS = 45_000; // still standing: refresh "last seen" every 45 s
const FRESH_MS = 120_000; // a fix older than 2 min no longer counts as "location on"
const MOVED_M = 40;
const TRACK_EVERY_MS = 15_000; // a customer is following: send a little more often

/** A customer tracking link that is live now (order on the way). */
export type ActiveTrack = { key: string; dest: { lat: number; lng: number } | null };

function metres(a: Fix, b: Fix) {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

type WakeLockSentinelLike = { release: () => Promise<void> };

export function useShift(uid: string | null) {
  const [onShift, setOnShift] = useState<boolean | null>(null); // null = not loaded yet
  const [fix, setFix] = useState<Fix | null>(null);
  const [gpsError, setGpsError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const watchId = useRef<number | null>(null);
  const lastSent = useRef<Fix | null>(null);
  const lastFix = useRef<Fix | null>(null);
  const wake = useRef<WakeLockSentinelLike | null>(null);
  const tracks = useRef<ActiveTrack[]>([]);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => window.clearInterval(t);
  }, []);

  const send = useCallback(
    (f: Fix) => {
      if (!uid) return;
      lastSent.current = { ...f, t: Date.now() };
      update(ref(db, `abeerx/driverLive/${uid}`), {
        on: true,
        at: serverTimestamp(),
        lat: Math.round(f.lat * 1e6) / 1e6,
        lng: Math.round(f.lng * 1e6) / 1e6,
        acc: Math.min(100000, Math.round(f.acc || 0)),
      }).catch(() => {});
      // The customer's tracking page gets the same position (only for the order on its way).
      tracks.current.forEach((t) => {
        const lat = Math.round(f.lat * 1e5) / 1e5;
        const lng = Math.round(f.lng * 1e5) / 1e5;
        const patch: Record<string, unknown> = { at: serverTimestamp(), lat, lng };
        if (t.dest) patch.km = Math.round(kmBetween(f, t.dest) * 10) / 10;
        update(ref(db, `abeerx/trackLive/${t.key}`), patch).catch(() => {});
      });
    },
    [uid]
  );

  /** Which tracking links are live; a newly live one gets the current position at once. */
  const setTracks = useCallback(
    (list: ActiveTrack[]) => {
      const before = new Set(tracks.current.map((t) => t.key));
      tracks.current = list;
      const f = lastFix.current;
      if (list.some((t) => !before.has(t.key)) && f && Date.now() - f.t < FRESH_MS) send(f);
    },
    [send]
  );

  const keepAwake = useCallback(async () => {
    try {
      const wl = (navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<WakeLockSentinelLike> } }).wakeLock;
      if (wl && !wake.current) wake.current = await wl.request("screen");
    } catch {
      /* not supported */
    }
  }, []);

  const stopWatch = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    wake.current?.release().catch(() => {});
    wake.current = null;
  }, []);

  const startWatch = useCallback(() => {
    if (!navigator.geolocation || watchId.current !== null) return;
    keepAwake();
    watchId.current = navigator.geolocation.watchPosition(
      (p) => {
        const f: Fix = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() };
        lastFix.current = f;
        setFix(f);
        setGpsError("");
        const prev = lastSent.current;
        const every = tracks.current.length ? TRACK_EVERY_MS : SEND_EVERY_MS;
        if (!prev || f.t - prev.t >= every || metres(prev, f) >= MOVED_M) send(f);
      },
      (e) => {
        setGpsError(
          e.code === e.PERMISSION_DENIED
            ? "Location is blocked for this site. Allow location in your browser settings to continue."
            : "Can't get your location. Turn on location (GPS) on your phone."
        );
      },
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 30_000 }
    );
  }, [keepAwake, send]);

  // Own shift state (survives a reload: tracking resumes if the shift is still on).
  useEffect(() => {
    if (!uid) return;
    return onValue(
      ref(db, `abeerx/driverLive/${uid}/on`),
      (s) => setOnShift(s.val() === true),
      () => setOnShift(false)
    );
  }, [uid]);

  useEffect(() => {
    if (onShift) startWatch();
    else stopWatch();
  }, [onShift, startWatch, stopWatch]);

  useEffect(() => () => stopWatch(), [stopWatch]);

  // Heartbeat while standing still, only with a fresh fix (no fix = the owner sees "dark").
  useEffect(() => {
    if (!onShift) return;
    const t = window.setInterval(() => {
      const f = lastFix.current;
      const prev = lastSent.current;
      const every = tracks.current.length ? TRACK_EVERY_MS : HEARTBEAT_MS;
      if (f && Date.now() - f.t < FRESH_MS && (!prev || Date.now() - prev.t >= every - 1000)) send(f);
    }, 5_000);
    const vis = () => {
      if (document.visibilityState === "visible") keepAwake();
      else {
        wake.current = null; // the browser drops it when hidden
      }
    };
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [onShift, send, keepAwake]);

  const startShift = useCallback(
    () =>
      new Promise<boolean>((resolve) => {
        if (!uid || !navigator.geolocation) {
          setGpsError("This phone's browser can't share location.");
          return resolve(false);
        }
        navigator.geolocation.getCurrentPosition(
          (p) => {
            const f: Fix = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() };
            lastFix.current = f;
            setFix(f);
            setGpsError("");
            set(ref(db, `abeerx/driverLive/${uid}`), {
              on: true,
              at: serverTimestamp(),
              shiftAt: serverTimestamp(),
              lat: Math.round(f.lat * 1e6) / 1e6,
              lng: Math.round(f.lng * 1e6) / 1e6,
              acc: Math.min(100000, Math.round(f.acc || 0)),
            })
              .then(() => {
                lastSent.current = f;
                resolve(true);
              })
              .catch(() => {
                setGpsError("Could not start the shift. Check your internet.");
                resolve(false);
              });
          },
          (e) => {
            setGpsError(
              e.code === e.PERMISSION_DENIED
                ? "Location was not allowed. To work a shift, allow location for this site in your browser settings."
                : "Can't get your location. Turn on location (GPS) and try again."
            );
            resolve(false);
          },
          { enableHighAccuracy: true, timeout: 30_000, maximumAge: 0 }
        );
      }),
    [uid]
  );

  const endShift = useCallback(async () => {
    if (!uid) return;
    stopWatch();
    await set(ref(db, `abeerx/driverLive/${uid}`), { on: false, at: serverTimestamp() }).catch(() => {});
  }, [uid, stopWatch]);

  const locationOk = !!onShift && !!fix && now - fix.t < FRESH_MS;
  return { onShift, fix, gpsError, locationOk, startShift, endShift, setTracks };
}
