// "Hidden scent personality" quiz (abeerx.com/quiz). Shared by the quiz page, the home page
// teaser and the product page badge. No server-only code here: the client imports it too.
//
// How it works: every answer adds points to five scent families. The family with the most
// points picks the personality. Perfumes get the same five-number profile from their own data
// (scent family, main accord, notes, name), and the matches are the in-stock perfumes whose
// profile is closest to the person's answers. The match % shown is that real closeness.
import type { Product } from "@/types/product";
import { PROFILES, type G, type Profile } from "./scentProfiles";

export type { G } from "./scentProfiles";

export const FAMILIES = ["oud", "fresh", "floral", "sweet", "woody"] as const;
export type Family = (typeof FAMILIES)[number];
export type ScentVector = Record<Family, number>;

type L = G;

/** The words for the reader: Arabic or English, in the woman's form when there is one. */
export function say(l: G, ar: boolean, female = false): string {
  return ar ? (female && l.arF) || l.ar : (female && l.enF) || l.en;
}

export function sayList(l: Profile["traits"], ar: boolean, female = false): string[] {
  return ar ? (female && l.arF) || l.ar : l.en;
}

export const FAMILY_LABEL: Record<Family, L> = {
  oud: { en: "Oud & Amber", ar: "عود وعنبر" },
  fresh: { en: "Fresh & Citrus", ar: "منعش وحمضي" },
  floral: { en: "Floral", ar: "زهري" },
  sweet: { en: "Sweet & Gourmand", ar: "حلو" },
  woody: { en: "Woody & Musky", ar: "خشبي ومسك" },
};

export const FAMILY_COLOR: Record<Family, string> = {
  oud: "#b8860b",
  fresh: "#2a9dc4",
  floral: "#d9708f",
  sweet: "#c47a3a",
  woody: "#6b7a4b",
};

/** A personality: its words (lib/scentProfiles.ts) plus the main family's look. */
export type Personality = Profile & {
  id: Family;
  emoji: string;
  gradient: [string, string];
  /** Artwork (public/images/quiz), shown behind the result and on the share card. */
  image?: string;
};

const LOOK: Record<Family, { emoji: string; gradient: [string, string]; image: string }> = {
  oud: { emoji: "👑", gradient: ["#1a1206", "#5c3d0e"], image: "/images/quiz/oud.jpg" },
  fresh: { emoji: "🌊", gradient: ["#06222e", "#1d6f8c"], image: "/images/quiz/fresh.jpg" },
  floral: { emoji: "🌹", gradient: ["#2b0d18", "#8c3553"], image: "/images/quiz/floral.jpg" },
  sweet: { emoji: "✨", gradient: ["#2a1407", "#9a5a22"], image: "/images/quiz/sweet.jpg" },
  woody: { emoji: "🌲", gradient: ["#0f150c", "#3e4d2c"], image: "/images/quiz/woody.jpg" },
};

export const PERSONALITIES = Object.fromEntries(
  FAMILIES.map((f) => [f, { ...PROFILES[f], ...LOOK[f], id: f }]),
) as Record<Family, Personality>;

/** A personality as shown to the person: the main family's look with its blend's own words. */
export type ResultPersona = Personality & { key: string; base: Family };

/**
 * The second family counts when it got at least a quarter of the main family's points; then
 * the blend "main-second" is used if PROFILES has it (any new entry there is picked up).
 */
export function personaFor(v: ScentVector): ResultPersona {
  const base = topFamily(v);
  const second = FAMILIES.filter((f) => f !== base).reduce((b, f) => (v[f] > v[b] ? f : b), FAMILIES.find((f) => f !== base)!);
  const blendKey = `${base}-${second}`;
  const key = v[second] > 0 && v[second] * 4 >= v[base] && PROFILES[blendKey] ? blendKey : base;
  const look = PERSONALITIES[base];
  const profile = PROFILES[key];
  return { ...look, ...profile, image: profile.image ?? look.image, key, base };
}

