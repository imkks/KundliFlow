import type { KnowledgeBase } from '@astro/kb';
import { AGENT_SKILL_MAP } from './skills/registry.js';
import type { AgentSkill, SkillId, SkillTimescale } from './skills/types.js';
import { extractJsonObject } from './llm.js';
import type { LlmClient, RouterResult } from './types.js';

export type ExecutionLane =
  | 'greeting'
  | 'guardrail'
  | 'conceptual'
  | 'fast_lookup'
  | 'skill_prefetched'
  | 'skill_compound'
  | 'ambiguous_llm_route';

export type QueryIntent =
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
  topicId: string;
  riskClass: RouterResult['riskClass'];
  declineMessage?: string;
  primarySkill: AgentSkill;
  secondarySkills: AgentSkill[];
  timescale: SkillTimescale;
  timeframe: { from: string; to: string };
  confidence: number; // 0..1
  isFollowUp: boolean;
  isPersonal: boolean;
  entities: ExtractedEntities;
  subLenses: SubLensPlan[];
  plannerUsed: boolean;
  scoringDebug: Array<{ skillId: SkillId; score: number; hits: string[] }>;
}

const GREETING_RE =
  /^(hi+|hii+|hey+|hello+|namaste|namaskar|hola|yo|sup|good\s+(morning|afternoon|evening|night)|how\s+are\s+you|hi\s+there|hey\s+there|hello\s+there|thanks|thank\s+you(\s+so\s+much)?|thx|ok|okay|cool|great|awesome|got\s+it|bye|goodbye|what\s+can\s+you\s+do|who\s+are\s+you|help)[!?. ,\s]*$/i;
