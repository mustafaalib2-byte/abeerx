"use client";

// Home page: the scent quiz button, or, once someone has taken the quiz in this browser,
// a row of in-stock perfumes picked for their personality.
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { bestMatches, forMen, isGift, personaFor, QUIZ_HOOK, QUIZ_START_IMAGE, QuizPerfume, readProfile, SavedProfile, say } from "@/lib/scentQuiz";

export default function QuizTeaser({ locale, candidates }: { locale: string; candidates: QuizPerfume[] }) {
  const ar = locale === "ar";
  const [profile, setProfile] = useState<SavedProfile | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after the page loads in the browser
  useEffect(() => setProfile(readProfile()), []);

  // A gift result is about someone else, so it doesn't change what we show the visitor.
  const mine = profile && !isGift(profile.audience) ? profile : null;
  const picks = mine ? bestMatches(candidates, mine.v, forMen(mine.audience), 6, 2) : [];

  if (mine && picks.length > 0) {
    const persona = personaFor(mine.v);
    return (
      <section className="relative py-12 px-4 text-white overflow-hidden" style={{ background: `linear-gradient(160deg, ${persona.gradient[0]}, ${persona.gradient[1]})` }}>
        {persona.image && (
          <>
            <Image src={persona.image} alt="" fill sizes="100vw" className="object-cover" />
            <div className="absolute inset-0 bg-black/60" />
          </>
        )}
        <div className="relative container mx-auto">
          <div className="flex items-baseline justify-between mb-6 gap-4">
            <h2 className="text-2xl md:text-3xl font-serif">
              {ar ? `مختارة لـ ${say(persona.name, true, mine.audience === "women")}` : `Picked for ${say(persona.name, false, mine.audience === "women")}`}
            </h2>
            <Link href={`/${locale}/quiz`} className="text-sm text-amber-200 hover:underline whitespace-nowrap">
              {ar ? "أعد الاختبار" : "Retake quiz"}
            </Link>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
            {picks.map(({ p }) => (
              <Link key={p.slug} href={`/${locale}/product/${p.slug}`} className="snap-start shrink-0 w-40 sm:w-48 bg-white/10 border border-white/15 p-2 hover:bg-white/20 transition-colors">
                <div className="relative aspect-square bg-black/20 mb-2 overflow-hidden">
                  <Image src={p.image} alt={p.name} fill sizes="192px" className="object-cover" />
                </div>
                <span className="block text-[11px] uppercase tracking-widest text-white/70">{p.brand}</span>
                <span className="block text-sm font-serif line-clamp-2">{p.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="px-4 py-10 bg-gradient-to-r from-[#120c05] via-[#3a2509] to-[#120c05] text-white">
      <Link href={`/${locale}/quiz`} className="group container mx-auto flex flex-col md:flex-row items-center justify-center gap-4 md:gap-8 text-center md:text-start">
        <span className="relative w-20 h-20 shrink-0 rounded-full overflow-hidden ring-2 ring-amber-400/70 group-hover:scale-110 transition-transform">
          <Image src={QUIZ_START_IMAGE} alt="" fill sizes="80px" className="object-cover scale-150" />
        </span>
        <span>
          <span className="block text-2xl md:text-3xl font-serif">{ar ? QUIZ_HOOK.ar : QUIZ_HOOK.en}</span>
          <span className="block text-sm text-white/70 mt-1">
            {ar ? "7 أسئلة ممتعة · 60 ثانية · واكتشف العطور التي خُلقت لك" : "7 fun questions · 60 seconds · discover the perfumes made for you"}
          </span>
        </span>
        <span className="rounded-full bg-amber-400 text-black font-bold px-6 py-3 text-sm group-hover:bg-amber-300">
          {ar ? "ابدأ الآن" : "Start now"}
        </span>
      </Link>
    </section>
  );
}
