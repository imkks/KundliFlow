import { DateTime } from 'luxon';
import type { VedicGraha } from '../natal/types.js';

// Order of Hora lords (descending planetary speed/Chaldean order):
// Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon
export const HORA_LORDS_ORDER: readonly VedicGraha[] = [
  'saturn',
  'jupiter',
  'mars',
  'sun',
  'venus',
  'mercury',
  'moon',
] as const;

export const WEEKDAY_LORDS: readonly VedicGraha[] = [
  'sun', // 0 = Sunday
  'moon', // 1 = Monday
  'mars', // 2 = Tuesday
  'mercury', // 3 = Wednesday
  'jupiter', // 4 = Thursday
  'venus', // 5 = Friday
  'saturn', // 6 = Saturday
] as const;

// 8 parts of day (from Sunrise to Sunset) for Inauspicious Windows (spec §4.2)
// Values are 1-based index (1 to 8)
export const INAUSPICIOUS_PARTS: Record<
  number,
  { rahuKalam: number; yamaganda: number; gulika: number }
> = {
  0: { rahuKalam: 8, yamaganda: 5, gulika: 7 }, // Sunday
  1: { rahuKalam: 2, yamaganda: 4, gulika: 6 }, // Monday
  2: { rahuKalam: 7, yamaganda: 3, gulika: 5 }, // Tuesday
  3: { rahuKalam: 5, yamaganda: 2, gulika: 4 }, // Wednesday
  4: { rahuKalam: 6, yamaganda: 1, gulika: 3 }, // Thursday
  5: { rahuKalam: 4, yamaganda: 7, gulika: 2 }, // Friday
  6: { rahuKalam: 3, yamaganda: 6, gulika: 1 }, // Saturday
};

export interface TimeWindow {
  name: string;
  startIso: string;
  endIso: string;
  startFormatted: string; // "HH:mm"
  endFormatted: string; // "HH:mm"
}

export interface InauspiciousWindows {
  rahuKalam: TimeWindow;
  yamaganda: TimeWindow;
  gulika: TimeWindow;
  abhijitMuhurta?: TimeWindow;
}

export interface HoraInfo {
  index: number; // 1 to 24 (1-12 day, 13-24 night)
  lord: VedicGraha;
  isDayHora: boolean;
  startIso: string;
  endIso: string;
  startFormatted: string;
  endFormatted: string;
}

/**
 * Computes all 24 Horas for a day (12 between Sunrise and Sunset, 12 from Sunset to next Sunrise).
 * The 1st Hora of the day is ruled by the weekday lord.
 */
export const computeDayHoras = (
  dayOfWeekIndex: number, // 0 = Sunday .. 6 = Saturday
  sunriseIso: string,
  sunsetIso: string,
  nextSunriseIso: string,
): HoraInfo[] => {
  const rise = DateTime.fromISO(sunriseIso, { setZone: true });
  const set = DateTime.fromISO(sunsetIso, { setZone: true });
  const nextRise = DateTime.fromISO(nextSunriseIso, { setZone: true });

  const daySpan = set.diff(rise, 'milliseconds').milliseconds;
  const nightSpan = nextRise.diff(set, 'milliseconds').milliseconds;

  const dayHoraSpan = daySpan / 12;
  const nightHoraSpan = nightSpan / 12;

  const firstLord = WEEKDAY_LORDS[dayOfWeekIndex % 7]!;
  const firstLordIdx = HORA_LORDS_ORDER.indexOf(firstLord);

  const horas: HoraInfo[] = [];

  // Day horas (1-12)
  for (let i = 0; i < 12; i++) {
    const lord = HORA_LORDS_ORDER[(firstLordIdx + i) % 7]!;
    const start = rise.plus({ milliseconds: i * dayHoraSpan });
    const end = rise.plus({ milliseconds: (i + 1) * dayHoraSpan });
    horas.push({
      index: i + 1,
      lord,
      isDayHora: true,
      startIso: start.toISO()!,
      endIso: end.toISO()!,
      startFormatted: start.toFormat('HH:mm'),
      endFormatted: end.toFormat('HH:mm'),
    });
  }

  // Night horas (13-24)
  for (let i = 0; i < 12; i++) {
    const lord = HORA_LORDS_ORDER[(firstLordIdx + 12 + i) % 7]!;
    const start = set.plus({ milliseconds: i * nightHoraSpan });
    const end = set.plus({ milliseconds: (i + 1) * nightHoraSpan });
    horas.push({
      index: 13 + i,
      lord,
      isDayHora: false,
      startIso: start.toISO()!,
      endIso: end.toISO()!,
      startFormatted: start.toFormat('HH:mm'),
      endFormatted: end.toFormat('HH:mm'),
    });
  }

  return horas;
};

/**
 * Computes Inauspicious Windows (Rahu Kalam, Yamaganda, Gulika) by dividing
 * the interval between Sunrise and Sunset into 8 equal segments.
 */
