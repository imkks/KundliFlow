import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { createApiRequestHandler } from '../src/server.js';
import { getClientIp, SlidingWindowLimiter } from '../src/utils/clientIp.js';

async function invokeHandler(
  handler: ReturnType<typeof createApiRequestHandler>,
  method: 'GET' | 'POST',
  url: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<{ status: number; headers: Record<string, any>; json: any }> {
  const payload = body !== undefined ? JSON.stringify(body) : '';
  const req = Readable.from(payload ? [Buffer.from(payload)] : []) as any;
  req.method = method;
  req.url = url;
  req.headers = {
    host: 'localhost',
    ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    ...headers,
  };
  req.socket = { remoteAddress: '127.0.0.1' };

  let statusCode = 200;
  const resHeaders: Record<string, any> = {};
  const chunks: Buffer[] = [];
  let finished!: () => void;
  const done = new Promise<void>((resolve) => {
    finished = resolve;
  });

  const res: any = {
    headersSent: false,
    writableEnded: false,
    setHeader(k: string, v: any) {
      resHeaders[k.toLowerCase()] = v;
    },
    writeHead(status: number, hdrs?: Record<string, any>) {
      statusCode = status;
      res.headersSent = true;
      if (hdrs) {
        for (const [k, v] of Object.entries(hdrs)) {
          resHeaders[k.toLowerCase()] = v;
        }
      }
    },
    write(chunk: any) {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    },
    end(chunk?: any) {
      if (chunk) {
        chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
      }
      res.writableEnded = true;
      finished();
    },
  };

  await handler(req, res);
  await done;
  const raw = Buffer.concat(chunks).toString('utf8');
  return {
    status: statusCode,
    headers: resHeaders,
    json: raw ? JSON.parse(raw) : null,
  };
}

describe('Public SEO Tools API & AI Auth Gate', () => {
  let tmpDir: string;
  let handler: ReturnType<typeof createApiRequestHandler>;
  const prevDbPath = process.env.DB_PATH;
  const prevKbPath = process.env.KB_DB_PATH;
  const prevRequireAuth = process.env.REQUIRE_AUTH_FOR_ASK;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astoraya-api-test-'));
    const dbPath = path.join(tmpDir, 'app.db');
    const kbDbPath = path.join(tmpDir, 'kb.sqlite');
    process.env.REQUIRE_AUTH_FOR_ASK = 'true';
    handler = createApiRequestHandler({ dbPath, kbDbPath });
  });

  afterAll(() => {
    if (prevDbPath === undefined) delete process.env.DB_PATH;
    else process.env.DB_PATH = prevDbPath;
    if (prevKbPath === undefined) delete process.env.KB_DB_PATH;
    else process.env.KB_DB_PATH = prevKbPath;
    if (prevRequireAuth === undefined) delete process.env.REQUIRE_AUTH_FOR_ASK;
    else process.env.REQUIRE_AUTH_FOR_ASK = prevRequireAuth;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('Life follows real period boundaries and limits a recalculated unknown-time chart', async () => {
    const handler = createApiRequestHandler({
      dbPath: path.join(tmpDir, 'life.db'), kbDbPath: path.join(tmpDir, 'life-kb.sqlite'),
    });
    const profile = {
      id: 'life-test', name: 'Example', birthDate: '1998-09-07', birthTime: '23:20:34',
      tzId: 'Asia/Kolkata', timeCertainty: 'exact', cityName: 'Jamshedpur', lat: 22.8, lon: 86.166667,
    };
    const created = await invokeHandler(handler, 'POST', '/api/profiles', profile);
    expect(created.status).toBe(200);
    const group = (scale: string, year: number) => invokeHandler(handler, 'GET',
      '/api/profiles/life-test/life?scale=' + scale + '&year=' + year);
    const decades = await group('decades', 2027);
    expect(decades.json.stars[0].key).toBe(1990);
    expect(decades.json.stars.length).toBeGreaterThan(10);
    const keys = (res: any) => res.json.stars.map((s: any) => s.key);
    expect(keys(await group('years', 1998))).toEqual([1998, 1999]);
    expect(keys(await group('quarters', 1998))).toEqual([3, 4]);
    const years = await group('years', 2027);
    expect(keys(years)).toEqual(Array.from({ length: 10 }, (_, i) => 2020 + i));
    const quarters = await group('quarters', 2027);
    expect(keys(quarters)).toEqual([1, 2, 3, 4]);
    // All three levels point to the same house on this chart, at different time scales.
    const home = [decades.json.stars[3], years.json.stars[7], quarters.json.stars[1]];
    expect(home.map(s => s.area)).toEqual(['Home', 'Home', 'Home']);
    expect(new Set(home.map(s => s.title)).size).toBe(3);
    expect(new Set(home.map(s => s.text.split('.')[0])).size).toBe(3);
    for (const star of quarters.json.stars) {
      expect(Object.keys(star).sort()).toEqual(['area', 'key', 'text', 'title']);
      expect(star.text.length).toBeGreaterThan(16);
      expect(star.text.length).toBeLessThan(220);
    }
    expect((await invokeHandler(handler, 'POST', '/api/public/life?scale=quarters&year=2027', profile)).json)
      .toEqual(quarters.json);
    for (const [topic, area] of [['career', 'Career'], ['relationships', 'Relationships'], ['wealth', 'Money']]) {
      const query = '?scale=quarters&year=2027&topic=' + topic;
      const focus = await invokeHandler(handler, 'GET', '/api/profiles/life-test/life' + query);
      expect(focus.json.stars.map((s: any) => s.area)).toEqual(Array(4).fill(area));
      expect((await invokeHandler(handler, 'POST', '/api/public/life' + query, profile)).json).toEqual(focus.json);
    }
    expect((await invokeHandler(handler, 'GET', '/api/profiles/life-test/life?scale=years&year=2027&topic=invalid')).status).toBe(400);
    expect((await group('years', 1997)).status).toBe(400);
    expect((await group('years', 2400)).status).toBe(400);
    expect((await group('months', 2027)).status).toBe(400);
    const periods = created.json.dashboard.level1.dashas.periods;
    const transition = periods[1].startDateIso;
    const before = new Date(Date.parse(transition) - 86400000).toISOString().slice(0, 10);
    const day = (date: string, topic = 'career') =>
      invokeHandler(handler, 'GET', '/api/profiles/life-test/life?date=' + date + '&topic=' + topic);
    const first = await day(before);
    expect(first.json.lords[0]).toBe(periods[0].lord);
    const next = await day(transition);
    expect(next.json.lords).toEqual(Array(3).fill(periods[1].lord));
    expect(next.json.activity).not.toBe('unavailable');
    expect(next.json.horas).toHaveLength(24);
    expect(next.json.house).toBe(10);
    const guest = await invokeHandler(handler, 'POST', '/api/public/life?date=' + transition, profile);
    expect(guest.json).toEqual(next.json);
    expect((await invokeHandler(handler, 'GET', '/health')).json.profilesCount).toBe(1);
    expect((await day(transition, 'relationships')).json.house).toBe(7);
    expect((await day('2023-02-29')).status).toBe(400);
    expect((await day('1998-09-06')).status).toBe(400);
    expect((await day(before, 'constructor')).status).toBe(400);
    await invokeHandler(handler, 'POST', '/api/profiles', { ...profile, timeCertainty: 'unknown' });
    expect((await group('quarters', 2027)).json).toMatchObject({ limited: true, stars: [] });
    const limited = await day(transition);
    expect(limited.json.limited).toBe(true);
    expect(limited.json.lords).toBeUndefined();
    expect(limited.json.tithi).toBeTruthy();
  }, 30000);

  it('uses the requested date for saved and guest daily periods and the same lunar day as Panchang', async () => {
    const handler = createApiRequestHandler({ dbPath: ':memory:', kbDbPath: ':memory:' });
    const profile = {
      id: 'fixture', name: 'Example', birthDate: '1998-09-07', birthTime: '23:20:34',
      tzId: 'Asia/Kolkata', timeCertainty: 'exact', cityName: 'Jamshedpur', lat: 22.8, lon: 86.166667,
    };
    expect((await invokeHandler(handler, 'POST', '/api/profiles', profile)).status).toBe(200);
    const today = (date: string) => invokeHandler(handler, 'GET', '/api/profiles/fixture/today?date=' + date);
    const target = '2027-07-30';
    const saved = await today(target);
    const guest = await invokeHandler(handler, 'POST', '/api/public/kundli', { ...profile, mode: 'full', todayDate: target });
    for (const payload of [saved.json, guest.json.todayPayload]) {
      expect(payload.date).toBe(target);
      expect(payload.activeDashas.map((d: any) => d.lord)).toEqual(['ketu', 'venus', 'venus']);
      expect(payload.dayView.activitySlots).toBeDefined();
    }
    const calendar = await invokeHandler(handler, 'GET', '/api/profiles/fixture/calendar?year=2027&month=7&date=' + target);
    expect(calendar.status).toBe(200);
    expect(calendar.json.monthData.days[29].dayBand).toBe(saved.json.dayView.dayBand);
    expect(calendar.json.transits.transits.moon.lon).toBeCloseTo(saved.json.transits.transits.moon.lon, 8);
    const lunarDay = await today('2027-08-14');
    const panchang = await invokeHandler(handler, 'GET',
      '/api/public/panchang?date=2027-08-14&lat=22.8&lon=86.166667&tzId=Asia/Kolkata');
    expect(lunarDay.json.dayView.panchang.tithi.index).toBe(12);
    expect(panchang.json.panchang.tithi.index).toBe(12);
    const unknown = await invokeHandler(handler, 'POST', '/api/public/kundli',
      { ...profile, mode: 'full', todayDate: target, timeCertainty: 'unknown' });
    expect(unknown.json.level2Static.standard).toMatchObject({ limited: true, houses: [], planets: [] });
    expect(unknown.json.todayPayload).toMatchObject({ limited: true, activeDashas: [] });
    expect(unknown.json.todayPayload.dayView.activitySlots).toBeUndefined();
    const direct = await invokeHandler(handler, 'POST', '/api/reading', { natal: unknown.json.level1Static.natal });
    expect(direct.json).toMatchObject({ limited: true, houses: [], planets: [] });
    await invokeHandler(handler, 'POST', '/api/profiles', { ...profile, timeCertainty: 'unknown' });
    expect((await today(target)).json).toMatchObject({ limited: true, activeDashas: [] });
  }, 15000);

  it('keeps milestones with their original profile and supplies deletions for offline clients', async () => {
    const handler = createApiRequestHandler({
      dbPath: path.join(tmpDir, 'events.db'), kbDbPath: path.join(tmpDir, 'events-kb.sqlite'),
    });
    for (const id of ['first', 'second']) {
      const res = await invokeHandler(handler, 'POST', '/api/profiles', {
        id, name: id, birthDate: '1998-09-07', birthTime: '23:20:34',
        tzId: 'Asia/Kolkata', timeCertainty: 'exact', cityName: 'Jamshedpur', lat: 22.8, lon: 86.166667,
      });
      expect(res.status).toBe(200);
    }
    const sync = (profileId: string, lifeEvents: object[], lastSyncedAt?: string) =>
      invokeHandler(handler, 'POST', '/api/sync', { profileId, lifeEvents, lastSyncedAt, milestonesOnly: true });
    const item = { id: 'ev-original', date: '2024-01-31', title: 'No significant change', category: 'career' };
    expect((await sync('absent', [item])).status).toBe(404);
    const added = await sync('first', [item]);
    expect(added.json.lifeEvents[0]).toMatchObject({ eventDate: item.date, title: item.title, confirmed: true });
    expect((await sync('second', [{ ...item, title: 'Other' }])).json.lifeEvents).toEqual([]);
    expect((await sync('first', [])).json.lifeEvents[0].title).toBe(item.title);
    expect((await sync('first', [{ ...item, deleted: true }])).json.lifeEvents).toEqual([]);
    const delta = await sync('first', [], '1970-01-01T00:00:00Z');
    expect(delta.json.lifeEvents[0]).toMatchObject({ id: item.id, deleted: true });
  }, 30000);

  it('extracts X-Forwarded-For behind loopback reverse proxies and enforces sliding window', () => {
    const req = {
      socket: { remoteAddress: '127.0.0.1' },
      headers: { 'x-forwarded-for': '203.0.113.42, 10.0.0.1' },
    } as any;
    expect(getClientIp(req)).toBe('203.0.113.42');

    const directReq = {
      socket: { remoteAddress: '198.51.100.8' },
      headers: { 'x-forwarded-for': '1.2.3.4' },
    } as any;
    expect(getClientIp(directReq)).toBe('198.51.100.8');

    const limiter = new SlidingWindowLimiter(10_000, 2);
    expect(limiter.allow('ip1', 1000)).toBe(true);
    expect(limiter.allow('ip1', 2000)).toBe(true);
    expect(limiter.allow('ip1', 3000)).toBe(false);
    expect(limiter.allow('ip1', 12_000)).toBe(true);
  });

  it('rejects unauthenticated requests to POST /api/ask with 401', async () => {
    const res = await invokeHandler(handler, 'POST', '/api/ask', {
      question: 'Tell me about my 10th house',
    });
    expect(res.status).toBe(401);
    expect(res.json.error).toMatch(/Sign in required/i);
  });

  it('serves stateless /api/public/cities and /api/public/panchang without auth', async () => {
    const cityRes = await invokeHandler(handler, 'GET', '/api/public/cities?q=Varan');
    expect(cityRes.status).toBe(200);
    expect(cityRes.headers['cache-control']).toBe('public, max-age=300');
    expect(cityRes.json.cities.some((c: any) => c.id === 'varanasi')).toBe(true);

    const pRes = await invokeHandler(
      handler,
      'GET',
      '/api/public/panchang?date=2026-12-15&lat=28.6139&lon=77.209&tzId=Asia/Kolkata&cityName=New%20Delhi',
    );
    expect(pRes.status).toBe(200);
    expect(pRes.headers['cache-control']).toBe('public, max-age=300');
    expect(pRes.json.panchang?.tithi?.name).toBeTruthy();
    expect(pRes.json.inauspicious?.rahuKalam?.startFormatted).toMatch(/^\d{2}:\d{2}$/);
    expect(pRes.json.inauspicious?.abhijitMuhurta?.startFormatted).toMatch(/^\d{2}:\d{2}$/);
    expect(pRes.json.choghadiya?.day).toHaveLength(8);
    expect(pRes.json.choghadiya?.night).toHaveLength(8);
    expect(pRes.json.moon?.nakshatra).toBeTruthy();
  });

  it('serves stateless /api/public/horoscope for all 12 signs and individual sign queries', async () => {
    const fullRes = await invokeHandler(
      handler,
      'GET',
      '/api/public/horoscope?date=2026-12-18&tzId=Asia/Kolkata',
    );
    expect(fullRes.status).toBe(200);
    expect(fullRes.headers['cache-control']).toBe('public, max-age=300');
    expect(fullRes.json.dateStr).toBe('2026-12-18');
    expect(fullRes.json.signs).toHaveLength(12);
    expect(fullRes.json.moonSignToday).toBeTruthy();

    const signRes = await invokeHandler(
      handler,
      'GET',
      '/api/public/horoscope?date=2026-12-18&sign=aries',
    );
    expect(signRes.status).toBe(200);
    expect(signRes.json.entry?.slug).toBe('aries');
    expect(signRes.json.entry?.hinglishSummary).toBeTruthy();
    expect(signRes.json.entry?.scores?.overall).toBeGreaterThanOrEqual(70);

    const badSignRes = await invokeHandler(handler, 'GET', '/api/public/horoscope?sign=atlantis');
    expect(badSignRes.status).toBe(400);
  });

  it('rate-limits public SEO endpoints after 45 requests in 60s per client IP', async () => {
    const testIpHeaders = { 'x-forwarded-for': '198.51.100.77' };
    for (let i = 0; i < 45; i++) {
      const okRes = await invokeHandler(handler, 'GET', '/api/public/cities?q=Delhi', undefined, testIpHeaders);
      expect(okRes.status).toBe(200);
    }
    const blockedRes = await invokeHandler(handler, 'GET', '/api/public/cities?q=Delhi', undefined, testIpHeaders);
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.json.error).toMatch(/Rate limit exceeded/i);
  });

  it('computes stateless Kundli teaser and full Guest Preview without writing profiles to SQLite', async () => {
    const payload = {
      name: 'Golden Sample',
      birthDate: '1998-09-07',
      birthTime: '23:20:34',
      cityName: 'Jamshedpur',
      lat: 22.8,
      lon: 86.166667,
      tzId: 'Asia/Kolkata',
      ayanamsa: 'lahiri',
    };

    const teaserRes = await invokeHandler(handler, 'POST', '/api/public/kundli', payload);
    expect(teaserRes.status).toBe(200);
    expect(teaserRes.json.mode).toBe('teaser');
    expect(teaserRes.json.summary?.lagnaSign).toBeTruthy();
    expect(Array.isArray(teaserRes.json.yogas)).toBe(true);
    expect(teaserRes.json.yogas.some((y: any) => y.id === 'kuja_dosha')).toBe(true);

    const fullRes = await invokeHandler(handler, 'POST', '/api/public/kundli', {
      ...payload,
      mode: 'full',
    });
    expect(fullRes.status).toBe(200);
    expect(fullRes.json.mode).toBe('full');
    expect(fullRes.json.level1Static?.natal?.grahas?.moon?.sign).toBeTruthy();
    expect(fullRes.json.level2Static?.standard?.houses).toHaveLength(12);
    expect(fullRes.json.kp?.cusps).toHaveLength(12);
    expect(fullRes.json.level1Static?.ghatak?.favourable?.luckyDays).toBeTruthy();
    expect(fullRes.json.todayPayload?.dayView?.hourlyScores).toHaveLength(24);

    // Ensure health reports 0 saved profiles in SQLite
    const healthRes = await invokeHandler(handler, 'GET', '/health');
    expect(healthRes.json.profilesCount).toBe(0);
  });

  it('computes 36-point Kundli Milan Ashtakoota and Kuja Dosha comparison', async () => {
    const res = await invokeHandler(handler, 'POST', '/api/public/kundli-milan', {
      personA: {
        name: 'Partner A',
        birthDate: '1995-08-15',
        birthTime: '09:30:00',
        cityName: 'New Delhi',
        lat: 28.6139,
        lon: 77.209,
        tzId: 'Asia/Kolkata',
      },
      personB: {
        name: 'Partner B',
        birthDate: '1996-11-22',
        birthTime: '18:15:00',
        cityName: 'Mumbai',
        lat: 19.076,
        lon: 72.8777,
        tzId: 'Asia/Kolkata',
      },
    });
    expect(res.status).toBe(200);
    expect(res.json.ashtakoota?.maxPoints).toBe(36);
    expect(res.json.ashtakoota?.kootas).toHaveLength(8);
    expect(typeof res.json.ashtakoota?.totalPoints).toBe('number');
    expect(res.json.mangalCompatibility?.note).toBeTruthy();
  });
});
