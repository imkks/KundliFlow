import { type CharaPeriod, type YoginiMahadasha, buildDay, computeTransits, createNatalDigest, julianDayUt, vimshottariAt } from '@astro/engine';
import { buildChartWorkspace } from '@astro/facts';
import { computeDomainConvergenceMatrix, EngineSession, lifeStars } from '@astro/tools';
import type { RequestContext } from '../router/types.js';
import type { AppRouter } from '../router/router.js';
import type { ServerContext } from '../types.js';
import { currentDateInTz } from '../utils/currentDate.js';

const topics = {
  career: ['career_vocation', 'Work and responsibilities', 'A new assignment and a change of employer can look similar. Compare the scope of the work.'],
  relationships: ['marriage_relationships', 'Relationships', 'Consider what changed in your commitments or how you communicate.'],
  wealth: ['wealth_finances', 'Wealth', 'Compare changes in income with changes in spending.'],
  family: ['home_family_property', 'Home and family', 'Consider shifts in home life, where you live or who depends on you.'],
  education: ['education_intellect', 'Learning', 'Look for changes in what you study or how you practise a skill.'],
  growth: ['personality_strengths', 'Personal growth', 'Notice whether you took on a new role or changed a long-standing habit.'],
} as const;

function active<T extends { startDateIso: string; endDateIso: string }>(periods: T[] | undefined, date: string) {
  return periods?.find(p => p.startDateIso <= date && date < p.endDateIso);
}

/** Both clients use grouped star readings. Keep the day response for older clients. */
export function registerLifeRoutes(router: AppRouter, ctx: ServerContext) {
  const readLife = createLifeReader(ctx);
  router.get('/api/profiles/:id/life', async (c) => {
    const profile = ctx.appDb.getProfile(c.params.id);
    if (!profile) return c.error('Profile not found', 404);
    if (!ctx.canAccessProfile(profile, c.authUser)) return c.error('Forbidden', 403);
    const snapshot = ctx.appDb.getSnapshot(profile.id);
    if (!snapshot) return c.error('Profile calculation is not ready', 409);
    return readLife(c, profile, snapshot.level1, [profile.id, profile.bundleVersion, snapshot.computedAt]);
  });
}

