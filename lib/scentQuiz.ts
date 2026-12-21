// "Hidden scent personality" quiz (abeerx.com/quiz). Shared by the quiz page, the home page
// teaser and the product page badge. No server-only code here: the client imports it too.
//
// How it works: every answer adds points to five scent families. The family with the most
// points picks the personality. Perfumes get the same five-number profile from their own data
// (scent family, main accord, notes, name), and the matches are the in-stock perfumes whose
// profile is closest to the person's answers. The match % shown is that real closeness.
import type { Product } from "@/types/product";

export const FAMILIES = ["oud", "fresh", "floral", "sweet", "woody"] as const;
export type Family = (typeof FAMILIES)[number];
export type ScentVector = Record<Family, number>;

type L = { en: string; ar: string };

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

export type Personality = {
  id: Family;
  emoji: string;
  name: L;
  tagline: L;
  description: L;
  smellsLike: L;
  /** The brag line on the result and the share card: something people are proud to post. */
  boast: L;
  /** The push to buy, above the matches: their status deserves the right perfume. */
  signature: L;
  traits: { en: string[]; ar: string[] };
  gradient: [string, string];
  /** Artwork (public/images/quiz), shown behind the result and on the share card. */
  image?: string;
};

export const PERSONALITIES: Record<Family, Personality> = {
  oud: {
    id: "oud",
    emoji: "👑",
    name: { en: "The Royal Oud", ar: "العود الملكي" },
    tagline: { en: "Bold. Magnetic. Unforgettable.", ar: "جريء. جذّاب. لا يُنسى." },
    description: {
      en: "You were born to be noticed. People feel your presence before you speak, and they remember you long after you leave. Few people have this kind of aura, and you know it. Your scent has to match your status: rich, deep and impossible to ignore. Anything ordinary would be beneath you.",
      ar: "لقد خُلقت لتُلاحَظ. يشعر الناس بحضورك قبل أن تتكلم، ويتذكرونك بعد رحيلك بوقت طويل. قلة من الناس يملكون هذه الهيبة، وأنت تعرف ذلك. عطرك يجب أن يليق بمكانتك: فاخر وعميق ولا يمكن تجاهله. أي شيء عادي لا يليق بك.",
    },
    boast: { en: "Certified: the room changes when I walk in.", ar: "مُعتمَد: المكان يتغيّر عندما أدخل." },
    signature: { en: "A Royal Oud never wears an ordinary scent.", ar: "العود الملكي لا يضع عطراً عادياً." },
    smellsLike: {
      en: "Like warm sand after sunset, smoky wood and a trail of amber.",
      ar: "مثل رمال دافئة بعد الغروب، وخشب مدخّن، وأثر من العنبر.",
    },
    traits: { en: ["Confident", "Mysterious", "Generous"], ar: ["واثق", "غامض", "كريم"] },
    gradient: ["#1a1206", "#5c3d0e"],
    image: "/images/quiz/oud.jpg",
  },
  fresh: {
    id: "fresh",
    emoji: "🌊",
    name: { en: "The Free Spirit", ar: "الروح الحرّة" },
    tagline: { en: "Bright. Easy. Always on the move.", ar: "مشرق. بسيط. دائماً في حركة." },
    description: {
      en: "You're the one everyone wants to be around. Effortlessly attractive and full of life, you make people feel lucky just to be near you. They copy your style, but they can never copy your energy. Your scent should turn heads the moment you walk past: clean, bright and confident.",
      ar: "أنت الشخص الذي يريد الجميع أن يكون بقربه. جذاب بلا مجهود ومليء بالحياة، تجعل من حولك يشعرون بأنهم محظوظون. يقلدون أسلوبك لكنهم لا يستطيعون تقليد طاقتك. عطرك يجب أن يلفت الأنظار لحظة مرورك: نظيف ومشرق وواثق.",
    },
    boast: { en: "Certified: everyone's favourite person to be around.", ar: "مُعتمَد: الشخص الذي يتمنى الجميع أن يكون بقربه." },
    signature: { en: "A Free Spirit deserves a scent as unforgettable as their energy.", ar: "الروح الحرة تستحق عطراً لا يُنسى مثل طاقتها." },
    smellsLike: {
      en: "Like a sea breeze in Khiran, cut lemons and cool mint.",
      ar: "مثل نسمة البحر في الخيران، وليمون طازج، ونعناع بارد.",
    },
    traits: { en: ["Spontaneous", "Optimistic", "Adventurous"], ar: ["عفوي", "متفائل", "مغامر"] },
    gradient: ["#06222e", "#1d6f8c"],
    image: "/images/quiz/fresh.jpg",
  },
  floral: {
    id: "floral",
    emoji: "🌹",
    name: { en: "The Romantic", ar: "الرومانسي" },
    tagline: { en: "Graceful. Dreamy. Quietly stunning.", ar: "راقٍ. حالم. ساحر بهدوء." },
    description: {
      en: "You have a rare kind of elegance that can't be bought or taught. People admire you quietly, and many secretly wish they had your grace. You make every moment feel special. Your scent should be as refined as you are: the kind of beauty people never forget.",
      ar: "تملك أناقة نادرة لا تُشترى ولا تُتعلَّم. يُعجب بك الناس بصمت، وكثيرون يتمنون سراً لو كان لديهم رقيّك. تجعل كل لحظة مميزة. عطرك يجب أن يكون راقياً مثلك: جمال لا يُنسى.",
    },
    boast: { en: "Certified: elegance that can't be copied.", ar: "مُعتمَد: أناقة لا يمكن تقليدها." },
    signature: { en: "The Romantic deserves nothing less than unforgettable.", ar: "الرومانسي لا يستحق أقل من عطر لا يُنسى." },
    smellsLike: {
      en: "Like fresh roses at a candlelit dinner and a hint of soft musk.",
      ar: "مثل ورود طازجة في عشاء على ضوء الشموع، ولمسة مسك ناعم.",
    },
    traits: { en: ["Elegant", "Caring", "Creative"], ar: ["أنيق", "حنون", "مبدع"] },
    gradient: ["#2b0d18", "#8c3553"],
    image: "/images/quiz/floral.jpg",
  },
  sweet: {
    id: "sweet",
    emoji: "✨",
    name: { en: "The Charmer", ar: "الساحر" },
    tagline: { en: "Playful. Warm. Hard to resist.", ar: "مرح. دافئ. لا يُقاوَم." },
    description: {
      en: "You have the kind of magnetic charm that pulls everyone in. People want your attention, and when you leave the room they feel the difference. It isn't luck, it's you. Your scent should be just as irresistible: warm, addictive and the reason they lean in closer.",
      ar: "تملك سحراً مغناطيسياً يجذب الجميع. الناس يريدون اهتمامك، وعندما تغادر يشعرون بالفرق. هذا ليس حظاً، هذا أنت. عطرك يجب أن يكون مثلك لا يُقاوَم: دافئ وآسر ويجعلهم يقتربون أكثر.",
    },
    boast: { en: "Certified: impossible to forget.", ar: "مُعتمَد: من المستحيل نسياني." },
    signature: { en: "Charm like yours deserves a scent people can't resist.", ar: "سحر مثل سحرك يستحق عطراً لا يُقاوَم." },
    smellsLike: {
      en: "Like warm vanilla, caramel and a little spice on a winter night.",
      ar: "مثل الفانيليا الدافئة والكراميل ولمسة بهارات في ليلة شتاء.",
    },
    traits: { en: ["Fun", "Magnetic", "Warm-hearted"], ar: ["مرح", "جذّاب", "طيب القلب"] },
    gradient: ["#2a1407", "#9a5a22"],
    image: "/images/quiz/sweet.jpg",
  },
  woody: {
    id: "woody",
    emoji: "🌲",
    name: { en: "The Quiet Leader", ar: "القائد الهادئ" },
    tagline: { en: "Calm. Grounded. Effortlessly classy.", ar: "هادئ. ثابت. أنيق بلا مجهود." },
    description: {
      en: "You are the definition of class. Calm, confident and respected, you never need to raise your voice to be the most important person in the room. People trust you instantly and look up to you. Your scent should whisper power: smooth, refined and expensive.",
      ar: "أنت تعريف الرقي. هادئ وواثق ومحترم، لا تحتاج أن ترفع صوتك لتكون أهم شخص في المكان. الناس يثقون بك فوراً وينظرون إليك بإعجاب. عطرك يجب أن يهمس بالقوة: ناعم وراقٍ وفاخر.",
    },
    boast: { en: "Certified: class that never needs to shout.", ar: "مُعتمَد: رقيّ لا يحتاج أن يرفع صوته." },
    signature: { en: "True class is noticed up close. Choose the scent that proves it.", ar: "الرقي الحقيقي يُلاحَظ عن قرب. اختر العطر الذي يثبت ذلك." },
    smellsLike: {
      en: "Like cedar wood, clean musk and a quiet cup of coffee.",
      ar: "مثل خشب الأرز، والمسك النظيف، وفنجان قهوة هادئ.",
    },
    traits: { en: ["Calm", "Trusted", "Refined"], ar: ["هادئ", "موثوق", "راقٍ"] },
    gradient: ["#0f150c", "#3e4d2c"],
    image: "/images/quiz/woody.jpg",
  },
};

