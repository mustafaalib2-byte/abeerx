"use client";

// ── Staff phone: orders to pack (staff tasks) ───────────────────────────────
// This replaces the separate Android "Staff App". The POS (Staff Tasks tab,
// "Assign to Staff" on a web order, or the packer box on a sale) writes a task
// to abeerx/tasks/task_<time>; the packer it is assigned to sees it here:
// Accept → tick each item as it is gathered → Submit (photo optional, ~40 KB). The owner
// then marks it completed in the POS. Data and statuses are exactly the ones
// the old app used, so the POS needs no change for them.
// A task that is not submitted within 24 hours of being assigned expires by
// itself (status "expired"), even if it was never accepted; the POS does the
// same, so it also leaves the POS board's pending count.
// Alerts: sound + vibration + a phone notification (if allowed) while this
// page is open, repeated every 12 s for 2 minutes until the task is accepted.

import { useEffect, useMemo, useRef, useState } from "react";
import { onValue, orderByKey, query, ref, startAt, update } from "firebase/database";
import { Camera, CheckCircle2, Loader2, X } from "lucide-react";
import StaffNav from "../StaffNav";
import { useStaff } from "../StaffGate";
import { staffDb, staffFetch } from "@/lib/staffClient";

type TaskItem = { sku?: string; item: string; qty: number | string; done?: boolean };
type Task = {
  id: string;
  title: string;
  orderRef?: string | null;
  items?: TaskItem[] | null;
  assignedTo: string;
  assignedToName?: string;
  assignedAt: number;
  status: "assigned" | "accepted" | "submitted" | "completed" | "cancelled" | "expired" | string;
  acceptedAt?: number;
  submittedAt?: number;
  durationSec?: number;
  photo?: string;
  note?: string;
};

const EXPIRE_MS = 24 * 60 * 60 * 1000;
const LOAD_DAYS = 3; // only recent tasks are downloaded (keys are task_<ms>)

const isOpen = (t: Task) => t.status === "assigned" || t.status === "accepted";
const nowMs = () => Date.now();
const isStale = (t: Task, now = nowMs()) => isOpen(t) && Number(t.assignedAt) > 0 && now - Number(t.assignedAt) > EXPIRE_MS;

const kwDay = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "Asia/Kuwait" });
const kwTime = (ms: number) =>
  new Date(ms).toLocaleString("en-GB", { timeZone: "Asia/Kuwait", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
const fmtElapsed = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

// Short beep made on the phone (no sound file to download).
let audioCtx: AudioContext | null = null;
function beep() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    audioCtx = audioCtx || new AC();
    const ctx = audioCtx;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    [0, 0.25].forEach((off, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = i ? 1175 : 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + off);
      g.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + off + 0.22);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + off);
      o.stop(ctx.currentTime + off + 0.25);
    });
  } catch {
    /* no sound on this phone */
  }
}
function pulse() {
  beep();
  try {
    navigator.vibrate?.([250, 100, 250]);
  } catch {
    /* fine */
  }
}

