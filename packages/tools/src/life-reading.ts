import type { DashaNode, VedicGraha } from '@astro/engine';
import type { EngineSession } from './engine-session.js';
import { evaluateDoubleTransit } from './kn-rao-analysis.js';

export type LifeScale = 'decades' | 'years' | 'quarters';
export interface LifeStar {
  /** Decade start, calendar year, or quarter number (1–4). */
  key: number;
  area: string;
  title: string;
  text: string;
}

// Editorial themes, separate from the chart calculations. Each clause must
// also read naturally after "Later, ...".
const themes = [
  ['Self', 'A direction of your own', 'your own preferences may carry more weight in the decisions you make', 'Choose one thing you want to do your way.'],
  ['Resources', 'What feels secure', 'the way you earn and share resources may take on more meaning', 'Notice which everyday choices give you a sense of security.'],
  ['Learning', 'Finding your voice', 'expressing an idea in your own words may become easier with practice', 'A short conversation could help you put an idea into words.'],
  ['Home', 'A place to settle', 'home and the people you feel at ease with may need more of your attention', 'Make room for the people and places that help you unwind.'],
  ['Creativity', 'Room to create', 'an interest you pursue for enjoyment could grow into something you want to share', 'Give an unfinished idea a little time to develop.'],
  ['Daily life', 'A steadier rhythm', 'small changes to your routine may make demanding work easier to manage', 'Look for one recurring task you can simplify.'],
  ['Relationships', 'Making decisions together', 'close partnerships may shape the choices you make', 'Talk through what each person expects before making plans together.'],
  ['Change', 'Rethinking commitments', 'a shared obligation may deserve a second look', 'Revisit an agreement if the balance of responsibility has shifted.'],
  ['Perspective', 'A wider view', 'a teacher or an unfamiliar perspective could change how you see your path', 'Make time to explore a question outside your usual interests.'],
  ['Career', 'Taking the lead', 'your work may become more visible as others turn to you for direction', 'Consider how much responsibility you want to take on.'],
  ['Community', 'A shared ambition', 'people working toward similar goals could play a larger part in your plans', 'Reach out to someone who shares a goal of yours.'],
  ['Reflection', 'Time to step back', 'time away from familiar demands may help you decide what to let go of', 'Protect a little quiet time before taking on another commitment.'],
] as const;

const accents: Record<VedicGraha, string> = {
  sun: 'Taking the initiative could bring a clearer sense of purpose.',
  moon: 'Notice how your priorities change when you feel supported.',
  mars: 'A concrete first step may be easier than deciding everything at once.',
  mercury: 'Talking through the options may reveal a simpler way forward.',
  jupiter: 'Guidance from someone experienced could open up a new possibility.',
  venus: 'Pay attention to where cooperation comes naturally.',
  saturn: 'Steady practice may matter more than an early result.',
  rahu: 'An unfamiliar approach may be worth testing on a small scale.',
  ketu: 'Consider which expectations you have outgrown.',
};

const day = 86_400_000;
const civil = (year: number, month = 1) => Date.UTC(year, month - 1, 1);
const iso = (date: number) => new Date(date).toISOString().slice(0, 10);
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

interface Span { from: number; until: number; lord: VedicGraha }

// Walk the full tree before any chat highlight selection. Clip nested periods
// to their parents, especially the pre-birth part of the first mahadasha.
function collect(nodes: DashaNode[], from: number, until: number, levels: Span[][]) {
  for (const p of nodes) {
    const start = Math.max(from, Date.parse(p.startDateIso));
    const end = Math.min(until, Date.parse(p.endDateIso));
    if (!(start < end) || p.level > 3) continue;
    levels[p.level - 1]!.push({ from: start, until: end, lord: p.lord });
    if (p.level < 3 && p.subPeriods) collect(p.subPeriods, start, end, levels);
  }
}

