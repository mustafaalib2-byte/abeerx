"use client";

// ── Staff pages: tap any photo to see it big ────────────────────────────────
// One listener for every /staff page (owner's ask, 6 Dec 2026): tapping a
// photo that is not itself a button/link opens it full screen, using the
// full-size picture (a Next.js "/_next/image?url=…" thumbnail is swapped for
// its original url). Pinch or double-tap to zoom, drag to move when zoomed.
// Closes with ✕, a single tap, or the phone's Back button.
// Add data-no-zoom to any element whose photos should not open, and data-zoom
// to a photo inside a button that should open anyway.

import { useCallback, useEffect, useRef, useState } from "react";
import { X, Loader2 } from "lucide-react";

const STATE_KEY = "staffPhotoZoom";
const MAX_SCALE = 5;

function fullSizeUrl(img: HTMLImageElement): string {
  const raw = img.currentSrc || img.src || "";
  if (!raw || raw.startsWith("data:image/gif")) return ""; // empty lazy placeholder
  try {
    const u = new URL(raw, location.href);
    if (u.pathname.startsWith("/_next/image")) {
      const orig = u.searchParams.get("url");
      if (orig) return new URL(orig, location.href).href;
    }
  } catch {
    /* keep raw */
  }
  return raw;
}

type Pt = { x: number; y: number };

