import { vimshottariAt, type VimshottariDashaTree } from '../dasha/vimshottari.js';
import { DateTime } from 'luxon';
import type { AyanamsaId, EphemerisProvider } from '../ephemeris/types.js';
import type { NatalDigest } from '../natal/digest.js';
import { SIGN_LORDS, type VedicGraha } from '../natal/types.js';
import { scoreHour, type HourScore, type Band } from './index.js';
import { calculateSunTimes, SunTimesUnavailable } from '../timequality/suntimes.js';
import { computeDayHoras, computeInauspiciousWindows, type HoraInfo, type InauspiciousWindows } from '../timequality/horas.js';
import { norm360, nakshatraOf } from '../angles.js';
import { julianDayFromIso } from '../time/julian.js';
import { computePanchang, type PanchangResult } from '../panchang/index.js';

export interface MergedWindow {
  band: Band;
  bandLabel: string;
  startHour: string; // "HH:mm"
  endHour: string; // "HH:mm"
  avgScore: number;
}

export type Activity = 'focus' | 'conversation' | 'planning';

export interface ActivitySlot {
  hour: number;
  ruler: VedicGraha;
  score: number;
  suggested: boolean;
}

const activityRulers: Record<Activity, VedicGraha[]> = {
  focus: ['saturn', 'mercury', 'mars'],
  conversation: ['mercury', 'venus', 'moon'],
  planning: ['jupiter', 'sun', 'saturn'],
};

// Prefer hours traditionally associated with the task, then break ties by score and time.
// Only complete, clear hours with a flowing score are candidates.
function rankHours(scores: HourScore[], blocked: Set<number>, activity: Activity): ActivitySlot[] {
  return scores.flatMap(({ band, horaRuler, score }, hour) =>
    hour >= 6 && hour <= 22 && band === 'flowing' && horaRuler && !blocked.has(hour)
      ? [{ hour, ruler: horaRuler, score, suggested: activityRulers[activity].includes(horaRuler) }] : []
  ).sort((a, b) => Number(b.suggested) - Number(a.suggested) || b.score - a.score || a.hour - b.hour);
}

export interface DayView {
  activitySlots?: Record<Activity, ActivitySlot[]>;
  date: string; // "YYYY-MM-DD"
  dayBand: Band;
  dayBandLabel: string;
  wakingMeanScore: number;
  hourlyScores: HourScore[];
  flowingWindows: MergedWindow[];
  goGentlyWindows: MergedWindow[];
  panchang: PanchangResult;
  rahuKalam: { start: string; end: string };
  noonJdUt: number;
  tzId?: string;
  sunriseNakshatra?: string;
  preSunriseHoras?: HoraInfo[];
  horas?: HoraInfo[];
  inauspicious?: InauspiciousWindows;
}

export interface MonthDaySummary {
  date: string;
  dayBand: Band;
  dayScore: number;
}

export interface MonthView {
  year: number;
  month: number;
  days: MonthDaySummary[];
  ingressEvents: Array<{ date: string; description: string }>;
}

export interface YearMonthSummary {
  year: number;
  month: number;
  meanScore: number;
  dominantBand: Band;
}

export interface YearView {
  year: number;
  months: YearMonthSummary[];
  slowTransits: Array<{ planet: string; sign: string; houseFromLagna: number; houseFromMoon: number }>;
}

export interface ScoringOptions {
  dashas?: VimshottariDashaTree;
  runningMahadashaLord?: VedicGraha;
  runningAntardashaLord?: VedicGraha;
  natalSarvaAshtakvarga?: number[];
}

const DEFAULT_SAV_FALLBACK = [28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28];

function mergeHourWindows(hourlyScores: HourScore[], targetBand: Band, blocked?: Set<number>): MergedWindow[] {
  const windows: MergedWindow[] = [];
  let startH: number | null = null;
  let sum = 0;
  let count = 0;
  let label = '';

  const flush = (endH: number) => {
    if (startH !== null && count > 0) {
      windows.push({
        band: targetBand,
        bandLabel: label,
        startHour: `${String(startH).padStart(2, '0')}:00`,
        endHour: `${String(endH).padStart(2, '0')}:00`,
        avgScore: Number((sum / count).toFixed(1)),
      });
    }
    startH = null;
    sum = 0;
    count = 0;
  };

  for (let h = 6; h <= 22; h++) {
    const hs = hourlyScores[h];
    if (hs && hs.band === targetBand && !blocked?.has(h)) {
      if (startH === null) {
        startH = h;
        label = hs.bandLabel;
      }
      sum += hs.score;
      count++;
    } else {
      flush(h);
    }
  }
  flush(23);
  return windows;
}

/**
 * Builds the 24-hour Day View with merged windows, panchang, and day band (§4.3).
 */