/** The personality behind a shared link (?from=oud or ?from=oud-sweet). */
export function personaFromKey(key: string): ResultPersona | null {
  const [a, b] = key.split("-") as [Family, Family | undefined];
  if (!FAMILIES.includes(a)) return null;
  const v = emptyVector();
  v[a] = 4;
  if (b && FAMILIES.includes(b) && b !== a) v[b] = 2;
  return personaFor(v);
}

/** insight: what the pick says about the person, quoted back on the result ("Why you're …"). */
export type Answer = { emoji: string; label: L; points: Partial<ScentVector>; bg: string; insight: L };
export type Question = { q: L; qGift: L; answers: Answer[]; reaction: L };

/** Who the quiz is for. Gift mode asks about "them" instead of "you". */
export type Audience = "men" | "women" | "giftHim" | "giftHer";
export const isGift = (a: Audience) => a === "giftHim" || a === "giftHer";
export const forMen = (a: Audience) => a === "men" || a === "giftHim";

export const QUESTIONS: Question[] = [
  {
    q: { en: "Your perfect evening?", ar: "سهرتك المثالية؟" },
    qGift: { en: "Their perfect evening?", ar: "سهرته المثالية؟" },
    reaction: { en: "Ooh, a person of taste 👀", ar: "واضح إنك صاحب ذوق 👀" },
    answers: [
      { emoji: "🔥", label: { en: "Desert bonfire under the stars", ar: "نار في البر تحت النجوم" }, points: { oud: 3, woody: 1 }, bg: "from-amber-900 to-orange-700", insight: { en: "You'd pick a desert fire under the stars over any fancy restaurant. You want nights that feel legendary.", ar: "اخترت نار البر تحت النجوم على أي مطعم فاخر. أنت تريد ليالي أسطورية.", arF: "اخترتِ نار البر تحت النجوم على أي مطعم فاخر. أنتِ تريدين ليالي أسطورية." } },
      { emoji: "🌃", label: { en: "Rooftop lounge, city lights", ar: "سطح مطل على أضواء المدينة" }, points: { sweet: 2, oud: 1 }, bg: "from-indigo-900 to-purple-700", insight: { en: "You chose the rooftop above the city lights: you like to see everything, and to be seen.", ar: "اخترت السطح فوق أضواء المدينة: تحب أن ترى كل شيء، وأن تُرى.", arF: "اخترتِ السطح فوق أضواء المدينة: تحبين أن تري كل شيء، وأن تُرَي." } },
      { emoji: "🏖️", label: { en: "Beach walk in Khiran", ar: "مشي على شاطئ الخيران" }, points: { fresh: 3 }, bg: "from-sky-700 to-cyan-500", insight: { en: "A walk on the beach in Khiran says you don't need noise to feel alive. Your peace is your luxury.", ar: "مشية على شاطئ الخيران تقول إنك لا تحتاج للضجيج لتشعر بالحياة. راحتك هي رفاهيتك.", arF: "مشية على شاطئ الخيران تقول إنكِ لا تحتاجين للضجيج لتشعري بالحياة. راحتكِ هي رفاهيتكِ." } },
      { emoji: "🕯️", label: { en: "Garden dinner, candles & flowers", ar: "عشاء في حديقة مع شموع وورود" }, points: { floral: 3 }, bg: "from-rose-800 to-pink-500", insight: { en: "Candles and flowers: you notice the details others miss, and you create moments people never forget.", ar: "شموع وورود: تلاحظ التفاصيل التي يفوّتها الآخرون، وتصنع لحظات لا تُنسى.", arF: "شموع وورود: تلاحظين التفاصيل التي يفوّتها الآخرون، وتصنعين لحظات لا تُنسى." } },
    ],
  },
  {
    q: { en: "Pick a colour, don't think too much", ar: "اختر لوناً، بدون تفكير" },
    qGift: { en: "Which colour feels most like them?", ar: "أي لون يشبهه أكثر؟" },
    reaction: { en: "Only confident people pick that 😏", ar: "هذا اختيار الواثقين فقط 😏" },
    answers: [
      { emoji: "🖤", label: { en: "Black & gold", ar: "أسود وذهبي" }, points: { oud: 3 }, bg: "from-neutral-900 to-yellow-700", insight: { en: "Black and gold, without a second thought. You have expensive taste, and you never apologise for it.", ar: "أسود وذهبي بدون تردد. ذوقك غالٍ، ولا تعتذر عنه أبداً.", arF: "أسود وذهبي بدون تردد. ذوقكِ غالٍ، ولا تعتذرين عنه أبداً." } },
      { emoji: "💙", label: { en: "Ocean blue", ar: "أزرق البحر" }, points: { fresh: 3 }, bg: "from-blue-700 to-sky-400", insight: { en: "Ocean blue: your mind is clear, and people breathe easier around you.", ar: "أزرق البحر: ذهنك صافٍ، والناس يرتاحون بقربك.", arF: "أزرق البحر: ذهنكِ صافٍ، والناس يرتاحون بقربكِ." } },
      { emoji: "🩷", label: { en: "Blush pink", ar: "وردي ناعم" }, points: { floral: 3 }, bg: "from-pink-400 to-rose-300", insight: { en: "Blush pink takes confidence. You're soft, but nobody ever mistakes it for weak.", ar: "الوردي يحتاج إلى ثقة. أنت ناعم، لكن لا أحد يظن ذلك ضعفاً.", arF: "الوردي يحتاج إلى ثقة. أنتِ ناعمة، لكن لا أحد يظن ذلك ضعفاً." } },
      { emoji: "🤎", label: { en: "Caramel", ar: "كراميل" }, points: { sweet: 3 }, bg: "from-amber-700 to-yellow-500", insight: { en: "Caramel: warm, rich and hard to walk away from. Just like you.", ar: "كراميل: دافئ وغني ويصعب الابتعاد عنه. تماماً مثلك.", arF: "كراميل: دافئ وغني ويصعب الابتعاد عنه. تماماً مثلكِ." } },
      { emoji: "💚", label: { en: "Olive green", ar: "أخضر زيتوني" }, points: { woody: 3 }, bg: "from-green-900 to-lime-700", insight: { en: "Olive green: grounded and real. You don't chase trends, you outlast them.", ar: "أخضر زيتوني: ثابت وحقيقي. لا تلحق الموضة، بل تبقى بعدها.", arF: "أخضر زيتوني: ثابتة وحقيقية. لا تلحقين الموضة، بل تبقين بعدها." } },
    ],
  },
  {
    q: { en: "Your friends call you…", ar: "أصدقاؤك يسمونك…" },
    qGift: { en: "Their friends call them…", ar: "أصدقاؤه يسمونه…" },
    reaction: { en: "We could tell. You stand out ✨", ar: "واضح إنك مختلف عن الباقين ✨" },
    answers: [
      { emoji: "🦁", label: { en: "The leader", ar: "القائد" }, points: { oud: 2, woody: 1 }, bg: "from-yellow-800 to-amber-600", insight: { en: "Your friends call you the leader, and they're right: when you decide, people follow.", ar: "أصدقاؤك يسمونك القائد، وهم محقون: عندما تقرر، يتبعك الناس.", arF: "صديقاتكِ يسمينكِ القائدة، وهنّ محقات: عندما تقررين، يتبعكِ الناس." } },
      { emoji: "🎉", label: { en: "The life of the party", ar: "روح السهرة" }, points: { sweet: 2, fresh: 1 }, bg: "from-fuchsia-700 to-orange-500", insight: { en: "You're the life of the party. The night only really starts when you arrive.", ar: "أنت روح السهرة. السهرة لا تبدأ فعلاً إلا عندما تصل.", arF: "أنتِ روح السهرة. السهرة لا تبدأ فعلاً إلا عندما تصلين." } },
      { emoji: "🧘", label: { en: "The calm one", ar: "الهادئ" }, points: { woody: 2, floral: 1 }, bg: "from-emerald-800 to-teal-600", insight: { en: "The calm one: when things get loud, everyone turns to you.", ar: "الهادئ: عندما تشتد الأمور، يلتفت الجميع إليك.", arF: "الهادئة: عندما تشتد الأمور، يلتفت الجميع إليكِ." } },
      { emoji: "💭", label: { en: "The dreamer", ar: "الحالم" }, points: { floral: 2, sweet: 1 }, bg: "from-violet-700 to-pink-400", insight: { en: "The dreamer: you see beauty where others see nothing, and then you make it real.", ar: "الحالم: ترى الجمال حيث لا يرى الآخرون شيئاً، ثم تجعله حقيقة.", arF: "الحالمة: ترين الجمال حيث لا يرى الآخرون شيئاً، ثم تجعلينه حقيقة." } },
      { emoji: "🧭", label: { en: "The adventurer", ar: "المغامر" }, points: { fresh: 2, woody: 1 }, bg: "from-cyan-800 to-emerald-500", insight: { en: "The adventurer: you'd rather have a story to tell than a routine to follow.", ar: "المغامر: تفضّل قصة تُروى على روتين ممل.", arF: "المغامرة: تفضّلين قصة تُروى على روتين ممل." } },
    ],
  },
  {
    q: { en: "When do you feel most like yourself?", ar: "متى تكون على طبيعتك أكثر؟" },
    qGift: { en: "When are they most themselves?", ar: "متى يكون على طبيعته أكثر؟" },
    reaction: { en: "Halfway… your rare side is showing 🧪", ar: "وصلنا للنصف… جانبك النادر بدأ يظهر 🧪" },
    answers: [
      { emoji: "🌅", label: { en: "Sunrise", ar: "وقت الشروق" }, points: { fresh: 2, floral: 1 }, bg: "from-orange-400 to-yellow-300", insight: { en: "You come alive at sunrise while the world is still asleep. That's how you stay ahead.", ar: "تبدأ يومك مع الشروق بينما العالم نائم. هكذا تبقى في المقدمة.", arF: "تبدئين يومكِ مع الشروق بينما العالم نائم. هكذا تبقين في المقدمة." } },
      { emoji: "🌇", label: { en: "Golden hour", ar: "وقت الغروب" }, points: { woody: 2, floral: 1 }, bg: "from-orange-700 to-rose-500", insight: { en: "Golden hour is your time: warm light, slow moments, the best version of you.", ar: "الغروب وقتك: ضوء دافئ ولحظات هادئة وأجمل نسخة منك.", arF: "الغروب وقتكِ: ضوء دافئ ولحظات هادئة وأجمل نسخة منكِ." } },
      { emoji: "🌙", label: { en: "After midnight", ar: "بعد منتصف الليل" }, points: { oud: 2, sweet: 1 }, bg: "from-slate-900 to-indigo-800", insight: { en: "After midnight is when you're truly yourself. Your best stories happen while others sleep.", ar: "بعد منتصف الليل تكون على طبيعتك. أجمل قصصك تحدث بينما ينام الآخرون.", arF: "بعد منتصف الليل تكونين على طبيعتكِ. أجمل قصصكِ تحدث بينما ينام الآخرون." } },
    ],
  },
  {
    q: { en: "Pick a treat", ar: "اختر ضيافتك" },
    qGift: { en: "Their favourite treat?", ar: "ضيافته المفضلة؟" },
    reaction: { en: "A classy choice 😋", ar: "اختيار راقٍ 😋" },
    answers: [
      { emoji: "☕", label: { en: "Arabic coffee & dates", ar: "قهوة عربية وتمر" }, points: { oud: 2, woody: 1 }, bg: "from-yellow-900 to-amber-700", insight: { en: "Arabic coffee and dates: you respect tradition, and it shows in everything you do.", ar: "قهوة عربية وتمر: تحترم الأصول، ويظهر ذلك في كل ما تفعله.", arF: "قهوة عربية وتمر: تحترمين الأصول، ويظهر ذلك في كل ما تفعلينه." } },
      { emoji: "🍋", label: { en: "Lemon mint", ar: "ليمون بالنعناع" }, points: { fresh: 3 }, bg: "from-lime-600 to-yellow-400", insight: { en: "Lemon mint: crisp, honest, no fuss. You say what you mean.", ar: "ليمون بالنعناع: منعش وصادق وبلا تعقيد. تقول ما تعنيه.", arF: "ليمون بالنعناع: منعش وصادق وبلا تعقيد. تقولين ما تعنينه." } },
      { emoji: "🍮", label: { en: "Kunafa or salted caramel", ar: "كنافة أو كراميل مملح" }, points: { sweet: 3 }, bg: "from-amber-600 to-orange-400", insight: { en: "Kunafa or salted caramel: you never deny yourself the good things, and you shouldn't.", ar: "كنافة أو كراميل مملح: لا تحرم نفسك من الأشياء الجميلة، وهذا حقك.", arF: "كنافة أو كراميل مملح: لا تحرمين نفسكِ من الأشياء الجميلة، وهذا حقكِ." } },
      { emoji: "🌸", label: { en: "Rose milk", ar: "حليب بماء الورد" }, points: { floral: 3 }, bg: "from-pink-500 to-rose-300", insight: { en: "Rose milk: gentle, a little nostalgic, and full of heart. People feel at home with you.", ar: "حليب بماء الورد: لطيف وفيه حنين وقلب كبير. الناس يشعرون معك بالأمان.", arF: "حليب بماء الورد: لطيف وفيه حنين وقلب كبير. الناس يشعرون معكِ بالأمان." } },
    ],
  },
  {
    q: { en: "Your dream escape?", ar: "رحلة أحلامك؟" },
    qGift: { en: "Their dream escape?", ar: "رحلة أحلامه؟" },
    reaction: { en: "Big dreams suit you ✈️", ar: "الأحلام الكبيرة تليق بك ✈️" },
    answers: [
      { emoji: "🗼", label: { en: "Paris", ar: "باريس" }, points: { floral: 2, sweet: 1 }, bg: "from-rose-700 to-violet-500", insight: { en: "Paris: you were made for beautiful things, slow mornings and first class everything.", ar: "باريس: خُلقت للأشياء الجميلة والصباحات الهادئة والدرجة الأولى في كل شيء.", arF: "باريس: خُلقتِ للأشياء الجميلة والصباحات الهادئة والدرجة الأولى في كل شيء." } },
      { emoji: "🏝️", label: { en: "Maldives", ar: "المالديف" }, points: { fresh: 3 }, bg: "from-teal-600 to-cyan-300", insight: { en: "The Maldives: for you, luxury means freedom, sun and nobody asking where you are.", ar: "المالديف: الرفاهية عندك هي الحرية والشمس ولا أحد يسأل أين أنت.", arF: "المالديف: الرفاهية عندكِ هي الحرية والشمس ولا أحد يسأل أين أنتِ." } },
      { emoji: "🕌", label: { en: "An old souq in Marrakech", ar: "سوق قديم في مراكش" }, points: { oud: 2, sweet: 1 }, bg: "from-red-900 to-amber-600", insight: { en: "An old souq in Marrakech: you love things with history, mystery and soul.", ar: "سوق قديم في مراكش: تحب الأشياء التي فيها تاريخ وغموض وروح.", arF: "سوق قديم في مراكش: تحبين الأشياء التي فيها تاريخ وغموض وروح." } },
      { emoji: "🏔️", label: { en: "Cabin in the Swiss mountains", ar: "كوخ في جبال سويسرا" }, points: { woody: 3 }, bg: "from-stone-800 to-emerald-700", insight: { en: "A cabin in the Swiss mountains: you don't need a crowd. Quiet is the real luxury, and you know it.", ar: "كوخ في جبال سويسرا: لا تحتاج للزحام. الهدوء هو الرفاهية الحقيقية، وأنت تعرف ذلك.", arF: "كوخ في جبال سويسرا: لا تحتاجين للزحام. الهدوء هو الرفاهية الحقيقية، وأنتِ تعرفين ذلك." } },
    ],
  },
  {
    q: { en: "When you walk in, people should feel…", ar: "عندما تدخل، يجب أن يشعر الناس بـ…" },
    qGift: { en: "When they walk in, people should feel…", ar: "عندما يدخل، يجب أن يشعر الناس بـ…" },
    reaction: { en: "Revealing your hidden scent personality… 🔮", ar: "نكشف شخصيتك العطرية الخفية… 🔮" },
    answers: [
      { emoji: "👑", label: { en: "Respect", ar: "الاحترام" }, points: { oud: 3 }, bg: "from-yellow-900 to-yellow-600", insight: { en: "When you walk in, you want respect. Not attention, respect. That's what sets you apart.", ar: "عندما تدخل، تريد الاحترام. ليس الانتباه، بل الاحترام. وهذا ما يميزك.", arF: "عندما تدخلين، تريدين الاحترام. ليس الانتباه، بل الاحترام. وهذا ما يميزكِ." } },
      { emoji: "⚡", label: { en: "Energy", ar: "الطاقة" }, points: { fresh: 3 }, bg: "from-sky-600 to-lime-400", insight: { en: "You want the room to feel your energy. You don't just enter a place, you wake it up.", ar: "تريد أن يشعر المكان بطاقتك. أنت لا تدخل المكان فقط، بل توقظه.", arF: "تريدين أن يشعر المكان بطاقتكِ. أنتِ لا تدخلين المكان فقط، بل توقظينه." } },
      { emoji: "💫", label: { en: "Admiration", ar: "الإعجاب" }, points: { floral: 3 }, bg: "from-pink-600 to-fuchsia-400", insight: { en: "You want admiration, and honestly, you've earned it.", ar: "تريد الإعجاب، وبصراحة أنت تستحقه.", arF: "تريدين الإعجاب، وبصراحة أنتِ تستحقينه." } },
      { emoji: "😍", label: { en: "Attraction", ar: "الانجذاب" }, points: { sweet: 3 }, bg: "from-red-700 to-orange-500", insight: { en: "You want people drawn to you without knowing why. That's real power.", ar: "تريد أن ينجذب الناس إليك دون أن يعرفوا السبب. هذه هي القوة الحقيقية.", arF: "تريدين أن ينجذب الناس إليكِ دون أن يعرفوا السبب. هذه هي القوة الحقيقية." } },
      { emoji: "🤝", label: { en: "Trust", ar: "الثقة" }, points: { woody: 3 }, bg: "from-green-900 to-stone-600", insight: { en: "You want trust. People tell you things they tell no one else.", ar: "تريد الثقة. الناس يخبرونك بأشياء لا يخبرون بها أحداً غيرك.", arF: "تريدين الثقة. الناس يخبرونكِ بأشياء لا يخبرون بها أحداً غيركِ." } },
    ],
  },
];

