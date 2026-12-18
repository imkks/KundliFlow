import {
  computeDailyHoroscopeReport,
  loadEphemeris,
  type EngineDailyHoroscopeReport,
  type EngineDailyHoroscopeSignEntry,
} from '@astro/engine';
import { ZODIAC_SIGN_GUIDES, type ZodiacSignGuide } from './zodiacCatalog.ts';

export interface DailyHoroscopeSignEntry extends EngineDailyHoroscopeSignEntry {
  sign: ZodiacSignGuide;
}

export interface DailyHoroscopeReport extends Omit<EngineDailyHoroscopeReport, 'signs'> {
  signs: DailyHoroscopeSignEntry[];
}

export async function buildDailyHoroscopeReport(dateOverride?: string): Promise<DailyHoroscopeReport> {
  const eph = await loadEphemeris('astronomy-engine');
  const raw = computeDailyHoroscopeReport(eph, { dateStr: dateOverride, tzId: 'Asia/Kolkata' });

  return {
    ...raw,
    signs: raw.signs.map((entry) => ({
      ...entry,
      sign: ZODIAC_SIGN_GUIDES[entry.index]!,
    })),
  };
}
