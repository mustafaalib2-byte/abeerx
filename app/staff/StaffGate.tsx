"use client";

// Login for every staff phone page (/staff/photos, /staff/items, /staff/tasks).
// Staff sign in with the login ID + password the owner made in the POS
// (Staff tab). The password is checked by Firebase (Google); the website then
// confirms on the server that it is a staff login that is switched on.
// The phone stays signed in until Log out. If the owner deletes or switches
// off the staff member in the POS, the phone is signed out at once.

import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { onValue, ref } from "firebase/database";
import { Loader2, Lock } from "lucide-react";
import { loginIdToEmail, staffAuth, staffDb, staffFetch } from "@/lib/staffClient";

export type StaffSession = { uid: string; name: string; owner: boolean; logout: () => void };
const StaffCtx = createContext<StaffSession | null>(null);
export const useStaff = () => useContext(StaffCtx);

type State =
  | { kind: "loading" }
  | { kind: "out"; error?: string }
  | { kind: "in"; user: User | null; name: string; owner: boolean };

export default function StaffGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [id, setId] = useState("");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const unsub = onAuthStateChanged(staffAuth, async (u) => {
      if (u) {
        const res = await staffFetch("/api/staff/session", { method: "POST" }).catch(() => null);
        if (cancelled) return;
        if (!res) {
          // No internet: let them in with what Firebase knows; every send is checked again.
          setState({ kind: "in", user: u, name: "Staff", owner: false });
          return;
        }
        const d = await res.json().catch(() => ({}));
        if (res.ok && d.authed) setState({ kind: "in", user: u, name: d.name || "Staff", owner: !!d.owner });
        else {
          await signOut(staffAuth).catch(() => {});
          setState({ kind: "out", error: d.error || "This login cannot use the staff pages." });
        }
        return;
      }
      // Not signed in with a staff login: the website admin (owner) may still use the pages.
      const r = await fetch("/api/staff/session", { cache: "no-store" }).catch(() => null);
      const d = r ? await r.json().catch(() => ({})) : {};
      if (cancelled) return;
      setState(d.admin ? { kind: "in", user: null, name: "Owner", owner: true } : { kind: "out" });
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  // Switched off or deleted in the POS → signed out straight away.
  const uid = state.kind === "in" && state.user && !state.owner ? state.user.uid : "";
  useEffect(() => {
    if (!uid) return;
    return onValue(
      ref(staffDb, `abeerx/staffAccounts/${uid}`),
      (s) => {
        const rec = s.val();
        if (!rec || rec.active === false) {
          signOut(staffAuth).catch(() => {});
          setState({ kind: "out", error: "This login has been switched off. Ask the owner." });
        }
      },
      () => {
        /* no access any more: the rules refuse switched-off staff; the sign-out above covers it */
      }
    );
  }, [uid]);

  async function login() {
    if (!id.trim() || !pass || busy) return;
    setBusy(true);
    try {
      await signInWithEmailAndPassword(staffAuth, loginIdToEmail(id), pass);
      setPass("");
    } catch (e: unknown) {
      const code = (e as { code?: string })?.code || "";
      const msg =
        code === "auth/too-many-requests"
          ? "Too many tries. Wait a few minutes and try again."
          : code === "auth/network-request-failed"
          ? "No internet. Try again."
          : "Wrong login ID or password.";
      setState({ kind: "out", error: msg });
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    signOut(staffAuth).catch(() => {});
    setState({ kind: "out" });
  }

  if (state.kind === "loading") {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-md items-center justify-center px-4">
        <Loader2 className="animate-spin text-brown-soft" />
      </main>
    );
  }

  if (state.kind === "out") {
    return (
      <main className="mx-auto w-full max-w-sm px-4 pt-14">
        <div className="rounded-3xl border border-cream-line bg-white p-6 shadow-sm">
          <h1 className="flex items-center gap-2 font-serif text-2xl font-bold text-brown">
            <Lock size={20} /> Staff login
          </h1>
          <p className="mt-1 text-sm text-brown-soft">Use the login ID and password the owner gave you.</p>
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              login();
            }}
          >
            <input
              value={id}
              onChange={(e) => setId(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Login ID"
              className="w-full rounded-xl border-2 border-cream-line px-3 py-2.5 text-base text-brown focus:border-pink focus:outline-none"
            />
            <input
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              autoComplete="current-password"
              placeholder="Password"
              className="w-full rounded-xl border-2 border-cream-line px-3 py-2.5 text-base text-brown focus:border-pink focus:outline-none"
            />
            {state.error && <p className="text-sm font-bold text-red-600">{state.error}</p>}
            <button
              type="submit"
              disabled={busy || !id.trim() || !pass}
              className="flex w-full items-center justify-center rounded-xl bg-pink py-3 font-bold text-white disabled:opacity-50"
            >
              {busy ? <Loader2 size={18} className="animate-spin" /> : "Log in"}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <StaffCtx.Provider value={{ uid: state.user?.uid || "", name: state.name, owner: state.owner, logout }}>
      {children}
    </StaffCtx.Provider>
  );
}
