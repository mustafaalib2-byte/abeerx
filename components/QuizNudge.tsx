"use client";

// Product page: if the visitor's quiz result fits this perfume, say so; otherwise invite them
// to take the quiz.
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Product } from "@/types/product";
import { isGift, PERSONALITIES, productVector, QUIZ_HOOK, readProfile, SavedProfile, similarity } from "@/lib/scentQuiz";

export default function QuizNudge({ product, locale }: { product: Product; locale: string }) {
  const ar = locale === "ar";
  const [profile, setProfile] = useState<SavedProfile | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after the page loads in the browser
  useEffect(() => setProfile(readProfile()), []);

  const v = productVector(product);
  const fit = profile && !isGift(profile.audience) ? similarity(profile.v, v) : 0;

  if (profile && fit >= 0.75) {
    const persona = PERSONALITIES[profile.type];
    return (
      <div className="mb-6 flex items-center gap-3 border border-amber-400 bg-amber-50 text-amber-950 px-4 py-3 text-sm">
        <span className="text-2xl">{persona.emoji}</span>
        <span>
          <b>{Math.round(fit * 100)}% {ar ? "تطابق" : "match"}</b>{" "}
          {ar ? `مع شخصيتك العطرية: ${persona.name.ar}` : `for your scent personality: ${persona.name.en}`}
        </span>
      </div>
    );
  }

  return (
    <Link href={`/${locale}/quiz`} className="mb-6 flex items-center gap-3 bg-gradient-to-r from-[#1a1206] to-[#5c3d0e] text-white px-4 py-3 text-sm hover:opacity-90">
      <span className="text-2xl">🔮</span>
      <span className="flex-1">
        <b className="block">{ar ? QUIZ_HOOK.ar : QUIZ_HOOK.en}</b>
        <span className="text-white/75 text-xs">
          {ar ? "60 ثانية لتعرف إن كان هذا العطر يناسبك" : "60 seconds to see if this perfume is really you"}
        </span>
      </span>
      <span className="text-amber-300">{ar ? "←" : "→"}</span>
    </Link>
  );
}
