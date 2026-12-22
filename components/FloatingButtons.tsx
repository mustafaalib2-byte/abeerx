"use client";

// Two buttons that float on every shop page (owner, 21 Dec 2026):
// - top right: "Personality test / Find your perfume" in a gold-edged pill with a round picture
//   that slowly cycles through the quiz's personality artwork (owner picked this look, 22 Dec 2026;
//   the earlier text-only pill looked cheap). Hidden on the quiz and checkout pages.
// - bottom left: WhatsApp help (+965 6566 0089), above the phone's bottom bar
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { trackEvent } from "@/lib/analytics";

const HELP_WHATSAPP = "96565660089";

type Face = { name: string; image: string };

export function FloatingButtons({ locale, faces }: { locale: string; faces: Face[] }) {
  const ar = locale === "ar";
  const path = usePathname() || "";
  const onQuiz = path.includes("/quiz");
  const onCheckout = path.includes("/checkout");
  const helpText = ar ? "مرحباً، أحتاج مساعدة في اختيار عطر" : "Hi! I need help choosing a perfume";

  return (
    <>
      {!onQuiz && !onCheckout && faces.length > 0 && <QuizPill locale={locale} faces={faces} />}

      <a
        href={`https://wa.me/${HELP_WHATSAPP}?text=${encodeURIComponent(helpText)}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackEvent("whatsapp_float_click", {})}
        className="fixed left-4 bottom-24 md:bottom-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg hover:scale-110 transition-transform"
        aria-label={ar ? "مساعدة عبر واتساب" : "Help on WhatsApp"}
      >
        {/* WhatsApp's own logo (simple-icons) */}
        <svg viewBox="0 0 24 24" className="h-8 w-8" fill="currentColor" aria-hidden="true">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
        </svg>
      </a>
    </>
  );
}


function QuizPill({ locale, faces }: { locale: string; faces: Face[] }) {
  const ar = locale === "ar";
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % faces.length), 3000);
    return () => clearInterval(t);
  }, [faces.length]);

  return (
    <Link
      href={`/${locale}/quiz`}
      onClick={() => trackEvent("quiz_float_click", {})}
      dir={ar ? "rtl" : "ltr"}
      aria-label={ar ? "اختبار الشخصية: اكتشف عطرك" : "Personality test: find your perfume"}
      className="group fixed right-3 top-[106px] md:top-[142px] z-40 flex items-center gap-2.5 md:gap-3 rounded-full border-2 border-amber-400 bg-[#120c05] py-1 ps-1 pe-4 md:pe-5 text-white shadow-[0_6px_20px_rgba(0,0,0,0.35),0_0_20px_rgba(251,191,36,0.45)] transition-transform duration-300 hover:-translate-y-0.5 hover:scale-[1.03] animate-in fade-in slide-in-from-right-4 duration-700"
    >
      <span className="relative h-10 w-10 md:h-12 md:w-12 shrink-0 overflow-hidden rounded-full ring-1 ring-amber-300/70">
        {[i, (i + 1) % faces.length].map((n) => (
          <Image
            key={n}
            src={faces[n].image}
            alt=""
            fill
            sizes="48px"
            className={`object-cover ${n === i ? "animate-in fade-in duration-1000" : "opacity-0"}`}
          />
        ))}
      </span>
      <span className="flex flex-col leading-tight text-start">
        <span className="font-serif text-[13px] md:text-[15px] text-white">{ar ? "اختبار الشخصية" : "Personality test"}</span>
        <span className="text-[11px] md:text-[12px] font-bold text-amber-300">
          {ar ? "اكتشف عطرك" : "Find your perfume"} <span className="inline-block transition-transform group-hover:translate-x-0.5 rtl:rotate-180">→</span>
        </span>
      </span>
    </Link>
  );
}
