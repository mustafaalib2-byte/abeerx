"use client";

import Link from "next/link";
import { LogOut } from "lucide-react";
import { useStaff } from "./StaffGate";

/** Switch between the staff phone pages. */
export default function StaffNav({ active, badge }: { active: "tasks"; badge?: number }) {
  const staff = useStaff();
  const tab = (on: boolean) =>
    `relative flex-1 rounded-xl py-2 text-center text-[13px] font-bold ${on ? "bg-brown text-white shadow" : "text-brown-soft"}`;
  return (
    <>
      <div className="mb-2 flex items-center justify-between text-xs text-brown-soft">
        <span>
          👋 <strong className="text-brown">{staff?.name || "Staff"}</strong>
        </span>
        {staff && staff.uid && (
          <button type="button" onClick={staff.logout} className="flex items-center gap-1 font-bold">
            <LogOut size={13} /> Log out
          </button>
        )}
      </div>
      <nav className="mb-4 flex gap-1 rounded-2xl border border-cream-line bg-white p-1">
        <Link href="/staff/tasks" className={tab(active === "tasks")}>
          📋 Orders
          {!!badge && (
            <span className="absolute -right-1 -top-1 rounded-full bg-pink px-1.5 text-[11px] text-white">{badge}</span>
          )}
        </Link>
        {/* The POS's own phone page for item photos (photos by barcode) */}
        <a href="/staff-photos.html" className={tab(false)}>
          📷 Photos
        </a>
        {/* Staff phones count the stock (public/stock-count.html) */}
        <a href="/stock-count.html" className={tab(false)}>
          🔢 Count
        </a>
      </nav>
    </>
  );
}