export const buildDay = (
  eph: EphemerisProvider,
  digest: NatalDigest,
  dateStr: string,
  tzId = 'Asia/Kolkata',
  options?: ScoringOptions,
): DayView => {
  const localDt = DateTime.fromISO(dateStr, { zone: tzId });
  if (!localDt.isValid || localDt.toISODate() !== dateStr) throw new Error('Choose a valid local date and time zone');
  const sunTimes = calculateSunTimes(dateStr, digest.lat, digest.lon, tzId);
  const prevDateStr = localDt.minus({ days: 1 }).toISODate()!;
  const previousSun = calculateSunTimes(prevDateStr, digest.lat, digest.lon, tzId);
  const nextDateStr = localDt.plus({ days: 1 }).toISODate()!;
  const nextSunTimes = calculateSunTimes(nextDateStr, digest.lat, digest.lon, tzId);

  const dayOfWeek = localDt.weekday === 7 ? 0 : localDt.weekday; // 0 = Sunday

  const horas = computeDayHoras(
    dayOfWeek,
    sunTimes.sunriseIso,
    sunTimes.sunsetIso,
    nextSunTimes.sunriseIso,
  );
  const inauspicious = computeInauspiciousWindows(dayOfWeek, sunTimes.sunriseIso, sunTimes.sunsetIso);

  const preSunriseHoras = computeDayHoras((dayOfWeek + 6) % 7, previousSun.sunriseIso,
    previousSun.sunsetIso, sunTimes.sunriseIso).filter(hr => Date.parse(hr.endIso) > localDt.toMillis());
  const schedule = [...preSunriseHoras, ...horas].map(hr => ({
    lord: hr.lord, start: Date.parse(hr.startIso), end: Date.parse(hr.endIso),
  }));
  const cautions = [inauspicious.rahuKalam, inauspicious.yamaganda, inauspicious.gulika].map(w => ({
    name: w.name, start: Date.parse(w.startIso), end: Date.parse(w.endIso),
  }));
  const blocked = new Set<number>();
  const lagnaLord = digest.lagna ? SIGN_LORDS[digest.lagna.signIndex] : undefined;
  const [maha, antar] = vimshottariAt(options?.dashas, dateStr);
  const runningMahaLord = maha?.lord ?? options?.runningMahadashaLord;
  const runningAntarLord = antar?.lord ?? options?.runningAntardashaLord;
  const natalSav =
    options?.natalSarvaAshtakvarga && options.natalSarvaAshtakvarga.length === 12
      ? options.natalSarvaAshtakvarga
      : DEFAULT_SAV_FALLBACK;

  const hourlyScores: HourScore[] = [];
  let wakingScoreSum = 0;
  let wakingHourCount = 0;

  for (let h = 0; h < 24; h++) {
    const curHourDt = localDt.set({ hour: h });
    const curTimeMs = curHourDt.toMillis();
    const instantUtc = curHourDt.toUTC().toISO()!;
    const jd = julianDayFromIso(instantUtc);
    const bodies = eph.bodies(jd, ['moon']);
    const ay = eph.ayanamsa(jd, digest.ayanamsa as AyanamsaId);
    const sidMoon = norm360(bodies.moon.lon - ay);
    const moonNak = nakshatraOf(sidMoon);
    const activeHora = schedule.find(hr => hr.start <= curTimeMs && curTimeMs < hr.end);
    if (!activeHora) throw new Error('Unable to resolve the planetary hour for ' + instantUtc);
    const activeWindow = cautions.find(w => w.start <= curTimeMs && curTimeMs < w.end)?.name;
    // A score is sampled on the hour. Only recommend complete hours clear of caution intervals.
    if (cautions.some(w => w.start < curTimeMs + 3600000 && w.end > curTimeMs)) blocked.add(h);

    const hScore = scoreHour({
      instantUtc,
      hourUtc: instantUtc,
      transitMoonLon: sidMoon,
      transitMoonNakshatraIndex: moonNak.nakshatraIndex,
      natalMoonSignIndex: digest.moon.signIndex,
      natalMoonNakshatraIndex: digest.moon.nakshatraIndex,
      natalLagnaLord: lagnaLord,
      natalSarvaAshtakvarga: natalSav,
      currentHoraLord: activeHora.lord,
      runningMahadashaLord: runningMahaLord,
      ...(runningAntarLord ? { runningAntardashaLord: runningAntarLord } : {}),
      activeInauspiciousWindow: activeWindow,
    });

    hourlyScores.push(hScore);

    // Waking hours (06:00 to 22:00)
    if (h >= 6 && h <= 22) {
      wakingScoreSum += hScore.score;
      wakingHourCount++;
    }
  }

  const wakingMean = wakingHourCount > 0 ? wakingScoreSum / wakingHourCount : 0;
  let dayBand: Band = 'steady';
  if (wakingMean >= 3) dayBand = 'flowing';
  else if (wakingMean <= -2) dayBand = 'go_gently';

  // Panchang at sunrise
  const riseJd = sunTimes.sunriseJdUt;
  const riseBodies = eph.bodies(riseJd, ['sun', 'moon']);
  const riseAy = eph.ayanamsa(riseJd, digest.ayanamsa as AyanamsaId);
  const panchang = computePanchang(
    norm360(riseBodies.sun.lon - riseAy),
    norm360(riseBodies.moon.lon - riseAy),
    dayOfWeek,
  );

  return {
    date: dateStr,
    noonJdUt: julianDayFromIso(localDt.set({ hour: 12 }).toISO()!),
    tzId,
    preSunriseHoras,
    activitySlots: {
      focus: rankHours(hourlyScores, blocked, 'focus'),
      conversation: rankHours(hourlyScores, blocked, 'conversation'),
      planning: rankHours(hourlyScores, blocked, 'planning'),
    },
    sunriseNakshatra: nakshatraOf(riseBodies.moon.lon - riseAy).nakshatra,
    dayBand,
    dayBandLabel: dayBand === 'flowing' ? 'Flowing' : dayBand === 'go_gently' ? 'Go gently' : 'Steady',
    wakingMeanScore: wakingMean,
    hourlyScores,
    flowingWindows: mergeHourWindows(hourlyScores, 'flowing', blocked),
    goGentlyWindows: mergeHourWindows(hourlyScores, 'go_gently'),
    panchang,
    rahuKalam: {
      start: inauspicious.rahuKalam.startFormatted,
      end: inauspicious.rahuKalam.endFormatted,
    },
    horas,
    inauspicious,
  };
};

