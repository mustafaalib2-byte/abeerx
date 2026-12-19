"use client";

// The festive look (from the Baker's website): a slim greeting bar under the header and a
// small greeting in the cart, in the occasion's colours. Nothing shows on normal days.

import Link from "next/link";
import { useFestive } from "@/lib/festiveContext";
import { countdownText, formatDay, type ActiveOccasion } from "@/lib/occasions";

// Microsoft Fluent 3D emoji artwork (MIT licence), copied from the Baker's website.
const A = (f: string) => `/festive/${f}`;
const ART: Record<string, string> = {
  ramadan: A("crescent_moon.png"),
  "eid-fitr": A("crescent_moon.png"),
  "eid-adha": A("kaaba.png"),
  national: A("kuwait_flag.svg"),
  newyear: A("party_popper.png"),
  valentines: A("heart_with_ribbon.png"),
  mothers: A("bouquet.png"),
  blackfriday: A("label.png"),
  fathers: A("necktie.png"),
};

export function FestiveArt({ id, size, className = "" }: { id: string; size: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={ART[id] || A("sparkles.png")} alt="" width={size} height={size} className={`inline-block object-contain ${className}`} aria-hidden />;
}

function status(a: ActiveOccasion, ar: boolean, lang: string) {
  if (a.daysToStart > 0) return countdownText(a, lang);
  if (a.daysToEnd > 0) return ar ? `حتى ${formatDay(a.end, lang)}` : `until ${formatDay(a.end, lang)}`;
  return ar ? "اليوم" : "today";
}

export function FestiveBar({ locale }: { locale: string }) {
  const { main } = useFestive();
  if (!main) return null;
  const ar = locale === "ar";
  const L = ar ? "ar" : "en";
  const d = main.def;
  const started = main.daysToStart <= 0;
  const href = d.saleProducts ? `/${locale}/shop?sort=best-sellers` : `/${locale}#occasion`;
  return (
    <Link
      href={href}
      className="block w-full text-white text-center px-4 py-2 text-xs sm:text-sm"
      style={{ background: `linear-gradient(90deg, ${d.colors[0]}, ${d.colors[1]})` }}
      dir={ar ? "rtl" : "ltr"}
    >
      <FestiveArt id={d.id} size={20} className="-my-1 mx-1.5 align-middle" />
      <strong className="font-semibold">{started ? d.greeting[L] : d.name[L]}</strong>
      <span className="opacity-85"> · {status(main, ar, L)} · </span>
      <span className="underline underline-offset-2">{d.title[L]}</span>
    </Link>
  );
}

/** One line for the cart / order page, e.g. "✨ Eid Mubarak". */
export function FestiveGreeting({ locale, className = "" }: { locale: string; className?: string }) {
  const { main } = useFestive();
  if (!main || main.daysToStart > 0) return null;
  const L = locale === "ar" ? "ar" : "en";
  return (
    <p className={`text-xs font-semibold ${className}`} style={{ color: main.def.colors[0] }}>
      <FestiveArt id={main.def.id} size={16} className="-my-0.5 mx-1 align-middle" />
      {main.def.greeting[L]}
    </p>
  );
}
