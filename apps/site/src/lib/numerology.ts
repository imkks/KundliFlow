export interface NumerologyNumberProfile {
  number: number;
  vedicPlanet: string;
  sanskritName: string;
  archetype: string;
  coreStrengths: string;
  watchOuts: string;
  luckyColors: string;
  luckyDays: string;
  friendlyNumbers: number[];
  neutralNumbers: number[];
  challengingNumbers: number[];
  personalYear2027Theme: string;
}

export const NUMEROLOGY_PROFILES: Record<number, NumerologyNumberProfile> = {
  1: {
    number: 1,
    vedicPlanet: 'Sun (Surya)',
    sanskritName: 'Surya',
    archetype: 'The Pioneer & Sovereign Leader',
    coreStrengths: 'Independent judgment, executive drive, original initiative, natural visibility in leadership.',
    watchOuts: 'Impatience with slow collaborators, ego clashes with authority figures, overworking without delegation.',
    luckyColors: 'Warm Gold, Saffron, Copper',
    luckyDays: 'Sunday, Monday',
    friendlyNumbers: [1, 2, 3, 5, 9],
    neutralNumbers: [4, 7],
    challengingNumbers: [6, 8],
    personalYear2027Theme: '2027 (Universal 11/2) asks solo builders to turn independent ideas into collaborative partnerships.',
  },
  2: {
    number: 2,
    vedicPlanet: 'Moon (Chandra)',
    sanskritName: 'Chandra',
    archetype: 'The Diplomat & Creative Intuitive',
    coreStrengths: 'Emotional intelligence, mediation, artistic sensitivity, timing, and strong public rapport.',
    watchOuts: 'Overthinking others’ reactions, mood fluctuations, delaying bold decisions for consensus.',
    luckyColors: 'Pearl White, Silver, Pale Green',
    luckyDays: 'Monday, Friday',
    friendlyNumbers: [1, 2, 3, 5],
    neutralNumbers: [6, 7],
    challengingNumbers: [4, 8, 9],
    personalYear2027Theme: 'Deep resonance with 2027 (Moon Universal Year)—major creative clarity, domestic warmth, and intuition rewards.',
  },
  3: {
    number: 3,
    vedicPlanet: 'Jupiter (Guru)',
    sanskritName: 'Brihaspati',
    archetype: 'The Teacher, Strategist & Expander',
    coreStrengths: 'Wisdom, persuasion, financial optimism, teaching, legal/advisory authority, and ethical clarity.',
    watchOuts: 'Spreading attention across too many projects, over-promising, neglecting boring routine execution.',
    luckyColors: 'Saffron Yellow, Cream, Amber',
    luckyDays: 'Thursday, Tuesday',
    friendlyNumbers: [1, 2, 3, 9],
    neutralNumbers: [5, 7],
    challengingNumbers: [4, 6, 8],
    personalYear2027Theme: 'Strong expansion through teaching, publishing, and high-trust advisory alliances during 2027.',
  },
  4: {
    number: 4,
    vedicPlanet: 'Rahu (North Node)',
    sanskritName: 'Rahu',
    archetype: 'The Systems Rebel & Tech Disruptor',
    coreStrengths: 'Unconventional engineering, sharp pattern recognition, questioning stagnation, scaling digital systems.',
    watchOuts: 'Sudden restlessness, contrarian impulses, or scattered changes without finishing foundations.',
    luckyColors: 'Electric Blue, Smoke Grey, Charcoal',
    luckyDays: 'Saturday, Wednesday',
    friendlyNumbers: [1, 5, 6, 7],
    neutralNumbers: [4, 8],
    challengingNumbers: [2, 3, 9],
    personalYear2027Theme: '2027 tests patience—lock down processes, compliance, and savings before chasing shiny pivots.',
  },
  5: {
    number: 5,
    vedicPlanet: 'Mercury (Budha)',
    sanskritName: 'Budha',
    archetype: 'The Communicator, Trader & Polymath',
    coreStrengths: 'Adaptability, persuasive speech, commerce, humor, networking speed, and financial agility.',
    watchOuts: 'Commitment hesitation, scattered calendar, nervous burnout from over-stimulation.',
    luckyColors: 'Emerald Green, Turquoise, Ivory',
    luckyDays: 'Wednesday, Friday',
    friendlyNumbers: [1, 2, 5, 6],
    neutralNumbers: [3, 4, 7],
    challengingNumbers: [8, 9],
    personalYear2027Theme: 'High velocity in media, trade, and travel; anchor relationships so speed never feels flaky.',
  },
  6: {
    number: 6,
    vedicPlanet: 'Venus (Shukra)',
    sanskritName: 'Shukra',
    archetype: 'The Aesthete, Harmonizer & Luxury Builder',
    coreStrengths: 'Magnetism, design taste, hospitality, family loyalty, luxury brands, and balanced diplomacy.',
    watchOuts: 'People-pleasing, indulgent spending, ignoring red flags to preserve comfort.',
    luckyColors: 'Rose White, Pastel Blue, Emerald',
    luckyDays: 'Friday, Wednesday',
    friendlyNumbers: [4, 5, 6, 8],
    neutralNumbers: [2, 7, 9],
    challengingNumbers: [1, 3],
    personalYear2027Theme: 'Golden 2027 window for relationships, aesthetic ventures, and turning design or lifestyle skill into revenue.',
  },
  7: {
    number: 7,
    vedicPlanet: 'Ketu (South Node)',
    sanskritName: 'Ketu',
    archetype: 'The Researcher, Mystic & Deep Specialist',
    coreStrengths: 'Laser analytical intuition, spiritual depth, data mastery, surgical honesty, independent research.',
    watchOuts: 'Emotional detachment, cynicism during misunderstandings, guarding privacy too tightly.',
    luckyColors: 'Mist White, Light Yellow, Pale Gold',
    luckyDays: 'Monday, Thursday',
    friendlyNumbers: [1, 2, 4, 6],
    neutralNumbers: [3, 5, 7],
    challengingNumbers: [8, 9],
    personalYear2027Theme: 'Quiet mastery year in 2027—publish deep work, upgrade credentials, and trust gut timing over hype.',
  },
  8: {
    number: 8,
    vedicPlanet: 'Saturn (Shani)',
    sanskritName: 'Shani',
    archetype: 'The Executor, Karmic Judge & Institutional Builder',
    coreStrengths: 'Relentless endurance, justice, capital discipline, crisis management, long-term compound wealth.',
    watchOuts: 'Carrying everyone’s burden silently, delayed vulnerability, harsh self-criticism.',
    luckyColors: 'Midnight Blue, Slate, Matte Black',
    luckyDays: 'Saturday, Friday',
    friendlyNumbers: [4, 5, 6, 8],
    neutralNumbers: [3, 7],
    challengingNumbers: [1, 2, 9],
    personalYear2027Theme: '2027 harvests disciplined groundwork—stay patient in Q1 and cement long-horizon contracts from Q3 onward.',
  },
  9: {
    number: 9,
    vedicPlanet: 'Mars (Mangala)',
    sanskritName: 'Mangala',
    archetype: 'The Warrior, Humanitarian & Protector',
    coreStrengths: 'Fearless advocacy, athletic stamina, protective courage, completing stalled battles cleanly.',
    watchOuts: 'Quick temper under provocation, abrupt endings, pushing past physical fatigue.',
    luckyColors: 'Coral Red, Terracotta, Warm Gold',
    luckyDays: 'Tuesday, Thursday',
    friendlyNumbers: [1, 2, 3, 9],
    neutralNumbers: [6, 7],
    challengingNumbers: [4, 5, 8],
    personalYear2027Theme: 'Completion and legacy cycle—close draining chapters cleanly so new 9-year momentum opens smoothly.',
  },
};

