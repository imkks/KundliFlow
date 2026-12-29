import { SIGN_LORDS, type DashaNode, type VedicGraha } from '@astro/engine';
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

// One house can stay prominent across several levels. Give the longer arc,
// an annual development and a quarterly reflection distinct wording.
const themes = [
  {
    area: 'Self',
    decades: ['A direction of your own', 'your own preferences may carry more weight in the decisions you make'],
    years: ['Making a personal choice', 'a decision you have put off may bring your own priorities into focus'],
    quarters: ['A choice of your own', 'Choose one thing you want to do your way.'],
  },
  {
    area: 'Resources',
    decades: ['What feels secure', 'the way you earn and share resources may take on more meaning'],
    years: ['Setting priorities', 'you may find yourself weighing what to keep against what to share'],
    quarters: ['Everyday security', 'Notice which everyday choices give you a sense of security.'],
  },
  {
    area: 'Learning',
    decades: ['Finding your voice', 'expressing an idea in your own words may become easier with practice'],
    years: ['An idea takes shape', 'regular practice could give you the confidence to share an idea'],
    quarters: ['Starting a conversation', 'A short conversation could help you put an idea into words.'],
  },
  {
    area: 'Home',
    decades: ['A place to settle', 'home and the people you feel at ease with may need more of your attention'],
    years: ['A sense of belonging', 'a change in family routines may prompt you to rethink what makes a place feel like home'],
    quarters: ['Space to unwind', 'Make room for the people and places that help you unwind.'],
  },
  {
    area: 'Creativity',
    decades: ['Room to create', 'an interest you pursue for enjoyment could grow into something you want to share'],
    years: ['Taking a creative risk', 'a personal project may feel ready for its first audience'],
    quarters: ['An unfinished idea', 'Give an unfinished idea a little time to develop.'],
  },
  {
    area: 'Daily life',
    decades: ['A steadier rhythm', 'small changes to your routine may make demanding work easier to manage'],
    years: ['Managing your workload', 'a recurring demand could prompt you to change how you organize your time'],
    quarters: ['One simpler routine', 'Look for one recurring task you can simplify.'],
  },
  {
    area: 'Relationships',
    decades: ['Making decisions together', 'close partnerships may shape the choices you make'],
    years: ['Agreeing on a direction', 'a shared decision may bring different expectations to the surface'],
    quarters: ['What each of you needs', 'Talk through what each person expects before making plans together.'],
  },
  {
    area: 'Change',
    decades: ['Rethinking commitments', 'a shared obligation may deserve a second look'],
    years: ['Sharing responsibility', 'a change in who does what could affect a long-standing agreement'],
    quarters: ['A fairer balance', 'Revisit an agreement if the balance of responsibility has shifted.'],
  },
  {
    area: 'Perspective',
    decades: ['A wider view', 'a teacher or an unfamiliar perspective could change how you see your path'],
    years: ['Learning from others', 'an unexpected lesson could make a different direction worth considering'],
    quarters: ['A new question', 'Make time to explore a question outside your usual interests.'],
  },
  {
    area: 'Career',
    decades: ['Taking the lead', 'your work may become more visible as others turn to you for direction'],
    years: ['A more visible role', 'a project could give you a greater say in how the work gets done'],
    quarters: ['Choosing what to lead', 'Consider how much responsibility you want to take on.'],
  },
  {
    area: 'Community',
    decades: ['A shared ambition', 'people working toward similar goals could play a larger part in your plans'],
    years: ['Finding collaborators', 'a promising connection could grow into a shared project'],
    quarters: ['A common goal', 'Reach out to someone who shares a goal of yours.'],
  },
  {
    area: 'Reflection',
    decades: ['Time to step back', 'time away from familiar demands may help you decide what to let go of'],
    years: ['Making space', 'a quieter stretch could help you identify which commitments still matter'],
    quarters: ['A quieter pace', 'Protect a little quiet time before taking on another commitment.'],
  },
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
  let cursor = from;
  for (const span of spans) {
    const start = Math.max(from, span.from);
    const end = Math.min(until, span.until);
    if (end <= start) continue;
    if (start !== cursor) return undefined;
    const overlap = end - start;
    cursor = end;
    duration.set(span.lord, (duration.get(span.lord) ?? 0) + overlap);
  }
  if (cursor !== until) return undefined;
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

const focuses = {
  career: {
    area: 'Career', houses: [10, 6, 11],
    titles: ['Responsibility at work', 'A changing workload', 'Professional connections'],
    steps: ['Ask who will own the next project and how success will be measured.',
      'List what you could hand over before accepting more work.',
      'Contact a former colleague and ask what their team is looking for.'],
  },
  relationships: {
    area: 'Relationships', houses: [7, 2, 11],
    titles: ['Commitment', 'Family expectations', 'Shared plans'],
    steps: ['Compare what commitment means to each of you before setting a date.',
      'Talk about which family expectations you want to keep.',
      'Make a small plan together and notice how both people follow through.'],
  },
  wealth: {
    area: 'Money', houses: [2, 11, 9],
    titles: ['Daily spending', 'Changing income', 'Learning and resources'],
    steps: ['Check which recurring expense still serves a purpose.',
      'Separate regular income from one-off payments in your plans.',
      'Compare the time and cost of two ways to learn a useful skill.'],
  },
};
export type LifeFocus = keyof typeof focuses;

function focusedReading(engine: EngineSession, topic: LifeFocus, spans: Span[], from: number, until: number,
  scale: LifeScale, mainArea: string) {
  const { natal } = engine;
  const focus = focuses[topic];
  const label = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC', ...(scale === 'decades' ? { month: 'short', year: 'numeric' } :
      { day: 'numeric', month: 'short' }),
  });
  // Select the longest uninterrupted link. A match says which subject is active,
  // without assigning a positive outcome or turning a boundary into an event date.
  const links = spans.flatMap(span => {
    const start = Math.max(from, span.from);
    const end = Math.min(until, span.until);
    if (end <= start) return [];
    const placed = natal.grahas[span.lord].houses.houseFromLagna;
    const index = focus.houses.findIndex(h =>
      placed === h || SIGN_LORDS[(natal.lagna!.signIndex + h - 1) % 12] === span.lord);
    if (index < 0) return [];
    return [{ start, end, index, lord: span.lord, placed: placed === focus.houses[index] }];
  });
  const best = links.sort((a, b) => (b.end - b.start) - (a.end - a.start))[0];
  const area = focus.area;
  if (!best) return {
    area, title: 'An indirect link',
    text: 'The main theme is ' + mainArea.toLowerCase() + '. The periods here give no direct timing signal for ' +
      area.toLowerCase() + '. Use your own milestones to decide when to act.',
  };
  const first = label.format(best.start);
  const last = label.format(best.end - day);
  const when = first === last ? first : first + ' – ' + last;
  const h = focus.houses[best.index]!;
  const reason = upper(best.lord) + (best.placed ? ' occupies' : ' rules') + ' house ' + h + ' in your birth chart.';
  const check = scale === 'quarters' ? quarterAccent(engine, h, best.start, best.end) : null;
  return {
    area, title: focus.titles[best.index] + ' · ' + when,
    text: [reason, check, focus.steps[best.index]].filter(Boolean).join(' '),
  };
}

/** Each client requests the enclosing group once and chooses a star locally. */
export function lifeStars(engine: EngineSession, scale: LifeScale, year: number, topic?: LifeFocus): LifeStar[] {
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
    const { area } = theme;
    if (topic) {
      const relevant = spans[decade ? 1 : 2]!;
      if (prevailingLord(relevant, from, until)) {
        result.push({ key, ...focusedReading(engine, topic, relevant, from, until, scale, area) });
      }
      continue;
    }
    const [title, clause] = theme[scale];
    let text: string;
    if (quarter) {
      text = clause + ' ' + (quarterAccent(engine, h, from, until) ?? accents[lord]);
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
        const transition = decade && until - from >= 4 * 365 * day ? 'In the later years, ' : 'Later, ';
        text += transition + second[scale][1] + '.';
      } else {
        text += accents[later ?? lord];
      }
    }
    result.push({ key, area, title, text });
  }
  return result;
}
