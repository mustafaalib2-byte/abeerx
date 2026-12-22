"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ref, get, runTransaction } from "firebase/database";
import { db } from "@/lib/firebaseApp";
import {
  addPoints, answerImage, Audience, bestMatches, emptyVector, forMen, isGift,
  personaFor, personaFromKey, QUIZ_START_IMAGE, QUESTIONS, QUIZ_COUPON, QUIZ_HOOK, QuizPerfume, saveProfile, say, sayList, ScentVector, topFamily,
  type G,
} from "@/lib/scentQuiz";
import { RETURNS, whatsappLink } from "@/lib/business";
import { trackEvent } from "@/lib/analytics";
import { drawShareCard } from "./shareCard";

const NAME_KEY = "abeerx-quiz-name";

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
  const [stage, setStage] = useState<Stage>("intro");
  const [audience, setAudience] = useState<Audience>("men");
  const [step, setStep] = useState(0);
  const [history, setHistory] = useState<ScentVector[]>([]); // score after each answer, for "Back"
  const [picks, setPicks] = useState<number[]>([]); // the answer picked in each question
  // Between questions: the question fades out, the reaction line shows in the centre, the next fades in.
  const [phase, setPhase] = useState<"in" | "out" | "react">("in");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const [friend, setFriend] = useState<ReturnType<typeof personaFromKey>>(null);
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [askName, setAskName] = useState(false); // the "your name on the card" box before sharing
  const [person, setPerson] = useState("");
  const [more, setMore] = useState(false); // result page: the extra text behind "Read more"
  const counted = useRef(false);

  const score = history[history.length - 1] || emptyVector();
  const type = topFamily(score);
  const persona = personaFor(score);
  const gift = isGift(audience);
  // Arabic (and a few English names) speak to a woman in the feminine.
  const female = audience === "women" || audience === "giftHer";
  const t = (l: G) => say(l, ar, female);
  // "Why you're …": what three of their own answers say about them (the last question first).
  const insights = gift ? [] : [6, 0, 2].map((q) => QUESTIONS[q].answers[picks[q]]?.insight).filter((x): x is G => !!x);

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

  // On the result: remember it in this browser, count it (quiz stats for the owner, in
  // Firebase abeerx/quizStats; not shown to customers) and check whether the owner has switched the quiz reward coupon on.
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
    setPicks([]);
    setMore(false);
    setStep(0);
    counted.current = false;
    setStage("questions");
    trackEvent("quiz_start", { audience: a });
  };

  const answer = (i: number) => {
    if (phase !== "in") return;
    const next = addPoints(score, QUESTIONS[step].answers[i].points);
    setHistory((h) => [...h, next]);
    setPicks((p) => [...p, i]);
    const last = step + 1 >= QUESTIONS.length;
    setPhase("out");
    timers.current.push(setTimeout(() => setPhase("react"), 350));
    timers.current.push(setTimeout(() => {
      if (last) setStage("reveal");
      else setStep(step + 1);
      setPhase("in");
    }, 350 + 1500));
  };

  const back = () => {
    if (phase !== "in") return;
    if (step === 0) { setStage("intro"); return; }
    setHistory((h) => h.slice(0, -1));
    setPicks((p) => p.slice(0, -1));
    setStep(step - 1);
  };

  const shareUrl = `https://abeerx.com/${locale}/quiz?from=${persona.key}`;
  const shareText = gift
    ? (ar ? `اكتشفت الشخصية العطرية لشخص عزيز: ${persona.name.ar}` : `I found a scent personality for someone special: ${persona.name.en}`)
    : (ar ? `طلعت شخصيتي العطرية ${t(persona.name)}. ${t(persona.boast)} تظن أنك أندر مني؟` : `I got ${t(persona.name)}. ${t(persona.boast)} Think you're rarer than me?`);

  const openShare = () => {
    try { if (!gift) setPerson(window.localStorage.getItem(NAME_KEY) || ""); } catch { /* ignore */ }
    setAskName(true);
  };

  const shareCard = async (name: string = person) => {
    setAskName(false);
    setSharing(true);
    const who = name.trim().slice(0, 24);
    try { if (who && !gift) window.localStorage.setItem(NAME_KEY, who); } catch { /* ignore */ }
    trackEvent("quiz_share", { personality: type, with_name: who ? 1 : 0 });
    try {
      const blob = await drawShareCard(persona, ar, female, who);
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
        <Image src={QUIZ_START_IMAGE} alt="" fill priority sizes="100vw" className="object-cover scale-110 blur-md opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/85 via-black/65 to-black/90" />
        <div className="relative flex flex-col items-center">
        {friend && (
          <div className="mb-8 max-w-md w-full text-center bg-black/50 border border-white/20 rounded-2xl px-4 py-3 text-sm">
            {ar
              ? <>صديقك حصل على <b>{friend.name.ar}</b>. وأنت؟</>
              : <>Your friend got <b>{friend.name.en}</b>. What are you?</>}
          </div>
        )}
        <h1 className="text-3xl md:text-5xl font-serif text-center max-w-2xl leading-tight">{t(QUIZ_HOOK)}</h1>
        <p className="mt-4 text-white/70 text-center max-w-md">
          {ar
            ? "لا تستطيع شم العطر أونلاين؟ 7 أسئلة سريعة تكشف من أنت حقاً."
            : "Can't smell perfume online? 7 quick questions reveal who you really are."
          }
        </p>
        <p className="mt-2 text-xs uppercase tracking-[0.3em] text-amber-300">{ar ? "60 ثانية · بدون تسجيل" : "60 seconds · no sign-up"}</p>

        <h2 className="mt-10 mb-4 text-lg font-serif">{ar ? "من سنكتشف اليوم؟" : "Who are we discovering today?"}</h2>
        <div className="grid grid-cols-2 gap-4 sm:gap-5 w-full max-w-sm">
          {AUDIENCES.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => start(a.id)}
              className="group relative aspect-square overflow-hidden rounded-[16px] bg-black/50 ring-1 ring-white/15 shadow-lg shadow-black/50 cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:ring-2 hover:ring-amber-300 hover:shadow-amber-500/25 active:scale-95"
            >
              <Image src={a.img} alt="" fill sizes="(max-width: 640px) 50vw, 220px" className="object-cover transition-transform duration-500 group-hover:scale-105" />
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
    return (
      <div className="min-h-[80vh] bg-gradient-to-b from-[#120c05] via-[#2a1a08] to-[#120c05] text-white px-4 py-8 flex flex-col items-center">
        <div className="w-full max-w-lg">
          <div className="flex items-center justify-between text-xs text-white/60 mb-2">
            <button type="button" onClick={back} className="hover:text-white">{ar ? "→ رجوع" : "← Back"}</button>
            <span>{step + 1} / {QUESTIONS.length}</span>
          </div>
          <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-500" style={{ width: `${(step / QUESTIONS.length) * 100}%` }} />
          </div>
          {phase === "react" ? (
            <div className="min-h-[60vh] flex items-center justify-center">
              <p className="text-center font-serif text-3xl md:text-4xl text-amber-200 px-4 animate-in fade-in zoom-in-95 duration-500">{t(q.reaction)}</p>
            </div>
          ) : (
          <div key={`q${step}`} className={`transition-opacity duration-300 ${phase === "out" ? "opacity-0" : "opacity-100 animate-in fade-in slide-in-from-bottom-3 duration-500"}`}>
          <h2 className="mt-8 mb-6 text-2xl md:text-3xl font-serif text-center">{t(gift ? q.qGift : q.q)}</h2>
          <div className={`grid gap-4 sm:gap-5 ${q.answers.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
            {q.answers.map((a, i) => (
              <button
                key={`${step}-${i}`}
                type="button"
                onClick={() => answer(i)}
                className={`group relative overflow-hidden rounded-[16px] bg-gradient-to-br ${a.bg} ring-1 ring-white/15 shadow-lg shadow-black/50 cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:ring-2 hover:ring-amber-300 hover:shadow-amber-500/25 active:scale-95 aspect-square ${wide(i) ? "col-span-2 mx-auto w-[calc(50%-0.5rem)] sm:w-[calc(50%-0.625rem)]" : ""}`}
              >
                <Image src={answerImage(step, i)} alt="" fill sizes="(max-width: 640px) 50vw, 300px" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-2 pt-8 pb-3 text-sm font-semibold text-center">{t(a.label)}</span>
              </button>
            ))}
          </div>
          </div>
          )}
        </div>
      </div>
    );
  }

  if (stage === "reveal") {
    return (
      <div className="relative min-h-[80vh] bg-[#120c05] text-white flex flex-col items-center justify-center px-4 text-center overflow-hidden">
        <Image src={QUIZ_START_IMAGE} alt="" fill sizes="100vw" className="object-cover animate-pulse" />
        <div className="absolute inset-0 bg-black/60" />
        <p className="relative text-2xl md:text-3xl font-serif animate-in fade-in duration-700">{ar ? "نقرأ إجاباتك…" : "Reading your answers…"}</p>
        <p className="relative mt-2 text-amber-200 text-sm">{ar ? "نكشف شخصيتك العطرية الخفية" : "Revealing your hidden scent personality"}</p>
      </div>
    );
  }

  // ---- Result ----
  const couponText = coupon
    ? coupon.type === "percentage"
      ? (ar ? `خصم ${coupon.value}%` : `${coupon.value}% off`)
      : (ar ? `خصم ${coupon.value} د.ك` : `${coupon.value} KWD off`)
    : "";

  return (
    <div className="bg-background">
      {/* Before sharing: ask for the name to print on the certificate */}
      {askName && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 animate-in fade-in duration-200" onClick={() => setAskName(false)}>
          <form
            className="w-full max-w-sm rounded-2xl border border-amber-400/60 bg-[#120c05] p-6 text-center text-white shadow-2xl animate-in zoom-in-95 duration-300"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => { e.preventDefault(); shareCard(); }}
          >
            <p className="font-serif text-2xl text-amber-200">
              {gift ? (ar ? "اسم من ستهديه؟" : "Whose name goes on the card?") : (ar ? "اسمك على الشهادة" : "Your name on the certificate")}
            </p>
            <p className="mt-1 text-sm text-white/60">
              {gift ? (ar ? "سيظهر اسمه على البطاقة" : "It will be printed on the card") : (ar ? "ليعرف الجميع أنها شخصيتك أنت" : "So everyone knows it's you")}
            </p>
            <input
              autoFocus
              value={person}
              onChange={(e) => setPerson(e.target.value)}
              maxLength={24}
              placeholder={ar ? "اكتب الاسم" : "Type a name"}
              className="mt-5 w-full rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-center text-lg outline-none focus:border-amber-300"
            />
            <button type="submit" className="mt-4 w-full rounded-full bg-amber-400 py-3 font-bold text-black hover:bg-amber-300">
              {ar ? "اصنع بطاقتي" : "Create my card"}
            </button>
            <button type="button" onClick={() => shareCard("")} className="mt-3 text-xs text-white/50 hover:text-white">
              {ar ? "شارك بدون اسم" : "Share without a name"}
            </button>
          </form>
        </div>
      )}
      {/* The personality card (also what the share image shows) */}
      <section
        className="relative text-white px-4 py-12 overflow-hidden"
        style={{ background: `linear-gradient(160deg, ${persona.gradient[0]}, ${persona.gradient[1]})` }}
      >
        {persona.image && (
          <>
            <Image src={persona.image} alt="" fill priority sizes="100vw" className="object-cover scale-110 blur-xl opacity-70 animate-in fade-in duration-1000" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/65 to-black/85" />
          </>
        )}
        <div className="relative max-w-xl mx-auto text-center animate-in fade-in zoom-in-95 duration-700">
          <p className="text-xs uppercase tracking-[0.3em] text-white/70">
            {gift ? (ar ? "شخصيته العطرية الخفية" : "Their hidden scent personality") : (ar ? "شخصيتك العطرية الخفية" : "Your hidden scent personality")}
          </p>
          {persona.image && (
            <div className="relative mx-auto mt-6 aspect-[2/3] w-52 md:w-60 overflow-hidden rounded-[20px] ring-2 ring-amber-300/70 shadow-2xl shadow-black/70">
              <Image src={persona.image} alt="" fill priority sizes="240px" className="object-cover" />
            </div>
          )}
          {/* Only three parts up front: name, the brag line, the story. The rest is behind "Read more". */}
          <h1 className="mt-6 text-4xl md:text-5xl font-serif">{t(persona.name)}</h1>
          <p className="mt-3 font-serif text-xl md:text-2xl text-amber-200">{t(persona.boast)}</p>
          <p className="mt-5 text-white/90 text-lg leading-relaxed">{t(persona.story)}</p>

          {more ? (
            <div className="animate-in fade-in slide-in-from-top-2 duration-500">
              <p className="mt-6 text-amber-200 font-medium">{t(persona.tagline)}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {sayList(persona.traits, ar, female).map((tr) => (
                  <span key={tr} className="text-xs rounded-full bg-white/15 border border-white/25 px-3 py-1">{tr}</span>
                ))}
              </div>
              {/* Their own answers, read back to them: this is what makes it feel personal */}
              {insights.length > 0 && (
                <div className="mt-6 text-start bg-black/40 border border-amber-300/30 rounded-[16px] p-5">
                  <p className="text-xs uppercase tracking-[0.25em] text-amber-300 mb-3">
                    {ar ? (female ? `لماذا أنتِ ${t(persona.name)}` : `لماذا أنت ${t(persona.name)}`) : `Why you're ${t(persona.name)}`}
                  </p>
                  <ul className="space-y-3">
                    {insights.map((x, i) => (
                      <li key={i} className="flex gap-3 text-sm text-white/90 leading-relaxed">
                        <span className="text-amber-300">✦</span>
                        <span>{t(x)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="mt-6 italic text-white/90">“{t(persona.smellsLike)}”</p>
            </div>
          ) : (
            <button type="button" onClick={() => setMore(true)} className="mt-4 text-sm font-semibold text-amber-300 underline underline-offset-4 hover:text-amber-200">
              {ar ? "اقرأ المزيد" : "Read more"}
            </button>
          )}

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={openShare} disabled={sharing} className="rounded-full bg-white text-black px-6 py-3 text-sm font-bold hover:bg-amber-100 disabled:opacity-60">
              {sharing ? "…" : ar ? "شارك بطاقتك في الستوري" : "Share my card to stories"}
            </button>
            <a href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`} target="_blank" rel="noopener noreferrer" onClick={() => trackEvent("quiz_share_whatsapp", { personality: type })} className="rounded-full border border-white/60 px-6 py-3 text-sm font-bold hover:bg-white/10">
              {ar ? "تحدَّ أصدقاءك" : "Challenge a friend"}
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
          <>
            {/* The perfect match first, on its own, dressed up: no confusion about which one is "theirs" */}
            {(() => {
              const { p, score: sim } = matches[0];
              return (
                <Link
                  href={`/${locale}/product/${p.slug}`}
                  onClick={() => trackEvent("quiz_match_click", { personality: type, rank: 1, item_id: p.slug })}
                  className="group relative mx-auto block max-w-3xl overflow-hidden rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-[#120c05] via-[#2a1a08] to-[#120c05] p-5 sm:p-8 text-white shadow-[0_0_40px_rgba(251,191,36,0.35)] animate-in fade-in zoom-in-95 duration-700"
                >
                  <p className="text-center text-xs font-bold uppercase tracking-[0.35em] text-amber-300">
                    {gift ? (ar ? "عطره المثالي" : "Their perfect match") : (ar ? (female ? "عطركِ المثالي" : "عطرك المثالي") : "Your perfect match")}
                  </p>
                  <p className="mt-1 mb-5 text-center font-serif text-sm italic text-white/70">
                    {ar ? `اخترناه خصيصاً لشخصية ${t(persona.name)}` : `Chosen only for ${t(persona.name)}`}
                  </p>
                  <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                    <div className="relative mx-auto aspect-square w-full max-w-xs overflow-hidden rounded-xl bg-white ring-2 ring-amber-300/70">
                      <Image src={p.image} alt={p.name} fill sizes="(max-width: 640px) 80vw, 320px" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                    </div>
                    <div className="text-center sm:text-start">
                      <span className="text-xs uppercase tracking-widest text-amber-200/80">{p.brand}</span>
                      <h3 className="mt-1 font-serif text-2xl md:text-3xl leading-snug">{p.name}</h3>
                      <p className="mt-3 font-serif text-4xl text-amber-300">{Math.round(sim * 100)}% <span className="text-base text-amber-200/80">{ar ? "تطابق مع شخصيتك" : "match with you"}</span></p>
                      <div className="mt-3 flex flex-wrap justify-center sm:justify-start gap-2 text-xs">
                        {p.sales >= 300 && <span className="rounded-full border border-amber-300/50 px-3 py-1">{ar ? "من الأكثر مبيعاً" : "Best seller"}</span>}
                        {p.lowStock > 0 && <span className="rounded-full bg-red-600/90 px-3 py-1 font-semibold">{ar ? `بقي ${p.lowStock} فقط` : `Only ${p.lowStock} left`}</span>}
                      </div>
                      <span className="mt-5 inline-block w-full sm:w-auto rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 px-10 py-3 text-center font-bold text-black group-hover:from-amber-400">
                        {ar ? "اجعله لك" : "Make it yours"}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })()}

            {matches.length > 1 && (
              <>
                <h3 className="mt-12 mb-5 text-center font-serif text-xl text-muted-foreground">
                  {ar ? "وإن أردت خياراً آخر" : "If you'd like another option"}
                </h3>
                <div className="mx-auto grid max-w-3xl grid-cols-2 gap-4">
                  {matches.slice(1).map(({ p, score: sim }, i) => (
                    <Link
                      key={p.slug}
                      href={`/${locale}/product/${p.slug}`}
                      onClick={() => trackEvent("quiz_match_click", { personality: type, rank: i + 2, item_id: p.slug })}
                      className="flex flex-col border border-border bg-card p-3 hover:shadow-lg transition-shadow"
                    >
                      <div className="relative mb-3 aspect-square w-full overflow-hidden bg-secondary">
                        <Image src={p.image} alt={p.name} fill sizes="(max-width: 640px) 50vw, 360px" className="object-cover" />
                      </div>
                      <span className="text-[11px] uppercase tracking-widest text-muted-foreground">{p.brand}</span>
                      <span className="font-serif text-base line-clamp-2">{p.name}</span>
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">{Math.round(sim * 100)}% {ar ? "تطابق" : "match"}</span>
                        {p.lowStock > 0 && <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-700">{ar ? `بقي ${p.lowStock} فقط` : `Only ${p.lowStock} left`}</span>}
                      </div>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {/* Reward (only while the owner has the MYSCENT coupon switched on) */}
        {coupon && (
          <div className="mt-10 max-w-lg mx-auto text-center border-2 border-dashed border-amber-500 bg-amber-50 text-amber-950 rounded-2xl p-6">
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
            ? `غير متأكد؟ يمكنك إرجاع أو استبدال العبوات غير المفتوحة خلال ${RETURNS.returnDays} يوماً. الدفع عند الاستلام.`
            : `Not sure? Unopened bottles can be returned or exchanged within ${RETURNS.returnDays} days. Pay cash on delivery.`}
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-3 text-sm">
          <a
            href={whatsappLink(ar ? `مرحباً، شخصيتي العطرية هي ${t(persona.name)}. أرسلوا لي ملفي العطري الكامل واقتراحاتكم.` : `Hi! My scent personality is ${t(persona.name)}. Please send me my full scent profile and your suggestions.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-green-600 text-white px-5 py-2 font-semibold hover:bg-green-700"
          >
            {ar ? "احصل على ملفك العطري الكامل عبر واتساب" : "Get your full scent profile on WhatsApp"}
          </a>
          <button type="button" onClick={() => setStage("intro")} className="rounded-full border border-border px-5 py-2 hover:bg-secondary">
            {gift ? (ar ? "الآن اكتشف شخصيتك أنت" : "Now find your own") : (ar ? "اكتشف عطر هدية لشخص تحبه" : "Find a gift for someone you love")}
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