const CHALDEAN_MAP: Record<string, number> = {
  A: 1, I: 1, J: 1, Q: 1, Y: 1,
  B: 2, K: 2, R: 2,
  C: 3, G: 3, L: 3, S: 3,
  D: 4, M: 4, T: 4,
  E: 5, H: 5, N: 5, X: 5,
  U: 6, V: 6, W: 6,
  O: 7, Z: 7,
  F: 8, P: 8,
};

export function reduceToSingleDigit(n: number): number {
  let val = Math.abs(Math.trunc(n));
  if (val === 0) return 0;
  while (val > 9) {
    let sum = 0;
    while (val > 0) {
      sum += val % 10;
      val = Math.floor(val / 10);
    }
    val = sum;
  }
  return val;
}

export function sumDigits(str: string): number {
  let total = 0;
  for (const ch of str) {
    if (ch >= '0' && ch <= '9') {
      total += Number(ch);
    }
  }
  return total;
}

export function computeChaldeanName(name: string): {
  compoundTotal: number;
  singleDigit: number;
  cleanName: string;
} {
  const cleanName = name.toUpperCase().replace(/[^A-Z]/g, '');
  let compoundTotal = 0;
  for (const ch of cleanName) {
    compoundTotal += CHALDEAN_MAP[ch] ?? 0;
  }
  return {
    compoundTotal,
    singleDigit: compoundTotal > 0 ? reduceToSingleDigit(compoundTotal) : 0,
    cleanName,
  };
}