/** Duration is measured in civil days. A gap never silently becomes evidence. */
export function prevailingLord(spans: Span[], from: number, until: number) {
  const duration = new Map<VedicGraha, number>();
  let covered = 0;
  for (const span of spans) {
    const overlap = Math.min(until, span.until) - Math.max(from, span.from);
    if (overlap <= 0) continue;
    covered += overlap;
    duration.set(span.lord, (duration.get(span.lord) ?? 0) + overlap);
  }
  if (covered !== until - from) return undefined;
  return [...duration].sort((a, b) => b[1] - a[1])[0]?.[0];
}

// Sample weekly, weighting the shorter final week by its actual length.
// A single encounter must never describe the entire quarter.
function quarterAccent(engine: EngineSession, house: number, from: number, until: number) {
  let together = 0, blocked = 0;
  const targets = new Set([house]);
  for (let t = from; t < until; t += 7 * day) {
    const length = Math.min(7 * day, until - t);
    const sky = engine.getSlowTransitAtDateSync(iso(t + Math.floor(length / day / 2) * day));
    const hits = evaluateDoubleTransit(targets, sky);
    if (hits.doubleTransitActive) together += length;
    if (hits.jupHits && hits.satHits && hits.savGateBlocked) blocked += length;
  }
  if (together > (until - from) / 2) return 'A small commitment now could have room to grow.';
  if (blocked > (until - from) / 2) return 'The signals are mixed, so leave room to change your plans.';
  return null;
}

/** Each client requests the enclosing group once and chooses a star locally. */
export function lifeStars(engine: EngineSession, scale: LifeScale, year: number): LifeStar[] {
  const { natal } = engine;
  if (!natal.lagna || natal.time.timeCertainty === 'unknown') return [];
  const chapters = engine.getVimshottari().periods;
  const birth = Date.parse(natal.time.birthLocal.slice(0, 10));
  const end = Date.parse(chapters.at(-1)?.endDateIso ?? '');
  const decade = scale === 'decades';
  const quarter = scale === 'quarters';
  const first = decade ? Math.floor(new Date(birth).getUTCFullYear() / 10) * 10
    : quarter ? year : Math.floor(year / 10) * 10;
  const last = decade ? end : Math.min(end, civil(first + (quarter ? 1 : 10)));
  const spans: Span[][] = [[], [], []];
  collect(chapters, Math.max(birth, civil(first)), last, spans);
  const house = (lord: VedicGraha) => natal.grahas[lord].houses.houseFromLagna;
  const result: LifeStar[] = [];
  for (let i = 0; quarter ? i < 4 : civil(first + i * (decade ? 10 : 1)) < last; i++) {
    const key = quarter ? i + 1 : first + i * (decade ? 10 : 1);
    const start = quarter ? civil(year, 3 * i + 1) : civil(key);
    const from = Math.max(start, birth);
    const until = Math.min(last, quarter ? civil(year, 3 * i + 4) : civil(key + (decade ? 10 : 1)));
    if (!(from < until)) continue;
    const lord = prevailingLord(spans[decade ? 0 : quarter ? 2 : 1]!, from, until);
    if (!lord) continue;
    const h = house(lord);
    const theme = h && themes[h - 1];
    if (!theme) continue;
    const [area, heading, clause, prompt] = theme;
    const title = heading;
    let text: string;
    if (quarter) {
      text = prompt + ' ' + (quarterAccent(engine, h, from, until) ?? accents[lord]);
    } else {
      // An inner period that runs through most of the latter half may qualify
      // the larger theme. Never infer a transition from a single end date.
      const inner = spans[decade ? 1 : 2]!;
      const mid = from + Math.floor((until - from) / (2 * day)) * day;
      const earlier = prevailingLord(inner, from, mid);
      const later = prevailingLord(inner, mid, until);
      const other = later && house(later);
      const second = other && other !== h && earlier && house(earlier) !== other && themes[other - 1];
      text = upper(clause) + '. ';
      if (second) {
        text += (decade ? 'In the later years, ' : 'Later in the year, ') + second[2] + '.';
      } else {
        text += accents[later ?? lord];
      }
    }
    result.push({ key, area, title, text });
  }
  return result;
}
