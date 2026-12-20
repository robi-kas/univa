/**
 * Accurate Ethiopia administrative structure: all 12 regional states + 2 chartered cities,
 * with major cities/towns in English & Amharic. Default storefront hub: Sidama → Hawassa.
 * Supports an "other" option for both region and city so customers anywhere can type custom values.
 */
export type EtCity = { id: string; en: string; am: string };
export type EtRegion = { id: string; en: string; am: string; cities: EtCity[] };

export const DEFAULT_REGION = 'sidama';
export const DEFAULT_CITY = 'hawassa';
export const OTHER_VALUE = 'other';

export const ET_REGIONS: EtRegion[] = [
  {
    id: 'sidama',
    en: 'Sidama',
    am: 'ሲዳማ',
    cities: [
      { id: 'hawassa', en: 'Hawassa', am: 'ሐዋሳ' },
      { id: 'yirgalem', en: 'Yirgalem', am: 'ይርጋለም' },
      { id: 'aleta-wondo', en: 'Aleta Wondo', am: 'አለታ ወንዶ' },
      { id: 'daye', en: 'Daye (Bensa)', am: 'ዳዬ (ቤንሳ)' },
      { id: 'chuko', en: 'Chuko', am: 'ጩኮ' },
      { id: 'lekku', en: 'Lekku', am: 'ለኩ' },
      { id: 'hula', en: 'Hula (Hagereselam)', am: 'ሁላ (ሀገረሰላም)' },
      { id: 'wondo-genet', en: 'Wondo Genet', am: 'ወንዶ ገነት' },
      { id: 'arbegona', en: 'Arbegona', am: 'አርበጎና' },
      { id: 'dilla-zuria', en: 'Dore Bafana', am: 'ዶሬ ባፋና' },
    ],
  },
  {
    id: 'addis-ababa',
    en: 'Addis Ababa',
    am: 'አዲስ አበባ',
    cities: [
      { id: 'bole', en: 'Bole', am: 'ቦሌ' },
      { id: 'kirkos', en: 'Kirkos', am: 'ቂርቆስ' },
      { id: 'yeka', en: 'Yeka', am: 'የካ' },
      { id: 'arada', en: 'Arada', am: 'አራዳ' },
      { id: 'nifas-silk', en: 'Nifas Silk-Lafto', am: 'ንፋስ ስልክ ላፍቶ' },
      { id: 'kolfe-keranio', en: 'Kolfe Keranio', am: 'ኮልፌ ቀራኒዮ' },
      { id: 'akaky-kaliti', en: 'Akaky Kaliti', am: 'አቃቂ ቃሊቲ' },
      { id: 'gullele', en: 'Gullele', am: 'ጉለሌ' },
      { id: 'lideta', en: 'Lideta', am: 'ልደታ' },
      { id: 'addis-ketema', en: 'Addis Ketema', am: 'አዲስ ከተማ' },
      { id: 'lemi-kura', en: 'Lemi Kura', am: 'ለሚ ኩራ' },
    ],
  },
  {
    id: 'oromia',
    en: 'Oromia',
    am: 'ኦሮሚያ',
    cities: [
      { id: 'shashamane', en: 'Shashamane', am: 'ሻሸመኔ' },
      { id: 'adama', en: 'Adama (Nazret)', am: 'አዳማ (ናዝሬት)' },
      { id: 'bishoftu', en: 'Bishoftu (Debre Zeit)', am: 'ቢሾፍቱ (ደብረ ዘይት)' },
      { id: 'jimma', en: 'Jimma', am: 'ጅማ' },
      { id: 'nekemte', en: 'Nekemte', am: 'ነቀምቴ' },
      { id: 'asella', en: 'Asella', am: 'አሰላ' },
      { id: 'ziway', en: 'Batu (Ziway)', am: 'ባቱ (ዝዋይ)' },
      { id: 'bale-robe', en: 'Bale Robe', am: 'ባሌ ሮቤ' },
      { id: 'ambo', en: 'Ambo', am: 'አምቦ' },
      { id: 'haramaya', en: 'Haramaya', am: 'ሐረማያ' },
      { id: 'modjo', en: 'Mojo', am: 'ሞጆ' },
      { id: 'sebeta', en: 'Sheger City (Sebeta)', am: 'ሸገር ከተማ (ሰበታ)' },
      { id: 'burayu', en: 'Burayu', am: 'ቡራዩ' },
      { id: 'sululta', en: 'Sululta', am: 'ሱሉልታ' },
      { id: 'yabello', en: 'Yabello', am: 'ያቤሎ' },
      { id: 'moyale', en: 'Moyale', am: 'ሞያሌ' },
      { id: 'negele-borana', en: 'Negele Borana', am: 'ነገሌ ቦረና' },
      { id: 'goba', en: 'Goba', am: 'ጎባ' },
      { id: 'chiro', en: 'Chiro', am: 'ጭሮ' },
      { id: 'metu', en: 'Metu', am: 'መቱ' },
    ],
  },
  {
    id: 'south-ethiopia',
    en: 'South Ethiopia',
    am: 'ደቡብ ኢትዮጵያ',
    cities: [
      { id: 'wolaita-sodo', en: 'Wolaita Sodo', am: 'ወላይታ ሶዶ' },
      { id: 'arba-minch', en: 'Arba Minch', am: 'አርባ ምንጭ' },
      { id: 'dilla', en: 'Dilla', am: 'ዲላ' },
      { id: 'jinka', en: 'Jinka', am: 'ጂንካ' },
      { id: 'sawla', en: 'Sawla', am: 'ሳውላ' },
      { id: 'karat', en: 'Karat (Konso)', am: 'ካራት (ኮንሶ)' },
      { id: 'yirgacheffe', en: 'Yirgacheffe', am: 'ይርጋጨፌ' },
      { id: 'areka', en: 'Areka', am: 'አረካ' },
      { id: 'boditi', en: 'Boditi', am: 'ቦዲቲ' },
      { id: 'chencha', en: 'Chencha', am: 'ጨንቻ' },
    ],
  },
  {
    id: 'central-ethiopia',
    en: 'Central Ethiopia',
    am: 'ማዕከላዊ ኢትዮጵያ',
    cities: [
      { id: 'hosanna', en: 'Hosanna', am: 'ሆሳዕና' },
      { id: 'worabe', en: 'Worabe', am: 'ወራቤ' },
      { id: 'butajira', en: 'Butajira', am: 'ቡታጅራ' },
      { id: 'wolkite', en: 'Wolkite', am: 'ወልቂጤ' },
      { id: 'durame', en: 'Durame', am: 'ዱራሜ' },
      { id: 'halaba-kulito', en: 'Halaba Kulito', am: 'ሀላባ ቁሊቶ' },
      { id: 'shinshicho', en: 'Shinshicho', am: 'ሽንሽቾ' },
      { id: 'agenna', en: 'Agenna', am: 'አገና' },
    ],
  },
  {
    id: 'southwest-ethiopia',
    en: 'Southwest Ethiopia',
    am: 'ደቡብ ምዕራብ ኢትዮጵያ',
    cities: [
      { id: 'bonga', en: 'Bonga', am: 'ቦንጋ' },
      { id: 'mizan-teferi', en: 'Mizan Teferi', am: 'ሚዛን ተፈሪ' },
      { id: 'tepi', en: 'Tepi', am: 'ቴፒ' },
      { id: 'tercha', en: 'Tercha', am: 'ተርጫ' },
      { id: 'masha', en: 'Masha', am: 'ማሻ' },
    ],
  },
  {
    id: 'amhara',
    en: 'Amhara',
    am: 'አማራ',
    cities: [
      { id: 'bahir-dar', en: 'Bahir Dar', am: 'ባህር ዳር' },
      { id: 'gondar', en: 'Gondar', am: 'ጎንደር' },
      { id: 'dessie', en: 'Dessie', am: 'ደሴ' },
      { id: 'kombolcha', en: 'Kombolcha', am: 'ኮምቦልቻ' },
      { id: 'debre-birhan', en: 'Debre Birhan', am: 'ደብረ ብርሃን' },
      { id: 'debre-markos', en: 'Debre Markos', am: 'ደብረ ማርቆስ' },
      { id: 'woldia', en: 'Woldia', am: 'ወልዲያ' },
      { id: 'lalibela', en: 'Lalibela', am: 'ላሊበላ' },
      { id: 'debre-tabor', en: 'Debre Tabor', am: 'ደብረ ታቦር' },
      { id: 'finote-selam', en: 'Finote Selam', am: 'ፍኖተ ሰላም' },
    ],
  },
  {
    id: 'tigray',
    en: 'Tigray',
    am: 'ትግራይ',
    cities: [
      { id: 'mekelle', en: 'Mekelle', am: 'መቀሌ' },
      { id: 'adigrat', en: 'Adigrat', am: 'አዲግራት' },
      { id: 'axum', en: 'Axum', am: 'አክሱም' },
      { id: 'shire', en: 'Shire (Inda Selassie)', am: 'ሽሬ' },
      { id: 'adwa', en: 'Adwa', am: 'አድዋ' },
      { id: 'alamata', en: 'Alamata', am: 'አላማጣ' },
    ],
  },
  {
    id: 'dire-dawa',
    en: 'Dire Dawa',
    am: 'ድሬዳዋ',
    cities: [
      { id: 'dire-dawa-city', en: 'Dire Dawa', am: 'ድሬዳዋ' },
      { id: 'melka-jebdu', en: 'Melka Jebdu', am: 'መልካ ጀብዱ' },
    ],
  },
  {
    id: 'harari',
    en: 'Harari',
    am: 'ሐረሪ',
    cities: [
      { id: 'harar', en: 'Harar', am: 'ሐረር' },
    ],
  },
  {
    id: 'somali',
    en: 'Somali',
    am: 'ሶማሌ',
    cities: [
      { id: 'jijiga', en: 'Jijiga', am: 'ጅግጅጋ' },
      { id: 'gode', en: 'Gode', am: 'ጎዴ' },
      { id: 'kebri-dehar', en: 'Kebri Dehar', am: 'ቀብሪ ደሃር' },
      { id: 'degehabur', en: 'Degehabur', am: 'ደገሃቡር' },
      { id: 'tog-wajaale', en: 'Wajaale', am: 'ዋጃሌ' },
    ],
  },
  {
    id: 'afar',
    en: 'Afar',
    am: 'አፋር',
    cities: [
      { id: 'semera', en: 'Semera', am: 'ሰመራ' },
      { id: 'logia', en: 'Logia', am: 'ሎጊያ' },
      { id: 'asayita', en: 'Asayita', am: 'አሳይታ' },
      { id: 'awash', en: 'Awash', am: 'አዋሽ' },
      { id: 'dubti', en: 'Dubti', am: 'ዱብቲ' },
    ],
  },
  {
    id: 'benishangul-gumuz',
    en: 'Benishangul-Gumuz',
    am: 'ቤኒሻንጉል ጉሙዝ',
    cities: [
      { id: 'assosa', en: 'Assosa', am: 'አሶሳ' },
      { id: 'gilgel-beles', en: 'Gilgel Beles', am: 'ግልገል በለስ' },
      { id: 'metekel', en: 'Chagni / Metekel', am: 'መተከል' },
      { id: 'kamashi', en: 'Kamashi', am: 'ካማሺ' },
    ],
  },
  {
    id: 'gambela',
    en: 'Gambela',
    am: 'ጋምቤላ',
    cities: [
      { id: 'gambela-city', en: 'Gambela', am: 'ጋምቤላ' },
      { id: 'itang', en: 'Itang', am: 'ኢታንግ' },
      { id: 'abobo', en: 'Abobo', am: 'አቦቦ' },
    ],
  },
];