// Proof photo squeezed like WhatsApp does: about 40 KB (max ~45 KB), small but readable.
const TARGET_BYTES = 40 * 1024;
async function shrink(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const c = document.createElement("canvas");
    const toJpeg = (q: number) =>
      new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("photo"))), "image/jpeg", q));
    let best: Blob | null = null;
    for (const side of [800, 640, 480]) {
      const k = Math.min(1, side / Math.max(img.width, img.height));
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      const g = c.getContext("2d")!;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      for (const q of [0.6, 0.5, 0.4, 0.32]) {
        const b = await toJpeg(q);
        if (!best || b.size < best.size) best = b;
        if (b.size <= TARGET_BYTES) return b;
      }
    }
    return best!;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Thumb({ sku, name }: { sku?: string; name: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let off = false;
    // The item's website photo (by POS item name or barcode), from /api/item-photo
    fetch(`/api/item-photo?key=${encodeURIComponent(name)}&sku=${encodeURIComponent(sku || "")}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => !off && setSrc((d && d.url) || ""))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [sku, name]);
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" data-zoom className="h-14 w-14 shrink-0 rounded-lg border border-cream-line bg-white object-cover" />
  ) : (
    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-cream-line/50 text-lg">🖼</span>
  );
}

function Timer({ from }: { from: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const h = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(h);
  }, []);
  return (
    <div className="my-2 text-center font-mono text-2xl font-bold text-orange-600">{fmtElapsed(Math.max(0, Math.floor((now - from) / 1000)))}</div>
  );
}

export default function StaffTasksPage() {
  const staff = useStaff();
  const uid = staff?.uid || "";
  const [tasks, setTasks] = useState<Record<string, Task>>({});
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notif, setNotif] = useState<NotificationPermission | "none">("default");
  const [submitFor, setSubmitFor] = useState<Task | null>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [toast, setToast] = useState("");
  const known = useRef<Set<string> | null>(null);
  const reminders = useRef<Record<string, ReturnType<typeof setInterval>>>({});
  const camRef = useRef<HTMLInputElement>(null);

  const say = (m: string) => {
    setToast(m);
    setTimeout(() => setToast((t) => (t === m ? "" : t)), 3500);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNotif(typeof Notification === "undefined" ? "none" : Notification.permission);
  }, []);

  useEffect(() => {
    if (!uid) return;
    const since = `task_${Date.now() - LOAD_DAYS * 24 * 60 * 60 * 1000}`;
    return onValue(
      query(ref(staffDb, "abeerx/tasks"), orderByKey(), startAt(since)),
      (s) => {
        const all = (s.val() || {}) as Record<string, Task>;
        const mine: Record<string, Task> = {};
        for (const [k, t] of Object.entries(all)) {
          if (t && t.assignedTo === uid) mine[k] = { ...t, id: t.id || k };
        }
        setTasks(mine);
        setLoaded(true);
        setError("");
      },
      () => setError("Could not load orders. Check the internet, or ask the owner if your login is switched on.")
    );
  }, [uid]);

  // New task alert + expire own tasks older than 24 hours.
  useEffect(() => {
    if (!loaded) return;
    const list = Object.values(tasks);
    const u: Record<string, unknown> = {};
    for (const t of list) {
      if (isStale(t) && /^task_\d{13}$/.test(String(t.id))) {
        u[`${t.id}/status`] = "expired";
        u[`${t.id}/expiredAt`] = Date.now();
      }
    }
    if (Object.keys(u).length) update(ref(staffDb, "abeerx/tasks"), u).catch(() => {});

    const first = known.current === null;
    const seen = known.current || new Set<string>();
    for (const t of list) {
      if (!first && !seen.has(t.id) && t.status === "assigned" && !isStale(t)) {
        say(`🆕 New order: ${t.title}`);
        pulse();
        try {
          if (typeof Notification !== "undefined" && Notification.permission === "granted") {
            new Notification("🆕 New order to pack", { body: t.title, tag: `task-${t.id}` });
          }
        } catch {
          /* Android Chrome needs a service worker for this; sound + vibration still work */
        }
        let n = 0;
        clearInterval(reminders.current[t.id]);
        reminders.current[t.id] = setInterval(() => {
          if (++n > 10) return clearInterval(reminders.current[t.id]);
          pulse();
        }, 12000);
      }
      seen.add(t.id);
    }
    known.current = seen;
    for (const id of Object.keys(reminders.current)) {
      const t = tasks[id];
      if (!t || t.status !== "assigned") {
        clearInterval(reminders.current[id]);
        delete reminders.current[id];
      }
    }
  }, [tasks, loaded]);

  useEffect(() => {
    const r = reminders.current;
    return () => Object.values(r).forEach(clearInterval);
  }, []);

  // Re-check expiry every minute while the page stays open.
  const [now, setNow] = useState(nowMs);
  useEffect(() => {
    const h = setInterval(() => setNow(nowMs()), 60000);
    return () => clearInterval(h);
  }, []);

  const { active, history } = useMemo(() => {
    const mine = Object.values(tasks).sort((a, b) => b.assignedAt - a.assignedAt);
    const today = kwDay(now);
    return {
      active: mine.filter((t) => isOpen(t) && !isStale(t, now)),
      history: mine
        .filter((t) => (t.status === "submitted" || t.status === "completed") && kwDay(t.submittedAt || t.assignedAt) === today)
        .slice(0, 15),
    };
  }, [tasks, now]);

  async function enableAlerts() {
    pulse(); // a tap also unlocks sound for this page
    if (typeof Notification === "undefined") return say("🔊 Sound and vibration are on while this page is open.");
    const p = await Notification.requestPermission().catch(() => "denied" as NotificationPermission);
    setNotif(p);
    say(p === "granted" ? "🔔 Alerts on" : "Popups are blocked in phone settings. Sound and vibration still work while this page is open.");
  }

  async function accept(t: Task) {
    clearInterval(reminders.current[t.id]);
    setBusy(t.id);
    try {
      await update(ref(staffDb, `abeerx/tasks/${t.id}`), { status: "accepted", acceptedAt: nowMs() });
      say("👍 Accepted, timer started");
    } catch {
      say("❌ Could not accept. Check the internet.");
    } finally {
      setBusy("");
    }
  }

  function toggleItem(t: Task, idx: number) {
    const it = t.items?.[idx];
    if (!it) return;
    update(ref(staffDb, `abeerx/tasks/${t.id}/items/${idx}`), { done: !it.done }).catch(() => say("❌ Not saved. Check the internet."));
    try {
      navigator.vibrate?.(30);
    } catch {
      /* fine */
    }
  }

  function openSubmit(t: Task) {
    const left = (t.items || []).filter((i) => !i.done).length;
    if (left && !confirm(`${left} item${left === 1 ? " is" : "s are"} not ticked. Submit anyway?`)) return;
    setSubmitFor(t);
    setPhoto(null);
    setPhotoUrl("");
    setNote("");
  }

  async function pickPhoto(f: File | undefined) {
    if (!f) return;
    try {
      const b = await shrink(f);
      setPhoto(b);
      setPhotoUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(b);
      });
    } catch {
      say("❌ Could not read that photo");
    }
  }

  async function submit() {
    const t = submitFor;
    if (!t || busy) return;
    setBusy("submit");
    try {
      // Photo is optional. When there is one, it is uploaded first, so a failed
      // upload never leaves a "submitted" task without the photo the staff took.
      let photoLink = "";
      if (photo) {
        const form = new FormData();
        form.append("file", photo, "task.jpg");
        const res = await staffFetch("/api/staff/task-photo", { method: "POST", body: form });
        const d = await res.json().catch(() => ({}));
        if (!res.ok || !d.url) throw new Error(d.error || `Upload failed (${res.status})`);
        photoLink = d.url;
      }
      await update(ref(staffDb, `abeerx/tasks/${t.id}`), {
        status: "submitted",
        submittedAt: Date.now(),
        durationSec: Math.max(0, Math.floor((Date.now() - (t.acceptedAt || Date.now())) / 1000)),
        photo: photoLink || null,
        note: note.trim(),
      });
      say("✅ Submitted. Nice work!");
      setSubmitFor(null);
    } catch (e) {
      say(`❌ ${e instanceof Error ? e.message : "Could not submit"}`);
    } finally {
      setBusy("");
    }
  }

  const card = (t: Task) => {
    const live = t.status === "accepted";
    const items = t.items || [];
    const got = items.filter((i) => i.done).length;
    const badge =
      ({ assigned: "New", accepted: "In progress", submitted: "Waiting for owner check", completed: "Completed" } as Record<string, string>)[
        t.status
      ] || t.status;
    const color =
      t.status === "assigned" ? "border-pink" : t.status === "accepted" ? "border-orange-500" : t.status === "submitted" ? "border-emerald-500" : "border-cream-line";
    const Row = live ? "button" : "div";
    return (
      <div key={t.id} className={`mb-3 rounded-2xl border-l-4 ${color} bg-white p-4 shadow-sm`}>
        <span className="rounded-full bg-cream-line/60 px-2 py-0.5 text-[11px] font-bold uppercase text-brown">{badge}</span>
        <div className="mt-1.5 font-bold text-brown">{t.title}</div>
        <div className="text-xs text-brown-soft">
          {t.orderRef ? `Order ${t.orderRef} · ` : ""}
          {kwTime(t.assignedAt)}
          {isOpen(t) && ` · ends ${kwTime(t.assignedAt + EXPIRE_MS)}`}
        </div>
        {live && t.acceptedAt && <Timer from={t.acceptedAt} />}
        {items.length > 0 && (
          <>
            {live && (
              <div className="mt-2 text-xs font-bold text-emerald-700">
                📋 {got}/{items.length} gathered. Tap each item as you pick it.
              </div>
            )}
            <div className="mt-1.5 overflow-hidden rounded-xl border border-cream-line">
              {/* Not accepted yet: plain rows (a disabled button would swallow photo taps). */}
              {items.map((i, idx) => (
                <Row
                  key={idx}
                  {...(live ? { type: "button" as const, onClick: () => toggleItem(t, idx) } : {})}
                  className={`flex w-full items-center gap-2.5 px-3 py-2 text-left ${idx ? "border-t border-cream-line" : ""} ${i.done ? "bg-emerald-50" : "bg-white"}`}
                >
                  <span className="text-lg">{i.done ? "✅" : "⬜"}</span>
                  <Thumb sku={i.sku} name={i.item} />
                  <span className={`min-w-0 flex-1 ${i.done ? "line-through opacity-60" : ""}`}>
                    <span className="block text-sm font-bold text-brown">{i.item}</span>
                    {i.sku && <span className="block text-[11px] text-brown-soft">SKU {i.sku}</span>}
                  </span>
                  <span className="font-bold text-orange-600">×{String(i.qty)}</span>
                </Row>
              ))}
            </div>
          </>
        )}
        {t.status === "assigned" && (
          <button
            type="button"
            disabled={busy === t.id}
            onClick={() => accept(t)}
            className="mt-3 w-full rounded-xl bg-pink py-3 font-bold text-white disabled:opacity-50"
          >
            ✅ Accept
          </button>
        )}
        {live && (
          <button type="button" onClick={() => openSubmit(t)} className="mt-3 w-full rounded-xl bg-emerald-600 py-3 font-bold text-white">
            ✅ Submit (photo optional)
          </button>
        )}
        {(t.status === "submitted" || t.status === "completed") && (
          <>
            {t.photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={t.photo} alt="" className="mt-2 max-h-52 w-full rounded-xl object-cover" />
            )}
            <div className="mt-1 text-xs text-brown-soft">
              ⏱ {t.durationSec != null ? fmtElapsed(t.durationSec) : "--"}
              {t.note ? ` · 📝 ${t.note}` : ""}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-24 pt-5">
      <StaffNav active="tasks" badge={active.filter((t) => t.status === "assigned").length} />
      <h1 className="font-serif text-2xl font-bold text-brown">📋 My orders</h1>

      {!uid ? (
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          You are in as the website owner. Log in with a staff login to see a packer&apos;s orders.
        </p>
      ) : (
        <>
          {notif !== "granted" && (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-pink/10 p-3 text-sm text-brown">
              <span className="flex-1">
                {notif === "denied"
                  ? "🚫 Popups are blocked for this site in phone settings. Sound and vibration still work while this page is open."
                  : "🔔 Tap to turn on alerts for new orders."}
              </span>
              <button type="button" onClick={enableAlerts} className="shrink-0 rounded-lg bg-pink px-3 py-1.5 font-bold text-white">
                {notif === "denied" ? "Test sound" : "Turn on"}
              </button>
            </div>
          )}
          <p className="mt-2 text-xs text-brown-soft">Keep this page open to hear new orders. Orders not done in 24 hours go away by themselves.</p>

          {error && <p className="mt-3 text-sm font-bold text-red-600">{error}</p>}
          {!loaded && !error && (
            <p className="mt-6 text-center text-brown-soft">
              <Loader2 className="inline animate-spin" size={16} /> Loading…
            </p>
          )}
          {loaded && (
            <>
              <h2 className="mb-2 mt-5 text-sm font-bold uppercase text-brown-soft">To do ({active.length})</h2>
              {active.length ? active.map(card) : <p className="rounded-xl bg-white p-4 text-center text-sm text-brown-soft">No orders right now 🎉</p>}
              <h2 className="mb-2 mt-6 text-sm font-bold uppercase text-brown-soft">Done today</h2>
              {history.length ? history.map(card) : <p className="rounded-xl bg-white p-4 text-center text-sm text-brown-soft">Nothing done yet today.</p>}
            </>
          )}
        </>
      )}

      {submitFor && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => !busy && setSubmitFor(null)}>
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-brown">Submit: {submitFor.title}</h3>
              <button type="button" onClick={() => !busy && setSubmitFor(null)} aria-label="Close">
                <X size={20} />
              </button>
            </div>
            <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
            {photoUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl} alt="" className="mt-3 max-h-64 w-full rounded-xl object-cover" />
                <button type="button" onClick={() => camRef.current?.click()} className="mt-2 w-full rounded-xl border border-cream-line py-2 text-sm font-bold text-brown">
                  🔄 Take again
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => camRef.current?.click()}
                className="mt-3 flex w-full flex-col items-center gap-1 rounded-xl border-2 border-dashed border-cream-line py-8 font-bold text-brown"
              >
                <Camera /> Photo of the packed items
                <span className="text-xs font-normal text-brown-soft">Optional</span>
              </button>
            )}
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Note for the owner (optional)"
              className="mt-3 w-full rounded-xl border-2 border-cream-line p-2 text-base text-brown focus:border-pink focus:outline-none"
            />
            <button
              type="button"
              disabled={!!busy}
              onClick={submit}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 font-bold text-white disabled:opacity-50"
            >
              {busy === "submit" ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />} Submit
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-brown px-4 py-2 text-sm font-bold text-white shadow-lg">{toast}</div>
      )}
    </main>
  );
}