/**
 * Picture for an answer: public/images/quiz/tiles/NN.jpg, numbered through all answers in
 * question order (cut from the owner's ChatGPT icon sheet, /mnt/project-files/scent-quiz/art).
 * Answers 30-33 are the start screen's "who is it for" buttons.
 */
export function answerImage(question: number, answer: number): string {
  let n = answer;
  for (let i = 0; i < question; i++) n += QUESTIONS[i].answers.length;
  return `/images/quiz/tiles/${String(n).padStart(2, "0")}.jpg`;
}

export const emptyVector = (): ScentVector => ({ oud: 0, fresh: 0, floral: 0, sweet: 0, woody: 0 });

export function addPoints(v: ScentVector, p: Partial<ScentVector>): ScentVector {
  const out = { ...v };
  for (const f of FAMILIES) out[f] += p[f] || 0;
  return out;
}

/** The personality is the family with the most points (ties go to the first in FAMILIES). */
export function topFamily(v: ScentVector): Family {
  return FAMILIES.reduce((best, f) => (v[f] > v[best] ? f : best), FAMILIES[0]);
}

/** Share of each family in the answers, rounded to whole percents that add up to 100. */
export function familyShares(v: ScentVector): { family: Family; pct: number }[] {
  const total = FAMILIES.reduce((s, f) => s + v[f], 0) || 1;
  const raw = FAMILIES.map((f) => ({ family: f, exact: (v[f] / total) * 100 }));
  const rows = raw.map((r) => ({ family: r.family, pct: Math.floor(r.exact), rest: r.exact - Math.floor(r.exact) }));
  let left = 100 - rows.reduce((s, r) => s + r.pct, 0);
  for (const r of [...rows].sort((a, b) => b.rest - a.rest)) {
    if (left <= 0) break;
    r.pct += 1;
    left -= 1;
  }
  return rows.map(({ family, pct }) => ({ family, pct })).sort((a, b) => b.pct - a.pct);
}

