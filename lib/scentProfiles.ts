// The words of every scent personality in the quiz (abeerx.com/quiz): 5 main ones (one scent
// family) and 20 blends (main family + a strong second side, key "main-second").
//
// Tone (owner, 21 Dec 2026): flatter the person's status, make it feel personal and rare, push
// them to claim "their" perfume, and give them something they're proud to post. No numbers.
// Arabic speaks to a man in the masculine (ar) and to a woman in the feminine (arF); English
// can also differ (enF), e.g. Sultan / Sultana. To add a personality, add an entry here (and its
// picture in public/images/quiz/types/<key>.jpg); personaFor() in lib/scentQuiz.ts picks it.

/** Text in English and Arabic; arF/enF are the versions for a woman when they differ. */
export type G = { en: string; ar: string; enF?: string; arF?: string };

export type Profile = {
  name: G;
  tagline: G;
  /** The personal story: the long statement on the result and on the share card. */
  story: G;
  /** The brag line: "Certified: …" */
  boast: G;
  /** The push to buy, above the matches. */
  signature: G;
  smellsLike: G;
  traits: { en: string[]; ar: string[]; arF?: string[] };
  /** Picture of its own; without one the main family's picture is used. */
  image?: string;
};


export const PROFILES: Record<string, Profile> = {
  // ---------------------------------------------------------------- main personalities
  oud: {
    name: { en: "The Royal Oud", ar: "العود الملكي" },
    tagline: { en: "Bold. Magnetic. Unforgettable.", ar: "جريء. جذّاب. لا يُنسى.", arF: "جريئة. جذّابة. لا تُنسى." },
    story: {
      en: "You were born to be noticed. People feel your presence before you speak, and they still talk about you after you leave. Few people carry this kind of aura, and deep down you know it. Anything ordinary is simply beneath you.",
      ar: "لقد خُلقت لتُلاحَظ. يشعر الناس بحضورك قبل أن تتكلم، ويتحدثون عنك بعد رحيلك. قلة من الناس يملكون هذه الهيبة، وأنت تعرف ذلك في داخلك. أي شيء عادي لا يليق بك.",
      arF: "لقد خُلقتِ لتُلاحَظي. يشعر الناس بحضورك قبل أن تتكلمي، ويتحدثون عنكِ بعد رحيلك. قلة من الناس يملكون هذه الهيبة، وأنتِ تعرفين ذلك في داخلك. أي شيء عادي لا يليق بكِ.",
    },
    boast: { en: "Certified: the room changes when I walk in.", ar: "مُعتمَد: المكان يتغيّر عندما أدخل.", arF: "مُعتمَدة: المكان يتغيّر عندما أدخل." },
    signature: { en: "A Royal Oud never wears an ordinary scent.", ar: "العود الملكي لا يضع عطراً عادياً." },
    smellsLike: { en: "Warm sand after sunset, smoky wood and a trail of amber.", ar: "رمال دافئة بعد الغروب، وخشب مدخّن، وأثر من العنبر." },
    traits: { en: ["Confident", "Mysterious", "Generous"], ar: ["واثق", "غامض", "كريم"], arF: ["واثقة", "غامضة", "كريمة"] },
  },
  fresh: {
    name: { en: "The Free Spirit", ar: "الروح الحرّة" },
    tagline: { en: "Bright. Effortless. Always on the move.", ar: "مشرق. بلا تكلّف. دائماً في حركة.", arF: "مشرقة. بلا تكلّف. دائماً في حركة." },
    story: {
      en: "You're the person everyone wants around. Effortlessly attractive and full of life, you make people feel lucky just to be near you. They copy your style, but they can never copy your energy. You don't follow trends, you start them.",
      ar: "أنت الشخص الذي يريد الجميع أن يكون بقربه. جذاب بلا مجهود ومليء بالحياة، تجعل من حولك يشعرون بأنهم محظوظون. يقلدون أسلوبك لكنهم لا يستطيعون تقليد طاقتك. أنت لا تتبع الموضة، أنت تصنعها.",
      arF: "أنتِ الشخص الذي يريد الجميع أن يكون بقربه. جذابة بلا مجهود ومليئة بالحياة، تجعلين من حولك يشعرون بأنهم محظوظون. يقلدون أسلوبك لكنهم لا يستطيعون تقليد طاقتك. أنتِ لا تتبعين الموضة، أنتِ تصنعينها.",
    },
    boast: { en: "Certified: everyone's favourite person to be around.", ar: "مُعتمَد: الشخص الذي يتمنى الجميع أن يكون بقربه.", arF: "مُعتمَدة: الشخص الذي يتمنى الجميع أن يكون بقربها." },
    signature: { en: "A Free Spirit deserves a scent as unforgettable as their energy.", ar: "الروح الحرّة تستحق عطراً لا يُنسى مثل طاقتها." },
    smellsLike: { en: "A sea breeze in Khiran, cut lemons and cool mint.", ar: "نسمة البحر في الخيران، وليمون طازج، ونعناع بارد." },
    traits: { en: ["Spontaneous", "Magnetic", "Adventurous"], ar: ["عفوي", "جذّاب", "مغامر"], arF: ["عفوية", "جذّابة", "مغامرة"] },
  },
  floral: {
    name: { en: "The Romantic", ar: "الرومانسي", arF: "الرومانسية" },
    tagline: { en: "Graceful. Dreamy. Quietly stunning.", ar: "راقٍ. حالم. ساحر بهدوء.", arF: "راقية. حالمة. ساحرة بهدوء." },
    story: {
      en: "You have a rare elegance that can't be bought or taught. People admire you quietly, and many secretly wish they had your grace. You notice the little things nobody else sees, and that's exactly why people never forget you.",
      ar: "تملك أناقة نادرة لا تُشترى ولا تُتعلَّم. يُعجب بك الناس بصمت، وكثيرون يتمنون سراً لو كان لديهم رقيّك. تلاحظ التفاصيل الصغيرة التي لا يراها غيرك، ولهذا بالذات لا ينساك أحد.",
      arF: "تملكين أناقة نادرة لا تُشترى ولا تُتعلَّم. يُعجب بكِ الناس بصمت، وكثيرون يتمنون سراً لو كان لديهم رقيّك. تلاحظين التفاصيل الصغيرة التي لا يراها غيرك، ولهذا بالذات لا ينساكِ أحد.",
    },
    boast: { en: "Certified: elegance that can't be copied.", ar: "مُعتمَد: أناقة لا يمكن تقليدها.", arF: "مُعتمَدة: أناقة لا يمكن تقليدها." },
    signature: { en: "A Romantic deserves nothing less than unforgettable.", ar: "الرومانسي لا يستحق أقل من عطر لا يُنسى.", arF: "الرومانسية لا تستحق أقل من عطر لا يُنسى." },
    smellsLike: { en: "Fresh roses at a candlelit dinner and a hint of soft musk.", ar: "ورود طازجة في عشاء على ضوء الشموع، ولمسة مسك ناعم." },
    traits: { en: ["Elegant", "Caring", "Creative"], ar: ["أنيق", "حنون", "مبدع"], arF: ["أنيقة", "حنونة", "مبدعة"] },
  },
  sweet: {
    name: { en: "The Charmer", ar: "الساحر", arF: "الساحرة" },
    tagline: { en: "Playful. Warm. Impossible to resist.", ar: "مرح. دافئ. لا يُقاوَم.", arF: "مرحة. دافئة. لا تُقاوَم." },
    story: {
      en: "You have the kind of magnetic charm that pulls everyone in. People want your attention, and when you leave the room they feel the difference. It isn't luck, it's you. Being liked is easy for you. Being forgotten is impossible.",
      ar: "تملك سحراً مغناطيسياً يجذب الجميع. الناس يريدون اهتمامك، وعندما تغادر يشعرون بالفرق. هذا ليس حظاً، هذا أنت. أن يحبك الناس أمر سهل عليك، أما أن ينسوك فمستحيل.",
      arF: "تملكين سحراً مغناطيسياً يجذب الجميع. الناس يريدون اهتمامك، وعندما تغادرين يشعرون بالفرق. هذا ليس حظاً، هذه أنتِ. أن يحبك الناس أمر سهل عليكِ، أما أن ينسوكِ فمستحيل.",
    },
    boast: { en: "Certified: impossible to forget.", ar: "مُعتمَد: من المستحيل نسياني.", arF: "مُعتمَدة: من المستحيل نسياني." },
    signature: { en: "Charm like yours deserves a scent people can't resist.", ar: "سحر مثل سحرك يستحق عطراً لا يُقاوَم." },
    smellsLike: { en: "Warm vanilla, caramel and a little spice on a winter night.", ar: "فانيليا دافئة وكراميل ولمسة بهارات في ليلة شتاء." },
    traits: { en: ["Fun", "Magnetic", "Warm-hearted"], ar: ["مرح", "جذّاب", "طيب القلب"], arF: ["مرحة", "جذّابة", "طيبة القلب"] },
  },
  woody: {
    name: { en: "The Quiet Leader", ar: "القائد الهادئ", arF: "القائدة الهادئة" },
    tagline: { en: "Calm. Grounded. Effortlessly classy.", ar: "هادئ. ثابت. أنيق بلا مجهود.", arF: "هادئة. ثابتة. أنيقة بلا مجهود." },
    story: {
      en: "You are the definition of class. You never need to raise your voice to be the most important person in the room. People trust you instantly, ask for your opinion and quietly look up to you. Real power doesn't shout, and you've always known that.",
      ar: "أنت تعريف الرقي. لا تحتاج أن ترفع صوتك لتكون أهم شخص في المكان. الناس يثقون بك فوراً، ويسألون عن رأيك، وينظرون إليك بإعجاب صامت. القوة الحقيقية لا تصرخ، وأنت تعرف ذلك دائماً.",
      arF: "أنتِ تعريف الرقي. لا تحتاجين أن ترفعي صوتك لتكوني أهم شخص في المكان. الناس يثقون بكِ فوراً، ويسألون عن رأيك، وينظرون إليكِ بإعجاب صامت. القوة الحقيقية لا تصرخ، وأنتِ تعرفين ذلك دائماً.",
    },
    boast: { en: "Certified: class that never needs to shout.", ar: "مُعتمَد: رقيّ لا يحتاج أن يرفع صوته.", arF: "مُعتمَدة: رقيّ لا يحتاج أن يرفع صوته." },
    signature: { en: "True class is noticed up close. Choose the scent that proves it.", ar: "الرقي الحقيقي يُلاحَظ عن قرب. اختر العطر الذي يثبت ذلك.", arF: "الرقي الحقيقي يُلاحَظ عن قرب. اختاري العطر الذي يثبت ذلك." },
    smellsLike: { en: "Cedar wood, clean musk and a quiet cup of coffee.", ar: "خشب الأرز، والمسك النظيف، وفنجان قهوة هادئ." },
    traits: { en: ["Calm", "Trusted", "Refined"], ar: ["هادئ", "موثوق", "راقٍ"], arF: ["هادئة", "موثوقة", "راقية"] },
  },

  // ---------------------------------------------------------------- oud + …
  "oud-sweet": {
    image: "/images/quiz/types/oud-sweet.jpg",
    name: { en: "The Night Sultan", enF: "The Night Sultana", ar: "سلطان الليل", arF: "سلطانة الليل" },
    tagline: { en: "Powerful by day. Irresistible by night.", ar: "قوي في النهار. لا يُقاوَم في الليل.", arF: "قوية في النهار. لا تُقاوَم في الليل." },
    story: {
      en: "You rule every room you enter, but you do it with a smile that disarms everyone. People respect you and want to be close to you at the same time, and that combination is rare. You were never meant to blend in. You were meant to be remembered.",
      ar: "تحكم كل مكان تدخله، لكنك تفعل ذلك بابتسامة تأسر الجميع. الناس يحترمونك ويريدون القرب منك في الوقت نفسه، وهذا مزيج نادر. لم تُخلق لتكون مثل الآخرين، خُلقت لتُتذكَّر.",
      arF: "تحكمين كل مكان تدخلينه، لكنكِ تفعلين ذلك بابتسامة تأسر الجميع. الناس يحترمونكِ ويريدون القرب منكِ في الوقت نفسه، وهذا مزيج نادر. لم تُخلقي لتكوني مثل الأخريات، خُلقتِ لتُتذكَّري.",
    },
    boast: { en: "Certified: respected by all, resisted by none.", ar: "مُعتمَد: يحترمني الجميع، ولا يقاومني أحد.", arF: "مُعتمَدة: يحترمني الجميع، ولا يقاومني أحد." },
    signature: { en: "Royalty with a sweet side wears nothing ordinary.", ar: "الملوك أصحاب القلب الحلو لا يضعون عطراً عادياً.", arF: "الملكات صاحبات القلب الحلو لا يضعن عطراً عادياً." },
    smellsLike: { en: "Oud smoke, warm dates and honey in a palace at midnight.", ar: "دخان العود، وتمر دافئ وعسل في قصر عند منتصف الليل." },
    traits: { en: ["Commanding", "Seductive", "Generous"], ar: ["مهيب", "آسر", "كريم"], arF: ["مهيبة", "آسرة", "كريمة"] },
  },
  "oud-fresh": {
    image: "/images/quiz/types/oud-fresh.jpg",
    name: { en: "The Desert Wind", ar: "ريح الصحراء" },
    tagline: { en: "Untamed. Fearless. Impossible to hold back.", ar: "جامح. لا يخاف. لا يمكن إيقافه.", arF: "جامحة. لا تخاف. لا يمكن إيقافها." },
    story: {
      en: "You carry the strength of tradition and the freedom of someone who answers to no one. You walk into new places like you own them, and somehow, you always do. People admire your courage and envy your freedom.",
      ar: "تحمل قوة الأصالة وحرية شخص لا يخضع لأحد. تدخل الأماكن الجديدة كأنك تملكها، وبطريقة ما تملكها دائماً. الناس يُعجبون بشجاعتك ويحسدونك على حريتك.",
      arF: "تحملين قوة الأصالة وحرية امرأة لا تخضع لأحد. تدخلين الأماكن الجديدة كأنكِ تملكينها، وبطريقة ما تملكينها دائماً. الناس يُعجبون بشجاعتك ويحسدونكِ على حريتك.",
    },
    boast: { en: "Certified: nobody can hold me back.", ar: "مُعتمَد: لا أحد يستطيع إيقافي.", arF: "مُعتمَدة: لا أحد يستطيع إيقافي." },
    signature: { en: "A spirit this free needs a scent just as bold.", ar: "روح بهذه الحرية تحتاج عطراً بنفس الجرأة." },
    smellsLike: { en: "Golden dunes at dawn, a cool breeze and a trail of oud.", ar: "كثبان ذهبية عند الفجر، ونسمة باردة، وأثر من العود." },
    traits: { en: ["Fearless", "Free", "Proud"], ar: ["شجاع", "حر", "فخور"], arF: ["شجاعة", "حرة", "فخورة"] },
  },
  "oud-floral": {
    image: "/images/quiz/types/oud-floral.jpg",
    name: { en: "The Golden Rose", ar: "الوردة الذهبية" },
    tagline: { en: "Strong outside. Soft heart inside.", ar: "قوي من الخارج. قلب ناعم من الداخل.", arF: "قوية من الخارج. قلب ناعم من الداخل." },
    story: {
      en: "You have the presence of royalty and the heart of a poet. People are drawn to your strength, then fall for your softness. Few ever get to see both sides of you, and the ones who do never forget it.",
      ar: "تملك حضور الملوك وقلب الشعراء. ينجذب الناس إلى قوتك ثم يقعون في حب رقتك. قلة فقط يرون الجانبين فيك، ومن يراهما لا ينساك أبداً.",
      arF: "تملكين حضور الملكات وقلب الشاعرات. ينجذب الناس إلى قوتك ثم يقعون في حب رقتك. قلة فقط يرون الجانبين فيكِ، ومن يراهما لا ينساكِ أبداً.",
    },
    boast: { en: "Certified: royalty with a soft heart.", ar: "مُعتمَد: هيبة الملوك بقلب ناعم.", arF: "مُعتمَدة: هيبة الملكات بقلب ناعم." },
    signature: { en: "Strength and grace deserve a scent that holds both.", ar: "القوة والرقة تستحقان عطراً يجمعهما." },
    smellsLike: { en: "A golden rose wrapped in oud smoke.", ar: "وردة ذهبية ملفوفة بدخان العود." },
    traits: { en: ["Regal", "Passionate", "Loyal"], ar: ["ملكي", "شغوف", "وفي"], arF: ["ملكية", "شغوفة", "وفية"] },
  },
  "oud-woody": {
    image: "/images/quiz/types/oud-woody.jpg",
    name: { en: "The Majlis King", enF: "The Majlis Queen", ar: "ملك المجلس", arF: "ملكة المجلس" },
    tagline: { en: "Wise. Respected. The final word.", ar: "حكيم. محترم. صاحب الكلمة الأخيرة.", arF: "حكيمة. محترمة. صاحبة الكلمة الأخيرة." },
    story: {
      en: "When you speak, the room goes quiet. Your opinion is the one everyone waits for, and your word carries weight. You don't chase respect, it simply follows you. Generations of class live in the way you carry yourself.",
      ar: "عندما تتكلم يصمت المكان. رأيك هو الذي ينتظره الجميع، وكلمتك لها وزن. لا تطارد الاحترام، بل هو الذي يتبعك. أجيال من الرقي تعيش في طريقة حضورك.",
      arF: "عندما تتكلمين يصمت المكان. رأيك هو الذي ينتظره الجميع، وكلمتك لها وزن. لا تطاردين الاحترام، بل هو الذي يتبعكِ. أجيال من الرقي تعيش في طريقة حضورك.",
    },
    boast: { en: "Certified: when I speak, the majlis listens.", ar: "مُعتمَد: عندما أتكلم، يُنصت المجلس.", arF: "مُعتمَدة: عندما أتكلم، يُنصت المجلس." },
    signature: { en: "The head of the majlis deserves the finest oud.", ar: "صدر المجلس يستحق أفخر العود." },
    smellsLike: { en: "Oud on the mabkhara, Arabic coffee and old cedar.", ar: "عود على المبخرة، وقهوة عربية، وخشب أرز عتيق." },
    traits: { en: ["Wise", "Respected", "Grounded"], ar: ["حكيم", "محترم", "ثابت"], arF: ["حكيمة", "محترمة", "ثابتة"] },
  },

  // ---------------------------------------------------------------- fresh + …
  "fresh-oud": {
    image: "/images/quiz/types/fresh-oud.jpg",
    name: { en: "The Bold Explorer", ar: "المستكشف الجريء", arF: "المستكشفة الجريئة" },
    tagline: { en: "Easy by day. Unforgettable by night.", ar: "بسيط في النهار. لا يُنسى في الليل.", arF: "بسيطة في النهار. لا تُنسى في الليل." },
    story: {
      en: "You live life on your own terms. One day it's a spontaneous trip, the next it's a night everyone talks about for weeks. People follow your lead without even realising it. Ordinary routines were never made for someone like you.",
      ar: "تعيش الحياة بشروطك. يوماً رحلة مفاجئة، ويوماً سهرة يتحدث عنها الجميع لأسابيع. الناس يتبعونك دون أن يشعروا. الروتين العادي لم يُخلق لشخص مثلك.",
      arF: "تعيشين الحياة بشروطك. يوماً رحلة مفاجئة، ويوماً سهرة يتحدث عنها الجميع لأسابيع. الناس يتبعونكِ دون أن يشعروا. الروتين العادي لم يُخلق لامرأة مثلك.",
    },
    boast: { en: "Certified: I live the life others only post about.", ar: "مُعتمَد: أعيش الحياة التي يكتفي غيري بنشر صورها.", arF: "مُعتمَدة: أعيش الحياة التي يكتفي غيري بنشر صورها." },
    signature: { en: "A life this bold needs a scent that keeps up.", ar: "حياة بهذه الجرأة تحتاج عطراً يواكبها." },
    smellsLike: { en: "Sea air at sunrise with a dark trail of oud.", ar: "هواء البحر عند الشروق مع أثر داكن من العود." },
    traits: { en: ["Daring", "Free", "Inspiring"], ar: ["جريء", "حر", "مُلهِم"], arF: ["جريئة", "حرة", "مُلهِمة"] },
  },
  "fresh-sweet": {
    image: "/images/quiz/types/fresh-sweet.jpg",
    name: { en: "The Sunshine", ar: "شمس الصباح" },
    tagline: { en: "Radiant. Joyful. Everyone's favourite.", ar: "مشرق. مبهج. المفضّل عند الجميع.", arF: "مشرقة. مبهجة. المفضّلة عند الجميع." },
    story: {
      en: "You light up every room without trying. People feel happier the second you arrive, and they miss you the moment you leave. Your smile opens doors that stay closed for everyone else. Being around you is a privilege, and people know it.",
      ar: "تضيء كل مكان دون مجهود. يشعر الناس بالسعادة لحظة وصولك، ويفتقدونك لحظة رحيلك. ابتسامتك تفتح أبواباً تبقى مغلقة أمام غيرك. القرب منك امتياز، والناس يعرفون ذلك.",
      arF: "تضيئين كل مكان دون مجهود. يشعر الناس بالسعادة لحظة وصولك، ويفتقدونكِ لحظة رحيلك. ابتسامتك تفتح أبواباً تبقى مغلقة أمام غيرك. القرب منكِ امتياز، والناس يعرفون ذلك.",
    },
    boast: { en: "Certified: the brightest person in any room.", ar: "مُعتمَد: أكثر شخص يشعّ في أي مكان.", arF: "مُعتمَدة: أكثر شخص يشعّ في أي مكان." },
    signature: { en: "Someone this radiant should smell like it.", ar: "شخص بهذا الإشراق يجب أن تكون رائحته مثله." },
    smellsLike: { en: "Sun on the sea, juicy oranges and a drop of honey.", ar: "شمس على البحر، وبرتقال طازج، وقطرة عسل." },
    traits: { en: ["Radiant", "Kind", "Charming"], ar: ["مشرق", "طيب", "ساحر"], arF: ["مشرقة", "طيبة", "ساحرة"] },
  },
  "fresh-floral": {
    image: "/images/quiz/types/fresh-floral.jpg",
    name: { en: "The Spring Breeze", ar: "نسمة الربيع" },
    tagline: { en: "Light. Pure. Quietly captivating.", ar: "خفيف. نقي. ساحر بهدوء.", arF: "خفيفة. نقية. ساحرة بهدوء." },
    story: {
      en: "There's something effortlessly beautiful about you that people can't quite explain. You're gentle but never boring, fresh but never plain. People feel calm around you, and somehow they always want more of your time.",
      ar: "فيك جمال بلا تكلّف لا يستطيع الناس تفسيره. لطيف لكنك لست مملاً أبداً، منعش لكنك لست عادياً. يشعر الناس بالراحة بقربك، ودائماً يريدون المزيد من وقتك.",
      arF: "فيكِ جمال بلا تكلّف لا يستطيع الناس تفسيره. لطيفة لكنكِ لستِ مملة أبداً، منعشة لكنكِ لستِ عادية. يشعر الناس بالراحة بقربك، ودائماً يريدون المزيد من وقتك.",
    },
    boast: { en: "Certified: beautiful without even trying.", ar: "مُعتمَد: جميل دون أن أحاول.", arF: "مُعتمَدة: جميلة دون أن أحاول." },
    signature: { en: "Natural beauty deserves a scent just as pure.", ar: "الجمال الطبيعي يستحق عطراً بنفس النقاء." },
    smellsLike: { en: "Jasmine in the breeze and the sparkle of the sea.", ar: "ياسمين في النسيم، وبريق البحر." },
    traits: { en: ["Gentle", "Pure", "Graceful"], ar: ["لطيف", "نقي", "راقٍ"], arF: ["لطيفة", "نقية", "راقية"] },
  },
  "fresh-woody": {
    image: "/images/quiz/types/fresh-woody.jpg",
    name: { en: "The Mountain Air", ar: "هواء الجبل" },
    tagline: { en: "Clear-headed. Steady. Always ahead.", ar: "صافي الذهن. ثابت. دائماً في المقدمة.", arF: "صافية الذهن. ثابتة. دائماً في المقدمة." },
    story: {
      en: "You have the rare gift of staying calm when everyone else panics. Adventurous but never reckless, you think clearly and act with confidence. People feel safe following you, and you rarely let them down.",
      ar: "تملك موهبة نادرة: الهدوء عندما يرتبك الجميع. مغامر لكنك لست متهوراً، تفكر بوضوح وتتصرف بثقة. يشعر الناس بالأمان وهم يتبعونك، ونادراً ما تخذلهم.",
      arF: "تملكين موهبة نادرة: الهدوء عندما يرتبك الجميع. مغامرة لكنكِ لستِ متهورة، تفكرين بوضوح وتتصرفين بثقة. يشعر الناس بالأمان وهم يتبعونكِ، ونادراً ما تخذلينهم.",
    },
    boast: { en: "Certified: calm in every storm.", ar: "مُعتمَد: هادئ في كل عاصفة.", arF: "مُعتمَدة: هادئة في كل عاصفة." },
    signature: { en: "A clear mind deserves a clean, confident scent.", ar: "العقل الصافي يستحق عطراً نظيفاً واثقاً." },
    smellsLike: { en: "Pine forest after rain and a crisp mountain morning.", ar: "غابة صنوبر بعد المطر، وصباح جبلي منعش." },
    traits: { en: ["Steady", "Brave", "Clear-minded"], ar: ["ثابت", "شجاع", "صافي الذهن"], arF: ["ثابتة", "شجاعة", "صافية الذهن"] },
  },

  // ---------------------------------------------------------------- floral + …
  "floral-oud": {
    image: "/images/quiz/types/floral-oud.jpg",
    name: { en: "The Velvet King", enF: "The Velvet Queen", ar: "ملك المخمل", arF: "ملكة المخمل" },
    tagline: { en: "Graceful. Powerful. Untouchable.", ar: "راقٍ. قوي. بعيد المنال.", arF: "راقية. قوية. بعيدة المنال." },
    story: {
      en: "You are elegance with a crown. Soft-spoken, perfectly put together, and somehow still the most powerful presence in the room. People try to imitate your taste, but what you have can't be bought.",
      ar: "أنت الأناقة متوَّجة. هادئ الكلام، مثالي المظهر، ومع ذلك أقوى حضور في المكان. يحاول الناس تقليد ذوقك، لكن ما تملكه لا يُشترى.",
      arF: "أنتِ الأناقة متوَّجة. هادئة الكلام، مثالية المظهر، ومع ذلك أقوى حضور في المكان. يحاول الناس تقليد ذوقك، لكن ما تملكينه لا يُشترى.",
    },
    boast: { en: "Certified: my taste can't be bought.", ar: "مُعتمَد: ذوقي لا يُشترى.", arF: "مُعتمَدة: ذوقي لا يُشترى." },
    signature: { en: "Royal taste wears royal scents only.", ar: "الذوق الملكي لا يضع إلا عطراً ملكياً." },
    smellsLike: { en: "Dark roses on velvet with a crown of oud.", ar: "ورود داكنة على المخمل، وتاج من العود." },
    traits: { en: ["Regal", "Elegant", "Unattainable"], ar: ["ملكي", "أنيق", "بعيد المنال"], arF: ["ملكية", "أنيقة", "بعيدة المنال"] },
  },
  "floral-fresh": {
    image: "/images/quiz/types/floral-fresh.jpg",
    name: { en: "The Garden Dreamer", ar: "حالم الحديقة", arF: "حالمة الحديقة" },
    tagline: { en: "Pure. Dreamy. Unforgettably sweet.", ar: "نقي. حالم. لطيف لا يُنسى.", arF: "نقية. حالمة. لطيفة لا تُنسى." },
    story: {
      en: "You see beauty where others see nothing. Your kindness is real, your style is effortless, and your energy makes people feel at peace. You're the person people secretly hope will text them first.",
      ar: "ترى الجمال حيث لا يرى الآخرون شيئاً. طيبتك حقيقية، وأسلوبك بلا تكلّف، وطاقتك تمنح الناس السلام. أنت الشخص الذي يتمنى الناس سراً أن يراسلهم أولاً.",
      arF: "ترين الجمال حيث لا يرى الآخرون شيئاً. طيبتك حقيقية، وأسلوبك بلا تكلّف، وطاقتك تمنح الناس السلام. أنتِ الشخص الذي يتمنى الناس سراً أن تراسلهم أولاً.",
    },
    boast: { en: "Certified: the one they hope texts first.", ar: "مُعتمَد: الشخص الذي يتمنون أن يراسلهم أولاً.", arF: "مُعتمَدة: الشخص الذي يتمنون أن تراسلهم أولاً." },
    signature: { en: "A heart this pure deserves a scent this beautiful.", ar: "قلب بهذا النقاء يستحق عطراً بهذا الجمال." },
    smellsLike: { en: "Roses after the rain and morning dew.", ar: "ورود بعد المطر، وندى الصباح." },
    traits: { en: ["Kind", "Dreamy", "Genuine"], ar: ["طيب", "حالم", "صادق"], arF: ["طيبة", "حالمة", "صادقة"] },
  },
  "floral-sweet": {
    image: "/images/quiz/types/floral-sweet.jpg",
    name: { en: "The Sweetheart", ar: "الحبيب", arF: "الحبيبة" },
    tagline: { en: "Loving. Adored. Impossible not to love.", ar: "محب. محبوب. من المستحيل ألا تحبه.", arF: "محبة. محبوبة. من المستحيل ألا تحبها." },
    story: {
      en: "You are loved, everywhere you go. Your warmth makes people feel special, and your sweetness makes them never want to leave. You remember birthdays, small details and how people take their coffee. That's why everyone holds on to you.",
      ar: "أنت محبوب أينما ذهبت. دفؤك يجعل الناس يشعرون بأنهم مميزون، ولطفك يجعلهم لا يريدون الرحيل. تتذكر أعياد الميلاد والتفاصيل الصغيرة وكيف يحب كل شخص قهوته. لهذا يتمسك بك الجميع.",
      arF: "أنتِ محبوبة أينما ذهبتِ. دفؤك يجعل الناس يشعرون بأنهم مميزون، ولطفك يجعلهم لا يريدون الرحيل. تتذكرين أعياد الميلاد والتفاصيل الصغيرة وكيف يحب كل شخص قهوته. لهذا يتمسك بكِ الجميع.",
    },
    boast: { en: "Certified: everybody's favourite.", ar: "مُعتمَد: المفضّل عند الجميع.", arF: "مُعتمَدة: المفضّلة عند الجميع." },
    signature: { en: "The most loved person deserves the most loved scent.", ar: "الأكثر حباً يستحق العطر الأكثر حباً.", arF: "الأكثر حباً تستحق العطر الأكثر حباً." },
    smellsLike: { en: "Pink roses, macarons and a warm hug.", ar: "ورود وردية، وماكارون، وحضن دافئ." },
    traits: { en: ["Loving", "Thoughtful", "Adored"], ar: ["محب", "مهتم", "محبوب"], arF: ["محبة", "مهتمة", "محبوبة"] },
  },
  "floral-woody": {
    image: "/images/quiz/types/floral-woody.jpg",
    name: { en: "The Poet", ar: "الشاعر", arF: "الشاعرة" },
    tagline: { en: "Deep. Thoughtful. Quietly magnetic.", ar: "عميق. متأمل. جذّاب بهدوء.", arF: "عميقة. متأملة. جذّابة بهدوء." },
    story: {
      en: "You feel things more deeply than most people ever will. You speak softly, but your words stay with people for years. Your taste is timeless and your mind is rare. The right people recognise you instantly.",
      ar: "تشعر بالأشياء بعمق لا يصل إليه معظم الناس. تتكلم بهدوء لكن كلماتك تبقى معهم لسنوات. ذوقك خالد وعقلك نادر. الأشخاص المناسبون يعرفونك من النظرة الأولى.",
      arF: "تشعرين بالأشياء بعمق لا يصل إليه معظم الناس. تتكلمين بهدوء لكن كلماتك تبقى معهم لسنوات. ذوقك خالد وعقلك نادر. الأشخاص المناسبون يعرفونكِ من النظرة الأولى.",
    },
    boast: { en: "Certified: my words stay with people for years.", ar: "مُعتمَد: كلماتي تبقى مع الناس لسنوات.", arF: "مُعتمَدة: كلماتي تبقى مع الناس لسنوات." },
    signature: { en: "A timeless soul deserves a timeless scent.", ar: "الروح الخالدة تستحق عطراً خالداً." },
    smellsLike: { en: "Old books, a pressed rose and soft sandalwood.", ar: "كتب قديمة، ووردة مجففة، وصندل ناعم." },
    traits: { en: ["Deep", "Romantic", "Wise"], ar: ["عميق", "رومانسي", "حكيم"], arF: ["عميقة", "رومانسية", "حكيمة"] },
  },

  // ---------------------------------------------------------------- sweet + …
  "sweet-oud": {
    image: "/images/quiz/types/sweet-oud.jpg",
    name: { en: "The Midnight Charmer", ar: "ساحر منتصف الليل", arF: "ساحرة منتصف الليل" },
    tagline: { en: "Sweet at first. Unforgettable forever.", ar: "حلو في البداية. لا يُنسى إلى الأبد.", arF: "حلوة في البداية. لا تُنسى إلى الأبد." },
    story: {
      en: "You draw people in with your charm, then leave them thinking about you for days. There's a mystery behind your smile that nobody can fully figure out, and that's exactly the power you have over people.",
      ar: "تجذب الناس بسحرك، ثم تتركهم يفكرون فيك لأيام. خلف ابتسامتك غموض لا يستطيع أحد فهمه بالكامل، وهذه بالضبط قوتك على الناس.",
      arF: "تجذبين الناس بسحرك، ثم تتركينهم يفكرون فيكِ لأيام. خلف ابتسامتك غموض لا يستطيع أحد فهمه بالكامل، وهذه بالضبط قوتك على الناس.",
    },
    boast: { en: "Certified: they think about me for days.", ar: "مُعتمَد: يفكرون بي لأيام.", arF: "مُعتمَدة: يفكرون بي لأيام." },
    signature: { en: "Mystery like yours deserves a scent that lingers.", ar: "غموض مثل غموضك يستحق عطراً يبقى أثره." },
    smellsLike: { en: "Dark chocolate, oud smoke and moonlight.", ar: "شوكولاتة داكنة، ودخان عود، وضوء القمر." },
    traits: { en: ["Mysterious", "Seductive", "Intense"], ar: ["غامض", "آسر", "قوي الحضور"], arF: ["غامضة", "آسرة", "قوية الحضور"] },
  },
  "sweet-fresh": {
    image: "/images/quiz/types/sweet-fresh.jpg",
    name: { en: "The Party Starter", ar: "مُشعل السهرة", arF: "مُشعلة السهرة" },
    tagline: { en: "Fun. Electric. The reason it's a night.", ar: "مرح. مشحون بالطاقة. سبب السهرة.", arF: "مرحة. مشحونة بالطاقة. سبب السهرة." },
    story: {
      en: "Every gathering becomes a party when you arrive. People check whether you're coming before they decide to go. Your energy is contagious, your laugh is famous, and the best stories always have you in them.",
      ar: "كل جَمعة تتحول إلى سهرة عندما تصل. الناس يسألون إن كنت قادماً قبل أن يقرروا الحضور. طاقتك معدية، وضحكتك مشهورة، وأجمل القصص دائماً تكون أنت فيها.",
      arF: "كل جَمعة تتحول إلى سهرة عندما تصلين. الناس يسألون إن كنتِ قادمة قبل أن يقرروا الحضور. طاقتك معدية، وضحكتك مشهورة، وأجمل القصص دائماً تكونين أنتِ فيها.",
    },
    boast: { en: "Certified: no me, no party.", ar: "مُعتمَد: بدوني ما في سهرة.", arF: "مُعتمَدة: بدوني ما في سهرة." },
    signature: { en: "The star of the night needs a scent that shines.", ar: "نجم السهرة يحتاج عطراً يلمع.", arF: "نجمة السهرة تحتاج عطراً يلمع." },
    smellsLike: { en: "Sparkling citrus, candy and golden fireworks.", ar: "حمضيات فوّارة، وحلوى، وألعاب نارية ذهبية." },
    traits: { en: ["Fun", "Energetic", "Popular"], ar: ["مرح", "نشيط", "محبوب"], arF: ["مرحة", "نشيطة", "محبوبة"] },
  },
  "sweet-floral": {
    image: "/images/quiz/types/sweet-floral.jpg",
    name: { en: "The Candy Rose", ar: "وردة السكر" },
    tagline: { en: "Playful. Pretty. Totally irresistible.", ar: "مرح. جميل. لا يُقاوَم.", arF: "مرحة. جميلة. لا تُقاوَم." },
    story: {
      en: "You're sweet, stylish and impossible to ignore. Your playful side wins hearts and your soft side keeps them. People love your vibe, your photos and your taste, and they always want to know what you're wearing.",
      ar: "أنت لطيف وأنيق ولا يمكن تجاهلك. جانبك المرح يكسب القلوب وجانبك الناعم يحتفظ بها. الناس يحبون طاقتك وصورك وذوقك، ودائماً يسألون ماذا تضع.",
      arF: "أنتِ لطيفة وأنيقة ولا يمكن تجاهلك. جانبك المرح يكسب القلوب وجانبك الناعم يحتفظ بها. الناس يحبون طاقتك وصورك وذوقك، ودائماً يسألون ماذا تضعين.",
    },
    boast: { en: "Certified: they always ask what I'm wearing.", ar: "مُعتمَد: دائماً يسألونني شنو حاط.", arF: "مُعتمَدة: دائماً يسألونني شنو حاطة." },
    signature: { en: "When everyone asks what you're wearing, it has to be special.", ar: "عندما يسأل الجميع عن عطرك، يجب أن يكون مميزاً." },
    smellsLike: { en: "Pink roses, cotton candy and a sprinkle of sugar.", ar: "ورود وردية، وغزل البنات، ورشة سكر." },
    traits: { en: ["Playful", "Stylish", "Sweet"], ar: ["مرح", "أنيق", "لطيف"], arF: ["مرحة", "أنيقة", "لطيفة"] },
  },
  "sweet-woody": {
    image: "/images/quiz/types/sweet-woody.jpg",
    name: { en: "The Cozy Soul", ar: "الروح الدافئة" },
    tagline: { en: "Warm. Comforting. Home to everyone.", ar: "دافئ. مريح. بيت للجميع.", arF: "دافئة. مريحة. بيت للجميع." },
    story: {
      en: "Being around you feels like coming home. You make people feel safe, understood and cared for, and that's a gift very few people have. Your friends call you first, and your hugs are legendary.",
      ar: "القرب منك يشبه العودة إلى البيت. تجعل الناس يشعرون بالأمان والفهم والاهتمام، وهذه موهبة يملكها قلة. أصدقاؤك يتصلون بك أولاً، وحضنك أسطوري.",
      arF: "القرب منكِ يشبه العودة إلى البيت. تجعلين الناس يشعرون بالأمان والفهم والاهتمام، وهذه موهبة تملكها قلة. صديقاتك يتصلن بكِ أولاً، وحضنك أسطوري.",
    },
    boast: { en: "Certified: the one everyone calls first.", ar: "مُعتمَد: أول شخص يتصل به الجميع.", arF: "مُعتمَدة: أول شخص يتصل به الجميع." },
    signature: { en: "A heart this warm deserves a scent that wraps around you.", ar: "قلب بهذا الدفء يستحق عطراً يحتضنك." },
    smellsLike: { en: "Hot chocolate by the fire, cinnamon and soft wood.", ar: "شوكولاتة ساخنة بجانب المدفأة، وقرفة، وخشب ناعم." },
    traits: { en: ["Warm", "Loyal", "Comforting"], ar: ["دافئ", "وفي", "مريح"], arF: ["دافئة", "وفية", "مريحة"] },
  },

  // ---------------------------------------------------------------- woody + …
  "woody-oud": {
    image: "/images/quiz/types/woody-oud.jpg",
    name: { en: "The Silent Power", ar: "القوة الصامتة" },
    tagline: { en: "Few words. Huge presence.", ar: "كلمات قليلة. حضور طاغٍ." },
    story: {
      en: "You don't need to prove anything to anyone. Your calm is intimidating, your confidence is unshakeable, and your presence fills the room without a single word. People sense your strength the moment they meet you.",
      ar: "لا تحتاج أن تثبت شيئاً لأحد. هدوؤك مهيب، وثقتك لا تهتز، وحضورك يملأ المكان دون كلمة واحدة. يشعر الناس بقوتك من اللحظة الأولى.",
      arF: "لا تحتاجين أن تثبتي شيئاً لأحد. هدوؤك مهيب، وثقتك لا تهتز، وحضورك يملأ المكان دون كلمة واحدة. يشعر الناس بقوتك من اللحظة الأولى.",
    },
    boast: { en: "Certified: I never have to raise my voice.", ar: "مُعتمَد: لا أحتاج أن أرفع صوتي أبداً.", arF: "مُعتمَدة: لا أحتاج أن أرفع صوتي أبداً." },
    signature: { en: "Quiet power wears a scent that speaks for it.", ar: "القوة الصامتة تضع عطراً يتكلم عنها." },
    smellsLike: { en: "Dark woods, leather and a slow trail of oud.", ar: "أخشاب داكنة، وجلد، وأثر هادئ من العود." },
    traits: { en: ["Powerful", "Composed", "Unshakeable"], ar: ["قوي", "متزن", "لا يهتز"], arF: ["قوية", "متزنة", "لا تهتز"] },
  },
  "woody-fresh": {
    image: "/images/quiz/types/woody-fresh.jpg",
    name: { en: "The Gentleman", enF: "The Lady", ar: "النبيل", arF: "النبيلة" },
    tagline: { en: "Sharp. Polished. Always put together.", ar: "أنيق. مرتب. دائماً في أفضل حال.", arF: "أنيقة. مرتبة. دائماً في أفضل حال." },
    story: {
      en: "You are the person people describe as \"classy\" before they even know your name. Polished, punctual and quietly confident, you make everything look easy. Others try to look this put together. For you, it's simply natural.",
      ar: "أنت الشخص الذي يصفه الناس بالراقي قبل أن يعرفوا اسمه. مرتب ودقيق وواثق بهدوء، تجعل كل شيء يبدو سهلاً. غيرك يحاول أن يبدو بهذه الأناقة، أما أنت فهي طبيعتك.",
      arF: "أنتِ المرأة التي يصفها الناس بالراقية قبل أن يعرفوا اسمها. مرتبة ودقيقة وواثقة بهدوء، تجعلين كل شيء يبدو سهلاً. غيرك تحاول أن تبدو بهذه الأناقة، أما أنتِ فهي طبيعتك.",
    },
    boast: { en: "Certified: classy before they even know my name.", ar: "مُعتمَد: راقٍ قبل أن يعرفوا اسمي.", arF: "مُعتمَدة: راقية قبل أن يعرفوا اسمي." },
    signature: { en: "Perfect taste ends with the perfect scent.", ar: "الذوق المثالي يكتمل بالعطر المثالي." },
    smellsLike: { en: "A crisp white shirt, cedar and fresh bergamot.", ar: "قميص أبيض نظيف، وخشب أرز، وبرغموت منعش." },
    traits: { en: ["Polished", "Reliable", "Sharp"], ar: ["أنيق", "موثوق", "ذكي"], arF: ["أنيقة", "موثوقة", "ذكية"] },
  },
  "woody-floral": {
    image: "/images/quiz/types/woody-floral.jpg",
    name: { en: "The Old Soul", ar: "الروح العتيقة" },
    tagline: { en: "Timeless. Kind. Rare in this world.", ar: "خالد. طيب. نادر في هذا الزمن.", arF: "خالدة. طيبة. نادرة في هذا الزمن." },
    story: {
      en: "You belong to a classier era. Your manners, your taste and your kindness are rare today, and people feel it immediately. You don't chase what's trending. You choose what lasts, and that's why people trust you completely.",
      ar: "أنت تنتمي إلى زمن أرقى. أخلاقك وذوقك وطيبتك نادرة اليوم، والناس يشعرون بذلك فوراً. لا تلاحق الموضة، بل تختار ما يدوم، ولهذا يثق بك الناس تماماً.",
      arF: "أنتِ تنتمين إلى زمن أرقى. أخلاقك وذوقك وطيبتك نادرة اليوم، والناس يشعرون بذلك فوراً. لا تلاحقين الموضة، بل تختارين ما يدوم، ولهذا يثق بكِ الناس تماماً.",
    },
    boast: { en: "Certified: rare in this generation.", ar: "مُعتمَد: نادر في هذا الجيل.", arF: "مُعتمَدة: نادرة في هذا الجيل." },
    signature: { en: "Timeless taste deserves a timeless scent.", ar: "الذوق الخالد يستحق عطراً خالداً." },
    smellsLike: { en: "A vintage library, roses and warm sandalwood.", ar: "مكتبة عتيقة، وورود، وصندل دافئ." },
    traits: { en: ["Timeless", "Kind", "Trusted"], ar: ["خالد", "طيب", "موثوق"], arF: ["خالدة", "طيبة", "موثوقة"] },
  },
  "woody-sweet": {
    image: "/images/quiz/types/woody-sweet.jpg",
    name: { en: "The Warm Heart", ar: "القلب الدافئ" },
    tagline: { en: "Strong. Gentle. Safe to be around.", ar: "قوي. لطيف. أمان لمن حوله.", arF: "قوية. لطيفة. أمان لمن حولها." },
    story: {
      en: "You're strong enough to lead and kind enough that everyone feels at home with you. People bring you their problems because you always know what to say. Your loyalty is legendary, and the people you love are lucky.",
      ar: "قوي بما يكفي لتقود، وطيب بما يكفي ليشعر الجميع معك بالراحة. يأتيك الناس بمشاكلهم لأنك دائماً تعرف ماذا تقول. وفاؤك أسطوري، ومن تحبهم محظوظون.",
      arF: "قوية بما يكفي لتقودي، وطيبة بما يكفي ليشعر الجميع معكِ بالراحة. يأتيكِ الناس بمشاكلهم لأنكِ دائماً تعرفين ماذا تقولين. وفاؤك أسطوري، ومن تحبينهم محظوظون.",
    },
    boast: { en: "Certified: the people I love are lucky.", ar: "مُعتمَد: من أحبهم محظوظون.", arF: "مُعتمَدة: من أحبهم محظوظون." },
    signature: { en: "A heart this big deserves a scent that's just as warm.", ar: "قلب بهذا الكِبَر يستحق عطراً بنفس الدفء." },
    smellsLike: { en: "Warm wood, honey and a cup of tea at home.", ar: "خشب دافئ، وعسل، وكوب شاي في البيت." },
    traits: { en: ["Strong", "Loyal", "Warm"], ar: ["قوي", "وفي", "دافئ"], arF: ["قوية", "وفية", "دافئة"] },
  },
};
