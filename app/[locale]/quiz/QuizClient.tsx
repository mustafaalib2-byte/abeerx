"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ref, get, runTransaction } from "firebase/database";
import { db } from "@/lib/firebaseApp";
import {
  addPoints, answerImage, Audience, bestMatches, emptyVector, FAMILY_COLOR, FAMILY_LABEL, familyShares, forMen, isGift,
  MIN_RESULTS_FOR_STATS, PERSONALITIES, personaFor, personaFromKey, QUIZ_START_IMAGE, QUESTIONS, QUIZ_COUPON, QUIZ_HOOK, QuizPerfume, saveProfile, ScentVector, topFamily,
} from "@/lib/scentQuiz";
import { RETURNS, whatsappLink } from "@/lib/business";
import { trackEvent } from "@/lib/analytics";
import { drawShareCard } from "./shareCard";

type Stage = "intro" | "questions" | "reveal" | "result";
type Coupon = { type: string; value: number; min_order_value?: number; active?: boolean };

const AUDIENCES: { id: Audience; img: string; en: string; ar: string }[] = [
  { id: "men", img: "/images/quiz/tiles/30.jpg", en: "Me (he)", ar: "أنا (رجل)" },
  { id: "women", img: "/images/quiz/tiles/31.jpg", en: "Me (she)", ar: "أنا (امرأة)" },
  { id: "giftHim", img: "/images/quiz/tiles/32.jpg", en: "A gift for him", ar: "هدية له" },
  { id: "giftHer", img: "/images/quiz/tiles/33.jpg", en: "A gift for her", ar: "هدية لها" },
];