const SIGN_NAMES_INGRESS = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];

/**
 * Builds the Month Calendar Heatmap (§4.4).
 */
export const buildMonth = (
  eph: EphemerisProvider,
  digest: NatalDigest,
  year: number,
  month: number,
  tzId = 'Asia/Kolkata',
  options?: ScoringOptions,
): MonthView => {
  const startDt = DateTime.fromObject({ year, month, day: 1 }, { zone: tzId });
  const daysInMonth = startDt.daysInMonth!;
  const days: MonthDaySummary[] = [];
  const ingressEvents: Array<{ date: string; description: string }> = [];

  const trackedPlanets = ['sun', 'mars', 'mercury', 'venus', 'jupiter', 'saturn'] as const;
  let prevSigns: Record<string, number> | null = null;

  for (let d = 0; d <= daysInMonth; d++) {
    // Include yesterday when looking for a sign change on the first of the month.
    const date = startDt.plus({ days: d - 1 });
    const dStr = date.toISODate()!;
    const jd = julianDayFromIso(date.set({ hour: 12 }).toISO()!);
    const bodies = eph.bodies(jd, [...trackedPlanets]);
    const ay = eph.ayanamsa(jd, digest.ayanamsa as AyanamsaId);
    const curSigns: Record<string, number> = {};
    for (const p of trackedPlanets) {
      const sIdx = Math.floor(norm360(bodies[p].lon - ay) / 30) % 12;
      curSigns[p] = sIdx;
      if (prevSigns && prevSigns[p] !== undefined && prevSigns[p] !== sIdx) {
        const label = p.charAt(0).toUpperCase() + p.slice(1);
        ingressEvents.push({
          date: dStr,
          description: `${label} enters ${SIGN_NAMES_INGRESS[sIdx]}`,
        });
      }
    }
    prevSigns = curSigns;

    if (d === 0) continue;
    try {
      const day = buildDay(eph, digest, dStr, tzId, options);
      days.push({ date: dStr, dayBand: day.dayBand, dayScore: day.wakingMeanScore });
    } catch (error) {
      // A polar day without a sunrise or sunset has no hora score. Keep the
      // other civil dates available instead of inventing a neutral score.
      if (!(error instanceof SunTimesUnavailable)) throw error;
    }
  }

  return {
    year,
    month,
    days,
    ingressEvents,
  };
};

/**
 * Builds the Year Overview Strip (§4.5).
 */
export const buildYear = (
  eph: EphemerisProvider,
  digest: NatalDigest,
  year: number,
  tzId = 'Asia/Kolkata',
  options?: ScoringOptions,
): YearView => {
  const months: YearMonthSummary[] = [];

  for (let m = 1; m <= 12; m++) {
    const mv = buildMonth(eph, digest, year, m, tzId, options);
    if (!mv.days.length) continue;
    const avgScore = mv.days.reduce((acc, d) => acc + d.dayScore, 0) / mv.days.length;
    let dominantBand: Band = 'steady';
    if (avgScore >= 2) dominantBand = 'flowing';
    else if (avgScore <= -1.5) dominantBand = 'go_gently';

    months.push({
      year,
      month: m,
      meanScore: avgScore,
      dominantBand,
    });
  }

  return {
    year,
    months,
    slowTransits: [],
  };
};
