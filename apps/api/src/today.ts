import {
  buildDay, buildMonth, computeTransits, createNatalDigest, vimshottariAt, type EphemerisProvider,
} from '@astro/engine';
import { buildChartWorkspace } from '@astro/facts';
import { evaluateRules, renderPeriod } from '@astro/rules';
import { buildDailyExtras } from './level2Extras.js';
import type { ServerContext } from './types.js';

export const DAILY_VERSION = 2;

// Render the requested civil day independently of when the natal bundle was saved.
export function buildTodayPayload(ctx: ServerContext, eph: EphemerisProvider, level1: any,
  date: string, tzId: string, lat: number, lon: number) {
  const { natal, dashas, ashtakvarga } = level1;
  const digest = { ...createNatalDigest(natal), lat, lon };
  const limited = !natal.lagna || natal.time.timeCertainty === 'unknown';
  const options = limited ? {} : { dashas, natalSarvaAshtakvarga: ashtakvarga?.sarva };
  const dayView = buildDay(eph, digest, date, tzId, options);
  const base = { dailyVersion: DAILY_VERSION, date, tzId, dayView, limited };
  if (limited) {
    const { panchang, sunriseNakshatra, horas, preSunriseHoras, inauspicious, rahuKalam } = dayView;
    return {
      ...base, activeDashas: [], extendedDashas: null, transits: null,
      dayView: { date, tzId, panchang, sunriseNakshatra, horas, preSunriseHoras, inauspicious, rahuKalam, hourlyScores: [] },
    };
  }

  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const calendar = buildMonth(eph, digest, year, month, tzId, options);
  const ranked = [...calendar.days].sort((a, b) => b.dayScore - a.dayScore);
  const monthPeakSummary = {
    peakDays: ranked.slice(0, 3),
    cautionDays: ranked.slice(-3).reverse(),
    ingressCount: calendar.ingressEvents.length,
    ingressEvents: calendar.ingressEvents,
  };
  const transits = computeTransits(eph, dayView.noonJdUt, natal.lagna.signIndex, natal.grahas.moon.signIndex,
    ashtakvarga?.bhinna, ashtakvarga?.prastara, { ayanamsa: natal.ayanamsa.id });
  const extras = buildDailyExtras({ ...level1, transits }, date);
  const ws = buildChartWorkspace({ ...level1, transits, options: { referenceDateIso: date } });
  try {
    const findings = evaluateRules(ws, ctx.rules, {
      strengthConfig: ctx.strengthConfig, contentVersion: ctx.rulesVersion, persistToDb: true,
    });
    const activeDashas = vimshottariAt(dashas, date).slice(0, 3).map(p =>
      renderPeriod(['vim', 'l' + p.level, p.lord, p.startDateIso.slice(0, 10)].join('.'), ws, findings, 'standard')
    ).filter(Boolean);
    return { ...base, ...extras, activeDashas, transits, monthPeakSummary };
  } finally {
    ws.close();
  }
}