export default function QuizClient({ locale, candidates }: { locale: string; candidates: QuizPerfume[] }) {
  const ar = locale === "ar";
  const t = (l: { en: string; ar: string }) => (ar ? l.ar : l.en);

  const [stage, setStage] = useState<Stage>("intro");
  const [audience, setAudience] = useState<Audience>("men");
  const [step, setStep] = useState(0);
  const [history, setHistory] = useState<ScentVector[]>([]); // score after each answer, for "Back"
  const [friend, setFriend] = useState<ReturnType<typeof personaFromKey>>(null);
  const [stats, setStats] = useState<{ total: number; mine: number } | null>(null);
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const counted = useRef(false);

  const score = history[history.length - 1] || emptyVector();
  const type = topFamily(score);
  const persona = personaFor(score);
  const gift = isGift(audience);

  // Someone opened a friend's shared link (/quiz?from=oud): greet them with the friend's result.
  useEffect(() => {
    const from = new URLSearchParams(window.location.search).get("from");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after the page loads in the browser
    if (from) setFriend(personaFromKey(from));
  }, []);

  // The reveal moment: a short "reading your answers" screen, then the result.
  useEffect(() => {
    if (stage !== "reveal") return;
    const timer = setTimeout(() => setStage("result"), 1800);
    return () => clearTimeout(timer);
  }, [stage]);

  // On the result: remember it in this browser, count it (real quiz stats), read the stats
  // back and check whether the owner has switched the quiz reward coupon on.
  useEffect(() => {
    if (stage !== "result") return;
    saveProfile({ type, v: score, audience, at: Date.now() });
    trackEvent("quiz_complete", { personality: persona.key, audience });
    let cancelled = false;
    (async () => {
      try {
        if (!counted.current) {
          counted.current = true;
          await Promise.all([
            runTransaction(ref(db, "abeerx/quizStats/total"), (n) => (Number(n) || 0) + 1),
            runTransaction(ref(db, `abeerx/quizStats/${type}`), (n) => (Number(n) || 0) + 1),
          ]);
        }
      } catch {
        /* stats are a nice-to-have; the rules may not be published yet */
      }
      try {
        const snap = await get(ref(db, "abeerx/quizStats"));
        const s = (snap.val() || {}) as Record<string, number>;
        if (!cancelled) setStats({ total: Number(s.total) || 0, mine: Number(s[type]) || 0 });
      } catch { /* no stats shown */ }
      try {
        const c = (await get(ref(db, `abeerx/coupons/${QUIZ_COUPON}`))).val() as Coupon | null;
        if (!cancelled && c && c.active && Number(c.value) > 0) setCoupon(c);
      } catch { /* no reward shown */ }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per finished quiz
  }, [stage]);

  const matches = useMemo(
    () => (stage === "result" ? bestMatches(candidates, score, forMen(audience), 3) : []),
    [stage, candidates, score, audience],
  );

  const start = (a: Audience) => {
    setAudience(a);
    setHistory([]);
    setStep(0);
    setStats(null);
    counted.current = false;
    setStage("questions");
    trackEvent("quiz_start", { audience: a });
  };

  const answer = (points: Partial<ScentVector>) => {
    const next = addPoints(score, points);
    setHistory((h) => [...h, next]);
    if (step + 1 >= QUESTIONS.length) setStage("reveal");
    else setStep(step + 1);
  };

  const back = () => {
    if (step === 0) { setStage("intro"); return; }
    setHistory((h) => h.slice(0, -1));
    setStep(step - 1);
  };

  const shareUrl = `https://abeerx.com/${locale}/quiz?from=${persona.key}`;
  const shareText = gift
    ? (ar ? `اكتشفت الشخصية العطرية لشخص عزيز: ${persona.name.ar} ${persona.emoji}` : `I found a scent personality for someone special: ${persona.name.en} ${persona.emoji}`)
    : (ar ? `شخصيتي العطرية الخفية هي ${persona.name.ar} ${persona.emoji} وأنت؟` : `My hidden scent personality is ${persona.name.en} ${persona.emoji} What's yours?`);

  const shareCard = async () => {
    setSharing(true);
    trackEvent("quiz_share", { personality: type });
    try {
      const blob = await drawShareCard(persona, familyShares(score), ar);
      const file = blob ? new File([blob], `abeerx-${type}.png`, { type: "image/png" }) : null;
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (file && nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], text: `${shareText} ${shareUrl}` });
      } else if (blob) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file?.name || "abeerx-scent.png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }
    } catch {
      /* share sheet closed */
    } finally {
      setSharing(false);
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(QUIZ_COUPON);
    } catch { /* still saved for checkout below */ }
    try { window.localStorage.setItem("abeerx-quiz-coupon", QUIZ_COUPON); } catch { /* ignore */ }
    setCopied(true);
  };

  // ---------------------------------------------------------------------------------------

  if (stage === "intro") {
    return (
      <div className="relative min-h-[80vh] bg-[#120c05] text-white px-4 py-12 overflow-hidden">
        <Image src={QUIZ_START_IMAGE} alt="" fill priority sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/45 to-black/85" />
        <div className="relative flex flex-col items-center">
        {friend && (
          <div className="mb-8 max-w-md w-full text-center bg-black/50 border border-white/20 rounded-2xl px-4 py-3 text-sm">
            {ar
              ? <>صديقك حصل على <b>{friend.name.ar} {friend.emoji}</b>. وأنت؟</>
              : <>Your friend got <b>{friend.name.en} {friend.emoji}</b>. What are you?</>}
          </div>
        )}
        <h1 className="text-3xl md:text-5xl font-serif text-center max-w-2xl leading-tight">{t(QUIZ_HOOK)}</h1>
        <p className="mt-4 text-white/70 text-center max-w-md">
          {ar
            ? "لا تستطيع شم العطر عبر الإنترنت؟ لا مشكلة. أجب عن 7 أسئلة ممتعة وسنكشف من أنت حقاً، والعطور التي خُلقت لك."
            : "Can't smell perfume online? No problem. Answer 7 fun questions and we'll reveal who you really are, and the perfumes made for you."}
        </p>
        <p className="mt-2 text-xs uppercase tracking-[0.3em] text-amber-300">{ar ? "60 ثانية · بدون تسجيل" : "60 seconds · no sign-up"}</p>

        <h2 className="mt-10 mb-4 text-lg font-serif">{ar ? "من سنكتشف اليوم؟" : "Who are we discovering today?"}</h2>
        <div className="grid grid-cols-2 gap-3 w-full max-w-md">
          {AUDIENCES.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => start(a.id)}
              className="group relative aspect-square overflow-hidden rounded-2xl bg-black/50 border border-white/20 hover:border-amber-300 transition-all active:scale-95"
            >
              <Image src={a.img} alt="" fill sizes="(max-width: 640px) 50vw, 220px" className="object-cover group-hover:scale-110 transition-transform duration-500" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent pt-8 pb-3 text-sm font-medium">{ar ? a.ar : a.en}</span>
            </button>
          ))}
        </div>
        </div>
      </div>
    );
  }

  if (stage === "questions") {
    const q = QUESTIONS[step];
    const wide = (i: number) => q.answers.length === 5 && i === 4;
    const prev = step > 0 ? QUESTIONS[step - 1].reaction : null;
    return (
      <div className="min-h-[80vh] bg-gradient-to-b from-[#120c05] via-[#2a1a08] to-[#120c05] text-white px-4 py-8 flex flex-col items-center">
        <div className="w-full max-w-xl">
          <div className="flex items-center justify-between text-xs text-white/60 mb-2">
            <button type="button" onClick={back} className="hover:text-white">{ar ? "→ رجوع" : "← Back"}</button>
            <span>{step + 1} / {QUESTIONS.length}</span>
          </div>
          <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-500" style={{ width: `${(step / QUESTIONS.length) * 100}%` }} />
          </div>
          {prev && <p key={`r${step}`} className="mt-6 text-center text-amber-300 text-sm animate-in fade-in slide-in-from-bottom-2 duration-500">{t(prev)}</p>}
          <h2 key={`q${step}`} className="mt-4 mb-6 text-2xl md:text-3xl font-serif text-center animate-in fade-in duration-500">{t(gift ? q.qGift : q.q)}</h2>
          <div className={`grid gap-3 ${q.answers.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
            {q.answers.map((a, i) => (
              <button
                key={`${step}-${i}`}
                type="button"
                onClick={() => answer(a.points)}
                className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${a.bg} shadow-lg border border-white/10 hover:border-amber-300 active:scale-95 transition-all ${wide(i) ? "col-span-2 aspect-[3/1]" : q.answers.length === 3 ? "aspect-[3/4]" : "aspect-square"}`}
              >
                <Image src={answerImage(step, i)} alt="" fill sizes="(max-width: 640px) 50vw, 300px" className="object-cover group-hover:scale-110 transition-transform duration-500" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-2 pt-8 pb-3 text-sm font-semibold text-center">{t(a.label)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (stage === "reveal") {
    return (
      <div className="min-h-[80vh] bg-[#120c05] text-white flex flex-col items-center justify-center px-4 text-center">
        <div className="relative w-40 h-40 rounded-full overflow-hidden ring-2 ring-amber-400/70 animate-pulse shadow-[0_0_60px_rgba(251,191,36,0.45)]">
          <Image src={QUIZ_START_IMAGE} alt="" fill sizes="160px" className="object-cover scale-150" />
        </div>
        <p className="mt-6 text-xl font-serif">{ar ? "نقرأ إجاباتك…" : "Reading your answers…"}</p>
        <p className="mt-2 text-white/60 text-sm">{ar ? "نكشف شخصيتك العطرية الخفية" : "Revealing your hidden scent personality"}</p>
      </div>
    );
  }

  // ---- Result ----
  const shares = familyShares(score);
  const pctOfPeople = stats && stats.total >= MIN_RESULTS_FOR_STATS ? Math.round((stats.mine / stats.total) * 100) : null;
  const couponText = coupon
    ? coupon.type === "percentage"
      ? (ar ? `خصم ${coupon.value}%` : `${coupon.value}% off`)
      : (ar ? `خصم ${coupon.value} د.ك` : `${coupon.value} KWD off`)
    : "";

  return (
    <div className="bg-background">
      {/* The personality card (also what the share image shows) */}
      <section
        className="relative text-white px-4 py-12 overflow-hidden"
        style={{ background: `linear-gradient(160deg, ${persona.gradient[0]}, ${persona.gradient[1]})` }}
      >
        {persona.image && (
          <>
            <Image src={persona.image} alt="" fill priority sizes="100vw" className="object-cover animate-in fade-in duration-1000" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/60 to-black/85" />
          </>
        )}
        <div className="relative max-w-xl mx-auto text-center animate-in fade-in zoom-in-95 duration-700">
          <p className="text-xs uppercase tracking-[0.3em] text-white/70">
            {gift ? (ar ? "شخصيته العطرية الخفية" : "Their hidden scent personality") : (ar ? "شخصيتك العطرية الخفية" : "Your hidden scent personality")}
          </p>
          {persona.image ? <div className="h-6" /> : <div className="text-7xl my-4">{persona.emoji}</div>}
          <h1 className="text-4xl md:text-5xl font-serif">{t(persona.name)}</h1>
          <p className="mt-3 text-amber-200 font-medium">{t(persona.tagline)}</p>
          {persona.side && <p className="mt-2 text-sm text-white/90">{t(persona.side)}</p>}
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {(ar ? persona.traits.ar : persona.traits.en).map((tr) => (
              <span key={tr} className="text-xs rounded-full bg-white/15 border border-white/25 px-3 py-1">{tr}</span>
            ))}
          </div>
          <p className="mt-6 text-white/85 leading-relaxed">{t(persona.description)}</p>
          <p className="mt-4 italic text-white/90">“{t(persona.smellsLike)}”</p>

          {/* Scent DNA: straight from the answers */}
          <div className="mt-8 text-start bg-black/25 rounded-2xl p-4">
            <p className="text-xs uppercase tracking-widest text-white/70 mb-3">{ar ? "الحمض النووي العطري" : "Your scent DNA"}</p>
            {shares.filter((s) => s.pct > 0).map((s) => (
              <div key={s.family} className="mb-2">
                <div className="flex justify-between text-sm"><span>{t(FAMILY_LABEL[s.family])}</span><span>{s.pct}%</span></div>
                <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${s.pct}%`, background: FAMILY_COLOR[s.family] }} />
                </div>
              </div>
            ))}
          </div>

          {pctOfPeople !== null && (
            <p className="mt-4 text-sm text-white/80">
              {ar
                ? `${pctOfPeople <= 20 ? "نادرة! " : ""}${pctOfPeople}% من ${stats!.total.toLocaleString("ar")} شخص أجروا الاختبار ينتمون إلى عائلة ${PERSONALITIES[type].name.ar}`
                : `${pctOfPeople <= 20 ? "Rare! Only " : ""}${pctOfPeople}% of the ${stats!.total.toLocaleString("en")} people who took this quiz are ${PERSONALITIES[type].name.en} types`}
            </p>
          )}

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={shareCard} disabled={sharing} className="rounded-full bg-white text-black px-6 py-3 text-sm font-bold hover:bg-amber-100 disabled:opacity-60">
              {sharing ? "…" : ar ? "📸 شارك بطاقتك في الستوري" : "📸 Share my card to stories"}
            </button>
            <a href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`} target="_blank" rel="noopener noreferrer" onClick={() => trackEvent("quiz_share_whatsapp", { personality: type })} className="rounded-full border border-white/60 px-6 py-3 text-sm font-bold hover:bg-white/10">
              {ar ? "💬 تحدَّ أصدقاءك" : "💬 Challenge a friend"}
            </a>
          </div>
        </div>
      </section>

      {/* Matches */}
      <section className="container mx-auto px-4 py-12 max-w-5xl">
        <h2 className="text-2xl md:text-3xl font-serif text-center mb-2">
          {gift ? (ar ? "العطور التي تليق به" : "Perfumes worthy of them") : (ar ? "عطور تليق بك" : "Perfumes worthy of you")}
        </h2>
        {!gift && <p className="text-center font-serif italic text-lg text-amber-700 mb-2">{t(persona.signature)}</p>}
        <p className="text-center text-sm text-muted-foreground mb-8">
          {ar ? "اخترناها من المتوفر لدينا الآن، حسب ملاحظات كل عطر وإجاباتك." : "Picked from what's in stock today, by each perfume's notes and your answers."}
        </p>
        {matches.length === 0 ? (
          <p className="text-center">
            <Link href={`/${locale}/shop`} className="underline text-ring">{ar ? "تصفح كل العطور" : "Browse all perfumes"}</Link>
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-2">
            {matches.map(({ p, score: sim }, i) => (
              <Link
                key={p.slug}
                href={`/${locale}/product/${p.slug}`}
                onClick={() => trackEvent("quiz_match_click", { personality: type, rank: i + 1, item_id: p.slug })}
                className={`relative grid grid-cols-[96px_1fr] sm:flex sm:flex-col gap-x-3 bg-card border ${i === 0 ? "border-amber-500 ring-2 ring-amber-400 sm:scale-105 shadow-xl" : "border-border"} p-3 hover:shadow-lg transition-shadow`}
              >
                {i === 0 && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap bg-amber-500 text-black text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full">
                    {ar ? "⭐ خُلق لك" : "⭐ Made for you"}
                  </span>
                )}
                <div className="relative aspect-square bg-secondary sm:mb-3 overflow-hidden row-span-5 self-start">
                  <Image src={p.image} alt={p.name} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" />
                </div>
                <span className="text-xs text-muted-foreground uppercase tracking-widest">{p.brand}</span>
                <span className="font-serif text-lg line-clamp-2">{p.name}</span>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 font-semibold">{Math.round(sim * 100)}% {ar ? "تطابق" : "match"}</span>
                  {p.sales >= 300 && <span className="rounded-full bg-secondary px-2 py-0.5">{ar ? "🔥 من الأكثر مبيعاً" : "🔥 Best seller"}</span>}
                  {p.lowStock > 0 && <span className="rounded-full bg-red-100 text-red-700 px-2 py-0.5">{ar ? `بقي ${p.lowStock} فقط` : `Only ${p.lowStock} left`}</span>}
                </div>
                <span className="mt-3 text-center text-sm font-bold bg-foreground text-background py-2 col-start-2">{ar ? "احصل عليه" : "Make it yours"}</span>
              </Link>
            ))}
          </div>
        )}

        {/* Reward (only while the owner has the MYSCENT coupon switched on) */}
        {coupon && (
          <div className="mt-10 max-w-lg mx-auto text-center border-2 border-dashed border-amber-500 bg-amber-50 text-amber-950 rounded-2xl p-6">
            <p className="text-2xl">🎁</p>
            <p className="font-serif text-xl mt-1">{ar ? "لقد فتحت مكافأة!" : "You unlocked a reward!"}</p>
            <p className="mt-1 text-sm">
              {ar ? `${couponText} على طلبك مع الكود` : `${couponText} your order with code`}
              {Number(coupon.min_order_value) > 0 && (ar ? ` (للطلبات فوق ${coupon.min_order_value} د.ك)` : ` (orders over ${coupon.min_order_value} KWD)`)}
            </p>
            <button type="button" onClick={copyCode} className="mt-3 font-mono text-2xl tracking-widest bg-white border border-amber-400 rounded-lg px-6 py-2 hover:bg-amber-100">
              {QUIZ_COUPON}
            </button>
            <p className="mt-2 text-xs">{copied ? (ar ? "✓ تم النسخ، وسيُضاف تلقائياً عند الدفع" : "✓ Copied, and it will be filled in at checkout") : (ar ? "اضغط للنسخ" : "Tap to copy")}</p>
          </div>
        )}

        {/* Risk remover */}
        <p className="mt-8 text-center text-sm text-muted-foreground max-w-lg mx-auto">
          {ar
            ? `🛡️ غير متأكد؟ يمكنك إرجاع أو استبدال العبوات غير المفتوحة خلال ${RETURNS.returnDays} يوماً. الدفع عند الاستلام.`
            : `🛡️ Not sure? Unopened bottles can be returned or exchanged within ${RETURNS.returnDays} days. Pay cash on delivery.`}
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-3 text-sm">
          <a
            href={whatsappLink(ar ? `مرحباً، شخصيتي العطرية هي ${persona.name.ar}. أرسلوا لي ملفي العطري الكامل واقتراحاتكم.` : `Hi! My scent personality is ${persona.name.en}. Please send me my full scent profile and your suggestions.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-green-600 text-white px-5 py-2 font-semibold hover:bg-green-700"
          >
            {ar ? "📲 احصل على ملفك العطري الكامل عبر واتساب" : "📲 Get your full scent profile on WhatsApp"}
          </a>
          <button type="button" onClick={() => setStage("intro")} className="rounded-full border border-border px-5 py-2 hover:bg-secondary">
            {gift ? (ar ? "🔮 الآن اكتشف شخصيتك أنت" : "🔮 Now find your own") : (ar ? "🎁 اكتشف عطر هدية لشخص تحبه" : "🎁 Find a gift for someone you love")}
          </button>
          {!gift && (
            <button type="button" onClick={() => start(audience)} className="rounded-full border border-border px-5 py-2 hover:bg-secondary">
              {ar ? "↺ أعد الاختبار" : "↺ Retake"}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