// --- Blends: the main family plus the second one ------------------------------------------
// 5 main personalities x 4 "sides" = 20 personalities. The picture, colours and main story
// come from the main family; the name, the "side" line and one extra trait from the blend.

type Blend = { name: L; side: L; trait: L };

export const BLENDS: Record<Family, Partial<Record<Family, Blend>>> = {
  oud: {
    sweet: { name: { en: "The Night Sultan", ar: "سلطان الليل" }, side: { en: "Royal oud with a sweet, seductive side: powerful, but impossible not to like.", ar: "عود ملكي بجانب حلو وجذاب: قوي، لكن لا يمكن إلا أن تحبه." }, trait: { en: "Seductive", ar: "آسر" } },
    fresh: { name: { en: "The Desert Wind", ar: "ريح الصحراء" }, side: { en: "Royal oud with a fresh side: bold presence, light on your feet.", ar: "عود ملكي بجانب منعش: حضور قوي وروح خفيفة." }, trait: { en: "Free", ar: "حر" } },
    floral: { name: { en: "The Golden Rose", ar: "الوردة الذهبية" }, side: { en: "Royal oud with a romantic side: strong outside, soft heart inside.", ar: "عود ملكي بجانب رومانسي: قوي من الخارج وقلب ناعم من الداخل." }, trait: { en: "Passionate", ar: "شغوف" } },
    woody: { name: { en: "The Majlis King", ar: "ملك المجلس" }, side: { en: "Royal oud with a calm, wise side: the one everyone listens to.", ar: "عود ملكي بجانب هادئ وحكيم: الشخص الذي يستمع إليه الجميع." }, trait: { en: "Wise", ar: "حكيم" } },
  },
  fresh: {
    oud: { name: { en: "The Bold Explorer", ar: "المستكشف الجريء" }, side: { en: "Free spirit with a bold oud side: easy-going by day, unforgettable by night.", ar: "روح حرة بجانب عود جريء: بسيط في النهار ولا يُنسى في الليل." }, trait: { en: "Daring", ar: "جريء" } },
    sweet: { name: { en: "The Sunshine", ar: "شمس الصباح" }, side: { en: "Free spirit with a sweet side: you make every day a little brighter.", ar: "روح حرة بجانب حلو: تجعل كل يوم أجمل قليلاً." }, trait: { en: "Cheerful", ar: "مبهج" } },
    floral: { name: { en: "The Spring Breeze", ar: "نسمة الربيع" }, side: { en: "Free spirit with a romantic side: light, fresh and quietly charming.", ar: "روح حرة بجانب رومانسي: خفيف ومنعش وساحر بهدوء." }, trait: { en: "Gentle", ar: "لطيف" } },
    woody: { name: { en: "The Mountain Air", ar: "هواء الجبل" }, side: { en: "Free spirit with a grounded side: adventurous, but always steady.", ar: "روح حرة بجانب ثابت: مغامر لكن متزن دائماً." }, trait: { en: "Steady", ar: "متزن" } },
  },
  floral: {
    oud: { name: { en: "The Velvet Queen", ar: "ملكة المخمل" }, side: { en: "Romantic with a royal oud side: graceful, but you own the room.", ar: "رومانسي بجانب عود ملكي: راقٍ لكنك تملك المكان." }, trait: { en: "Regal", ar: "ملكي" } },
    fresh: { name: { en: "The Garden Dreamer", ar: "حالم الحديقة" }, side: { en: "Romantic with a fresh side: like flowers after the rain.", ar: "رومانسي بجانب منعش: مثل الورود بعد المطر." }, trait: { en: "Pure", ar: "نقي" } },
    sweet: { name: { en: "The Sweetheart", ar: "الحبيب" }, side: { en: "Romantic with a sweet side: warm, loving and loved by everyone.", ar: "رومانسي بجانب حلو: دافئ ومحب ومحبوب من الجميع." }, trait: { en: "Loving", ar: "محب" } },
    woody: { name: { en: "The Poet", ar: "الشاعر" }, side: { en: "Romantic with a calm side: deep feelings, said softly.", ar: "رومانسي بجانب هادئ: مشاعر عميقة تُقال بهدوء." }, trait: { en: "Thoughtful", ar: "عميق" } },
  },
  sweet: {
    oud: { name: { en: "The Midnight Charmer", ar: "ساحر منتصف الليل" }, side: { en: "Charmer with a bold oud side: sweet at first, then unforgettable.", ar: "ساحر بجانب عود جريء: حلو في البداية ثم لا يُنسى." }, trait: { en: "Intense", ar: "قوي الحضور" } },
    fresh: { name: { en: "The Party Starter", ar: "مُشعل السهرة" }, side: { en: "Charmer with a fresh side: energy that pulls everyone in.", ar: "ساحر بجانب منعش: طاقة تجذب الجميع." }, trait: { en: "Energetic", ar: "نشيط" } },
    floral: { name: { en: "The Candy Rose", ar: "وردة السكر" }, side: { en: "Charmer with a romantic side: playful, pretty and very hard to forget.", ar: "ساحر بجانب رومانسي: مرح وجميل ومن الصعب نسيانه." }, trait: { en: "Playful", ar: "مرح" } },
    woody: { name: { en: "The Cozy Soul", ar: "الروح الدافئة" }, side: { en: "Charmer with a calm side: like a warm hug on a winter night.", ar: "ساحر بجانب هادئ: مثل حضن دافئ في ليلة شتاء." }, trait: { en: "Comforting", ar: "مريح" } },
  },
  woody: {
    oud: { name: { en: "The Silent Power", ar: "القوة الصامتة" }, side: { en: "Quiet leader with a royal oud side: few words, huge presence.", ar: "قائد هادئ بجانب عود ملكي: كلمات قليلة وحضور كبير." }, trait: { en: "Powerful", ar: "قوي" } },
    fresh: { name: { en: "The Gentleman", ar: "النبيل" }, side: { en: "Quiet leader with a fresh side: clean, sharp and always put together.", ar: "قائد هادئ بجانب منعش: نظيف وأنيق ومرتب دائماً." }, trait: { en: "Sharp", ar: "أنيق" } },
    floral: { name: { en: "The Old Soul", ar: "الروح العتيقة" }, side: { en: "Quiet leader with a romantic side: calm, kind and quietly elegant.", ar: "قائد هادئ بجانب رومانسي: هادئ وطيب وأنيق بصمت." }, trait: { en: "Kind", ar: "طيب" } },
    sweet: { name: { en: "The Warm Heart", ar: "القلب الدافئ" }, side: { en: "Quiet leader with a sweet side: strong, but everyone feels at home with you.", ar: "قائد هادئ بجانب حلو: قوي لكن الجميع يشعر معك بالراحة." }, trait: { en: "Warm", ar: "دافئ" } },
  },
};