export interface NumerologyReport {
  dob: string;
  moolank: number;
  moolankRawDay: number;
  bhagyank: number;
  bhagyankCompound: number;
  personalYear2027: number;
  universalYear2027: { compound: number; single: number };
  moolankProfile: NumerologyNumberProfile;
  bhagyankProfile: NumerologyNumberProfile;
  personalYearProfile: NumerologyNumberProfile;
  chaldeanName: {
    compoundTotal: number;
    singleDigit: number;
    cleanName: string;
    profile: NumerologyNumberProfile | null;
    harmonyWithMoolank: 'Harmonious' | 'Neutral' | 'Contrasting' | 'N/A';
  };
  synergyNote: string;
}

export function calculateVedicNumerology(dob: string, fullName = ''): NumerologyReport {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob.trim());
  if (!match) {
    throw new Error('Enter birth date in YYYY-MM-DD format.');
  }
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error('Enter a valid calendar date.');
  }

  const moolank = reduceToSingleDigit(day);
  const bhagyankCompound = sumDigits(dob);
  const bhagyank = reduceToSingleDigit(bhagyankCompound);

  // Personal Year for 2027 = Day + Month + 2027 (Universal Year 11/2)
  const personalYear2027 = reduceToSingleDigit(sumDigits(`${day}`) + sumDigits(`${month}`) + sumDigits('2027'));

  const moolankProfile = NUMEROLOGY_PROFILES[moolank]!;
  const bhagyankProfile = NUMEROLOGY_PROFILES[bhagyank]!;
  const personalYearProfile = NUMEROLOGY_PROFILES[personalYear2027]!;

  const chaldean = computeChaldeanName(fullName);
  const nameProfile = chaldean.singleDigit ? NUMEROLOGY_PROFILES[chaldean.singleDigit]! : null;

  let harmonyWithMoolank: NumerologyReport['chaldeanName']['harmonyWithMoolank'] = 'N/A';
  if (chaldean.singleDigit) {
    if (moolankProfile.friendlyNumbers.includes(chaldean.singleDigit)) {
      harmonyWithMoolank = 'Harmonious';
    } else if (moolankProfile.challengingNumbers.includes(chaldean.singleDigit)) {
      harmonyWithMoolank = 'Contrasting';
    } else {
      harmonyWithMoolank = 'Neutral';
    }
  }

  const isNaturalAlly = moolankProfile.friendlyNumbers.includes(bhagyank);
  const isTension = moolankProfile.challengingNumbers.includes(bhagyank);
  const synergyNote =
    moolank === bhagyank
      ? `Double ${moolank} (${moolankProfile.vedicPlanet}) amplifier: your daily instinct and life destination pull in the exact same lane—high focus when balanced, watch for excess of that planet’s traits.`
      : isNaturalAlly
        ? `Strong Moolank ${moolank} × Bhagyank ${bhagyank} harmony (${moolankProfile.vedicPlanet} + ${bhagyankProfile.vedicPlanet}): daily drive naturally compounds into long-term destiny without forcing.`
        : isTension
          ? `Creative friction between Moolank ${moolank} (${moolankProfile.vedicPlanet}) and Bhagyank ${bhagyank} (${bhagyankProfile.vedicPlanet}): fast growth arrives when you consciously bridge both temperaments rather than letting one override the other.`
          : `Balanced Moolank ${moolank} × Bhagyank ${bhagyank} combination: your natural instinct supports steady progress as long as your career role respects both numbers.`;

  return {
    dob,
    moolank,
    moolankRawDay: day,
    bhagyank,
    bhagyankCompound,
    personalYear2027,
    universalYear2027: { compound: 11, single: 2 },
    moolankProfile,
    bhagyankProfile,
    personalYearProfile,
    chaldeanName: {
      ...chaldean,
      profile: nameProfile,
      harmonyWithMoolank,
    },
    synergyNote,
  };
}
