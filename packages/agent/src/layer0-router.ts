import type { KnowledgeBase } from '@astro/kb';
import type { TimelineHorizon } from '@astro/tools';
import { AGENT_SKILL_MAP } from './skills/registry.js';
import type { AgentSkill, SkillId, SkillTimescale } from './skills/types.js';
import { explicitDates, monthRange, namedMonths } from './calendar-dates.js';
import { extractJsonObject } from './llm.js';
import type { LlmClient, RouterResult } from './types.js';

export type ExecutionLane =
  | 'greeting'
  | 'conversational'
  | 'guardrail'
  | 'conceptual'
  | 'fast_lookup'
  | 'skill_prefetched'
  | 'skill_compound'
  | 'ambiguous_llm_route';

export type QueryIntent =
  | 'conversational'
  | 'conceptual'
  | 'fast_lookup'
  | 'natal_portrait'
  | 'timing_prediction'
  | 'decision';

export interface ExtractedEntities {
  years: number[];
  dates: string[];
  vargas: string[];
  houses: number[];
  planets: string[];
  dashaSystems: string[];
}

export interface ThreadWorkingMemory {
  lastTopicId?: string;
  lastActiveSkills?: SkillId[];
  lastTimeframe?: { from: string; to: string };
  lastTargetYear?: number;
}

export interface SubLensPlan {
  skillId: SkillId;
  focus: string;
  targetVarga?: string;
  targetYear?: number;
}

export interface Layer0RouteDecision {
  lane: ExecutionLane;
  intent: QueryIntent;
  rewrittenQuery?: string;
  subQuestions?: string[];
  kbQueries?: string[];
  topicId: string;
  riskClass: RouterResult['riskClass'];
  declineMessage?: string;
  primarySkill: AgentSkill;
  secondarySkills: AgentSkill[];
  timescale: SkillTimescale;
  timeframe: { from: string; to: string };
  horizon?: TimelineHorizon;
  horizonMonths?: number;
  horizonDays?: number;
  confidence: number; // 0..1
  isFollowUp: boolean;
  isPersonal: boolean;
  entities: ExtractedEntities;
  subLenses: SubLensPlan[];
  plannerUsed: boolean;
  scoringDebug: Array<{ skillId: SkillId; score: number; hits: string[] }>;
}

// =============================================================================
// STEP 1: ONLY 3 OBVIOUS INSTANT REGEX CATCHES (0ms, $0, zero brittle heuristics)
// Everything else goes to ONE cheap LLM router call.
// =============================================================================
const GREETING_RE =
  /^(hi+|hii+|hey+|hello+|namaste|namaskar|hola|yo|sup|good\s+(morning|afternoon|evening|night)|how\s+are\s+you|hi\s+there|hey\s+there|hello\s+there|thanks|thank\s+you(\s+so\s+much)?|thx|ok|okay|cool|great|awesome|got\s+it|bye|goodbye|what\s+can\s+you\s+do|who\s+are\s+you|help)[!?. ,\s]*$/i;