// --- Perfume side --------------------------------------------------------------------------

// Words in a perfume's family / accord / notes / name, and the family they point to.
const KEYWORDS: [RegExp, Partial<ScentVector>][] = [
  [/\boud|agar|\baoud/i, { oud: 3 }],
  [/amber|ambre|oriental|incense|frankincense|olibanum|resin|labdanum|benzoin|myrrh|saffron|leather|smoky|smoke|tobacco/i, { oud: 2 }],
  [/warm spicy|spicy|cinnamon|clove|cardamom|pepper/i, { oud: 1, woody: 1 }],
  [/citrus|lemon|bergamot|orange|grapefruit|mandarin|lime|neroli|yuzu/i, { fresh: 2 }],
  [/aquatic|marine|sea|ozonic|fresh|green|mint|aromatic|lavender|fougere|fougère|ginger|tea/i, { fresh: 2 }],
  [/floral|rose|jasmine|tuberose|iris|violet|peony|lily|orchid|magnolia|gardenia|ylang|freesia|lotus|orange blossom/i, { floral: 2 }],
  [/vanilla|gourmand|caramel|praline|tonka|honey|chocolate|coffee|sweet|sugar|candy|almond|cherry|fruity|berr|peach|apple|pear|pineapple|coconut/i, { sweet: 2 }],
  [/woody|wood|cedar|sandal|vetiver|patchouli|musk|moss|chypre|guaiac|cashmere|birch/i, { woody: 2 }],
];

