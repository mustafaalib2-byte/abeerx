"use client";

// Staff phone pages: their own Firebase login, kept apart from the driver app
// and the shop (a separate Firebase app instance "staff", so a driver and a
// staff member signed in on the same phone do not log each other out).

import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { app as mainApp } from "@/lib/firebaseApp";

const STAFF_APP_NAME = "staff";

export const staffApp = getApps().some((a) => a.name === STAFF_APP_NAME)
  ? getApp(STAFF_APP_NAME)
  : initializeApp(mainApp.options, STAFF_APP_NAME);
export const staffAuth = getAuth(staffApp);
export const staffDb = getDatabase(staffApp);

/** Login IDs made in the POS look like "fatima@abeerx.staff"; staff may type just "fatima". */
export const STAFF_EMAIL_DOMAIN = "abeerx.staff";
export function loginIdToEmail(id: string): string {
  const t = id.trim().toLowerCase();
  return t.includes("@") ? t : `${t}@${STAFF_EMAIL_DOMAIN}`;
}

/** fetch() with the signed-in staff member's login token (checked on the server). */
export async function staffFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const u = staffAuth.currentUser;
  if (u) headers.set("Authorization", `Bearer ${await u.getIdToken()}`);
  return fetch(url, { ...init, headers });
}
