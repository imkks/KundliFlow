import type { TodayPayloadResponse } from '../services/apiClient.ts';

export function cityClock(tzId: string, at = new Date()) {
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat('sv-SE', {
      timeZone: tzId || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
    });
  } catch {
    // Imported profiles may have a zone the browser cannot resolve.
    return { date: at.toISOString().slice(0, 10), hour: at.getUTCHours() };
  }
  const parts = Object.fromEntries(formatter.formatToParts(at).map(({ type, value }) => [type, value]));
  return { date: [parts.year, parts.month, parts.day].join('-'), hour: Number(parts.hour) };
}

// Keep cached birth readings immutable and replace only the fields that age.
export function withDailyReading(level2: any, payload: TodayPayloadResponse) {
  if (!level2 || !payload.transitReadings) return level2;
  const result = { ...level2 };
  for (const depth of ['simple', 'standard', 'detailed']) {
    const reading = level2[depth];
    if (!reading) continue;
    result[depth] = {
      ...reading,
      dashas: payload.activeDashas,
      extendedDashas: payload.extendedDashas,
      overview: { ...reading.overview, currentChapter: payload.activeDashas[1]?.summary ?? payload.activeDashas[0]?.summary },
      panchang: { ...reading.panchang, todayMoon: payload.todayMoon },
      transits: { sadeSati: payload.transits?.sadeSati, planets: payload.transitReadings },
    };
  }
  return result;
}
