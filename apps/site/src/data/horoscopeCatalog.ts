import {
  calculateSunTimes,
  computePanchang,
  loadEphemeris,
  siderealSnapshot,
  SIGNS,
} from '@astro/engine';
import { ZODIAC_SIGN_GUIDES, type ZodiacSignGuide } from './zodiacCatalog.ts';

function cap(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

const HINDI_SIGN_NAMES: Record<string, { hindiDevanagari: string; hinglishName: string }> = {
  aries: { hindiDevanagari: 'मेष राशि', hinglishName: 'Mesh Rashi' },
  taurus: { hindiDevanagari: 'वृषभ राशि', hinglishName: 'Vrishabh Rashi' },
  gemini: { hindiDevanagari: 'मिथुन राशि', hinglishName: 'Mithun Rashi' },
  cancer: { hindiDevanagari: 'कर्क राशि', hinglishName: 'Kark Rashi' },
  leo: { hindiDevanagari: 'सिंह राशि', hinglishName: 'Singh Rashi' },
  virgo: { hindiDevanagari: 'कन्या राशि', hinglishName: 'Kanya Rashi' },
  libra: { hindiDevanagari: 'तुला राशि', hinglishName: 'Tula Rashi' },
  scorpio: { hindiDevanagari: 'वृश्चिक राशि', hinglishName: 'Vrishchik Rashi' },
  sagittarius: { hindiDevanagari: 'धनु राशि', hinglishName: 'Dhanu Rashi' },
  capricorn: { hindiDevanagari: 'मकर राशि', hinglishName: 'Makar Rashi' },
  aquarius: { hindiDevanagari: 'कुंभ राशि', hinglishName: 'Kumbh Rashi' },
  pisces: { hindiDevanagari: 'मीन राशि', hinglishName: 'Meen Rashi' },
};

const LUCKY_COLORS_BY_SIGN: string[] = [
  'Coral Red & Warm Gold',
  'Emerald Green & Cream',
  'Soft Leaf Green & Saffron',
  'Pearl White & Sky Silver',
  'Royal Gold & Warm Amber',
  'Pastel Green & Ivory',
  'Diamond White & Indigo',
  'Deep Maroon & Copper',
  'Saffron Yellow & Ochre',
  'Navy Blue & Charcoal',
  'Electric Teal & Slate',
  'Warm Yellow & Seaform',
];

const LUCKY_NUMBERS_BY_SIGN: number[] = [9, 6, 5, 2, 1, 5, 6, 9, 3, 8, 8, 3];

export interface DailyHoroscopeSignEntry {
  sign: ZodiacSignGuide;
  hindiDevanagari: string;
  hinglishName: string;
  dateStr: string;
  displayDate: string;
  moonTransitHouse: number;
  sunTransitHouse: number;
  jupiterTransitHouse: number;
  saturnTransitHouse: number;
  marsTransitHouse: number;
  venusTransitHouse: number;
  mercuryTransitHouse: number;
  moonGocharTone: 'Strong Momentum' | 'Creative & Balanced' | 'Mindful Pacing';
  scores: {
    overall: number; // 65..96
    career: number; // 1..5
    love: number; // 1..5
    wealth: number; // 1..5
    health: number; // 1..5
  };
  headline: string;
  hinglishSummary: string;
  careerAndFinance: string;
  loveAndRelationships: string;
  wellnessAndRemedy: string;
  luckyColor: string;
  luckyNumber: number;
  faqs: Array<{ question: string; answer: string }>;
}

export interface DailyHoroscopeReport {
  dateStr: string;
  displayDate: string;
  vara: string;
  tithi: string;
  moonSignToday: string;
  nakshatraToday: string;
  sunSignToday: string;
  jupiterSignToday: string;
  saturnSignToday: string;
  signs: DailyHoroscopeSignEntry[];
}

function clampStars(val: number): number {
  return Math.max(3, Math.min(5, Math.round(val)));
}

export async function buildDailyHoroscopeReport(dateOverride?: string): Promise<DailyHoroscopeReport> {
  const eph = await loadEphemeris('astronomy-engine');
  const dateStr =
    dateOverride ??
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y!, m! - 1, d!));
  const dow = utcDate.getUTCDay();
  const displayDate = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(utcDate);

  const sunTimes = calculateSunTimes(dateStr, 28.6139, 77.209, 'Asia/Kolkata');
  const snap = siderealSnapshot(eph, sunTimes.sunriseJdUt, {
    ayanamsa: 'lahiri',
    nodeType: 'mean',
    place: { lat: 28.6139, lon: 77.209 },
  });
  const panchang = computePanchang(snap.grahas.sun.lon, snap.grahas.moon.lon, dow);

  const moonIdx = snap.grahas.moon.signIndex;
  const sunIdx = snap.grahas.sun.signIndex;
  const jupIdx = snap.grahas.jupiter.signIndex;
  const satIdx = snap.grahas.saturn.signIndex;
  const marIdx = snap.grahas.mars.signIndex;
  const venIdx = snap.grahas.venus.signIndex;
  const merIdx = snap.grahas.mercury.signIndex;

  const moonSignToday = cap(SIGNS[moonIdx]!);
  const nakshatraToday = cap(snap.grahas.moon.nakshatra);
  const sunSignToday = cap(SIGNS[sunIdx]!);
  const jupiterSignToday = cap(SIGNS[jupIdx]!);
  const saturnSignToday = cap(SIGNS[satIdx]!);

  const signs: DailyHoroscopeSignEntry[] = ZODIAC_SIGN_GUIDES.map((sign) => {
    const i = sign.index;
    const h = (tIdx: number) => ((tIdx - i + 12) % 12) + 1;
    const moonH = h(moonIdx);
    const sunH = h(sunIdx);
    const jupH = h(jupIdx);
    const satH = h(satIdx);
    const marH = h(marIdx);
    const venH = h(venIdx);
    const merH = h(merIdx);

    const isFavorableMoon = [1, 3, 6, 7, 10, 11].includes(moonH);
    const isSteadyMoon = [2, 5, 9].includes(moonH);
    const moonGocharTone: DailyHoroscopeSignEntry['moonGocharTone'] = isFavorableMoon
      ? 'Strong Momentum'
      : isSteadyMoon
        ? 'Creative & Balanced'
        : 'Mindful Pacing';

    const jupBoost = [2, 5, 7, 9, 11].includes(jupH) ? 1 : 0;
    const venBoost = [1, 2, 4, 5, 7, 9, 11].includes(venH) ? 1 : 0;
    const merBoost = [2, 4, 6, 8, 10, 11].includes(merH) ? 1 : 0;
    const baseStars = isFavorableMoon ? 4.5 : isSteadyMoon ? 4 : 3.5;

    const career = clampStars(baseStars + (merBoost ? 0.5 : 0));
    const love = clampStars((isFavorableMoon ? 4.2 : 3.6) + (venBoost ? 0.8 : 0));
    const wealth = clampStars(baseStars + (jupBoost ? 0.8 : 0));
    const health = clampStars(moonH === 8 || satH === 1 || satH === 8 ? 3.2 : 4.3);
    const overall = Math.min(96, Math.max(70, Math.round(((career + love + wealth + health) / 20) * 100)));

    const hindiMeta = HINDI_SIGN_NAMES[sign.slug]!;
    const luckyColor = LUCKY_COLORS_BY_SIGN[i]!;
    const luckyNumber = LUCKY_NUMBERS_BY_SIGN[i]!;

    const headline =
      moonH === 8
        ? `${sign.englishName} (${hindiMeta.hinglishName}) navigates a thoughtful, introspective Moon transit—prioritize steady closure over rushed launches.`
        : isFavorableMoon
          ? `${sign.englishName} (${hindiMeta.hinglishName}) gets an energizing House ${moonH} Moon boost alongside ${nakshatraToday} Nakshatra momentum.`
          : `${sign.englishName} (${hindiMeta.hinglishName}) shines in steady creativity, dialogue, and measured progress under today’s ${panchang.tithi.paksha} ${panchang.tithi.name}.`;

    const hinglishSummary =
      moonH === 8
        ? `${hindiMeta.hinglishName} (${hindiMeta.hindiDevanagari}) ke liye aaj Chandra ${moonH}th Bhav (Chandrashtama) mein hai—bade financial ya ego risks se bachein, pending kaam shanti se poora karein aur Hanuman Chalisa ya dhyan se din santulit rakhein.`
        : isFavorableMoon
          ? `${hindiMeta.hinglishName} (${hindiMeta.hindiDevanagari}) walon ke liye aaj ka din kaafi positive aur active rahega—Chandra House ${moonH} aur Guru House ${jupH} se kaam, parivaar aur naye samvaad mein accha sahyog milega.`
          : `${hindiMeta.hinglishName} (${hindiMeta.hindiDevanagari}) ke liye aaj ${nakshatraToday} Nakshatra mein soch-samajh kar aage badhna laabhdayak rahega—kaam par focus aur apnon se naram baat-cheet din ko shubh banayegi.`;

    const careerAndFinance = `Transiting Moon energizes your ${moonH}th house while Mercury activates House ${merH} and Jupiter guards House ${jupH}. ${
      career >= 4
        ? 'Ideal window for crisp client calls, clearing pending reviews, and organizing Q4/2027 budgeting calmly.'
        : 'Keep deadlines realistic, avoid last-minute speculative risk, and double-check written numbers.'
    }`;

    const loveAndRelationships = `With Venus moving through your ${venH}th house and Moon in the ${moonH}th from your Rashi, ${
      love >= 4
        ? 'warm conversations, date plans, and family diplomacy land naturally when you listen closely first.'
        : 'give loved ones generous patience around busy schedules rather than forcing heavy emotional debates tonight.'
    }`;

    const wellnessAndRemedy = `${
      satH === 1 || satH === 12 || satH === 2
        ? 'Because Saturn transits your Sade Sati zone, keep dinner light, guard sleep consistency, and take quiet evening walks. '
        : ''
    }Grounding practice (*Upay*): Offer gratitude at sunrise, wear or carry a touch of ${luckyColor.toLowerCase()}, and recite calm breathwork or mantra aligned with ${sign.ruler}.`;

    const faqs = [
      {
        question: `What is today’s ${sign.englishName} (${hindiMeta.hinglishName}) horoscope score & lucky colour?`,
        answer: `For ${displayDate}, ${sign.englishName} (${hindiMeta.hinglishName}) scores ${overall}% overall momentum with Moon transiting House ${moonH} in ${moonSignToday} (${nakshatraToday} Nakshatra). Lucky colours are ${luckyColor} and lucky number is ${luckyNumber}.`,
      },
      {
        question: `Should I read Daily Horoscope by my Vedic Moon Sign (Rashi) or Sun Sign?`,
        answer: `In Vedic Jyotish (and Indian Aaj Ka Rashifal), always read daily, weekly, and 2026–2027 Gochar predictions from your Sidereal Moon Sign (${hindiMeta.hinglishName}) and Rising Lagna—not Western Sun-sign dates.`,
      },
      {
        question: `Where are Jupiter & Saturn transiting for ${sign.englishName} today?`,
        answer: `Under today’s Lahiri sky, Jupiter transits your ${jupH}th house (${jupiterSignToday}) and Saturn transits your ${satH}th house (${saturnSignToday}). Pair transits with your running Vimshottari Mahadasha for personal accuracy.`,
      },
    ];

    return {
      sign,
      hindiDevanagari: hindiMeta.hindiDevanagari,
      hinglishName: hindiMeta.hinglishName,
      dateStr,
      displayDate,
      moonTransitHouse: moonH,
      sunTransitHouse: sunH,
      jupiterTransitHouse: jupH,
      saturnTransitHouse: satH,
      marsTransitHouse: marH,
      venusTransitHouse: venH,
      mercuryTransitHouse: merH,
      moonGocharTone,
      scores: { overall, career, love, wealth, health },
      headline,
      hinglishSummary,
      careerAndFinance,
      loveAndRelationships,
      wellnessAndRemedy,
      luckyColor,
      luckyNumber,
      faqs,
    };
  });

  return {
    dateStr,
    displayDate,
    vara: panchang.wara.name,
    tithi: `${panchang.tithi.paksha} ${panchang.tithi.name}`,
    moonSignToday,
    nakshatraToday,
    sunSignToday,
    jupiterSignToday,
    saturnSignToday,
    signs,
  };
}