export const regionById = (id: string) => ET_REGIONS.find((r) => r.id === id);

/** Compact JSON payload for progressive cascading selects in `public/app.js`. */
export const regionsPayload = (lang: 'en' | 'am') =>
  JSON.stringify(
    Object.fromEntries(
      ET_REGIONS.map((r) => [r.id, r.cities.map((c) => [c.id, lang === 'am' ? c.am : c.en])]),
    ),
  );

/** Formats structured delivery address from region + city + specific landmark, supporting custom "Other" values. */
export function composeDeliveryAddress(
  lang: 'en' | 'am',
  regionId: string,
  regionOther: string,
  cityId: string,
  cityOther: string,
  specific: string,
): { ok: true; formatted: string } | { ok: false; field: 'region' | 'city' | 'address' } {
  let regionLabel = '';
  if (regionId === OTHER_VALUE) {
    if (regionOther.length < 2) return { ok: false, field: 'region' };
    regionLabel = regionOther;
  } else {
    const r = regionById(regionId);
    if (!r) return { ok: false, field: 'region' };
    regionLabel = lang === 'am' ? r.am : r.en;
  }

  let cityLabel = '';
  if (cityId === OTHER_VALUE || regionId === OTHER_VALUE) {
    if (cityOther.length < 2) return { ok: false, field: 'city' };
    cityLabel = cityOther;
  } else {
    const r = regionById(regionId)!;
    const c = r.cities.find((x) => x.id === cityId);
    if (!c) return { ok: false, field: 'city' };
    cityLabel = lang === 'am' ? c.am : c.en;
  }

  if (specific.length < 4 || specific.length > 200) return { ok: false, field: 'address' };
  const formatted = `${regionLabel}, ${cityLabel} — ${specific}`.slice(0, 260);
  return { ok: true, formatted };
}
