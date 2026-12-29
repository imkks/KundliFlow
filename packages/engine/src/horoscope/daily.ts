import { type EphemerisProvider } from '../ephemeris/types.js';
import { SIGNS as ANGLE_SIGNS, type Sign } from '../angles.js';
import { SIGN_LORDS } from '../natal/types.js';
import { computePanchang } from '../panchang/index.js';
import { siderealSnapshot } from '../sidereal.js';
import { calculateSunTimes } from '../timequality/suntimes.js';

export type { Sign };

function capWords(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

const HINDI_SIGN_NAMES: Record<Sign, { hindiDevanagari: string; hinglishName: string }> = {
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

const LUCKY_COLORS_BY_SIGN: readonly string[] = [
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
  'Warm Yellow & Seafoam',
];

const LUCKY_NUMBERS_BY_SIGN: readonly number[] = [9, 6, 5, 2, 1, 5, 6, 9, 3, 8, 8, 3];

export interface EngineDailyHoroscopeSignEntry {
  index: number;
  slug: Sign;
  englishName: string;
  ruler: string;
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
    overall: number;
    career: number;
    love: number;
    wealth: number;
    health: number;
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

export interface EngineDailyHoroscopeReport {
  dateStr: string;
  displayDate: string;
  vara: string;
  tithi: string;
  moonSignToday: string;
  nakshatraToday: string;
  sunSignToday: string;
  jupiterSignToday: string;
  saturnSignToday: string;
  signs: EngineDailyHoroscopeSignEntry[];
}

function clampStars(val: number): number {
  return Math.max(3, Math.min(5, Math.round(val)));
}

export function currentCalendarDateInTz(tzId = 'Asia/Kolkata'): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: tzId,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function computeDailyHoroscopeReport(
  eph: EphemerisProvider,
  options?: {
    dateStr?: string;
    tzId?: string;
    lat?: number;
    lon?: number;
  },
): EngineDailyHoroscopeReport {
  const tzId = options?.tzId?.trim() || 'Asia/Kolkata';
  const lat = Number.isFinite(options?.lat) ? Number(options!.lat) : 28.6139;
  const lon = Number.isFinite(options?.lon) ? Number(options!.lon) : 77.209;
  const dateStr =
    options?.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(options.dateStr)
      ? options.dateStr
      : currentCalendarDateInTz(tzId);

  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y!, m! - 1, d!, 12, 0, 0));
  const dow = utcDate.getUTCDay();
  const displayDate = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(utcDate);

  const sunTimes = calculateSunTimes(dateStr, lat, lon, tzId);
  const snap = siderealSnapshot(eph, sunTimes.sunriseJdUt, {
    ayanamsa: 'lahiri',
    nodeType: 'mean',
    place: { lat, lon },
  });
  const panchang = computePanchang(snap.grahas.sun.lon, snap.grahas.moon.lon, dow);

  const moonIdx = snap.grahas.moon.signIndex;
  const sunIdx = snap.grahas.sun.signIndex;
  const jupIdx = snap.grahas.jupiter.signIndex;
  const satIdx = snap.grahas.saturn.signIndex;
  const marIdx = snap.grahas.mars.signIndex;
  const venIdx = snap.grahas.venus.signIndex;
  const merIdx = snap.grahas.mercury.signIndex;

  const moonSignToday = capWords(ANGLE_SIGNS[moonIdx]!);
  const nakshatraToday = capWords(snap.grahas.moon.nakshatra);
  const sunSignToday = capWords(ANGLE_SIGNS[sunIdx]!);
  const jupiterSignToday = capWords(ANGLE_SIGNS[jupIdx]!);
  const saturnSignToday = capWords(ANGLE_SIGNS[satIdx]!);

  const signs: EngineDailyHoroscopeSignEntry[] = ANGLE_SIGNS.map((slug, i) => {
    const englishName = capWords(slug);
    const ruler = capWords(SIGN_LORDS[i]!);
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
    const moonGocharTone: EngineDailyHoroscopeSignEntry['moonGocharTone'] = isFavorableMoon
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

    const hindiMeta = HINDI_SIGN_NAMES[slug];
    const luckyColor = LUCKY_COLORS_BY_SIGN[i]!;
    const luckyNumber = LUCKY_NUMBERS_BY_SIGN[i]!;

    const headline =
      moonH === 8
        ? `${englishName} (${hindiMeta.hinglishName}) navigates a thoughtful, introspective Moon transit—prioritize steady closure over rushed launches.`
        : isFavorableMoon
          ? `${englishName} (${hindiMeta.hinglishName}) gets an energizing House ${moonH} Moon boost alongside ${nakshatraToday} Nakshatra momentum.`
          : `${englishName} (${hindiMeta.hinglishName}) shines in steady creativity, dialogue, and measured progress under today’s ${panchang.tithi.paksha} ${panchang.tithi.name}.`;

    const hinglishSummary =
      moonH === 8
        ? `${hindiMeta.hinglishName} (${hindiMeta.hindiDevanagari}) ke liye aaj Chandra ${moonH}th Bhav (Chandrashtama) mein hai—bade financial ya ego risks se bachein, pending kaam shanti se poora karein aur Hanuman Chalisa ya dhyan se din santulit rakhein.`
        : isFavorableMoon
          ? `${hindiMeta.hinglishName} (${hindiMeta.hindiDevanagari}) walon ke liye aaj ka din kaafi positive aur active rahega—Chandra House ${moonH} aur Guru House ${jupH} se kaam, parivaar aur naye samvaad mein accha sahyog milega.`
          : `${hindiMeta.hinglishName} (${hindiMeta.hindiDevanagari}) ke liye aaj ${nakshatraToday} Nakshatra mein soch-samajh kar aage badhna laabhdayak rahega—kaam par focus aur apnon se naram baat-cheet din ko shubh banayegi.`;

    // Four stars is also the rounded minimum. Use the underlying transits
    // to distinguish mixed days from days when the indicators agree.
    const work = isFavorableMoon && merBoost
      ? 'Use a client call or review to ask for a specific decision.'
      : merBoost ? 'Follow up on an unfinished discussion and confirm the next step in writing.'
      : isFavorableMoon ? 'Finish one visible piece of work and double-check the details before sharing it.'
      : 'Leave room in your schedule to revise a deadline or check a detail.';
    const money = jupBoost ? 'Review progress on a savings goal.' : 'Check one recurring expense against your plans.';
    const careerAndFinance = 'The Moon is in House ' + moonH + ', Mercury in House ' + merH +
      ' and Jupiter in House ' + jupH + '. ' + work + ' ' + money;

    const connection = isFavorableMoon && venBoost
      ? 'Make a concrete plan together and check that the timing works for both of you.'
      : venBoost ? 'Show appreciation for something specific a loved one did this week.'
      : isFavorableMoon ? 'Reach out to someone you miss and leave space for them to respond.'
      : 'Check whether the other person has time to talk before raising a sensitive subject.';
    const loveAndRelationships = 'Venus is in House ' + venH + ' and the Moon in House ' + moonH +
      ' from your sign. ' + connection;

    const wellnessAndRemedy = `${
      satH === 1 || satH === 12 || satH === 2
        ? 'Because Saturn transits your Sade Sati zone, keep dinner light, guard sleep consistency, and take quiet evening walks. '
        : ''
    }Grounding practice (Upay): Offer gratitude at sunrise, wear or carry a touch of ${luckyColor.toLowerCase()}, and recite calm breathwork or mantra aligned with ${ruler}.`;

    const faqs = [
      {
        question: `What is today’s ${englishName} (${hindiMeta.hinglishName}) horoscope score & lucky colour?`,
        answer: `For ${displayDate}, ${englishName} (${hindiMeta.hinglishName}) has a daily theme score of ${overall}/100 with Moon transiting House ${moonH} in ${moonSignToday} (${nakshatraToday} Nakshatra). Lucky colours are ${luckyColor} and lucky number is ${luckyNumber}.`,
      },
      {
        question: `Should I read Daily Horoscope by my Vedic Moon Sign (Rashi) or Sun Sign?`,
        answer: `In Vedic Jyotish (and Indian Aaj Ka Rashifal), always read daily, weekly, and 2026–2027 Gochar predictions from your Sidereal Moon Sign (${hindiMeta.hinglishName}) and Rising Lagna—not Western Sun-sign dates.`,
      },
      {
        question: `Where are Jupiter & Saturn transiting for ${englishName} today?`,
        answer: `Under today’s Lahiri sky, Jupiter transits House ${jupH} (${jupiterSignToday}) and Saturn transits House ${satH} (${saturnSignToday}). Pair transits with your running Vimshottari Mahadasha for personal accuracy.`,
      },
    ];

    return {
      index: i,
      slug,
      englishName,
      ruler,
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
