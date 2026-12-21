"use client";

// Product page: if the visitor's quiz result fits this perfume, say so; otherwise invite them
// to take the quiz.
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { Product } from "@/types/product";
import { isGift, personaFor, productVector, QUIZ_HOOK, QUIZ_START_IMAGE, readProfile, SavedProfile, say, similarity } from "@/lib/scentQuiz";

export default function QuizNudge({ product, locale }: { product: Product; locale: string }) {
  const ar = locale === "ar";
  const [profile, setProfile] = useState<SavedProfile | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after the page loads in the browser
  useEffect(() => setProfile(readProfile()), []);

  const v = productVector(product);
  const fit = profile && !isGift(profile.audience) ? similarity(profile.v, v) : 0;

  if (profile && fit >= 0.75) {
    const persona = personaFor(profile.v);
    return (
      <div className="mb-6 flex items-center gap-3 border border-amber-400 bg-amber-50 text-amber-950 px-4 py-3 text-sm">
<span>
          <b>{Math.round(fit * 100)}% {ar ? "تطابق" : "match"}</b>{" "}
          {ar ? `مع شخصيتك العطرية: ${say(persona.name, true, profile?.audience === "women")}` : `for your scent personality: ${say(persona.name, false, profile?.audience === "women")}`}
        </span>
      </div>
    );
  }

  return (
    <Link href={`/${locale}/quiz`} className="relative mb-6 flex items-center gap-3 overflow-hidden bg-[#1a1206] text-white px-4 py-4 text-sm hover:opacity-90">
      <Image src={QUIZ_START_IMAGE} alt="" fill sizes="600px" className="object-cover" />
      <span className="absolute inset-0 bg-gradient-to-r from-black/85 to-black/50" />
      <span className="relative flex-1">
        <b className="block">{ar ? QUIZ_HOOK.ar : QUIZ_HOOK.en}</b>
        <span className="text-white/75 text-xs">
          {ar ? "60 ثانية لتعرف إن كان هذا العطر يناسبك" : "60 seconds to see if this perfume is really you"}
        </span>
      </span>
      <span className="relative text-amber-300">{ar ? "←" : "→"}</span>
    </Link>
  );
}
