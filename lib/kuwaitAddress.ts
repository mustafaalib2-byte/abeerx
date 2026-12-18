// Kuwait delivery address in the Kuwait Finder order: Area, Block, Street, House / Building,
// Flat, plus an optional extra line. The saved customer.address is built from the parts
// (see composeAddress) so the POS, labels, emails and driver app read one simple line.

export interface KuwaitAddressParts {
  block: string;
  street: string;
  house: string;
  flat: string;
}

const clean = (s: string, max = 40) => String(s || "").replace(/\s+/g, " ").trim().slice(0, max);

/** "Block 4, Street 12, House 15, Flat 5 · extra line". Always English labels so the shop,
 *  labels and drivers read one format. Max 249 characters (database rule: address under 250). */
export function composeAddress(p: KuwaitAddressParts, extra = ""): string {
  const parts = [
    p.block && `Block ${clean(p.block)}`,
    p.street && `Street ${clean(p.street, 60)}`,
    p.house && `House ${clean(p.house)}`,
    p.flat && `Flat ${clean(p.flat, 10)}`,
  ].filter(Boolean) as string[];
  const x = clean(extra, 120);
  return [parts.join(", "), x].filter(Boolean).join(" · ").slice(0, 249);
}

/** Kuwait areas (English, Arabic) for the Area box suggestions. Free text is still allowed. */
export const KUWAIT_AREAS: [string, string][] = [
  // Capital
  ["Kuwait City", "مدينة الكويت"], ["Sharq", "شرق"], ["Mirqab", "المرقاب"], ["Qibla", "القبلة"],
  ["Dasman", "دسمان"], ["Bneid Al Qar", "بنيد القار"], ["Dasma", "الدسمة"], ["Daiya", "الدعية"],
  ["Shaab", "الشعب"], ["Abdullah Al Salem", "ضاحية عبدالله السالم"], ["Mansouriya", "المنصورية"],
  ["Nuzha", "النزهة"], ["Faiha", "الفيحاء"], ["Qadsiya", "القادسية"], ["Kaifan", "كيفان"],
  ["Shamiya", "الشامية"], ["Rawda", "الروضة"], ["Adailiya", "العديلية"], ["Khaldiya", "الخالدية"],
  ["Qurtuba", "قرطبة"], ["Surra", "السرة"], ["Yarmouk", "اليرموك"], ["Shuwaikh", "الشويخ"],
  ["Shuwaikh Industrial", "الشويخ الصناعية"], ["Granada", "غرناطة"], ["Sulaibikhat", "الصليبخات"],
  ["Doha", "الدوحة"], ["Nahda", "النهضة"], ["Qairawan", "القيروان"], ["Jaber Al Ahmad", "مدينة جابر الأحمد"],
  // Hawalli
  ["Hawalli", "حولي"], ["Salmiya", "السالمية"], ["Jabriya", "الجابرية"], ["Rumaithiya", "الرميثية"],
  ["Salwa", "سلوى"], ["Mishref", "مشرف"], ["Bayan", "بيان"], ["Shaab Al Bahri", "الشعب البحري"],
  ["Shuhada", "الشهداء"], ["Hitteen", "حطين"], ["Siddiq", "الصديق"], ["Salam", "السلام"],
  ["Zahra", "الزهراء"], ["Mubarak Al Abdullah (West Mishref)", "مبارك العبدالله"], ["Maidan Hawalli", "ميدان حولي"],
  // Farwaniya
  ["Farwaniya", "الفروانية"], ["Khaitan", "خيطان"], ["Jleeb Al Shuyoukh", "جليب الشيوخ"],
  ["Abbasiya", "العباسية"], ["Hasawi", "الحساوي"], ["Ardiya", "العارضية"], ["Rabiya", "الرابية"],
  ["Rehab", "الرحاب"], ["Andalous", "الأندلس"], ["Ishbiliya", "اشبيلية"], ["Omariya", "العمرية"],
  ["Riggae", "الرقعي"], ["Ferdous", "الفردوس"], ["Sabah Al Nasser", "صباح الناصر"],
  ["Abdullah Al Mubarak", "عبدالله المبارك"], ["Dhajeej", "الضجيج"], ["Rai", "الري"],
  ["West Abdullah Al Mubarak", "غرب عبدالله المبارك"],
  // Mubarak Al Kabeer
  ["Mubarak Al Kabeer", "مبارك الكبير"], ["Qurain", "القرين"], ["Adan", "العدان"], ["Qusour", "القصور"],
  ["Sabah Al Salem", "صباح السالم"], ["Messila", "المسيلة"], ["Abu Fatira", "أبو فطيرة"],
  ["Fnaitees", "الفنيطيس"], ["Abu Al Hasaniya", "أبو الحصانية"], ["Masayel", "المسايل"],
  // Ahmadi
  ["Ahmadi", "الأحمدي"], ["Fahaheel", "الفحيحيل"], ["Mangaf", "المنقف"], ["Abu Halifa", "أبو حليفة"],
  ["Fintas", "الفنطاس"], ["Egaila", "العقيلة"], ["Mahboula", "المهبولة"], ["Sabahiya", "الصباحية"],
  ["Riqqa", "الرقة"], ["Hadiya", "هدية"], ["Fahad Al Ahmad", "فهد الأحمد"], ["Dhaher", "الظهر"],
  ["Jaber Al Ali", "جابر العلي"], ["Ali Sabah Al Salem", "علي صباح السالم"], ["Sabah Al Ahmad", "صباح الأحمد"],
  ["Khairan", "الخيران"], ["Wafra", "الوفرة"], ["Zour", "الزور"], ["Mina Abdullah", "ميناء عبدالله"],
  ["West Abu Fatira", "غرب أبو فطيرة"],
  ["Dhubaiya", "الضباعية"], ["Julaia", "الجليعة"], ["Bnaider", "بنيدر"], ["Nuwaiseeb", "النويصيب"],
  // Jahra
  ["Jahra", "الجهراء"], ["Saad Al Abdullah", "سعد العبدالله"], ["Naeem", "النعيم"], ["Oyoun", "العيون"],
  ["Qasr", "القصر"], ["Waha", "الواحة"], ["Taima", "تيماء"], ["Nasseem", "النسيم"], ["Sulaibiya", "الصليبية"],
  ["Amghara", "أمغرة"], ["Mutlaa", "المطلاع"], ["Kabd", "كبد"], ["Abdali", "العبدلي"],
];
