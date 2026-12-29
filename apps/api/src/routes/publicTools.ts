import { createLifeReader } from './life.js';
import {
  buildDay,
  buildMonth,
  calculateSunTimes,
  computeAshtakoota,
  computeChoghadiya,
  computeDailyHoroscopeReport,
  computeDayHoras,
  computeInauspiciousWindows,
  computeKpChart,
  computePanchakaRahita,
  computePanchang,
  computePositions,
  computeTransits,
  createNatalDigest,
  detectYogasAndDoshas,
  evaluateSpecialMuhurtas,
  julianDayUt,
  resolveBirthTime,
  siderealSnapshot,
  SIGNS,
  type AyanamsaId,
} from '@astro/engine';
import { CITIES, searchCities } from '@astro/content';
import type { AppRouter } from '../router/router.js';
import type { ServerContext } from '../types.js';
import { getClientIp, SlidingWindowLimiter } from '../utils/clientIp.js';
import { currentDateInTz } from '../utils/currentDate.js';

const VALID_AYANAMSAS = new Set<AyanamsaId>(['lahiri', 'kp_old', 'kp_new', 'raman', 'yukteshwar']);
const VALID_CERTAINTY = new Set(['exact', 'approx', 'unknown']);

interface ParsedBirthInput {
  name: string;
  birthDate: string;
  birthTime: string;
  tzId: string;
  cityName: string;
  lat: number;
  lon: number;
  timeCertainty: 'exact' | 'approx' | 'unknown';
  ayanamsa: AyanamsaId;
}

function normalizeTimeStr(raw: unknown, certainty: string): string {
  if (certainty === 'unknown') return '12:00:00';
  const s = String(raw || '12:00:00').trim();
  if (/^\d{2}:\d{2}$/.test(s)) return `${s}:00`;
  if (/^\d{2}:\d{2}:\d{2}$/.test(s)) return s;
  throw new Error('birthTime must be in HH:mm or HH:mm:ss format');
}

function parseBirthInput(raw: any, fallbackName = 'Visitor'): ParsedBirthInput {
  const birthDate = String(raw?.birthDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    throw new Error('birthDate must be in YYYY-MM-DD format');
  }
  const lat = Number(raw?.lat);
  const lon = Number(raw?.lon);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw new Error('Valid latitude (-90..90) is required');
  }
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
    throw new Error('Valid longitude (-180..180) is required');
  }
  const timeCertainty = VALID_CERTAINTY.has(String(raw?.timeCertainty))
    ? (String(raw.timeCertainty) as 'exact' | 'approx' | 'unknown')
    : 'exact';
  const ayanamsa = VALID_AYANAMSAS.has(String(raw?.ayanamsa) as AyanamsaId)
    ? (String(raw.ayanamsa) as AyanamsaId)
    : 'lahiri';
  const birthTime = normalizeTimeStr(raw?.birthTime, timeCertainty);
  const tzId = String(raw?.tzId || 'Asia/Kolkata').trim() || 'Asia/Kolkata';

  return {
    name: String(raw?.name || fallbackName).trim().slice(0, 80) || fallbackName,
    birthDate,
    birthTime,
    tzId,
    cityName: String(raw?.cityName || 'New Delhi').trim().slice(0, 120) || 'New Delhi',
    lat,
    lon,
    timeCertainty,
    ayanamsa,
  };
}

function normalizeTzId(raw: unknown): string {
  const candidate = String(raw || 'Asia/Kolkata').trim() || 'Asia/Kolkata';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return 'Asia/Kolkata';
  }
}

function addOneDayIso(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + 1));
  return dt.toISOString().slice(0, 10);
}

function dayOfWeekFromDateStr(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
}

function setLru<K, V>(map: Map<K, V>, key: K, val: V, maxSize: number) {
  if (map.has(key)) map.delete(key);
  else if (map.size >= maxSize) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, val);
}

/**
 * Stateless, IP-rate-limited public endpoints powering Astoraya's free SEO tools
 * and guest chart preview inside /app/ without writing rows to SQLite.
 */
