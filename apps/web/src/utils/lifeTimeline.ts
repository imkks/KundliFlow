import { vimshottariAt, type DashaNode, type VimshottariDashaTree } from '@astro/engine';

export const topics = {
  career: 'Career', relationships: 'Relationships', wealth: 'Wealth',
  family: 'Home & family', education: 'Learning', growth: 'Growth',
};
export type Topic = keyof typeof topics;
export type Zoom = 'Life' | 'Chapter' | 'Year' | 'Month' | 'Day';
export interface LifeDay {
  date: string;
  topic: Topic;
  label: string;
  tzId: string;
  tithi: string;
  yoga: string;
  horas: { lord: string; start: string; end: string }[];
  limited: boolean;
  reflection: string;
  limitation: string;
  yogini?: string;
  chara?: string;
  house?: number;
  houseLord?: string;
  placedHouse?: number;
  division?: string;
  jupiter?: string;
  saturn?: string;
  activity?: 'unavailable' | 'indirect' | 'active' | 'reinforced';
  houses?: number[];
  periods?: { aligned: number; evaluated: number; missing: number };
  balance?: string;
  transit?: string;
  cancellation?: string;
}

export const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const label = (iso: string, day = true) => new Date(iso).toLocaleDateString('en-GB', {
  timeZone: 'UTC', day: day ? 'numeric' : undefined, month: 'short', year: 'numeric',
});
export const clamp = (date: string, from: string, to: string) => date < from ? from : date > to ? to : date;
export const pad = (n: number) => String(n).padStart(2, '0');
export function shift(iso: string, months = 0, days = 0) {
  const dt = new Date(iso);
  const day = dt.getUTCDate();
  dt.setUTCMonth(dt.getUTCMonth() + months + 1, 0);
  dt.setUTCDate(Math.min(day, dt.getUTCDate()) + days);
  return dt.toISOString().slice(0, 10);
}
export function localToday(tzId: string) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: tzId }).format(new Date());
}
export function chain(tree: VimshottariDashaTree | null, date: string) {
  return vimshottariAt(tree, date).map(p => title(p.lord)).join(' › ');
}

// Keep only the outermost change when a new chapter and its children start together.
export function changes(tree: VimshottariDashaTree | null, birth: string) {
  const byDate = new Map<string, DashaNode>();
  function visit(periods: DashaNode[] = []) {
    for (const p of periods) {
      if (p.endDateIso <= birth || p.startDateIso >= p.endDateIso) continue;
      if (p.startDateIso > birth && !byDate.has(p.startDateIso)) byDate.set(p.startDateIso, p);
      if (p.level < 3) visit(p.subPeriods);
    }
  }
  visit(tree?.periods);
  return Array.from(byDate.values()).sort((a, b) => a.startDateIso.localeCompare(b.startDateIso));
}
