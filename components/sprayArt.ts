/* ------------------------------------------------------------------------------------------
   The perfume-note pictures of the "Spray & Smell" show: real photos on a clear background,
   public/images/spray-notes/<key>.webp (256 x 256). They are only downloaded when the show opens.

   To add a picture: save it there as <key>.webp and add a line with its words to NOTE_MAP,
   above any more general line that would catch the same words.
------------------------------------------------------------------------------------------- */

/** Shown for notes that aren't a thing you can photograph (Iso E Super, Solar Notes...). */
const FALLBACK = "aura";

// First match wins, so specific words come before general ones.
const NOTE_MAP: [RegExp, string][] = [
  // Words that contain another note's name
  [/rosewood|palisander/i, "sandal"],
  [/rosemary/i, "rosemary"],
  [/champagne|\bwine\b/i, "grapes"],
  [/pomarose/i, "apple"],
  [/gunpowder|hookah|narghile/i, "incense"],
  [/cotton candy/i, "caramel"],
  [/cotton/i, "musk"],
  [/coffee|espresso|\bcafe\b|mocha|tiramisu|guarana/i, "coffee"],
  [/red pepper berr|pink pepper|rose pepper|schinus/i, "pinkPepper"],

  // Flowers
  [/orange blossom|neroli|orange flower/i, "orangeBlossom"],
  [/tuberose|narcissus|daffodil|jonquil/i, "tuberose"],
  [/ylang|mimosa|\bcassie\b|osmanthus|champaca|marigold|tagetes|immortelle|davana|\bbroom\b/i, "ylang"],
  [/water ?lily|lotus|datura/i, "lily"],
  [/jasmin|sambac|grandiflorum|hedione|tiare|gardenia|magnolia|frangipani|plumeria|lily[- ]of[- ]the[- ]valley|muguet|mahonial|white (flower|floral)|honeysuckle|acacia|black locust|stephanotis|pitt?osporum|chamomile|daisy/i, "jasmine"],
  [/geranium|pelargonium|palmarosa/i, "geranium"],
  [/ros[ea]\b|roses\b|rose(water|hip)|damask|taif/i, "rose"],
  [/lavender|lavandin/i, "lavender"],
  [/vanilla|vanille/i, "vanilla"],
  [/violet|heliotrope|wisteria|bluebell|forget me not/i, "violet"],
  [/iris|orris|lilac|orchid/i, "iris"],
  [/lily|poppy|freesia|h[yi]a[cy][iy]?nth/i, "lily"],
  [/hibiscus/i, "hibiscus"],
  [/carnation|dianthus/i, "carnation"],
  [/peony|sakura|cyclamen|floral|flower|blossom|petal|camell?ia|tulip|sweet pea|hawthorn|hellebore|creeper|mignonette|chrysanthemum|nasturtium|lantana|malva|portulaca|cereus|longoza|linden|boronia/i, "peony"],

  // Leaves, herbs and roots
  [/tobacco|tabac|cigar|\bhay\b/i, "tobaccoLeaf"],
  [/patchouli/i, "patchouli"],
  [/\bteas?\b|earl grey|matcha|\bmate\b/i, "tea"],
  [/rhubarb/i, "rhubarb"],
  [/\blea(f|ves)\b/i, "leaf"],
  [/vetiver|cypriol|nagarmotha|papyrus|earthy/i, "vetiver"],
  [/moss|truffle/i, "oakmoss"],
  [/thyme|tarragon|\bdill\b|herb|aromatic( notes)?$/i, "rosemary"],
  [/mint|basil|\bsage\b|clary|marjoram|oregano|lemongrass|shiso|armoise|artemisia|wormwood|mugwort/i, "mint"],

  // Fruit
  [/lemon|limoncello|cedrat/i, "lemon"],
  [/\blimes?\b|yuzu|citron|calamansi/i, "lime"],
  [/grapefruit|pomelo/i, "grapefruit"],
  [/bergamot|petitgrain|bitter orange/i, "bergamot"],
  [/orange|mandarin|tangerine|clementine|kumquat|chinotto/i, "orange"],
  [/citrus/i, "limeSlice"],
  [/pineapple/i, "pineapple"],
  [/green apple|granny smith/i, "greenApple"],
  [/apple/i, "apple"],
  [/lychee|litchi|dragon fruit|pitahaya/i, "lychee"],
  [/melon|papaya/i, "melon"],
  [/pomegranate/i, "pomegranate"],
  [/\bfigs?\b|dried fruit/i, "fig"],
  [/\bpears?\b|quince/i, "pear"],
  [/peach|apricot|nectarine|persimmon|bellini/i, "peach"],
  [/\bplums?\b|prune|prunol|mirabelle|\bdates?\b|tamarind/i, "plum"],
  [/red ?currant|red fruit/i, "raspberry"],
  [/currant|cassis/i, "blackcurrant"],
  [/juniper|blueberr|bilberr/i, "juniper"],
  [/strawberr/i, "strawberry"],
  [/blackberr|mulberr|dewberr/i, "blackberry"],
  [/gooseberr|\bgrapes?\b/i, "grapes"],
  [/raspberr|berry|berries/i, "raspberry"],
  [/cherry|cherries|amarena/i, "cherry"],
  [/coconut/i, "coconut"],
  [/mango|passion|tropical|guava|banana|kiwi|carambola|fruit/i, "mango"],

  // Spices
  [/cardamom/i, "cardamom"],
  [/saffron|paprika/i, "saffron"],
  [/anise|fennel|licorice|liquorice/i, "anise"],
  [/nutmeg|\bmace\b/i, "nutmeg"],
  [/clove(?!r)|allspice|pimento/i, "cloves"],
  [/ginger|galanga|turmeric/i, "ginger"],
  [/coriander|cilantro|cumin|caraway|curry|fenugreek|ajowan|sesame|(carrot|celery) seed/i, "coriander"],
  [/elemi|balsam(?! fir)/i, "amber"],
  [/cinnamon|spice|spicy|cassia/i, "cinnamon"],
  [/green (bell )?pepper/i, "leaf"],
  [/pepper(?!wood)|timm?ur/i, "pepper"],

  // Sweet things
  [/tonka|coumarin/i, "tonka"],
  [/chocolate|cocoa|cacao/i, "chocolate"],
  [/caramel|toffee|butterscotch|maple|dulce|praline|sugar|candy|gourmand|sweet notes/i, "caramel"],
  [/honey|syrup|nectar|beeswax/i, "honey"],
  [/almond|hazelnut|walnut|\bnuts?\b|pistachio|peanut|chestnut|marron|nougat/i, "almond"],
  [/marshmallow|custard|\bcream\b|cr[eè]me|\bmilk\b|cookie|biscuit|meringue|macaron|cupcake|pann?acotta|chantilly|sorbet|speculoos|drag[eé]e|lactone/i, "vanilla"],

  // Woods, resins and the rest
  [/cashmeran|cashmere|cashmir/i, "cashmere"],
  [/\boud|agarwood|aoud|guaiac|ebony/i, "oud"],
  [/sandal|\bbalsa\b|palo santo|birch|teak|amyris|javanol/i, "sandal"],
  [/smoked|smoky|smoke|\bcade\b|burn/i, "incense"],
  [/cedar|cypress|\bpine\b|spruce|massoia|\bfir\b|\boak\b|wood|mahogany|sequoia|sycamore|\bbeech\b|\bash\b|larch|tamarisk|joshua tree|\bbark\b|iso e/i, "cedar"],
  [/incense|olibanum|myrrh|bakhoor|oriental/i, "incense"],
  [/amb(er|ro(x|f))|labdanum|cistus|benzoin|resin|opopanax|opoponax|copal|copahu|styrax|liquidambar|mastic/i, "amber"],
  [/leather|suede|civet|castoreum|animal/i, "leather"],
  [/musk|ambrette|powder|\bskin\b|velvet|white cloud|clean notes|\bflax\b/i, "musk"],
  [/marine|\bsea|ocean|aqua|water|\bsalt\b|\brain\b|aldehyd|ozon|fresh|\bice\b|mineral|\bcool\b|\bdew\b|calone/i, "water"],
  [/whiske?y|\brh?um\b|cognac|brandy|vodka|\bgin\b|liqu(or|eur)|\bbeer\b|bourbon|absinthe|vermouth|amaretto|martini|campari|curacao|cocktail|\bsake\b/i, "whisky"],
  [/green|fern\b|grass|bamboo|eucalyptus|galbanum|clover|cucumber|tomato|\baloe|\bivy\b|myrtle|olive|cannabis|laurel|nettle|cactus|verbena|angelica|buchu|west indian bay/i, "leaf"],
];

/** The picture for a note ("Turkish Rose" -> "rose"). */
export function artKeyFor(note: string): string {
  for (const [re, key] of NOTE_MAP) if (re.test(note)) return key;
  return FALLBACK;
}

export function artUrl(key: string): string {
  return `/images/spray-notes/${key}.webp`;
}