export function createLifeReader(ctx: ServerContext) {
  const cache = new Map<string, object>();
  return async (c: RequestContext, profile: { tzId: string; birthDate: string; timeCertainty: string },
    level1: any, version: unknown[]) => {
    c.res.setHeader('Cache-Control', 'private, no-store');
    const { natal, dashas, yogini, chara, ashtakvarga, shadbala } = level1;
    const scale = c.query.scale;
    if (scale !== undefined) {
      if (scale !== 'decades' && scale !== 'years' && scale !== 'quarters') {
        return c.error('Choose decades, years or quarters', 400);
      }
      const focus = c.query.topic;
      if (focus !== undefined && focus !== 'career' && focus !== 'relationships' && focus !== 'wealth') {
        return c.error('Choose career, relationships or wealth', 400);
      }
      const year = Number(c.query.year);
      const last = dashas?.periods?.at(-1)?.endDateIso;
      if (!/^\d{4}$/.test(c.query.year ?? '') || year < Number(profile.birthDate.slice(0, 4)) ||
          !last || year + '-01-01' >= last) return c.error('Choose a year inside the chart', 400);
      if (profile.timeCertainty === 'unknown' || natal.time.timeCertainty === 'unknown' || !natal.lagna) {
        return c.json({ scale, limited: true, stars: [] });
      }
      const group = scale === 'decades' ? 0 : scale === 'years' ? Math.floor(year / 10) * 10 : year;
      const key = JSON.stringify([version, 'life-stars-v2', scale, group, focus]);
      const cached = cache.get(key);
      if (cached) return c.json(cached);
      const engine = new EngineSession({
        natal, dashas, shadbala, ashtakvarga,
        ...(scale === 'quarters' ? { ephemeris: await ctx.getServerEphemeris() } : {}),
      });
      const body = { scale, limited: false, stars: lifeStars(engine, scale, year, focus) };
      if (cache.size >= 128) cache.delete(cache.keys().next().value!);
      cache.set(key, body);
      return c.json(body);
    }

    const date = c.query.date ?? currentDateInTz(profile.tzId);
    const topic = c.query.topic ?? 'career';
    if (!Object.hasOwn(topics, topic)) return c.error('Unknown life area', 400);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date || date < profile.birthDate) {
      return c.error('Choose a valid date from birth onward', 400);
    }
    const [maha, antar, pratyantar] = vimshottariAt(dashas, date);
    if (!maha) return c.error('Outside the calculated period sequence', 400);
    const key = JSON.stringify([version, topic, date]);
    const hit = cache.get(key);
    if (hit) return c.json(hit);
    const [skill, label, reflection] = topics[topic as keyof typeof topics];
    const eph = await ctx.getServerEphemeris();
    const day = buildDay(eph, createNatalDigest(natal), date, profile.tzId, {
      dashas, natalSarvaAshtakvarga: ashtakvarga?.sarva,
    });
    const calendar = {
      date, topic, label, reflection, tzId: profile.tzId,
      tithi: day.panchang.tithi.name, yoga: day.panchang.yoga.name,
      horas: day.horas?.map(h => ({ lord: h.lord, start: h.startFormatted, end: h.endFormatted })) ?? [],
    };
    if (profile.timeCertainty === 'unknown' || natal.time.timeCertainty === 'unknown' || !natal.lagna) {
      return c.json({ ...calendar, limited: true, limitation: 'Birth time is unknown. Only the local almanac and reflection are available.' });
    }

    const d = new Date(date);
    const jd = julianDayUt(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), 12, 0, 0);
    const transits = computeTransits(eph, jd, natal.lagna.signIndex, natal.grahas.moon.signIndex,
      ashtakvarga.bhinna, ashtakvarga.prastara, { ayanamsa: natal.ayanamsa.id });
    const input = { natal, dashas, shadbala, ashtakvarga, transits };
    const ws = buildChartWorkspace({ ...input, options: { referenceDateIso: date } });
    try {
      const engine = new EngineSession({ ...input, ephemeris: eph });
      const report = await computeDomainConvergenceMatrix(ws, engine, skill, {
        referenceDateIso: date, timeframe: { from: date, to: date }, horizon: 'micro',
        careerReasoning: process.env.ASTRO_CAREER_REASONING !== 'legacy',
      });
      const phase = report.forwardTimeline?.phases.find(p => p.startUtc === date && p.endUtc === date);
      const assessment = phase?.assessment;
      const links = phase?.activatedHouses ?? [];
      const sky = engine.getSlowTransitAtDateSync(date);
      const lord = ws.getFact('lord.house' + report.primaryHouse);
      const body = {
        ...calendar, limited: false, lords: [maha, antar, pratyantar].flatMap(p => p ? [p.lord] : []),
        yogini: active<YoginiMahadasha>(yogini?.periods, date)?.name, chara: active<CharaPeriod>(chara?.periods, date)?.sign,
        house: report.primaryHouse, houseLord: lord?.value, placedHouse: lord?.args.placedHouseLagna,
        division: report.targetVarga,
        jupiter: sky?.jupiter.sign, saturn: sky?.saturn.sign,
        activity: assessment?.activity ?? (!phase ? 'unavailable' : links.length ? 'active' : 'indirect'),
        houses: links, periods: assessment?.periods,
        balance: assessment?.balance,
        agreement: assessment?.grade,
        transit: assessment?.signals.find(s => s.method === 'doubleTransit')?.reason,
        cancellation: assessment?.signals.find(s => s.cancelledBy)?.reason,
        limitation: !phase ? 'Timing data is incomplete for this date.' : assessment?.limitation ??
          'These house connections describe a theme. They cannot establish a specific event.',
      };
      if (cache.size >= 128) cache.delete(cache.keys().next().value!);
      cache.set(key, body);
      c.json(body);
    } finally {
      ws.close();
    }
  };
}