export const computeInauspiciousWindows = (
  dayOfWeekIndex: number,
  sunriseIso: string,
  sunsetIso: string,
): InauspiciousWindows => {
  const rise = DateTime.fromISO(sunriseIso, { setZone: true });
  const set = DateTime.fromISO(sunsetIso, { setZone: true });
  const daySpan = set.diff(rise, 'milliseconds').milliseconds;
  const segmentSpan = daySpan / 8;

  const parts = INAUSPICIOUS_PARTS[dayOfWeekIndex % 7]!;

  const getWindow = (name: string, partNum: number): TimeWindow => {
    const start = rise.plus({ milliseconds: (partNum - 1) * segmentSpan });
    const end = rise.plus({ milliseconds: partNum * segmentSpan });
    return {
      name,
      startIso: start.toISO()!,
      endIso: end.toISO()!,
      startFormatted: start.toFormat('HH:mm'),
      endFormatted: end.toFormat('HH:mm'),
    };
  };

  const muhurtaSpan = daySpan / 15;
  const abhijitStart = rise.plus({ milliseconds: 7 * muhurtaSpan });
  const abhijitEnd = rise.plus({ milliseconds: 8 * muhurtaSpan });
  const abhijitMuhurta: TimeWindow = {
    name: 'Abhijit Muhurta',
    startIso: abhijitStart.toISO()!,
    endIso: abhijitEnd.toISO()!,
    startFormatted: abhijitStart.toFormat('HH:mm'),
    endFormatted: abhijitEnd.toFormat('HH:mm'),
  };

  return {
    rahuKalam: getWindow('Rahu Kalam', parts.rahuKalam),
    yamaganda: getWindow('Yamaganda', parts.yamaganda),
    gulika: getWindow('Gulika', parts.gulika),
    abhijitMuhurta,
  };
};

export type ChoghadiyaName = 'Amrit' | 'Shubh' | 'Labh' | 'Chal' | 'Udveg' | 'Rog' | 'Kaal';
export type ChoghadiyaQuality = 'best' | 'good' | 'neutral' | 'caution' | 'avoid';

export interface ChoghadiyaSlot {
  index: number; // 1..8
  name: ChoghadiyaName;
  lord: VedicGraha;
  quality: ChoghadiyaQuality;
  meaning: string;
  isDay: boolean;
  startIso: string;
  endIso: string;
  startFormatted: string;
  endFormatted: string;
}

export interface ChoghadiyaResult {
  day: ChoghadiyaSlot[];
  night: ChoghadiyaSlot[];
}

const CHOGHADIYA_META: Record<ChoghadiyaName, { lord: VedicGraha; quality: ChoghadiyaQuality; meaning: string }> = {
  Amrit: { lord: 'moon', quality: 'best', meaning: 'Most auspicious nectar window — ideal for new beginnings, travel, ceremonies, and property.' },
  Shubh: { lord: 'jupiter', quality: 'good', meaning: 'Benefic wisdom window — auspicious for education, marriage talks, spiritual & family starts.' },
  Labh: { lord: 'mercury', quality: 'good', meaning: 'Gain-oriented window — strong for business launches, commerce, contracts, and skill study.' },
  Chal: { lord: 'venus', quality: 'neutral', meaning: 'Movable/dynamic window — good for routine travel, logistics, and collaborative work.' },
  Udveg: { lord: 'sun', quality: 'caution', meaning: 'Restless solar urgency — workable for government errands; avoid sensitive emotional promises.' },
  Rog: { lord: 'mars', quality: 'avoid', meaning: 'Friction & fatigue — skip celebratory launches; limit to medical recovery or tough cleanup.' },
  Kaal: { lord: 'saturn', quality: 'avoid', meaning: 'Delay & austerity — avoid commercial starts; stick to routine discipline or research.' },
};

const DAY_CHOGHADIYA_RING: readonly ChoghadiyaName[] = ['Udveg', 'Chal', 'Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog'];
const NIGHT_CHOGHADIYA_RING: readonly ChoghadiyaName[] = ['Shubh', 'Amrit', 'Chal', 'Rog', 'Kaal', 'Labh', 'Udveg'];
const DAY_CHOGHADIYA_START = [0, 3, 6, 2, 5, 1, 4] as const; // Sun..Sat
const NIGHT_CHOGHADIYA_START = [0, 2, 4, 6, 1, 3, 5] as const; // Sun..Sat

/**
 * Computes all 8 Daytime Choghadiya (Sunrise -> Sunset) and 8 Nighttime Choghadiya
 * (Sunset -> Next Sunrise) intervals for the local weekday & location.
 */
export const computeChoghadiya = (
  dayOfWeekIndex: number,
  sunriseIso: string,
  sunsetIso: string,
  nextSunriseIso: string,
): ChoghadiyaResult => {
  const dow = ((dayOfWeekIndex % 7) + 7) % 7;
  const rise = DateTime.fromISO(sunriseIso, { setZone: true });
  const set = DateTime.fromISO(sunsetIso, { setZone: true });
  const nextRise = DateTime.fromISO(nextSunriseIso, { setZone: true });

  const daySlotMs = set.diff(rise, 'milliseconds').milliseconds / 8;
  const nightSlotMs = nextRise.diff(set, 'milliseconds').milliseconds / 8;

  const dayStartIdx = DAY_CHOGHADIYA_START[dow]!;
  const nightStartIdx = NIGHT_CHOGHADIYA_START[dow]!;

  const buildSlots = (
    origin: DateTime,
    slotMs: number,
    ring: readonly ChoghadiyaName[],
    startIdx: number,
    isDay: boolean,
  ): ChoghadiyaSlot[] =>
    Array.from({ length: 8 }, (_, i) => {
      const name = ring[(startIdx + i) % 7]!;
      const meta = CHOGHADIYA_META[name];
      const start = origin.plus({ milliseconds: i * slotMs });
      const end = origin.plus({ milliseconds: (i + 1) * slotMs });
      return {
        index: i + 1,
        name,
        lord: meta.lord,
        quality: meta.quality,
        meaning: meta.meaning,
        isDay,
        startIso: start.toISO()!,
        endIso: end.toISO()!,
        startFormatted: start.toFormat('HH:mm'),
        endFormatted: end.toFormat('HH:mm'),
      };
    });

  return {
    day: buildSlots(rise, daySlotMs, DAY_CHOGHADIYA_RING, dayStartIdx, true),
    night: buildSlots(set, nightSlotMs, NIGHT_CHOGHADIYA_RING, nightStartIdx, false),
  };
};
