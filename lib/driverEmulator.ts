// Local testing only: NEXT_PUBLIC_DRIVER_EMULATOR=1 points the driver app and the
// customer tracking page at the Firebase database emulator. Never set on Vercel, so
// the live site always uses the real database.
import { connectDatabaseEmulator } from "firebase/database";
import { db } from "@/lib/firebaseApp";

export const DRIVER_EMULATOR = process.env.NEXT_PUBLIC_DRIVER_EMULATOR === "1";

if (typeof window !== "undefined" && DRIVER_EMULATOR) {
  const w = window as unknown as { __drvDbEmu?: boolean };
  if (!w.__drvDbEmu) {
    w.__drvDbEmu = true;
    connectDatabaseEmulator(db, "127.0.0.1", 9000);
  }
}