export function productVector(p: Pick<Product, "fragranceFamily" | "mainAccord" | "topNotes" | "heartNotes" | "baseNotes" | "name">): ScentVector {
  const v = emptyVector();
  // The family and accord describe the whole perfume, so they count double; each note list once;
  // the name only for words like "Oud" or "Vanilla" that really say what it smells like.
  const parts: [string | undefined, number][] = [
    [p.fragranceFamily, 2],
    [p.mainAccord, 2],
    [p.topNotes, 1],
    [p.heartNotes, 1],
    [p.baseNotes, 1],
    [p.name, 1],
  ];
  for (const [text, weight] of parts) {
    if (!text) continue;
    for (const piece of text.split(/[,/&+]|\band\b/i)) {
      for (const [re, pts] of KEYWORDS) {
        if (re.test(piece)) for (const f of FAMILIES) v[f] += (pts[f] || 0) * weight;
      }
    }
  }
  return v;
}

/** Cosine similarity of two scent profiles, 0..1. */
export function similarity(a: ScentVector, b: ScentVector): number {
  let dot = 0, na = 0, nb = 0;
  for (const f of FAMILIES) {
    dot += a[f] * b[f];
    na += a[f] * a[f];
    nb += b[f] * b[f];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/** A perfume as the quiz needs it: small, and with no price (prices are shown on its page). */
export type QuizPerfume = {
  slug: string;
  name: string;
  brand: string;
  image: string;
  gender: Product["gender"];
  v: ScentVector;
  sales: number; // POS best-seller score, 0..1000
  lowStock: number; // real units left when 1..3, else 0
};

const LOW_STOCK = 3;

/** In-stock perfumes with a photo and real scent data, made small for the quiz page. */
export function quizPerfumes(products: Product[]): QuizPerfume[] {
  const out: QuizPerfume[] = [];
  for (const p of products) {
    if (!p.images?.[0] || (!p.isAvailable && !(p.totalStock > 0))) continue;
    const v = productVector(p);
    if (FAMILIES.every((f) => v[f] === 0)) continue; // no scent data: can't honestly match it
    const stock = Number(p.totalStock) || 0;
    out.push({
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      image: p.images[0],
      gender: p.gender,
      v,
      sales: p.salesScore || 0,
      lowStock: stock > 0 && stock <= LOW_STOCK ? stock : 0,
    });
  }
  return out;
}

const fitsGender = (g: Product["gender"], men: boolean | null) =>
  men === null ? true : g === "Unisex" || g === "Gift" || (men ? g === "Men" : g === "Women");

/**
 * The best perfumes for a scent profile: closest profile first, best sellers breaking near-ties.
 * The same function picks the quiz result's matches and the home page "Picked for you" row.
 */
export function bestMatches(perfumes: QuizPerfume[], target: ScentVector, men: boolean | null, count: number, perBrand = 1) {
  const ranked = perfumes
    .filter((p) => fitsGender(p.gender, men))
    .map((p) => ({ p, score: similarity(target, p.v) }))
    .sort((a, b) => b.score + b.p.sales / 20000 - (a.score + a.p.sales / 20000));
  // A real choice: no more than `perBrand` perfumes from one house, unless there's nothing else.
  const out: typeof ranked = [];
  const perHouse = new Map<string, number>();
  for (const r of ranked) {
    if (out.length >= count) break;
    const n = perHouse.get(r.p.brand) || 0;
    if (n >= perBrand) continue;
    perHouse.set(r.p.brand, n + 1);
    out.push(r);
  }
  for (const r of ranked) {
    if (out.length >= count) break;
    if (!out.includes(r)) out.push(r);
  }
  // Best seller status only breaks near-ties when choosing; show the closest match first.
  return out.sort((a, b) => b.score - a.score);
}

/** The typical answer profile of each personality, used before we know someone's own answers. */
export const PERSONA_VECTOR: Record<Family, ScentVector> = {
  oud: { oud: 6, fresh: 0, floral: 0, sweet: 1, woody: 2 },
  fresh: { oud: 0, fresh: 6, floral: 1, sweet: 0, woody: 2 },
  floral: { oud: 0, fresh: 1, floral: 6, sweet: 2, woody: 1 },
  sweet: { oud: 2, fresh: 0, floral: 1, sweet: 6, woody: 0 },
  woody: { oud: 1, fresh: 1, floral: 1, sweet: 0, woody: 6 },
};

/**
 * Small list sent to the browser: for each personality and each gender choice, the closest
 * perfumes. The quiz then re-ranks these against the person's own answers.
 */
export function quizCandidates(products: Product[], perType = 10): QuizPerfume[] {
  const all = quizPerfumes(products);
  const picked = new Map<string, QuizPerfume>();
  for (const f of FAMILIES) {
    for (const men of [true, false]) {
      for (const { p } of bestMatches(all, PERSONA_VECTOR[f], men, perType, 3)) picked.set(p.slug, p);
    }
  }
  return [...picked.values()];
}

// --- Saved result (this browser only) ------------------------------------------------------

export const PROFILE_KEY = "abeerx-scent-profile";
export type SavedProfile = { type: Family; v: ScentVector; audience: Audience; at: number };

export function readProfile(): SavedProfile | null {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(PROFILE_KEY) : null;
    if (!raw) return null;
    const p = JSON.parse(raw) as SavedProfile;
    return p && FAMILIES.includes(p.type) ? p : null;
  } catch {
    return null;
  }
}

export function saveProfile(p: SavedProfile) {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
  } catch {
    /* private mode: the result just isn't remembered */
  }
}

/** Artwork behind the quiz's start screen. */
export const QUIZ_START_IMAGE = "/images/quiz/start.jpg";

/** The hook used on the buttons that open the quiz (owner's wording, 21 Dec 2026). */
export const QUIZ_HOOK: L = {
  en: "Let's find your hidden scent personality",
  ar: "لنكتشف شخصيتك العطرية الخفية",
};

/** The quiz reward: a coupon the owner makes in the website Coupons tab with this exact code. */
export const QUIZ_COUPON = "MYSCENT";

/** Real quiz numbers are only shown once this many people have finished it. */
export const MIN_RESULTS_FOR_STATS = 50;

/**
 * Name + picture of every personality, for the floating "Which one are you?" card
 * (components/FloatingButtons.tsx). Main families first, then the blends.
 */
export function quizFaces(locale: string): { name: string; image: string }[] {
  return Object.entries(PROFILES).map(([key, p]) => ({
    name: locale === "ar" ? p.name.ar : p.name.en,
    image: p.image ?? LOOK[key.split("-")[0] as Family].image,
  }));
}