export function registerPublicToolRoutes(router: AppRouter, ctx: ServerContext) {
  const { aggregateLevel1And2, getServerEphemeris } = ctx;
  const publicLimiter = new SlidingWindowLimiter(60_000, 45);
  const kundliCache = new Map<string, any>();
  const panchangCache = new Map<string, { expiresAt: number; data: any }>();
  const horoscopeCache = new Map<string, { expiresAt: number; data: ReturnType<typeof computeDailyHoroscopeReport> }>();

  const guardRateLimit = (c: any): boolean => {
    const ip = getClientIp(c.req);
    if (!publicLimiter.allow(ip)) {
      c.error('Rate limit exceeded for free tools. Please wait a minute and try again.', 429);
      return false;
    }
    return true;
  };

  // --- Offline Place Search (zero Google Maps quota for anonymous SEO traffic) ---
  router.get('/api/public/cities', (c) => {
    if (!guardRateLimit(c)) return;
    c.res.setHeader('Cache-Control', 'public, max-age=300');
    const q = String(c.query.q || '').trim();
    const limit = Math.min(25, Math.max(1, Number(c.query.limit) || 12));
    c.json({ cities: searchCities(CITIES, q, limit) });
  });

  // --- Stateless Daily Horoscope / Aaj Ka Rashifal (All 12 Signs or ?sign=aries) ---
  router.get('/api/public/horoscope', async (c) => {
    if (!guardRateLimit(c)) return;
    try {
      const tzId = normalizeTzId(c.query.tzId);
      const fallbackDate = currentDateInTz(tzId);
      const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(c.query.date || ''))
        ? String(c.query.date)
        : fallbackDate;
      const signQuery = String(c.query.sign || '').trim().toLowerCase();
      if (signQuery && !SIGNS.includes(signQuery as any)) {
        c.error('Unknown zodiac sign. Expected one of aries..pisces.', 400);
        return;
      }

      const cacheKey = dateStr;
      let report: ReturnType<typeof computeDailyHoroscopeReport> | undefined;
      const hit = horoscopeCache.get(cacheKey);
      if (hit && hit.expiresAt > Date.now()) {
        report = hit.data;
      } else {
        const eph = await getServerEphemeris();
        report = computeDailyHoroscopeReport(eph, { dateStr, tzId: 'Asia/Kolkata' });
        setLru(horoscopeCache, cacheKey, { expiresAt: Date.now() + 15 * 60_000, data: report }, 60);
      }

      c.res.setHeader('Cache-Control', 'public, max-age=300');
      if (signQuery) {
        const entry = report.signs.find((s) => s.slug === signQuery);
        if (!entry) {
          c.error('Sign entry not found.', 404);
          return;
        }
        c.json({
          dateStr: report.dateStr,
          displayDate: report.displayDate,
          vara: report.vara,
          tithi: report.tithi,
          moonSignToday: report.moonSignToday,
          nakshatraToday: report.nakshatraToday,
          sunSignToday: report.sunSignToday,
          jupiterSignToday: report.jupiterSignToday,
          saturnSignToday: report.saturnSignToday,
          entry,
        });
        return;
      }
      c.json(report);
    } catch (err: any) {
      c.error(err?.message ?? 'Failed to calculate daily horoscope', 400);
    }
  });

  // --- Stateless Daily Panchang & Muhurta ---
  router.get('/api/public/panchang', async (c) => {
    if (!guardRateLimit(c)) return;
    try {
      const tzId = normalizeTzId(c.query.tzId);
      const fallbackDate = currentDateInTz(tzId);
      const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(c.query.date || '')) ? String(c.query.date) : fallbackDate;
      const lat = c.query.lat !== undefined ? Number(c.query.lat) : 28.6139;
      const lon = c.query.lon !== undefined ? Number(c.query.lon) : 77.209;
      const cityName = String(c.query.cityName || 'New Delhi').trim().slice(0, 100);

      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
        c.error('Valid lat/lon coordinates are required', 400);
        return;
      }

      const cacheKey = `${dateStr}|${lat.toFixed(2)}|${lon.toFixed(2)}|${tzId}`;
      const hit = panchangCache.get(cacheKey);
      if (hit && hit.expiresAt > Date.now()) {
        c.res.setHeader('Cache-Control', 'public, max-age=300');
        c.json({ ...hit.data, cityName });
        return;
      }

      const eph = await getServerEphemeris();
      const sunTimes = calculateSunTimes(dateStr, lat, lon, tzId);
      const nextDateStr = addOneDayIso(dateStr);
      const nextSunTimes = calculateSunTimes(nextDateStr, lat, lon, tzId);
      const dayOfWeek = dayOfWeekFromDateStr(dateStr);

      const sunriseSnap = siderealSnapshot(eph, sunTimes.sunriseJdUt, {
        ayanamsa: 'lahiri',
        nodeType: 'mean',
        place: { lat, lon },
      });
      const panchang = computePanchang(sunriseSnap.grahas.sun.lon, sunriseSnap.grahas.moon.lon, dayOfWeek);
      const horas = computeDayHoras(dayOfWeek, sunTimes.sunriseIso, sunTimes.sunsetIso, nextSunTimes.sunriseIso);
      const choghadiya = computeChoghadiya(dayOfWeek, sunTimes.sunriseIso, sunTimes.sunsetIso, nextSunTimes.sunriseIso);
      const inauspicious = computeInauspiciousWindows(dayOfWeek, sunTimes.sunriseIso, sunTimes.sunsetIso);
      const vaaraNum = dayOfWeek + 1; // 1 = Sun .. 7 = Sat
      const panchaka = computePanchakaRahita(
        panchang.tithi.index,
        vaaraNum,
        sunriseSnap.grahas.moon.nakshatraIndex + 1,
        (sunriseSnap.lagna?.signIndex ?? 0) + 1,
      );
      const specialMuhurtas = evaluateSpecialMuhurtas(vaaraNum, sunriseSnap.grahas.moon.nakshatraIndex + 1);

      const data = {
        date: dateStr,
        tzId,
        lat,
        lon,
        sunTimes: {
          sunriseTime: sunTimes.sunriseTime,
          sunsetTime: sunTimes.sunsetTime,
          dayDurationFormatted: sunTimes.dayDurationFormatted,
        },
        panchang,
        moon: {
          sign: sunriseSnap.grahas.moon.sign,
          signIndex: sunriseSnap.grahas.moon.signIndex,
          nakshatra: sunriseSnap.grahas.moon.nakshatra,
          nakshatraIndex: sunriseSnap.grahas.moon.nakshatraIndex,
          pada: sunriseSnap.grahas.moon.pada,
        },
        sun: {
          sign: sunriseSnap.grahas.sun.sign,
          nakshatra: sunriseSnap.grahas.sun.nakshatra,
        },
        sunriseLagna: sunriseSnap.lagna?.sign ?? null,
        inauspicious,
        panchaka,
        specialMuhurtas,
        horas: horas.slice(0, 12),
        choghadiya,
      };

      setLru(panchangCache, cacheKey, { expiresAt: Date.now() + 15 * 60_000, data }, 200);
      c.res.setHeader('Cache-Control', 'public, max-age=300');
      c.json({ ...data, cityName });
    } catch (err: any) {
      c.error(err?.message ?? 'Failed to calculate daily panchang', 400);
    }
  });

  // Reuse the anonymous calculation without creating a saved profile or sending a name.
  const guestLife = createLifeReader(ctx);
  const guestCharts = new Map<string, any>();
  const chartKey = (p: ParsedBirthInput) => JSON.stringify([
    p.birthDate, p.birthTime, p.tzId, p.lat, p.lon, p.ayanamsa, p.timeCertainty,
  ]);
  router.post('/api/public/life', async c => {
    if (!guardRateLimit(c)) return;
    try {
      const input = parseBirthInput(c.body);
      const key = chartKey(input);
      let level1 = guestCharts.get(key);
      if (!level1) {
        level1 = (await aggregateLevel1And2({ ...input, id: 'guest_preview', userId: null, isActive: true })).level1;
        setLru(guestCharts, key, level1, 32);
      }
      await guestLife(c, input, level1, [key]);
    } catch {
      c.error('Unable to calculate Life for these birth details', 400);
    }
  });

  // --- Stateless Kundli Preview & Full Guest Observatory Payload ---
  router.post('/api/public/kundli', async (c) => {
    if (!guardRateLimit(c)) return;
    try {
      const input = parseBirthInput(c.body);
      const mode = c.body?.mode === 'full' ? 'full' : 'teaser';
      const todayDate =
        typeof c.body?.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.body.todayDate)
          ? c.body.todayDate
          : currentDateInTz(input.tzId);
      const todayTzId = String(c.body?.todayTzId || input.tzId || 'Asia/Kolkata');
      const todayLat = Number.isFinite(Number(c.body?.todayLat)) ? Number(c.body.todayLat) : input.lat;
      const todayLon = Number.isFinite(Number(c.body?.todayLon)) ? Number(c.body.todayLon) : input.lon;

      const cacheKey = `${mode}|${input.birthDate}|${input.birthTime}|${input.tzId}|${input.lat.toFixed(4)}|${input.lon.toFixed(4)}|${input.ayanamsa}|${input.timeCertainty}|${mode === 'full' ? `${todayDate}|${todayTzId}|${todayLat.toFixed(2)}|${todayLon.toFixed(2)}` : ''}`;
      const cached = kundliCache.get(cacheKey);
      if (cached) {
        c.json({ ...cached, profile: { ...cached.profile, name: input.name } });
        return;
      }

      const ephemeralProfile = {
        id: 'guest_preview',
        userId: null,
        name: input.name,
        birthDate: input.birthDate,
        birthTime: input.birthTime,
        tzId: input.tzId,
        cityName: input.cityName,
        lat: input.lat,
        lon: input.lon,
        timeCertainty: input.timeCertainty,
        ayanamsa: input.ayanamsa,
        isActive: true,
      };

      const { level1, level2 } = await aggregateLevel1And2(ephemeralProfile);

      if (mode === 'full') {
        setLru(guestCharts, chartKey(input), level1, 32);
        const eph = await getServerEphemeris();
        const baseDigest = createNatalDigest(level1.natal);
        const digest = { ...baseDigest, lat: todayLat, lon: todayLon };
        const activeDashasList = level2?.standard?.dashas ?? [];
        const scoringOpts = {
          dashas: level1.dashas,
          ...(activeDashasList[0]?.lord ? { runningMahadashaLord: activeDashasList[0].lord } : {}),
          ...(activeDashasList[1]?.lord ? { runningAntardashaLord: activeDashasList[1].lord } : {}),
          ...(Array.isArray(level1.ashtakvarga?.sarva)
            ? { natalSarvaAshtakvarga: level1.ashtakvarga.sarva }
            : {}),
        };
        const dayView = buildDay(eph, digest, todayDate, todayTzId, scoringOpts);
        const dt = new Date(`${todayDate}T12:00:00Z`);
        const jd = julianDayUt(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), 12, 0, 0);
        const transits = computeTransits(
          eph,
          jd,
          level1.natal.lagna?.signIndex ?? 0,
          level1.natal.grahas.moon.signIndex,
          level1.ashtakvarga?.bhinna,
          level1.ashtakvarga?.prastara,
          { ayanamsa: level1.natal.ayanamsa?.id ?? input.ayanamsa },
        );
        const mv = buildMonth(eph, digest, dt.getUTCFullYear(), dt.getUTCMonth() + 1, todayTzId, scoringOpts);
        const peakDays = [...mv.days].sort((a, b) => b.dayScore - a.dayScore).slice(0, 3);
        const cautionDays = [...mv.days].sort((a, b) => a.dayScore - b.dayScore).slice(0, 3);

        const fullPayload = {
          mode: 'full',
          profile: ephemeralProfile,
          level1Static: level1,
          level2Static: level2,
          kp: computeKpChart(level1.natal, eph),
          todayPayload: {
            date: todayDate,
            tzId: todayTzId,
            dayView,
            transits,
            monthPeakSummary: {
              peakDays,
              cautionDays,
              ingressCount: mv.ingressEvents?.length ?? 0,
              ingressEvents: mv.ingressEvents ?? [],
            },
            activeDashas: activeDashasList,
            extendedDashas: level2?.standard?.extendedDashas ?? null,
          },
        };
        setLru(kundliCache, cacheKey, fullPayload, 120);
        c.json(fullPayload);
        return;
      }

      const natal = level1.natal;
      const moon = natal.grahas.moon;
      const activeMaha = level1.dashas?.periods?.find(
        (p: any) => todayDate >= p.startDateIso.slice(0, 10) && todayDate < p.endDateIso.slice(0, 10),
      );
      const activeAntar = activeMaha?.subPeriods?.find(
        (p: any) => todayDate >= p.startDateIso.slice(0, 10) && todayDate < p.endDateIso.slice(0, 10),
      );
      const activePratyantar = activeAntar?.subPeriods?.find(
        (p: any) => todayDate >= p.startDateIso.slice(0, 10) && todayDate < p.endDateIso.slice(0, 10),
      );

      const teaserPayload = {
        mode: 'teaser',
        profile: {
          name: input.name,
          birthDate: input.birthDate,
          birthTime: input.birthTime,
          tzId: input.tzId,
          cityName: input.cityName,
          lat: input.lat,
          lon: input.lon,
          timeCertainty: input.timeCertainty,
          ayanamsa: input.ayanamsa,
        },
        summary: {
          lagnaSign: natal.lagna?.sign ?? null,
          lagnaSignIndex: natal.lagna?.signIndex ?? moon.signIndex,
          moonSign: moon.sign,
          moonSignIndex: moon.signIndex,
          moonNakshatra: moon.nakshatra,
          moonNakshatraIndex: moon.nakshatraIndex,
          moonPada: moon.pada,
          sunSign: natal.grahas.sun.sign,
          ayanamsa: natal.ayanamsa?.id ?? input.ayanamsa,
        },
        natal: {
          lagna: natal.lagna,
          grahas: natal.grahas,
        },
        d9: level1.vargas?.D9 ?? null,
        avakahada: level1.avakahada,
        natalPanchang: level2?.standard?.panchang?.natal ?? level1.panchang,
        activeDasha: {
          mahadasha: activeMaha
            ? { lord: activeMaha.lord, startDate: activeMaha.startDateIso.slice(0, 10), endDate: activeMaha.endDateIso.slice(0, 10) }
            : null,
          antardasha: activeAntar
            ? { lord: activeAntar.lord, startDate: activeAntar.startDateIso.slice(0, 10), endDate: activeAntar.endDateIso.slice(0, 10) }
            : null,
          pratyantardasha: activePratyantar
            ? { lord: activePratyantar.lord, startDate: activePratyantar.startDateIso.slice(0, 10), endDate: activePratyantar.endDateIso.slice(0, 10) }
            : null,
        },
        mahadashaTimeline: (level1.dashas?.periods ?? []).slice(0, 9).map((p: any) => ({
          lord: p.lord,
          startDate: p.startDateIso.slice(0, 10),
          endDate: p.endDateIso.slice(0, 10),
          years: p.durationYears,
        })),
        yogas: level2?.standard?.yogas ?? [],
        sadeSati: level1.transits?.sadeSati ?? null,
        saturnTransit: level1.transits?.transits?.saturn ?? null,
        jupiterTransit: level1.transits?.transits?.jupiter ?? null,
        overview: level2?.simple?.overview ?? null,
      };

      setLru(kundliCache, cacheKey, teaserPayload, 120);
      c.json(teaserPayload);
    } catch (err: any) {
      c.error(err?.message ?? 'Failed to calculate kundli preview', 400);
    }
  });

  // --- Stateless 36-Point Ashtakoota (Kundli Milan / Gun Milan) + Kuja Dosha Cross-Check ---
  router.post('/api/public/kundli-milan', async (c) => {
    if (!guardRateLimit(c)) return;
    try {
      const body = c.body ?? {};

      // Mode 1: Direct Nakshatra & Rashi indices
      if (
        Number.isInteger(Number(body.moonSignIndexA)) &&
        Number.isInteger(Number(body.moonNakshatraIndexA)) &&
        Number.isInteger(Number(body.moonSignIndexB)) &&
        Number.isInteger(Number(body.moonNakshatraIndexB))
      ) {
        const result = computeAshtakoota(
          {
            moonSignIndex: Number(body.moonSignIndexA),
            moonNakshatraIndex: Number(body.moonNakshatraIndexA),
            pada: body.padaA !== undefined ? Number(body.padaA) : undefined,
          },
          {
            moonSignIndex: Number(body.moonSignIndexB),
            moonNakshatraIndex: Number(body.moonNakshatraIndexB),
            pada: body.padaB !== undefined ? Number(body.padaB) : undefined,
          },
        );
        c.json({ mode: 'nakshatra', ashtakoota: result });
        return;
      }

      // Mode 2: Full Birth Details for Person A & Person B
      if (!body.personA || !body.personB) {
        c.error('Provide personA & personB birth details or Moon sign/nakshatra indices', 400);
        return;
      }

      const inputA = parseBirthInput(body.personA, 'Partner A');
      const inputB = parseBirthInput(body.personB, 'Partner B');
      const eph = await getServerEphemeris();

      const computePartner = (p: ParsedBirthInput) => {
        const timeRes = resolveBirthTime({
          date: p.birthDate,
          time: p.birthTime,
          tzId: p.tzId,
          placeName: p.cityName,
          lat: p.lat,
          lon: p.lon,
          timeCertainty: p.timeCertainty,
        });
        if (!timeRes.success) throw new Error(`${p.name}: ${timeRes.message}`);
        const natal = computePositions(
          eph,
          timeRes.resolved,
          { name: p.cityName, lat: p.lat, lon: p.lon },
          { ayanamsa: p.ayanamsa, nodeType: 'mean' },
        );
        const yogas = detectYogasAndDoshas(natal);
        const kuja = yogas.find((y) => y.id === 'kuja_dosha') ?? null;
        return { p, natal, kuja };
      };

      const a = computePartner(inputA);
      const b = computePartner(inputB);

      const ashtakoota = computeAshtakoota(
        {
          moonSignIndex: a.natal.grahas.moon.signIndex,
          moonNakshatraIndex: a.natal.grahas.moon.nakshatraIndex,
          pada: a.natal.grahas.moon.pada,
        },
        {
          moonSignIndex: b.natal.grahas.moon.signIndex,
          moonNakshatraIndex: b.natal.grahas.moon.nakshatraIndex,
          pada: b.natal.grahas.moon.pada,
        },
      );

      const mangalCompatNote =
        a.kuja?.presence && b.kuja?.presence
          ? 'Both charts carry active Kuja Dosha — classical texts consider mutual Mars placement balanced.'
          : a.kuja?.presence || b.kuja?.presence
          ? 'One partner shows active Kuja Dosha while the other does not; inspect D9 Navamsha and 7th-lord strength with AI Kundli.'
          : 'Neither chart carries active uncancelled Kuja Dosha.';

      c.json({
        mode: 'birth_charts',
        ashtakoota,
        partnerA: {
          name: inputA.name,
          lagnaSign: a.natal.lagna?.sign ?? null,
          moonSign: a.natal.grahas.moon.sign,
          moonNakshatra: a.natal.grahas.moon.nakshatra,
          moonPada: a.natal.grahas.moon.pada,
          kujaDosha: a.kuja,
        },
        partnerB: {
          name: inputB.name,
          lagnaSign: b.natal.lagna?.sign ?? null,
          moonSign: b.natal.grahas.moon.sign,
          moonNakshatra: b.natal.grahas.moon.nakshatra,
          moonPada: b.natal.grahas.moon.pada,
          kujaDosha: b.kuja,
        },
        mangalCompatibility: {
          balanced: Boolean(a.kuja?.presence) === Boolean(b.kuja?.presence),
          note: mangalCompatNote,
        },
        signs: SIGNS,
      });
    } catch (err: any) {
      c.error(err?.message ?? 'Failed to compute Kundli Milan', 400);
    }
  });
}
