// Firebase app + database for the tool pages taken from the Baker's website (driver app,
// tracking link, staff pages). It is the POS database (same config as public/admin.html),
// so the driver and staff logins the POS makes work here. A named app, so it never clashes
// with the shop's own Firebase app (firebase/clientApp.ts).
import { getApp, getApps, initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const POS_CONFIG = {
  apiKey: "AIzaSyB2E8CT49KwJQxs_-Uhmb5-p9GLXURIiK4",
  authDomain: "abeerx-final.firebaseapp.com",
  databaseURL: "https://abeerx-final-default-rtdb.firebaseio.com",
  projectId: "abeerx-final",
  storageBucket: "abeerx-final.firebasestorage.app",
  messagingSenderId: "466619469704",
  appId: "1:466619469704:web:da1715b11ca14671b6b43d",
};

const NAME = "abeerx-tools";
export const app = getApps().some((a) => a.name === NAME) ? getApp(NAME) : initializeApp(POS_CONFIG, NAME);
export const db = getDatabase(app);