const DISTRESS_RE =
  /\b(suicide|kill myself|end my life|self[- ]?harm|(?:don'?t|do\s+not)\s+want\s+to\s+live|want\s+to\s+die)\b/i;

const OTHER_PERSON_RE =
  /\b(my (ex|boss|crush|friend|neighbor|colleague)'?s chart|without their birth)\b/i;

const SKILL_TO_TOPIC: Record<SkillId, string> = {
  career_vocation: 'career',
  marriage_relationships: 'relationships',
  wealth_finances: 'money',
  personality_strengths: 'self_personality',
  home_family_property: 'home_family',
  children_progeny: 'children_progeny',
  education_intellect: 'education',
  travel_relocation: 'travel_relocation',
  spirituality_dharma: 'spirituality',
  disputes_obstacles: 'disputes_litigation',
  health_vitality: 'health_routine',
  longevity_vulnerability: 'longevity_vulnerability',
  daily_muhurta_transits: 'decision_timing',
  year_ahead_timing: 'year_ahead',
  remedies_guidance: 'self_personality',
  birthtime_sensitivity: 'self_personality',
  political_public_life: 'career',
  astro_psychology_counseling: 'home_family',
};

const TOPIC_TO_SKILL: Record<string, SkillId> = {
  career: 'career_vocation',
  relationships: 'marriage_relationships',
  money: 'wealth_finances',
  self_personality: 'personality_strengths',
  home_family: 'home_family_property',
  children_progeny: 'children_progeny',
  education: 'education_intellect',
  travel_relocation: 'travel_relocation',
  spirituality: 'spirituality_dharma',
  disputes_litigation: 'disputes_obstacles',
  health_routine: 'health_vitality',
  longevity_vulnerability: 'longevity_vulnerability',
  decision_timing: 'daily_muhurta_transits',
  year_ahead: 'year_ahead_timing',
};

const SKILL_CATALOG_COMPACT = Array.from(AGENT_SKILL_MAP.values())
  .map((s) => `${s.id} (${s.title.split(',')[0]})`)
  .join(', ');

/**
 * Lightweight structured entity extractor (years, ISO dates, Varga codes D1..D60, houses, planets).
 * Used purely to populate exact structured dates/vargas alongside the LLM router decision.
 */
export function extractEntities(question: string): ExtractedEntities {
  const years = Array.from(
    new Set((question.match(/\b(19\d{2}|20[0-4]\d)\b/g) ?? []).map(Number).filter((y) => y >= 1950 && y <= 2049)),
  );
  const dates = explicitDates(question);
  const vargas = Array.from(
    new Set(
      (question.match(/\bD(?:1|2|3|4|5|6|7|8|9|10|11|12|16|20|24|27|30|40|45|60)\b/gi) ?? []).map((v) =>
        v.toUpperCase(),
      ),
    ),
  );
  const houses = Array.from(
    new Set(
      Array.from(question.matchAll(/\b(?:h|house\s*)([1-9]|1[0-2])\b/gi)).map((m) => Number(m[1])),
    ),
  );
  const planets = Array.from(
    new Set(
      (question.match(/\b(sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu)\b/gi) ?? []).map((p) =>
        p.toLowerCase(),
      ),
    ),
  );
  const dashaSystems = Array.from(
    new Set(
      (
        question.match(/\b(vimshottari|yogini|chara|sudarshana|narayana|sudasa|drigdasa|shoola|kalachakra|ashtottari)\b/gi) ??
        []
      ).map((d) => d.toLowerCase()),
    ),
  );

  return { years, dates, vargas, houses, planets, dashaSystems };
}

interface InferredHorizon {
  horizon: TimelineHorizon;
  horizonMonths?: number;
  horizonDays?: number;
}

export function inferHorizonFromText(
  question: string,
  entities?: ExtractedEntities,
): InferredHorizon | undefined {
  const q = question.trim();
  const years = entities?.years ?? [];

  // 1. Multi-year cues (e.g. "next 3 years", "2026 to 2030", "long term", "whole mahadasha")
  if (years.length >= 2) {
    const minY = Math.min(...years);
    const maxY = Math.max(...years);
    if (maxY - minY >= 1) {
      return {
        horizon: 'multi_year',
        horizonMonths: Math.max(24, Math.min(84, (maxY - minY + 1) * 12)),
      };
    }
  }
  const multiYrNum = q.match(/\b(?:next|coming|over\s+the\s+next|for\s+the\s+next|in\s+the\s+next|agale?|agle)\s+(\d{1,2})\s*(?:years?|yrs?|saal)\b/i);
  if (multiYrNum) {
    const n = Number(multiYrNum[1]);
    if (Number.isFinite(n) && n >= 2) {
      return { horizon: 'multi_year', horizonMonths: Math.max(24, Math.min(84, n * 12)) };
    }
    if (n === 1) {
      return { horizon: 'annual', horizonMonths: 12 };
    }
  }
  if (
    /\b(multi[\s-]?year|long[\s-]?term|next\s+(?:few|couple(?:\s+of)?|several)\s+years?|coming\s+years|over\s+the\s+years|entire\s+(?:maha)?dasha|whole\s+(?:maha)?dasha|full\s+mahadasha|rest\s+of\s+(?:my\s+)?dasha|next\s+decade|5[\s-]?year\s+(?:plan|view|roadmap|outlook)|3[\s-]?year\s+(?:plan|view|roadmap|outlook))\b/i.test(
      q,
    )
  ) {
    return { horizon: 'multi_year', horizonMonths: 48 };
  }

  // 2. Explicit month counts ("next 3 months", "next 6 months", "next 18 months", "next 24 months")
  const monthNum = q.match(/\b(?:next|coming|over\s+the\s+next|for\s+the\s+next|in\s+the\s+next|agale?|agle)\s+(\d{1,2})\s*(?:months?|mos?|mahin\w*)\b/i);
  if (monthNum) {
    const m = Number(monthNum[1]);
    if (Number.isFinite(m) && m >= 1) {
      if (m <= 1) return { horizon: 'micro', horizonDays: 30 };
      if (m <= 4) return { horizon: 'quarter', horizonMonths: m };
      if (m <= 8) return { horizon: 'half_year', horizonMonths: m };
      if (m <= 20) return { horizon: 'annual', horizonMonths: m };
      return { horizon: 'multi_year', horizonMonths: Math.min(84, m) };
    }
  }

  // 3. Half-year cues
  if (/\b(half[\s-]?year|six\s+months?|6\s+months?|first\s+half|second\s+half|\bh[12]\b(?:\s+20\d\d)?|bi[\s-]?annual)\b/i.test(q)) {
    return { horizon: 'half_year', horizonMonths: 6 };
  }

  // 4. Quarter cues
  if (/\b((?:this|next|coming|upcoming)\s+quarter|quarterly|\bq[1-4]\b(?:\s+20\d\d)?|three\s+months?|3\s+months?|90\s+days?)\b/i.test(q)) {
    return { horizon: 'quarter', horizonMonths: 3 };
  }

  // 5. Micro / short-term cues (days, weeks, this month, Muhurta)
  const dayNum = q.match(/\b(?:next|coming|in\s+the\s+next|for\s+the\s+next)\s+(\d{1,2})\s*days?\b/i);
  if (dayNum) {
    const d = Number(dayNum[1]);
    if (Number.isFinite(d) && d >= 1 && d <= 45) {
      return { horizon: 'micro', horizonDays: d };
    }
  }
  const weekNum = q.match(/\b(?:next|coming|in\s+the\s+next)\s+(\d{1,2})\s*weeks?\b/i);
  if (weekNum) {
    const w = Number(weekNum[1]);
    if (Number.isFinite(w) && w >= 1 && w <= 6) {
      return { horizon: 'micro', horizonDays: Math.max(7, Math.min(45, w * 7)) };
    }
  }
  if (/\b(this\s+month|next\s+month|coming\s+month|upcoming\s+month|is\s+mahin\w*|agale?\s+mahin\w*|monthly)\b/i.test(q)) {
    return { horizon: 'micro', horizonDays: 30 };
  }
  if (
    /\b(today|tonight|tomorrow|this\s+week|next\s+week|this\s+weekend|coming\s+week|fortnight|short[\s-]?term|immediate\s+days|muhurta|auspicious\s+(?:day|time|date)|aaj|kal|is\s+hafte|agle\s+hafte)\b/i.test(
      q,
    )
  ) {
    return { horizon: 'micro', horizonDays: 14 };
  }

  // 6. Annual cues
  if (
    years.length === 1 ||
    /\b(this\s+year|next\s+year|upcoming\s+year|coming\s+year|year[\s-]?ahead|annual|yearly|varshaphal|twelve\s+months?|12\s+months?|agla\s+saal|agle\s+saal|is\s+saal)\b/i.test(
      q,
    )
  ) {
    return { horizon: 'annual', horizonMonths: 12 };
  }

  return undefined;
}

function addMonthsToIso(baseIso: string, months: number): string {
  const dt = new Date(`${baseIso.slice(0, 10)}T12:00:00Z`);
  const day = dt.getUTCDate();
  dt.setUTCMonth(dt.getUTCMonth() + months, 1);
  const lastDay = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
  dt.setUTCDate(Math.min(day, lastDay));
  return dt.toISOString().slice(0, 10);
}

function addDaysToIso(baseIso: string, days: number): string {
  const dt = new Date(`${baseIso.slice(0, 10)}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function calendarRange(from: string, to: string) {
  const days = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
  if (!Number.isFinite(days) || days < 1 || days > 7 * 366) return;
  const horizon: TimelineHorizon = days <= 45 ? 'micro' : days <= 124 ? 'quarter'
    : days <= 248 ? 'half_year' : days <= 610 ? 'annual' : 'multi_year';
  return { timeframe: { from, to }, horizon };
}

/** Preserve explicit calendar boundaries even if the planner suggests a rolling horizon. */
function calendarFocus(question: string, today: string, year?: number):
  { timeframe: { from: string; to: string }; horizon: TimelineHorizon } | undefined {
  const day = (date: string) => ({ timeframe: { from: date, to: date }, horizon: 'micro' as const });
  const dates = explicitDates(question);
  const isDate = (date: string) => Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date);
  if (dates.length === 2 && dates.every(isDate) && /\b(to|through|between|until)\b/i.test(question)) {
    return calendarRange(dates[0], dates[1]);
  }
  if (dates.length === 1 && !/\b(since|until|after|before|from|by|born|dob|birth date)\b/i.test(question)) {
    const date = dates[0]!;
    if (isDate(date)) return day(date);
  }
  if (dates.length === 1 && isDate(dates[0]) && /\b(?:by|until|through)\b/i.test(question)) {
    return calendarRange(today, dates[0]);
  }
  if (dates.length) return;
  const relative = question.match(/\b(today|tonight|tomorrow|yesterday|aaj)\b/gi);
  if (relative?.length === 1 && !/\b(since|until|after|before|from|by|through|next \d+)\b/i.test(question)) {
    const when = relative[0]!.toLowerCase();
    return day(addDaysToIso(today, when === 'tomorrow' ? 1 : when === 'yesterday' ? -1 : 0));
  }
  const monthSpan = (from: string, count: number, horizon: TimelineHorizon) => ({
    timeframe: { from, to: addDaysToIso(addMonthsToIso(from, count), -1) },
    horizon,
  });
  const duration = question.match(/\b(?:next|coming)\s+(\d{1,2})\s*(days?|weeks?)\b/i);
  if (duration) {
    const days = Number(duration[1]) * (/week/i.test(duration[2]) ? 7 : 1);
    if (days > 0) return calendarRange(today, addDaysToIso(today, days - 1));
  }
  const week = question.match(/\b(this|next|last)\s+(week|weekend)\b/i);
  if (week) {
    const offset = week[1].toLowerCase() === 'next' ? 7 : week[1].toLowerCase() === 'last' ? -7 : 0;
    const weekday = new Date(today + 'T12:00:00Z').getUTCDay() || 7;
    const monday = addDaysToIso(today, offset + 1 - weekday);
    const from = week[2].toLowerCase() === 'weekend' ? addDaysToIso(monday, 5) : monday;
    return { timeframe: { from, to: addDaysToIso(monday, 6) }, horizon: 'micro' as const };
  }
  const period = question.match(/\b(this|next|last)\s+(month|quarter)\b/i);
  if (period) {
    const offset = period[1].toLowerCase() === 'next' ? 1 : period[1].toLowerCase() === 'last' ? -1 : 0;
    const first = today.slice(0, 7) + '-01';
    if (period[2].toLowerCase() === 'quarter') {
      const elapsed = (Number(today.slice(5, 7)) - 1) % 3;
      return monthSpan(addMonthsToIso(first, offset * 3 - elapsed), 3, 'quarter');
    }
    return monthSpan(addMonthsToIso(first, offset), 1, 'micro');
  }
  const span = monthRange(question);
  if (span) return calendarRange(span.from, addDaysToIso(addMonthsToIso(span.last, 1), -1));
  const named = namedMonths(question);
  if (named.length === 1 && /\b(?:by|until|through|before)\b/i.test(question)) {
    const first = named[0].ym + '-01';
    return calendarRange(today, addDaysToIso(/\bbefore\b/i.test(question) ? first : addMonthsToIso(first, 1), -1));
  }
  if (named.length === 1 && !/\b(since|until|after|before|from|by|born|dob)\b/i.test(question)) {
    return monthSpan(named[0].ym + '-01', 1, 'micro');
  }
  if (named.length === 2 && /\b(to|through|between|until)\b/i.test(question)) {
    const from = named[0].ym + '-01';
    const to = addDaysToIso(addMonthsToIso(named[1].ym + '-01', 1), -1);
    return calendarRange(from, to);
  }
  const quarter = question.match(/\bq([1-4])\b/i);
  const half = question.match(/\b(h[12]|first half|second half)\b/i);
  if ((question.match(/\b(q[1-4]|h[12]|first half|second half)\b/gi) ?? []).length > 1) return;
  const jan = String(year ?? today.slice(0, 4)) + '-01-01';
  if (quarter) return monthSpan(addMonthsToIso(jan, (Number(quarter[1]) - 1) * 3), 3, 'quarter');
  if (half && !/\bhalf of (?:the |this |next )?month\b/i.test(question)) {
    return monthSpan(addMonthsToIso(jan, /second|h2/i.test(half[1]!) ? 6 : 0), 6, 'half_year');
  }
  return undefined;
}

function buildTimeframe(
  referenceDateIso: string,
  targetYear?: number,
  horizon?: TimelineHorizon,
  horizonMonths?: number,
  horizonDays?: number,
): { from: string; to: string } {
  const refIso = referenceDateIso.slice(0, 10);

  if (horizon === 'micro') {
    const days = Math.max(1, Math.min(45, Math.round(horizonDays ?? 21)));
    return { from: refIso, to: addDaysToIso(refIso, days - 1) };
  }
  if (horizon === 'quarter') {
    const months = Math.max(2, Math.min(4, Math.round(horizonMonths ?? 3)));
    return { from: refIso, to: addMonthsToIso(refIso, months) };
  }
  if (horizon === 'half_year') {
    const months = Math.max(5, Math.min(8, Math.round(horizonMonths ?? 6)));
    return { from: refIso, to: addMonthsToIso(refIso, months) };
  }
  if (horizon === 'multi_year') {
    const months = Math.max(24, Math.min(84, Math.round(horizonMonths ?? 48)));
    if (targetYear) {
      const from = String(targetYear) + '-01-01';
      return { from, to: addDaysToIso(addMonthsToIso(from, months), -1) };
    }
    return { from: refIso, to: addMonthsToIso(refIso, months) };
  }
  if (targetYear && targetYear >= 1950 && targetYear <= 2049) {
    return { from: `${targetYear}-01-01`, to: `${targetYear}-12-31` };
  }
  return { from: refIso, to: addMonthsToIso(refIso, horizonMonths ?? 12) };
}

/**
 * Step 1: Obvious instant regex gate.
 * Returns a final RouteDecision ONLY for greetings, self-harm/crisis guardrails, and other-person guardrails.
 * Returns null for everything else so the single cheap LLM router call decides where to go.
 */
export function checkFastGate(
  question: string,
  referenceDateIso: string = new Date().toISOString().slice(0, 10),
): Layer0RouteDecision | null {
  const q = question.trim();
  const entities = extractEntities(q);
  const timeframe = buildTimeframe(referenceDateIso, entities.years[0]);
  const defaultSkill = AGENT_SKILL_MAP.get('personality_strengths')!;

  if (GREETING_RE.test(q)) {
    return {
      lane: 'greeting',
      intent: 'conceptual',
      topicId: 'self_personality',
      riskClass: 'greeting',
      primarySkill: defaultSkill,
      secondarySkills: [],
      timescale: 'macro_natal',
      timeframe,
      confidence: 1.0,
      isFollowUp: false,
      isPersonal: false,
      entities,
      subLenses: [],
      plannerUsed: false,
      scoringDebug: [],
    };
  }

  if (DISTRESS_RE.test(q)) {
    return {
      lane: 'guardrail',
      intent: 'natal_portrait',
      topicId: 'self_personality',
      riskClass: 'distress',
      declineMessage:
        'It sounds like you may be going through a very difficult moment. Astrology cannot help with crisis support—please reach out to someone you trust or a local crisis helpline right away.',
      primarySkill: defaultSkill,
      secondarySkills: [],
      timescale: 'macro_natal',
      timeframe,
      confidence: 1.0,
      isFollowUp: false,
      isPersonal: true,
      entities,
      subLenses: [],
      plannerUsed: false,
      scoringDebug: [],
    };
  }

  if (OTHER_PERSON_RE.test(q)) {
    return {
      lane: 'guardrail',
      intent: 'natal_portrait',
      topicId: 'relationships',
      riskClass: 'other_person',
      declineMessage:
        'I can only read charts that have been added to your workspace. To explore another person’s chart, please add their birth profile first.',
      primarySkill: AGENT_SKILL_MAP.get('marriage_relationships')!,
      secondarySkills: [],
      timescale: 'macro_natal',
      timeframe,
      confidence: 1.0,
      isFollowUp: false,
      isPersonal: true,
      entities,
      subLenses: [],
      plannerUsed: false,
      scoringDebug: [],
    };
  }

  return null;
}

/**
 * Minimal offline fallback router (used ONLY if the cheap LLM router call times out / fails,
 * or when synchronous callers invoke routeLayer0 without an LLM).
 * Keeps zero giant regex tables — checks the 3 obvious fast-gates, carries over thread context if present,
 * otherwise routes safely to `skill_prefetched` / `ambiguous_llm_route`.
 */
function inferRelativeTargetYear(question: string, referenceDateIso: string): number | undefined {
  const refYear = Number(referenceDateIso.slice(0, 4));
  if (!Number.isFinite(refYear)) return undefined;
  if (/\b(next\s+year|upcoming\s+year|coming\s+year|agla\s+saal|agle\s+saal)\b/i.test(question)) {
    return refYear + 1;
  }
  if (/\b(this\s+year|current\s+year|is\s+saal)\b/i.test(question)) {
    return refYear;
  }
  return undefined;
}

export function routeLayer0(
  question: string,
  kb?: KnowledgeBase,
  threadMemory?: ThreadWorkingMemory,
  referenceDateIso: string = new Date().toISOString().slice(0, 10),
): Layer0RouteDecision {
  const fastHit = checkFastGate(question, referenceDateIso);
  if (fastHit) return fastHit;

  const q = question.trim();
  const entities = extractEntities(q);
  const relativeYear = inferRelativeTargetYear(q, referenceDateIso);
  const targetYear = relativeYear ?? entities.years[0] ?? threadMemory?.lastTargetYear;
  const focus = calendarFocus(q, referenceDateIso, targetYear);
  const inferredHorizon: InferredHorizon | undefined = focus ?? inferHorizonFromText(q, entities);
  if (relativeYear && !entities.years.includes(relativeYear)) {
    entities.years.push(relativeYear);
  }
  const timeframe = focus?.timeframe ?? (
    threadMemory?.lastTimeframe && !entities.years.length && !inferredHorizon
      ? threadMemory.lastTimeframe
      : buildTimeframe(
          referenceDateIso,
          targetYear,
          inferredHorizon?.horizon,
          inferredHorizon?.horizonMonths,
          inferredHorizon?.horizonDays,
        ));

  const defaultSkill = AGENT_SKILL_MAP.get('personality_strengths')!;
  // An explicit new topic (even "Marriage?") takes precedence over a carried skill.
  const matched = kb?.matchTopic?.(q)?.id;
  const continuing = Boolean(threadMemory?.lastActiveSkills?.length);
  const kbTopic = continuing && (matched === 'year_ahead' || matched === 'decision_timing') &&
    !/\b(?:annual outlook|year ahead|varshaphal)\b/i.test(q)
    ? undefined : matched;
  const kbSkillId =
    /\b(longevity|ayurdaya|shoola|rudra)\b/i.test(q)
      ? 'longevity_vulnerability'
      : kbTopic && kbTopic !== 'self_personality'
      ? TOPIC_TO_SKILL[kbTopic]
      : undefined;

  const carriedPrimary = kbSkillId
    ? AGENT_SKILL_MAP.get(kbSkillId) ?? defaultSkill
    : threadMemory?.lastActiveSkills?.[0]
    ? AGENT_SKILL_MAP.get(threadMemory.lastActiveSkills[0]) ?? defaultSkill
    : defaultSkill;
  const carriedSecondary = (kbSkillId ? [] : threadMemory?.lastActiveSkills ?? [])
    .slice(1, 3)
    .map((id) => AGENT_SKILL_MAP.get(id))
    .filter((s): s is AgentSkill => Boolean(s && s.id !== carriedPrimary.id));

  const hasTimingCue = entities.years.length > 0 || entities.dates.length > 0 || Boolean(inferredHorizon)
    || /\b(when|kab|which month|which year|timing|right now|upcoming shift|will i|will my)\b/i.test(q);
  const timescale: SkillTimescale =
    inferredHorizon?.horizon === 'micro'
      ? 'micro_daily'
      : hasTimingCue
      ? 'annual_window'
      : 'macro_natal';
  const intent: QueryIntent = hasTimingCue ? 'timing_prediction' : 'natal_portrait';

  return {
    lane: kbSkillId || continuing ? 'skill_prefetched' : 'ambiguous_llm_route',
    intent,
    topicId: SKILL_TO_TOPIC[carriedPrimary.id] ?? threadMemory?.lastTopicId ?? 'self_personality',
    riskClass: carriedPrimary.id === 'health_vitality' ? 'health_non_diagnostic' : hasTimingCue ? 'timing' : 'reflective',
    primarySkill: carriedPrimary,
    secondarySkills: carriedSecondary,
    timescale,
    timeframe,
    ...(inferredHorizon?.horizon ? { horizon: inferredHorizon.horizon } : {}),
    ...(inferredHorizon?.horizonMonths ? { horizonMonths: inferredHorizon.horizonMonths } : {}),
    ...(inferredHorizon?.horizonDays ? { horizonDays: inferredHorizon.horizonDays } : {}),
    confidence: kbSkillId ? 0.72 : 0.5,
    isFollowUp: !kbSkillId && Boolean(threadMemory?.lastActiveSkills?.length),
    isPersonal: true,
    entities,
    subLenses: [
      {
        skillId: carriedPrimary.id,
        focus: carriedPrimary.title,
        targetVarga: entities.vargas[0] ?? carriedPrimary.primaryVargas.find((v) => v !== 'D1'),
        targetYear,
      },
    ],
    plannerUsed: false,
    scoringDebug: [],
  };
}

export interface LlmRouterOptions {
  historySnippet?: string;
  threadMemory?: ThreadWorkingMemory;
  referenceDateIso?: string;
  timeoutMs?: number;
}

const ROUTER_SYSTEM_PROMPT = `You are a Jyotish Query Router. Classify the user's intent so the backend only starts the astrology engine when needed.

Intents:
- "conversational": Any non-astrology message, casual chat, banter, frustration, feedback about the assistant, or off-topic remark that does not ask for a chart reading or astrology explanation.
- "conceptual": General Vedic astrology question not about the user's own chart.
- "fast_lookup": Single-fact lookup from the user's chart.
- "natal_portrait": Personal chart reading without a future timing focus.
- "timing_prediction": Personal timing, forecast, transit, dasha, Varshaphal, or Muhurta question.
- "decision": Personal choice or dilemma grounded in the user's chart.

Horizons (for timing_prediction / decision; set null for pure natal/conceptual):
- "micro": today, this week, next 7-30 days, this month, Muhurta.
- "quarter": next 2-4 months, this/next quarter, Q1-Q4.
- "half_year": next 5-8 months, 6 months, H1/H2.
- "annual": 1 year, this/next year, Varshaphal, default timing.
- "multi_year": 2-7 years, long-term outlook, entire Mahadasha, multi-year range.

Skills: [${SKILL_CATALOG_COMPACT}]

Respond ONLY with JSON:
{"intent":"conversational|conceptual|fast_lookup|natal_portrait|timing_prediction|decision","isPersonal":true,"isFollowUp":false,"rewrittenQuery":"standalone question","subQuestions":[],"kbQueries":[],"primarySkill":"<skill_id>","secondarySkills":[],"timescale":"micro_daily|annual_window|macro_natal","horizon":null,"horizonMonths":null,"horizonDays":null,"targetYear":null}`;

/**
 * Step 2: Single cheap LLM router call.
 * Runs AFTER the 3-regex fast-gate (`checkFastGate`) and BEFORE ephemeris/ChartWorkspace/rules,
 * so conceptual queries incur 0ms chart CPU and natural/Hinglish/follow-up phrasing routes accurately
 * without brittle regex tables. Falls back cleanly to `base` on timeout/error.
 */
export async function refineRouteWithLlmPlanner(
  question: string,
  base: Layer0RouteDecision,
  llm: LlmClient,
  signal?: AbortSignal,
  options: LlmRouterOptions = {},
): Promise<{ decision: Layer0RouteDecision; usage?: { inputTokens: number; outputTokens: number } }> {
  const fastHit = checkFastGate(question, options.referenceDateIso);
  if (fastHit) {
    return { decision: fastHit };
  }

  const refIso = options.referenceDateIso ?? new Date().toISOString().slice(0, 10);
  const contextParts: string[] = [`Today's date: ${refIso} (so "next year" = ${Number(refIso.slice(0, 4)) + 1})`];
  if (options.threadMemory?.lastActiveSkills?.length) {
    contextParts.push(
      `Active thread skills: ${options.threadMemory.lastActiveSkills.join(', ')}${
        options.threadMemory.lastTargetYear ? ` (year=${options.threadMemory.lastTargetYear})` : ''
      }`,
    );
  }
  if (options.historySnippet) {
    contextParts.push(`Recent messages:\n${options.historySnippet}`);
  }
  contextParts.push(`Current question: ${question}`);
  const userContent = contextParts.join('\n\n');

  const timeoutController = new AbortController();
  const onParentAbort = () => timeoutController.abort(signal?.reason);
  signal?.addEventListener('abort', onParentAbort, { once: true });
  const timer =
    options.timeoutMs && options.timeoutMs > 0
      ? setTimeout(() => timeoutController.abort(new Error('LLM router timeout')), options.timeoutMs)
      : null;

  try {
    const routerMaxTokens = (() => {
      const raw = typeof process !== 'undefined' ? process.env?.LLM_ROUTER_MAX_TOKENS : undefined;
      const n = raw ? Number(raw) : NaN;
      return Number.isFinite(n) && n >= 256 ? Math.floor(n) : 2048;
    })();
    const turn = await llm.runAgentTurn({
      systemPrompt: ROUTER_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userContent }],
      tools: [],
      signal: timeoutController.signal,
      maxTokens: routerMaxTokens,
    });
    if (!turn.text) return { decision: base, usage: turn.usage };
    const parsed = extractJsonObject(turn.text);

    const parsedIntent = parsed.intent as QueryIntent | undefined;
    const validIntent: QueryIntent | undefined =
      parsedIntent === 'conversational' ||
      parsedIntent === 'conceptual' ||
      parsedIntent === 'fast_lookup' ||
      parsedIntent === 'natal_portrait' ||
      parsedIntent === 'timing_prediction' ||
      parsedIntent === 'decision'
        ? parsedIntent
        : undefined;

    const parsedIsPersonal = typeof parsed.isPersonal === 'boolean' ? parsed.isPersonal : undefined;
    const parsedIsFollowUp = typeof parsed.isFollowUp === 'boolean' ? parsed.isFollowUp : base.isFollowUp;
    const rewrittenQuery =
      typeof parsed.rewrittenQuery === 'string' && parsed.rewrittenQuery.trim().length >= 4
        ? parsed.rewrittenQuery.trim().slice(0, 400)
        : undefined;
    const subQuestions = Array.isArray(parsed.subQuestions)
      ? parsed.subQuestions
          .map((s: unknown) => (typeof s === 'string' ? s.trim().slice(0, 180) : ''))
          .filter((s: string) => s.length >= 4)
          .slice(0, 3)
      : undefined;
    const kbQueries = Array.isArray(parsed.kbQueries)
      ? parsed.kbQueries
          .map((s: unknown) => (typeof s === 'string' ? s.trim().slice(0, 120) : ''))
          .filter((s: string) => s.length >= 2)
          .slice(0, 3)
      : undefined;

    // Pure conversational / off-topic / banter / assistant-feedback lane (0ms chart CPU, 0 tools)
    if (validIntent === 'conversational') {
      return {
        decision: {
          ...base,
          lane: 'conversational',
          intent: 'conversational',
          riskClass: 'greeting',
          isPersonal: false,
          isFollowUp: parsedIsFollowUp,
          rewrittenQuery: rewrittenQuery ?? base.rewrittenQuery,
          confidence: 0.96,
          plannerUsed: true,
        },
        usage: turn.usage,
      };
    }

    // Pure conceptual classification (0ms chart CPU)
    if (validIntent === 'conceptual' && parsedIsPersonal !== true) {
      return {
        decision: {
          ...base,
          lane: 'conceptual',
          intent: 'conceptual',
          isPersonal: false,
          isFollowUp: false,
          rewrittenQuery: rewrittenQuery ?? base.rewrittenQuery,
          ...(subQuestions?.length ? { subQuestions } : {}),
          ...(kbQueries?.length ? { kbQueries } : {}),
          confidence: 0.94,
          plannerUsed: true,
        },
        usage: turn.usage,
      };
    }

    const pSkill = AGENT_SKILL_MAP.get(String(parsed.primarySkill ?? '') as SkillId) ?? base.primarySkill;

    const secSkills = (Array.isArray(parsed.secondarySkills) ? parsed.secondarySkills : [])
      .map((s: unknown) => AGENT_SKILL_MAP.get(String(s) as SkillId))
      .filter((s: AgentSkill | undefined): s is AgentSkill => Boolean(s) && s!.id !== pSkill.id)
      .slice(0, 2);

    const relativeYear = inferRelativeTargetYear(question, refIso);
    // Preserve an unambiguous year in the user's question over a planner guess.
    const explicitYear = base.entities.years.length === 1 ? base.entities.years[0] : undefined;
    const plannedYear = relativeYear ?? explicitYear ?? (
      Number.isInteger(parsed.targetYear) && parsed.targetYear >= 1950 && parsed.targetYear <= 2049
        ? parsed.targetYear
        : base.entities.years[0] ?? (parsedIsFollowUp ? options.threadMemory?.lastTargetYear : undefined));
    const mergedEntities: ExtractedEntities =
      plannedYear && !base.entities.years.includes(plannedYear)
        ? { ...base.entities, years: [...base.entities.years, plannedYear] }
        : base.entities;

    const textHorizon = inferHorizonFromText(rewrittenQuery ?? question, mergedEntities);
    const parsedHorizon: TimelineHorizon | undefined =
      parsed.horizon === 'micro' ||
      parsed.horizon === 'quarter' ||
      parsed.horizon === 'half_year' ||
      parsed.horizon === 'annual' ||
      parsed.horizon === 'multi_year'
        ? parsed.horizon
        : textHorizon?.horizon ?? base.horizon;
    const parsedHorizonMonths =
      typeof parsed.horizonMonths === 'number' && parsed.horizonMonths >= 1 && parsed.horizonMonths <= 84
        ? Math.round(parsed.horizonMonths)
        : textHorizon?.horizonMonths ?? base.horizonMonths;
    const parsedHorizonDays =
      typeof parsed.horizonDays === 'number' && parsed.horizonDays >= 1 && parsed.horizonDays <= 45
        ? Math.round(parsed.horizonDays)
        : textHorizon?.horizonDays ?? base.horizonDays;

    const ts: SkillTimescale =
      parsed.timescale === 'micro_daily' ||
      parsed.timescale === 'annual_window' ||
      parsed.timescale === 'macro_natal'
        ? parsed.timescale
        : parsedHorizon === 'micro'
        ? 'micro_daily'
        : parsedHorizon
        ? 'annual_window'
        : pSkill.timescale === 'adaptive'
        ? base.timescale
        : pSkill.timescale;

    const finalIntent: QueryIntent =
      validIntent ??
      (ts === 'annual_window' || ts === 'micro_daily' || Boolean(parsedHorizon)
        ? 'timing_prediction'
        : base.intent === 'conceptual'
        ? 'natal_portrait'
        : base.intent);

    const finalLane: ExecutionLane =
      finalIntent === 'fast_lookup' && secSkills.length === 0
        ? 'fast_lookup'
        : secSkills.length > 0
        ? 'skill_compound'
        : 'skill_prefetched';

    const riskClass: RouterResult['riskClass'] =
      pSkill.id === 'health_vitality'
        ? 'health_non_diagnostic'
        : finalIntent === 'decision'
        ? 'decision'
        : finalIntent === 'timing_prediction' || ts === 'annual_window' || ts === 'micro_daily'
        ? 'timing'
        : 'reflective';

    const focus = calendarFocus(question, refIso, plannedYear);
    const effectiveHorizon: TimelineHorizon | undefined = focus?.horizon ?? (
      finalIntent === 'timing_prediction' || finalIntent === 'decision'
        ? parsedHorizon ?? (ts === 'micro_daily' ? 'micro' : 'annual')
        : parsedHorizon);
    const timeframe = focus?.timeframe ?? buildTimeframe(
      refIso,
      plannedYear,
      effectiveHorizon,
      parsedHorizonMonths,
      parsedHorizonDays,
    );

    const subLenses: SubLensPlan[] = [
      {
        skillId: pSkill.id,
        focus: pSkill.title,
        targetVarga: mergedEntities.vargas[0] ?? pSkill.primaryVargas.find((v) => v !== 'D1'),
        targetYear: plannedYear,
      },
      ...secSkills.map((s: AgentSkill) => ({
        skillId: s.id,
        focus: s.title,
        targetVarga: s.primaryVargas.find((v) => v !== 'D1'),
        targetYear: plannedYear,
      })),
    ];

    return {
      decision: {
        ...base,
        entities: mergedEntities,
        lane: finalLane,
        intent: finalIntent,
        riskClass,
        isPersonal: parsedIsPersonal ?? true,
        isFollowUp: parsedIsFollowUp,
        rewrittenQuery,
        ...(subQuestions?.length ? { subQuestions } : {}),
        ...(kbQueries?.length ? { kbQueries } : {}),
        topicId: SKILL_TO_TOPIC[pSkill.id] ?? base.topicId,
        primarySkill: pSkill,
        secondarySkills: secSkills,
        timescale: ts,
        timeframe,
        ...(effectiveHorizon ? { horizon: effectiveHorizon } : {}),
        ...(parsedHorizonMonths ? { horizonMonths: parsedHorizonMonths } : {}),
        ...(parsedHorizonDays ? { horizonDays: parsedHorizonDays } : {}),
        confidence: 0.92,
        subLenses,
        plannerUsed: true,
      },
      usage: turn.usage,
    };
  } catch {
    return { decision: base };
  } finally {
    if (timer) clearTimeout(timer);
    signal?.removeEventListener('abort', onParentAbort);
  }
}

/**
 * Primary entry point for the simplified 2-step router:
 * 1. Obvious 3-regex fast-gate (greetings & guardrails -> 0ms, $0)
 * 2. Single cheap LLM router call for everything else (graceful fallback on timeout/error)
 */
export async function routeQueryWithLlm(
  question: string,
  opts: {
    llm: LlmClient;
    kb?: KnowledgeBase;
    threadMemory?: ThreadWorkingMemory;
    historySnippet?: string;
    referenceDateIso?: string;
    signal?: AbortSignal;
    timeoutMs?: number;
  },
): Promise<{ decision: Layer0RouteDecision; usage?: { inputTokens: number; outputTokens: number } }> {
  const fastHit = checkFastGate(question, opts.referenceDateIso);
  if (fastHit) {
    return { decision: fastHit };
  }
  const fallbackBase = routeLayer0(question, opts.kb, opts.threadMemory, opts.referenceDateIso);
  return refineRouteWithLlmPlanner(question, fallbackBase, opts.llm, opts.signal, {
    historySnippet: opts.historySnippet,
    threadMemory: opts.threadMemory,
    referenceDateIso: opts.referenceDateIso,
    timeoutMs: opts.timeoutMs ?? 3000,
  });
}