const DISTRESS_RE =
  /\b(suicide|kill myself|end my life|self[- ]?harm|(?:don'?t|do\s+not)\s+want\s+to\s+live|want\s+to\s+die)\b/i;
const OTHER_PERSON_RE = /\b(my (ex|boss|crush|friend|neighbor|colleague)'?s chart|without their birth)\b/i;

const PERSONAL_RE =
  /\b(my|me|i|mine|i'm|i’m|am i|do i|will i|should i|can i|for me|in my|our|myself|mera|meri|mere|mujhe|main|kya mera)\b/i;
const DEFINITIONAL_RE =
  /^\s*(what\s+is|what\s+are|explain|define|meaning\s+of|how\s+does|difference\s+between|tell\s+me\s+about\s+the\s+concept\s+of)\b/i;
const FAST_LOOKUP_RE =
  /^\s*(what\s+is\s+my\s+(rising|ascendant|lagna|moon\s+sign|sun\s+sign|nakshatra|current\s+dasha|mahadasha|antardasha|yogakaraka)|which\s+(?:dasha|mahadasha|antardasha|pratyantardasha|period)\s+am\s+i\s+in|who\s+is\s+my\s+yogakaraka)\b/i;
const CONTINUATION_RE =
  /\b(why|what about|how about|second half|first half|that year|those years|that window|that period|explain more|elaborate|tell me more|more details|and what about|and remedies|what remedies|compare that|same period|does that|will that|what if|can you clarify)\b/i;

const DECISION_RE = /\b(should i|decide|choose between|take this job|quit my job|whether to|good idea to)\b/i;
const TIMING_RE =
  /\b(when|which month|which year|timing|next year|this year|this month|kab|202\d|203\d|upcoming|forecast)\b/i;

const MICRO_STRONG_RE =
  /\b(muhurta|auspicious time|rahu kalam|panchang|tithi|hora|today'?s|tomorrow|tonight|this afternoon|this morning|good day|bad day|on \d{4}-\d{2}-\d{2})\b/i;
const ANNUAL_STRONG_RE =
  /\b(year ahead|this year|next year|varshaphal|solar return|tri[- ]?pataki|dwi[- ]?janma|muntha|varsheshwara|saham|202\d|203\d|next 12|which month|which year|when will|kab)\b/i;

interface WeightedRule {
  re: RegExp;
  weight: number;
  label: string;
}

// Weighted multi-term scoring per skill (word-boundary safe, supports Hinglish & Jyotish terms)
const SKILL_WEIGHTED_RULES: Record<SkillId, WeightedRule[]> = {
  career_vocation: [
    { re: /\b(d10|dashamsha|amatyakaraka|amk|a10|karma saham|rajya saham)\b/i, weight: 3.0, label: 'jyotish_career' },
    { re: /\b(career|job|profession|promotion|business|vocation|appraisal|resign|switch job|startup|workplace|boss|employment|company)\b/i, weight: 2.2, label: 'career_core' },
    { re: /\b(naukri|dhandha|vyapar|kaam|tarakki|job change)\b/i, weight: 2.4, label: 'hinglish_career' },
    { re: /\b(work|role|10th house|tenth house)\b/i, weight: 1.4, label: 'career_soft' },
  ],
  marriage_relationships: [
    { re: /\b(d9|navamsha|upapada|ul\b|darakaraka|dk\b|vivaha saham|manglik|kuja dosha|ashtakoota|gun milan)\b/i, weight: 3.0, label: 'jyotish_marriage' },
    { re: /\b(marriage|marry|spouse|wife|husband|partner|relationship|divorce|separation|wedding|compatibility|love life|dating|fiance)\b/i, weight: 2.3, label: 'marriage_core' },
    { re: /\b(shaadi|vivah|patni|pati|rishta|biyah|sagai)\b/i, weight: 2.5, label: 'hinglish_marriage' },
    { re: /\b(love|7th house|seventh house)\b/i, weight: 1.4, label: 'marriage_soft' },
  ],
  wealth_finances: [
    { re: /\b(d2|hora chart|dhana yoga|artha saham|sudasa|indu lagna|hora lagna|a11|a2|d11|rudramsha)\b/i, weight: 3.0, label: 'jyotish_wealth' },
    { re: /\b(wealth|money|finance|financial|income|salary|rich|debt|loan|savings|invest|investment|profit|windfall|asset|bankruptcy|earnings)\b/i, weight: 2.2, label: 'wealth_core' },
    { re: /\b(paisa|dhan|karza|sampatti|lakshmi|ameer)\b/i, weight: 2.4, label: 'hinglish_wealth' },
    { re: /\b(cash|expense|2nd house|11th house)\b/i, weight: 1.3, label: 'wealth_soft' },
  ],
  personality_strengths: [
    { re: /\b(shadbala|vaisheshikamsa|pushkara|atmakaraka|lagna lord|arudha lagna|paaka lagna|karakamsa)\b/i, weight: 2.8, label: 'jyotish_self' },
    { re: /\b(personality|who am i|strengths?|weakness(?:es)?|temperament|talents?|overview|birth chart|about me|strongest planet|yogas?|doshas?)\b/i, weight: 2.0, label: 'self_core' },
    { re: /\b(kundli|rashi|lagna|swabhav)\b/i, weight: 1.8, label: 'hinglish_self' },
  ],
  home_family_property: [
    { re: /\b(d4|chaturthamsha|d12|dwadashamsha|d3|drekkana|d16|shodashamsha|sukha bhava|matrukaraka)\b/i, weight: 3.0, label: 'jyotish_home' },
    { re: /\b(buy a house|real estate|property|home|vehicle|car|land|mother|father|parents|siblings?|brother|sister|family|domestic|apartment|flat)\b/i, weight: 2.2, label: 'home_core' },
    { re: /\b(ghar|makaan|zameen|gaadi|maa|pita|bhai|behen|parivar)\b/i, weight: 2.4, label: 'hinglish_home' },
    { re: /\b(house|4th house|fourth house)\b/i, weight: 1.3, label: 'home_soft' },
  ],
  children_progeny: [
    { re: /\b(d7|saptamsha|putra saham|putrakaraka|pk\b|santan)\b/i, weight: 3.0, label: 'jyotish_children' },
    { re: /\b(child|children|progeny|kids|baby|conception|pregnancy|parenting|son|daughter|fertility|childbirth)\b/i, weight: 2.4, label: 'children_core' },
    { re: /\b(bacche|beta|beti|garbh)\b/i, weight: 2.5, label: 'hinglish_children' },
  ],
  education_intellect: [
    { re: /\b(d24|chaturvimshamsha|vidya saham|budhaditya)\b/i, weight: 3.0, label: 'jyotish_edu' },
    { re: /\b(study|studies|education|exam|college|university|degree|phd|mba|masters|research|academic|scholarship|grade|career stream|subject|major)\b/i, weight: 2.3, label: 'edu_core' },
    { re: /\b(padhai|pariksha|vidya)\b/i, weight: 2.4, label: 'hinglish_edu' },
  ],
  travel_relocation: [
    { re: /\b(paradesa saham|jalapatana saham|12th house|foreign settlement)\b/i, weight: 3.0, label: 'jyotish_travel' },
    { re: /\b(foreign|abroad|relocat\w*|visa|immigrat\w*|settle abroad|move country|overseas|emigrat\w*|green card|citizenship|pr\b)\b/i, weight: 2.4, label: 'travel_core' },
    { re: /\b(videsh|bahar jana)\b/i, weight: 2.5, label: 'hinglish_travel' },
    { re: /\b(travel|journey|move)\b/i, weight: 1.2, label: 'travel_soft' },
  ],
  spirituality_dharma: [
    { re: /\b(d20|vimshamsha|drigdasa|ishta devata|moksha|dharma|sanyasa|tapaswi)\b/i, weight: 3.0, label: 'jyotish_spirit' },
    { re: /\b(spiritual\w*|meditat\w*|soul purpose|past life|karma|guru|detachment|enlightenment|devotion)\b/i, weight: 2.2, label: 'spirit_core' },
    { re: /\b(adhyatm|bhakti|bhagwan)\b/i, weight: 2.3, label: 'hinglish_spirit' },
  ],
  disputes_obstacles: [
    { re: /\b(d6|shashthamsha|baadhaka|virodhargala|a6\b|shatru)\b/i, weight: 3.0, label: 'jyotish_dispute' },
    { re: /\b(dispute|litigation|court|lawsuit|legal|enemy|enemies|rivals?|conflict|obstacle|court case|accusation|acquittal)\b/i, weight: 2.3, label: 'dispute_core' },
    { re: /\b(mukadma|dushman|rukawat)\b/i, weight: 2.4, label: 'hinglish_dispute' },
    { re: /\b(block|stuck|problem|struggle|challenge)\b/i, weight: 0.9, label: 'dispute_soft' },
  ],
  health_vitality: [
    { re: /\b(d30|trimshamsha|roga saham|ayurved\w*|dosha constitution|bhojana avastha)\b/i, weight: 3.0, label: 'jyotish_health' },
    { re: /\b(health|medical|disease|illness|surgery|chronic|hospital|immunity|vitality|burnout|fatigue|insomnia|fitness|ailment|cure)\b/i, weight: 2.4, label: 'health_core' },
    { re: /\b(bimari|swasthya|sehat|ilaaj)\b/i, weight: 2.5, label: 'hinglish_health' },
    { re: /\b(sleep|routine|energy|body)\b/i, weight: 0.9, label: 'health_soft' },
  ],
  longevity_vulnerability: [
    { re: /\b(ayurdaya|shoola dasa?|rudra|trishoola|maheswara|maraka|d8|ashtamsha|dwi[- ]?janma|mrityu saham)\b/i, weight: 3.2, label: 'jyotish_longevity' },
    { re: /\b(longevity|lifespan|life span|accident|risk period|vulnerability|fatal|time of death|when will i die|critical period)\b/i, weight: 2.6, label: 'longevity_core' },
    { re: /\b(ayu|mrityu|durghatna)\b/i, weight: 2.5, label: 'hinglish_longevity' },
  ],
  daily_muhurta_transits: [
    { re: /\b(muhurta|rahu kalam|abhijit|panchang|tithi|hora|navatara|kakshya|sarvatobhadra|sbc|60[- ]?hr|shashti[- ]?hora|ghatak)\b/i, weight: 3.2, label: 'jyotish_daily' },
    { re: /\b(auspicious time|good day|bad day|today'?s energy|tomorrow|tonight|this afternoon|this morning|on \d{4}-\d{2}-\d{2})\b/i, weight: 2.5, label: 'daily_core' },
    { re: /\b(aaj|kal ka din|shubh muhurat)\b/i, weight: 2.5, label: 'hinglish_daily' },
    { re: /\b(today|this week|right now)\b/i, weight: 0.5, label: 'daily_soft' },
  ],
  year_ahead_timing: [
    { re: /\b(varshaphal|solar return|tri[- ]?pataki|muntha|varsheshwara|patyayini|mudda|maasa pravesh|sade sati|double transit|sudarshana|kalachakra|narayana dasa?|ashtottari|yogini dasa?|vimshottari)\b/i, weight: 3.0, label: 'jyotish_timing' },
    { re: /\b(year ahead|next year|this year|forecast|timing|which month|which year|next 12|dasha|mahadasha|antardasha|transit|gochar|202\d|203\d)\b/i, weight: 2.0, label: 'timing_core' },
    { re: /\b(agla saal|is saal|kab)\b/i, weight: 1.8, label: 'hinglish_timing' },
    { re: /\b(when|upcoming)\b/i, weight: 0.9, label: 'timing_soft' },
  ],
  remedies_guidance: [
    { re: /\b(upaya|ratna|neelam|pukhraj|panna|moti|moonga|manik|gomed|lehsunia|blue sapphire|yellow sapphire|emerald|ruby|pearl|red coral|hessonite)\b/i, weight: 3.2, label: 'jyotish_remedy' },
    { re: /\b(remedy|remedies|gemstone|gem|stone|fasting|vrat|mantra|stotra|puja|charity|donate|daan|which ring)\b/i, weight: 2.5, label: 'remedy_core' },
  ],
  birthtime_sensitivity: [
    { re: /\b(rectif\w*|birth ?time|time of birth|exact time|wrong time|approximate time|cusp|borderline lagna|twins|btr)\b/i, weight: 3.2, label: 'rectify_core' },
    { re: /\b(off by \d+ min|few minutes off|\d+ minutes? earlier|\d+ minutes? later)\b/i, weight: 2.8, label: 'rectify_offset' },
  ],
  political_public_life: [
    { re: /\b(politic\w*|election|minister|parliament|governor|president|prime minister|public office|public life|campaign|government post|civil service|ias|ips|upsc|bureaucrac\w*)\b/i, weight: 3.0, label: 'politics_core' },
    { re: /\b(rajneeti|chunav|neta|sarkari)\b/i, weight: 2.8, label: 'hinglish_politics' },
  ],
  astro_psychology_counseling: [
    { re: /\b(anxiet\w*|depress\w*|mental health|emotional\w*|overwhelm\w*|neurosis|heartbreak|breakup|feeling lost|therapy|psycholog\w*|trauma|parents fight|family conflict)\b/i, weight: 2.6, label: 'psy_core' },
    { re: /\b(stressed|confused|restless|peace|mind|lonely|sad)\b/i, weight: 0.5, label: 'psy_soft' },
  ],
};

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

const PLANET_ALIASES: Array<[RegExp, string]> = [
  [/\b(sun|surya)\b/i, 'sun'],
  [/\b(moon|chandra)\b/i, 'moon'],
  [/\b(mars|mangal|kuja)\b/i, 'mars'],
  [/\b(mercury|budh|budha)\b/i, 'mercury'],
  [/\b(jupiter|guru|brihaspati)\b/i, 'jupiter'],
  [/\b(venus|shukra)\b/i, 'venus'],
  [/\b(saturn|shani)\b/i, 'saturn'],
  [/\b(rahu)\b/i, 'rahu'],
  [/\b(ketu)\b/i, 'ketu'],
];

const DASHA_ALIASES: Array<[RegExp, string]> = [
  [/\bvimshottari\b/i, 'vimshottari'],
  [/\byogini\b/i, 'yogini'],
  [/\bchara\b/i, 'chara'],
  [/\bsudarshana\b/i, 'sudarshana'],
  [/\bnarayana\b/i, 'narayana'],
  [/\bsudasa\b/i, 'sudasa'],
  [/\bdrigdasa\b/i, 'drigdasa'],
  [/\bshoola\b/i, 'shoola'],
  [/\bkalachakra\b/i, 'kalachakra'],
  [/\bashtottari\b/i, 'ashtottari'],
];

export function extractEntities(question: string): ExtractedEntities {
  const years = Array.from(
    new Set((question.match(/\b(19\d{2}|20[0-4]\d)\b/g) ?? []).map(Number).filter((y) => y >= 1950 && y <= 2049)),
  );
  const dates = Array.from(new Set(question.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? []));
  const vargas = Array.from(
    new Set(
      (question.match(/\bD(?:1|2|3|4|5|6|7|8|9|10|11|12|16|20|24|27|30|40|45|60)\b/gi) ?? []).map((v) =>
        v.toUpperCase(),
      ),
    ),
  );
  if (/\bnavamsha\b/i.test(question) && !vargas.includes('D9')) vargas.push('D9');
  if (/\bdashamsha\b/i.test(question) && !vargas.includes('D10')) vargas.push('D10');
  if (/\bdrekkana\b/i.test(question) && !vargas.includes('D3')) vargas.push('D3');
  if (/\bchaturthamsha\b/i.test(question) && !vargas.includes('D4')) vargas.push('D4');
  if (/\bsaptamsha\b/i.test(question) && !vargas.includes('D7')) vargas.push('D7');
  if (/\bdwadashamsha\b/i.test(question) && !vargas.includes('D12')) vargas.push('D12');
  if (/\bchaturvimshamsha\b/i.test(question) && !vargas.includes('D24')) vargas.push('D24');

  const houses = new Set<number>();
  for (const m of question.matchAll(/\b(?:h|house\s*)([1-9]|1[0-2])\b/gi)) {
    houses.add(Number(m[1]));
  }
  const ordMap: Record<string, number> = {
    '1st': 1, first: 1, '2nd': 2, second: 2, '3rd': 3, third: 3, '4th': 4, fourth: 4,
    '5th': 5, fifth: 5, '6th': 6, sixth: 6, '7th': 7, seventh: 7, '8th': 8, eighth: 8,
    '9th': 9, ninth: 9, '10th': 10, tenth: 10, '11th': 11, eleventh: 11, '12th': 12, twelfth: 12,
  };
  for (const m of question.matchAll(
    /\b(1st|2nd|3rd|[4-9]th|1[0-2]th|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)\s+(?:house|bhava|lord)\b/gi,
  )) {
    const num = ordMap[m[1]!.toLowerCase()];
    if (num) houses.add(num);
  }

  const planets = PLANET_ALIASES.filter(([re]) => re.test(question)).map(([, p]) => p);
  const dashaSystems = DASHA_ALIASES.filter(([re]) => re.test(question)).map(([, d]) => d);

  return {
    years,
    dates,
    vargas,
    houses: Array.from(houses),
    planets,
    dashaSystems,
  };
}

/**
 * Unified Confidence-Gated Layer-0 Router (<2ms, $0, 0 RAM).
 * Replaces fragmented regex/substring routing with weighted multi-term scoring,
 * Hinglish support, entity extraction, conceptual vs personal disambiguation,
 * and safe follow-up working-memory carryover.
 */
export function routeLayer0(
  question: string,
  _kb: KnowledgeBase,
  threadMemory?: ThreadWorkingMemory,
  referenceDateIso: string = new Date().toISOString().slice(0, 10),
): Layer0RouteDecision {
  const q = question.trim();
  const refDate = new Date(referenceDateIso);
  const entities = extractEntities(q);

  const targetYear = entities.years[0];
  const isMonth = /\bthis month\b/i.test(q);
  const defaultTo = new Date(refDate.getTime() + (isMonth ? 30 : 365) * 86400 * 1000)
    .toISOString()
    .slice(0, 10);
  const timeframe = targetYear
    ? { from: `${targetYear}-01-01`, to: `${targetYear}-12-31` }
    : { from: refDate.toISOString().slice(0, 10), to: defaultTo };

  const defaultSkill = AGENT_SKILL_MAP.get('personality_strengths')!;

  // 1. Instant fast-lanes: Greeting & Guardrails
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

  const isPersonal = PERSONAL_RE.test(q) || entities.dates.length > 0 || entities.years.length > 0;

  // 2. Pure Conceptual Lane (STRICT: definitional phrasing AND zero personal indicators)
  if (DEFINITIONAL_RE.test(q) && !isPersonal) {
    return {
      lane: 'conceptual',
      intent: 'conceptual',
      topicId: 'self_personality',
      riskClass: 'reflective',
      primarySkill: defaultSkill,
      secondarySkills: [],
      timescale: 'macro_natal',
      timeframe,
      confidence: 0.92,
      isFollowUp: false,
      isPersonal: false,
      entities,
      subLenses: [],
      plannerUsed: false,
      scoringDebug: [],
    };
  }

  // 3. Weighted Multi-Term Skill Scoring across all 18 skills
  const scored: Array<{ skillId: SkillId; score: number; hits: string[] }> = [];
  for (const [sid, rules] of Object.entries(SKILL_WEIGHTED_RULES) as Array<[SkillId, WeightedRule[]]>) {
    let score = 0;
    const hits: string[] = [];
    for (const rule of rules) {
      // Count distinct word matches inside the rule's pattern so 3 career terms outscore 1 incidental word
      const gRe = new RegExp(rule.re.source, 'gi');
      const matchedTokens = new Set<string>();
      for (const m of q.matchAll(gRe)) {
        matchedTokens.add(m[0].toLowerCase());
      }
      if (matchedTokens.size > 0) {
        score += rule.weight * Math.min(2.5, 1 + (matchedTokens.size - 1) * 0.45);
        hits.push(`${rule.label}(${Array.from(matchedTokens).join(',')})`);
      }
    }
    if (score > 0) scored.push({ skillId: sid, score: Number(score.toFixed(2)), hits });
  }
  scored.sort((a, b) => b.score - a.score);

  // 4. Follow-Up Working Memory Carryover (ONLY when zero strong new domain triggers fire AND continuation signal appears)
  const strongHits = scored.filter((s) => s.score >= 1.8 && s.skillId !== 'remedies_guidance' && s.skillId !== 'year_ahead_timing');
  const isFollowUp =
    Boolean(threadMemory?.lastActiveSkills?.length) &&
    strongHits.length === 0 &&
    (CONTINUATION_RE.test(q) || (q.split(/\s+/).length <= 5 && scored.length === 0));

  let primarySkillId: SkillId;
  const secondarySkillIds: SkillId[] = [];
  let confidence = 0.5;

  if (isFollowUp && threadMemory?.lastActiveSkills?.length) {
    primarySkillId = threadMemory.lastActiveSkills[0]!;
    // Overlay remedies or timing if explicitly asked on follow-up
    for (const s of scored) {
      if (s.score >= 1.8 && s.skillId !== primarySkillId && secondarySkillIds.length < 2) {
        secondarySkillIds.push(s.skillId);
      }
    }
    if (secondarySkillIds.length === 0 && threadMemory.lastActiveSkills[1]) {
      secondarySkillIds.push(threadMemory.lastActiveSkills[1]!);
    }
    confidence = 0.86;
  } else if (scored.length > 0) {
    // Separate primary domain vs overlay skills (remedies & timing) so "career in 2027 with remedies" puts career primary
    const domainCandidates = scored.filter(
      (s) => s.skillId !== 'remedies_guidance' && s.skillId !== 'year_ahead_timing' && s.score >= 1.5,
    );
    const remedyHit = scored.find((s) => s.skillId === 'remedies_guidance' && s.score >= 2.0);
    const timingHit = scored.find((s) => s.skillId === 'year_ahead_timing' && s.score >= 1.8);

    if (domainCandidates.length > 0) {
      primarySkillId = domainCandidates[0]!.skillId;
      // Add 2nd strong domain if compound (e.g. quit job + move abroad + spouse)
      for (const extra of domainCandidates.slice(1, 3)) {
        if (extra.score >= 2.0) secondarySkillIds.push(extra.skillId);
      }
      if (remedyHit && !secondarySkillIds.includes('remedies_guidance')) {
        secondarySkillIds.push('remedies_guidance');
      }
      if (
        (timingHit || ANNUAL_STRONG_RE.test(q)) &&
        primarySkillId !== 'daily_muhurta_transits' &&
        !secondarySkillIds.includes('year_ahead_timing')
      ) {
        secondarySkillIds.push('year_ahead_timing');
      }

      const topScore = domainCandidates[0]!.score;
      const runnerUp = domainCandidates[1]?.score ?? 0;
      const margin = topScore - runnerUp;
      confidence = Math.min(0.97, 0.62 + Math.min(0.25, topScore * 0.08) + (margin >= 1.2 ? 0.1 : 0));
    } else {
      primarySkillId = scored[0]!.skillId;
      for (const extra of scored.slice(1, 3)) {
        if (extra.score >= 1.8) secondarySkillIds.push(extra.skillId);
      }
      confidence = Math.min(0.92, 0.55 + scored[0]!.score * 0.12);
    }
  } else {
    primarySkillId = 'personality_strengths';
    confidence = 0.42;
  }

  // 5. Effective Timescale (PVR Ch. 33)
  const primarySkill = AGENT_SKILL_MAP.get(primarySkillId) ?? defaultSkill;
  const secondarySkills = secondarySkillIds
    .slice(0, 2)
    .map((id) => AGENT_SKILL_MAP.get(id))
    .filter((s): s is AgentSkill => Boolean(s));

  let timescale: SkillTimescale = primarySkill.timescale;
  if (MICRO_STRONG_RE.test(q) && primarySkillId === 'daily_muhurta_transits') {
    timescale = 'micro_daily';
  } else if (ANNUAL_STRONG_RE.test(q) || TIMING_RE.test(q) || entities.years.length > 0) {
    timescale = 'annual_window';
  } else if (timescale === 'adaptive') {
    timescale = 'macro_natal';
  }

  // 6. Risk Class & Execution Lane
  let riskClass: RouterResult['riskClass'] = 'reflective';
  if (primarySkillId === 'health_vitality') riskClass = 'health_non_diagnostic';
  else if (DECISION_RE.test(q)) riskClass = 'decision';
  else if (timescale === 'annual_window' || TIMING_RE.test(q)) riskClass = 'timing';

  const strongDomainCount = scored.filter(
    (s) => s.skillId !== 'year_ahead_timing' && s.skillId !== 'remedies_guidance' && s.score >= 2.0,
  ).length;

  let lane: ExecutionLane;
  if (FAST_LOOKUP_RE.test(q) && strongDomainCount <= 1 && !DECISION_RE.test(q)) {
    lane = 'fast_lookup';
    confidence = Math.max(confidence, 0.9);
  } else if (strongDomainCount >= 2 || (DECISION_RE.test(q) && secondarySkills.length >= 1)) {
    lane = 'skill_compound';
  } else if (confidence < 0.72) {
    lane = 'ambiguous_llm_route';
  } else {
    lane = 'skill_prefetched';
  }

  const effectiveTimeframe =
    isFollowUp && !targetYear && threadMemory?.lastTimeframe ? threadMemory.lastTimeframe : timeframe;

  const subLenses: SubLensPlan[] = [
    {
      skillId: primarySkill.id,
      focus: primarySkill.title,
      targetVarga: entities.vargas[0] ?? primarySkill.primaryVargas.find((v) => v !== 'D1'),
      targetYear: targetYear ?? (isFollowUp ? threadMemory?.lastTargetYear : undefined),
    },
    ...secondarySkills.map((s) => ({
      skillId: s.id,
      focus: s.title,
      targetVarga: s.primaryVargas.find((v) => v !== 'D1'),
      targetYear: targetYear ?? (isFollowUp ? threadMemory?.lastTargetYear : undefined),
    })),
  ];

  let intent: QueryIntent = 'natal_portrait';
  if (lane === 'fast_lookup') {
    intent = 'fast_lookup';
  } else if (riskClass === 'decision') {
    intent = 'decision';
  } else if (
    timescale === 'annual_window' ||
    timescale === 'micro_daily' ||
    riskClass === 'timing' ||
    entities.years.length > 0 ||
    entities.dates.length > 0 ||
    TIMING_RE.test(q)
  ) {
    intent = 'timing_prediction';
  }

  return {
    lane,
    intent,
    topicId: SKILL_TO_TOPIC[primarySkill.id] ?? 'self_personality',
    riskClass,
    primarySkill,
    secondarySkills,
    timescale,
    timeframe: effectiveTimeframe,
    confidence: Number(confidence.toFixed(2)),
    isFollowUp,
    isPersonal,
    entities,
    subLenses,
    plannerUsed: false,
    scoringDebug: scored.slice(0, 5),
  };
}

export interface LlmRouterOptions {
  historySnippet?: string;
  timeoutMs?: number;
}

/**
 * Sequential Flash Intent Router & Follow-Up Query Rewriter.
 * Classifies natural phrasings (e.g. "tell me can jupiter in 7th house delay marriage"),
 * resolves follow-up pronouns into standalone rewrittenQuery, and selects exact 1-3 skill IDs
 * BEFORE touching ephemeris/ChartWorkspace/rules (graceful fallback to Layer-0 on timeout/error).
 */
export async function refineRouteWithLlmPlanner(
  question: string,
  base: Layer0RouteDecision,
  llm: LlmClient,
  signal?: AbortSignal,
  options: LlmRouterOptions = {},
): Promise<{ decision: Layer0RouteDecision; usage?: { inputTokens: number; outputTokens: number } }> {
  const catalogIds = Array.from(AGENT_SKILL_MAP.keys()).join(', ');
  const plannerPrompt = `You are a Jyotish Query Router. Classify the user's question and rewrite follow-ups into a standalone query.
Intents:
- "conceptual": General Vedic astrology question NOT asking about the user's personal birth chart (e.g. "tell me can Jupiter in 7th delay marriage?", "how does Sade Sati work?").
- "fast_lookup": Quick factual lookup of user's chart ("what is my rising sign?", "which dasha am I in?").
- "natal_portrait": User asks about their own chart traits/promise WITHOUT asking "when" or future dates ("how is my marriage?", "tell me about my 10th house").
- "timing_prediction": User asks "when", about a year/month, transit, Varshaphal, Muhurta, or future window.
- "decision": User asks "should I..." or compares choices.

Available skill IDs: [${catalogIds}]
Respond ONLY with JSON:
{"intent":"conceptual|fast_lookup|natal_portrait|timing_prediction|decision","isPersonal":true,"rewrittenQuery":"standalone question","primarySkill":"<id>","secondarySkills":["<id>"],"timescale":"micro_daily|annual_window|macro_natal","targetYear":null}`;

  const userContent = options.historySnippet
    ? `Recent context:\n${options.historySnippet}\n\nCurrent question: ${question}`
    : question;

  const timeoutController = new AbortController();
  const onParentAbort = () => timeoutController.abort(signal?.reason);
  signal?.addEventListener('abort', onParentAbort, { once: true });
  const timer =
    options.timeoutMs && options.timeoutMs > 0
      ? setTimeout(() => timeoutController.abort(new Error('Flash router timeout')), options.timeoutMs)
      : null;

  try {
    const turn = await llm.runAgentTurn({
      systemPrompt: plannerPrompt,
      messages: [{ role: 'user', content: userContent }],
      tools: [],
      signal: timeoutController.signal,
      maxTokens: 220,
    });
    if (!turn.text) return { decision: base, usage: turn.usage };
    const parsed = extractJsonObject(turn.text);

    const parsedIntent = parsed.intent as QueryIntent | undefined;
    const validIntent: QueryIntent | undefined =
      parsedIntent === 'conceptual' ||
      parsedIntent === 'fast_lookup' ||
      parsedIntent === 'natal_portrait' ||
      parsedIntent === 'timing_prediction' ||
      parsedIntent === 'decision'
        ? parsedIntent
        : undefined;

    const parsedIsPersonal = typeof parsed.isPersonal === 'boolean' ? parsed.isPersonal : undefined;
    const rewrittenQuery =
      typeof parsed.rewrittenQuery === 'string' && parsed.rewrittenQuery.trim().length >= 4
        ? parsed.rewrittenQuery.trim().slice(0, 400)
        : undefined;

    // Pure conceptual classification (never triggers unless both intent=conceptual and not explicitly personal)
    if (validIntent === 'conceptual' && parsedIsPersonal !== true) {
      return {
        decision: {
          ...base,
          lane: 'conceptual',
          intent: 'conceptual',
          isPersonal: false,
          rewrittenQuery: rewrittenQuery ?? base.rewrittenQuery,
          confidence: Math.max(base.confidence, 0.92),
          plannerUsed: true,
        },
        usage: turn.usage,
      };
    }

    const pSkill = AGENT_SKILL_MAP.get(String(parsed.primarySkill ?? '') as SkillId) ?? base.primarySkill;

    const secSkills = (Array.isArray(parsed.secondarySkills) ? parsed.secondarySkills : [])
      .map((s: any) => AGENT_SKILL_MAP.get(String(s) as SkillId))
      .filter((s: AgentSkill | undefined): s is AgentSkill => Boolean(s) && s!.id !== pSkill.id)
      .slice(0, 2);

    const ts: SkillTimescale =
      parsed.timescale === 'micro_daily' ||
      parsed.timescale === 'annual_window' ||
      parsed.timescale === 'macro_natal'
        ? parsed.timescale
        : base.timescale;

    const plannedYear =
      typeof parsed.targetYear === 'number' && parsed.targetYear >= 1950 && parsed.targetYear <= 2049
        ? parsed.targetYear
        : base.entities.years[0];

    const finalIntent: QueryIntent =
      validIntent ??
      (ts === 'annual_window' || ts === 'micro_daily'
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

    const subLenses: SubLensPlan[] = [
      {
        skillId: pSkill.id,
        focus: pSkill.title,
        targetVarga: base.entities.vargas[0] ?? pSkill.primaryVargas.find((v) => v !== 'D1'),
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
        lane: finalLane,
        intent: finalIntent,
        isPersonal: parsedIsPersonal ?? base.isPersonal,
        rewrittenQuery,
        topicId: SKILL_TO_TOPIC[pSkill.id] ?? base.topicId,
        primarySkill: pSkill,
        secondarySkills: secSkills,
        timescale: ts,
        confidence: Math.max(base.confidence, 0.9),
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