/** A personality as shown to the person: the main family, named by its blend when there is one. */
export type ResultPersona = Personality & { key: string; base: Family; side?: L };

/** The second family counts when it got at least a quarter of the main family's points. */
export function personaFor(v: ScentVector): ResultPersona {
  const base = topFamily(v);
  const second = FAMILIES.filter((f) => f !== base).reduce((b, f) => (v[f] > v[b] ? f : b), FAMILIES.find((f) => f !== base)!);
  const blend = v[second] > 0 && v[second] * 4 >= v[base] ? BLENDS[base][second] : undefined;
  const p = PERSONALITIES[base];
  if (!blend) return { ...p, key: base, base };
  return {
    ...p,
    key: `${base}-${second}`,
    base,
    name: blend.name,
    side: blend.side,
    traits: { en: [...p.traits.en.slice(0, 2), blend.trait.en], ar: [...p.traits.ar.slice(0, 2), blend.trait.ar] },
  };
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

export type Answer = { emoji: string; label: L; points: Partial<ScentVector>; bg: string };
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
      { emoji: "🔥", label: { en: "Desert bonfire under the stars", ar: "نار في البر تحت النجوم" }, points: { oud: 3, woody: 1 }, bg: "from-amber-900 to-orange-700" },
      { emoji: "🌃", label: { en: "Rooftop lounge, city lights", ar: "سطح مطل على أضواء المدينة" }, points: { sweet: 2, oud: 1 }, bg: "from-indigo-900 to-purple-700" },
      { emoji: "🏖️", label: { en: "Beach walk in Khiran", ar: "مشي على شاطئ الخيران" }, points: { fresh: 3 }, bg: "from-sky-700 to-cyan-500" },
      { emoji: "🕯️", label: { en: "Garden dinner, candles & flowers", ar: "عشاء في حديقة مع شموع وورود" }, points: { floral: 3 }, bg: "from-rose-800 to-pink-500" },
    ],
  },
  {
    q: { en: "Pick a colour, don't think too much", ar: "اختر لوناً، بدون تفكير" },
    qGift: { en: "Which colour feels most like them?", ar: "أي لون يشبهه أكثر؟" },
    reaction: { en: "Only confident people pick that 😏", ar: "هذا اختيار الواثقين فقط 😏" },
    answers: [
      { emoji: "🖤", label: { en: "Black & gold", ar: "أسود وذهبي" }, points: { oud: 3 }, bg: "from-neutral-900 to-yellow-700" },
      { emoji: "💙", label: { en: "Ocean blue", ar: "أزرق البحر" }, points: { fresh: 3 }, bg: "from-blue-700 to-sky-400" },
      { emoji: "🩷", label: { en: "Blush pink", ar: "وردي ناعم" }, points: { floral: 3 }, bg: "from-pink-400 to-rose-300" },
      { emoji: "🤎", label: { en: "Caramel", ar: "كراميل" }, points: { sweet: 3 }, bg: "from-amber-700 to-yellow-500" },
      { emoji: "💚", label: { en: "Olive green", ar: "أخضر زيتوني" }, points: { woody: 3 }, bg: "from-green-900 to-lime-700" },
    ],
  },
  {
    q: { en: "Your friends call you…", ar: "أصدقاؤك يسمونك…" },
    qGift: { en: "Their friends call them…", ar: "أصدقاؤه يسمونه…" },
    reaction: { en: "We could tell. You stand out ✨", ar: "واضح إنك مختلف عن الباقين ✨" },
    answers: [
      { emoji: "🦁", label: { en: "The leader", ar: "القائد" }, points: { oud: 2, woody: 1 }, bg: "from-yellow-800 to-amber-600" },
      { emoji: "🎉", label: { en: "The life of the party", ar: "روح السهرة" }, points: { sweet: 2, fresh: 1 }, bg: "from-fuchsia-700 to-orange-500" },
      { emoji: "🧘", label: { en: "The calm one", ar: "الهادئ" }, points: { woody: 2, floral: 1 }, bg: "from-emerald-800 to-teal-600" },
      { emoji: "💭", label: { en: "The dreamer", ar: "الحالم" }, points: { floral: 2, sweet: 1 }, bg: "from-violet-700 to-pink-400" },
      { emoji: "🧭", label: { en: "The adventurer", ar: "المغامر" }, points: { fresh: 2, woody: 1 }, bg: "from-cyan-800 to-emerald-500" },
    ],
  },
  {
    q: { en: "When do you feel most like yourself?", ar: "متى تكون على طبيعتك أكثر؟" },
    qGift: { en: "When are they most themselves?", ar: "متى يكون على طبيعته أكثر؟" },
    reaction: { en: "Halfway… your rare side is showing 🧪", ar: "وصلنا للنصف… جانبك النادر بدأ يظهر 🧪" },
    answers: [
      { emoji: "🌅", label: { en: "Sunrise", ar: "وقت الشروق" }, points: { fresh: 2, floral: 1 }, bg: "from-orange-400 to-yellow-300" },
      { emoji: "🌇", label: { en: "Golden hour", ar: "وقت الغروب" }, points: { woody: 2, floral: 1 }, bg: "from-orange-700 to-rose-500" },
      { emoji: "🌙", label: { en: "After midnight", ar: "بعد منتصف الليل" }, points: { oud: 2, sweet: 1 }, bg: "from-slate-900 to-indigo-800" },
    ],
  },
  {
    q: { en: "Pick a treat", ar: "اختر ضيافتك" },
    qGift: { en: "Their favourite treat?", ar: "ضيافته المفضلة؟" },
    reaction: { en: "A classy choice 😋", ar: "اختيار راقٍ 😋" },
    answers: [
      { emoji: "☕", label: { en: "Arabic coffee & dates", ar: "قهوة عربية وتمر" }, points: { oud: 2, woody: 1 }, bg: "from-yellow-900 to-amber-700" },
      { emoji: "🍋", label: { en: "Lemon mint", ar: "ليمون بالنعناع" }, points: { fresh: 3 }, bg: "from-lime-600 to-yellow-400" },
      { emoji: "🍮", label: { en: "Kunafa or salted caramel", ar: "كنافة أو كراميل مملح" }, points: { sweet: 3 }, bg: "from-amber-600 to-orange-400" },
      { emoji: "🌸", label: { en: "Rose milk", ar: "حليب بماء الورد" }, points: { floral: 3 }, bg: "from-pink-500 to-rose-300" },
    ],
  },
  {
    q: { en: "Your dream escape?", ar: "رحلة أحلامك؟" },
    qGift: { en: "Their dream escape?", ar: "رحلة أحلامه؟" },
    reaction: { en: "Big dreams suit you ✈️", ar: "الأحلام الكبيرة تليق بك ✈️" },
    answers: [
      { emoji: "🗼", label: { en: "Paris", ar: "باريس" }, points: { floral: 2, sweet: 1 }, bg: "from-rose-700 to-violet-500" },
      { emoji: "🏝️", label: { en: "Maldives", ar: "المالديف" }, points: { fresh: 3 }, bg: "from-teal-600 to-cyan-300" },
      { emoji: "🕌", label: { en: "An old souq in Marrakech", ar: "سوق قديم في مراكش" }, points: { oud: 2, sweet: 1 }, bg: "from-red-900 to-amber-600" },
      { emoji: "🏔️", label: { en: "Cabin in the Swiss mountains", ar: "كوخ في جبال سويسرا" }, points: { woody: 3 }, bg: "from-stone-800 to-emerald-700" },
    ],
  },
  {
    q: { en: "When you walk in, people should feel…", ar: "عندما تدخل، يجب أن يشعر الناس بـ…" },
    qGift: { en: "When they walk in, people should feel…", ar: "عندما يدخل، يجب أن يشعر الناس بـ…" },
    reaction: { en: "Revealing your hidden scent personality… 🔮", ar: "نكشف شخصيتك العطرية الخفية… 🔮" },
    answers: [
      { emoji: "👑", label: { en: "Respect", ar: "الاحترام" }, points: { oud: 3 }, bg: "from-yellow-900 to-yellow-600" },
      { emoji: "⚡", label: { en: "Energy", ar: "الطاقة" }, points: { fresh: 3 }, bg: "from-sky-600 to-lime-400" },
      { emoji: "💫", label: { en: "Admiration", ar: "الإعجاب" }, points: { floral: 3 }, bg: "from-pink-600 to-fuchsia-400" },
      { emoji: "😍", label: { en: "Attraction", ar: "الانجذاب" }, points: { sweet: 3 }, bg: "from-red-700 to-orange-500" },
      { emoji: "🤝", label: { en: "Trust", ar: "الثقة" }, points: { woody: 3 }, bg: "from-green-900 to-stone-600" },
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
