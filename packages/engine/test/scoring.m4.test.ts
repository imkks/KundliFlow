import { describe, it, expect, beforeAll } from 'vitest';
import {
  loadEphemeris, calculateSunTimes, julianDayFromIso, computeDailyHoroscopeReport,
  resolveBirthTime,
  computePositions,
  createNatalDigest,
  scoreHour,
  buildDay,
  buildMonth,
  buildYear,
  checkBannedWords,
  type BirthInput,
  type ScoreContext,
} from '../src/index.js';

describe('M4 Scoring, Builders & Safety Linter Suite', () => {
  const birthInput: BirthInput = {
    date: '1998-09-07',
    time: '23:20:34',
    tzId: 'Asia/Kolkata',
    placeName: 'Jamshedpur',
    lat: 22.8,
    lon: 86.16666666666667,
    timeCertainty: 'exact',
  };

  let eph: Awaited<ReturnType<typeof loadEphemeris>>;
  let digest: ReturnType<typeof createNatalDigest>;

  beforeAll(async () => {
    eph = await loadEphemeris('swisseph');
    const timeRes = resolveBirthTime(birthInput);
    if (!timeRes.success) throw new Error('Time resolution failed');

    const natal = computePositions(
      eph,
      timeRes.resolved,
      { name: 'Jamshedpur', lat: 22.8, lon: 86.16666666666667 },
      { ayanamsa: 'lahiri', nodeType: 'mean' },
    );
    digest = createNatalDigest(natal);
  });

  it('rejects malformed, skipped and repeated local birth times', () => {
    const ny = { ...birthInput, tzId: 'America/New_York' };
    for (const time of ['24:00', '02:30', '01:12:00x']) {
      expect(resolveBirthTime({ ...ny, date: '2024-03-10', time })).toMatchObject({ success: false, error: 'INVALID_INPUT' });
    }
    const repeated = resolveBirthTime({ ...ny, date: '2024-11-03', time: '01:30' });
    expect(repeated).toMatchObject({ success: false, error: 'AMBIGUOUS_LOCAL_TIME' });
    if (!repeated.success) expect(repeated.candidates).toHaveLength(2);
    expect(resolveBirthTime({ ...ny, date: '2024-11-03', time: '02:30' }).success).toBe(true);
  });

  it('uses the same UT instant as the sunrise and sunset clocks and carries the night across midnight', () => {
    const date = '2027-01-01';
    const sun = calculateSunTimes(date, birthInput.lat, birthInput.lon, birthInput.tzId);
    expect(sun.sunriseJdUt).toBeCloseTo(julianDayFromIso(sun.sunriseIso), 6);
    expect(sun.sunsetJdUt).toBeCloseTo(julianDayFromIso(sun.sunsetIso), 6);
    const day = buildDay(eph, digest, date);
    expect(day.hourlyScores[6].horaRuler).toBe('sun');
    expect(day.hourlyScores[7].horaRuler).toBe('venus');
    const saturday = buildDay(eph, digest, '2027-01-02');
    expect(saturday.flowingWindows.some(w => w.startHour < '08:00' && w.endHour > '06:00')).toBe(false);
  });

  it('uses different guidance for supported and quieter sign transits', () => {
    const entries = computeDailyHoroscopeReport(eph, { dateStr: '2027-01-01' }).signs;
    for (const field of ['careerAndFinance', 'loveAndRelationships'] as const) {
      expect(new Set(entries.map(e => e[field].split('. ')[1])).size).toBeGreaterThan(1);
      for (const e of entries) expect(e[field]).not.toMatch(/\b[123]th\b/);
    }
  });

  describe('1. Hour Scoring & Factor Attribution', () => {
    it('calculates additive score with transparent factor breakdown', () => {
      const ctx: ScoreContext = {
        instantUtc: '2026-11-13T10:00:00Z',
        hourUtc: '2026-11-13T15:30:00Z',
        transitMoonLon: 245.5, // Sagittarius (sign 8)
        transitMoonNakshatraIndex: 18, // Mula
        natalMoonSignIndex: 11, // Pisces
        natalMoonNakshatraIndex: 25, // Uttarabhadra
        natalLagnaLord: 'venus',
        natalSarvaAshtakvarga: [26, 33, 33, 26, 31, 19, 30, 20, 28, 37, 28, 26],
        currentHoraLord: 'mercury', // Friend of Venus (+1)
        runningMahadashaLord: 'mercury', // Dasha match (+1)
        activeInauspiciousWindow: null,
      };

      const res = scoreHour(ctx);

      // Verify range
      expect(res.score).toBeGreaterThanOrEqual(-7);
      expect(res.score).toBeLessThanOrEqual(7);

      // Verify factor attribution
      expect(res.factors.length).toBeGreaterThanOrEqual(4);
      for (const factor of res.factors) {
        expect(factor.id).toBeTruthy();
        expect(factor.name).toBeTruthy();
        expect(typeof factor.value).toBe('number');
        expect(factor.summary).toBeTruthy();
      }

      // Check band mapping
      if (res.score >= 3) {
        expect(res.band).toBe('flowing');
      } else if (res.score <= -2) {
        expect(res.band).toBe('go_gently');
      } else {
        expect(res.band).toBe('steady');
      }

      // Check text is generated deterministically
      expect(res.text.length).toBeGreaterThan(10);
      const res2 = scoreHour(ctx);
      expect(res2.text).toBe(res.text); // Byte-identical output
    });
  });

  describe('2. Safety Guardrails & Banned-Word Linter', () => {
    it('detects banned medical, fear, and doom words strictly', () => {
      expect(checkBannedWords('You will die tomorrow').hasBanned).toBe(true);
      expect(checkBannedWords('Guaranteed wealth and lottery win').hasBanned).toBe(true);
      expect(checkBannedWords('You are cursed by Saturn').hasBanned).toBe(true);
      expect(checkBannedWords('Safe journey and steady progress').hasBanned).toBe(false);
    });
  });

  describe('3. Day, Month, and Year Builders Performance', () => {
    it('builds Day View with 24 hourly scores and panchang', () => {
      const start = performance.now();
      const dayView = buildDay(eph, digest, '2026-11-13', 'Asia/Kolkata');
      const elapsed = performance.now() - start;

      expect(dayView.hourlyScores.length).toBe(24);
      expect(dayView.dayBand).toBeTruthy();
      expect(dayView.panchang.tithi.name).toBeTruthy();
      expect(dayView.rahuKalam.start).toBeTruthy();
      // Target performance: Day view under 200ms
      expect(elapsed).toBeLessThan(350);
    });

    it('builds Month View calendar heat-map', () => {
      const monthView = buildMonth(eph, digest, 2026, 11, 'Asia/Kolkata');
      expect(monthView.days.length).toBe(30);
      for (const d of monthView.days) {
        expect(['flowing', 'steady', 'go_gently']).toContain(d.dayBand);
      }
    });

    it('keeps available days in a month that overlaps polar night', () => {
      const tromso = { ...digest, lat: 69.65, lon: 18.96 };
      const january = buildMonth(eph, tromso, 2027, 1, 'Europe/Oslo');
      expect(january.days.some(d => d.date === '2027-01-01')).toBe(false);
      expect(january.days.at(-1)?.date).toBe('2027-01-31');
    });

    it('builds Year View in under 3 seconds (§2.4 performance target)', () => {
      const start = performance.now();
      const yearView = buildYear(eph, digest, 2026, 'Asia/Kolkata');
      const elapsed = performance.now() - start;

      expect(yearView.months.length).toBe(12);
      expect(elapsed).toBeLessThan(3000); // Spec: Year under 3 seconds
    });
  });
});