export default function PhotoZoom() {
  const [src, setSrc] = useState("");
  const [fallback, setFallback] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [view, setViewState] = useState({ s: 1, x: 0, y: 0 });
  const [smooth, setSmooth] = useState(false);
  const viewRef = useRef(view);
  const setView = (v: { s: number; x: number; y: number }) => {
    viewRef.current = v;
    setViewState(v);
  };

  const pointers = useRef(new Map<number, Pt>());
  const gesture = useRef<{ dist: number; s: number; mid: Pt; x: number; y: number } | null>(null);
  const drag = useRef<{ start: Pt; x: number; y: number; t: number; moved: boolean } | null>(null);
  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const open = useCallback((full: string, thumb: string) => {
    setSrc(full);
    setFallback(thumb !== full ? thumb : "");
    setLoaded(false);
    viewRef.current = { s: 1, x: 0, y: 0 };
    setViewState(viewRef.current);
    try {
      history.pushState({ ...(history.state || {}), [STATE_KEY]: 1 }, "");
    } catch {
      /* ignore */
    }
  }, []);

  const close = useCallback(() => {
    if (tapTimer.current) clearTimeout(tapTimer.current);
    if (history.state && history.state[STATE_KEY]) history.back(); // popstate below clears it
    else setSrc("");
  }, []);

  // Catch taps on any photo on the page.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element | null;
      const img = t && typeof t.closest === "function" ? (t.closest("img") as HTMLImageElement | null) : null;
      if (!img || img.closest("[data-no-zoom]")) return;
      // Photos inside a button/link do the button's job, unless marked data-zoom
      // (e.g. Orders item photos: tap the photo = big view, tap the row = tick).
      if (img.closest("button, a, label") && !img.hasAttribute("data-zoom")) return;
      const full = fullSizeUrl(img);
      if (!full) return;
      e.preventDefault();
      e.stopPropagation();
      open(full, img.currentSrc || img.src);
    };
    const onPop = () => {
      if (!(history.state && history.state[STATE_KEY])) setSrc("");
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
    };
  }, [open]);

  // Escape closes on a computer; stop the page behind from scrolling.
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [src, close]);

  const clampView = (s: number, x: number, y: number) => {
    s = Math.min(MAX_SCALE, Math.max(1, s));
    if (s === 1) return { s, x: 0, y: 0 };
    const limX = (window.innerWidth * (s - 1)) / 2;
    const limY = (window.innerHeight * (s - 1)) / 2;
    return { s, x: Math.min(limX, Math.max(-limX, x)), y: Math.min(limY, Math.max(-limY, y)) };
  };

  // Zoom around a screen point (keeps that spot under the finger).
  const zoomAt = (p: Pt, s: number, base = viewRef.current) => {
    const cx = p.x - window.innerWidth / 2;
    const cy = p.y - window.innerHeight / 2;
    const k = s / base.s;
    return clampView(s, cx - (cx - base.x) * k, cy - (cy - base.y) * k);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    setSmooth(false);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    if (pts.length === 2) {
      const [a, b] = pts;
      gesture.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        s: viewRef.current.s,
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        x: viewRef.current.x,
        y: viewRef.current.y,
      };
      drag.current = null;
    } else if (pts.length === 1) {
      drag.current = { start: { x: e.clientX, y: e.clientY }, x: viewRef.current.x, y: viewRef.current.y, t: Date.now(), moved: false };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const g = gesture.current;
    if (pts.length >= 2 && g) {
      const [a, b] = pts;
      const s = (g.s * Math.hypot(a.x - b.x, a.y - b.y)) / g.dist;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const z = zoomAt(g.mid, s, { s: g.s, x: g.x, y: g.y });
      setView(clampView(z.s, z.x + mid.x - g.mid.x, z.y + mid.y - g.mid.y));
      return;
    }
    const d = drag.current;
    if (d) {
      const dx = e.clientX - d.start.x;
      const dy = e.clientY - d.start.y;
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) d.moved = true;
      if (viewRef.current.s > 1) setView(clampView(viewRef.current.s, d.x + dx, d.y + dy));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current = null;
    const d = drag.current;
    if (pointers.current.size > 0) {
      drag.current = null;
      return;
    }
    drag.current = null;
    if (!d || d.moved || Date.now() - d.t > 400) return;
    // A tap: double tap zooms in/out, single tap closes (when not zoomed).
    const now = Date.now();
    const p = { x: e.clientX, y: e.clientY };
    if (now - lastTap.current < 300) {
      lastTap.current = 0;
      if (tapTimer.current) clearTimeout(tapTimer.current);
      setSmooth(true);
      setView(viewRef.current.s > 1 ? { s: 1, x: 0, y: 0 } : zoomAt(p, 2.5));
      return;
    }
    lastTap.current = now;
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = setTimeout(() => {
      if (viewRef.current.s <= 1) close();
    }, 300);
  };

  const onWheel = (e: React.WheelEvent) => {
    setView(zoomAt({ x: e.clientX, y: e.clientY }, viewRef.current.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
  };

  // iPhones only send taps on photos that look tappable.
  const hint = <style>{"main img{cursor:zoom-in}main button img:not([data-zoom]),main a img:not([data-zoom]),main label img:not([data-zoom]),[data-no-zoom] img{cursor:inherit}"}</style>;
  if (!src) return hint;
  return (
    <>
    {hint}
    <div className="fixed inset-0 z-[200] bg-black" role="dialog" aria-modal="true" aria-label="Photo" data-no-zoom>
      <div
        className="absolute inset-0 flex items-center justify-center overflow-hidden"
        style={{ touchAction: "none" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => {
            if (fallback) {
              setSrc(fallback);
              setFallback("");
            } else setLoaded(true);
          }}
          className="max-h-full max-w-full select-none object-contain"
          style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`,
            transition: smooth ? "transform 0.15s ease-out" : "none",
          }}
        />
        {!loaded && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-white/80">
            <Loader2 className="animate-spin" size={32} />
          </div>
        )}
      </div>
      <button
        type="button"
        aria-label="Close photo"
        onClick={close}
        className="absolute right-3 top-[max(12px,env(safe-area-inset-top))] rounded-full bg-white/20 p-2.5 text-white"
      >
        <X size={24} />
      </button>
      <p className="pointer-events-none absolute bottom-[max(12px,env(safe-area-inset-bottom))] left-0 right-0 text-center text-xs text-white/60">
        Pinch or double-tap to zoom · tap to close
      </p>
    </div>
    </>
  );
}
