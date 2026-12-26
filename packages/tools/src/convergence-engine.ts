import {
  calculateVargaSign,
  evaluateKpDomainPromise,
  houseFromSign,
  type KpChartResult,
  type KpDomain,
  type NatalChart,
  type PrecisionDegreeHitEvent,
  type VargaType,
} from '@astro/engine';
import { PLANET_IDS, SIGN_IDS, SIGN_LORDS, type ChartWorkspace, type PlanetId } from '@astro/facts';
import type { EngineSession, LifeEventContextEntry, SlowTransitIngress } from './engine-session.js';
import {
  analyzeDashaAngularRelation,
  assessVargaCuspSensitivity,
  computeArgalaForSign,
  computeRuleSafeRemedies,
  getBadhakaInfo,
  getFunctionalRolesForLagna,
  type PlanetFunctionalProfile,
} from './jyotish-diagnostics.js';
import { evaluateRathTripodAndDrekkana } from './yoga-avastha-analysis.js';
import { computeDivisionalAshtakvarga } from './transit-av-analysis.js';
import {
  computeDrigdasa,
  computeLongevityAndShoola,
  computeNarayanaDasa,
  computeSudasa,
} from './rasi-dashas-and-longevity.js';
import {
  analyzeKnRaoDashaQuirks,
  evaluateDoubleTransit,
  runKnRaoChecklists,
} from './kn-rao-analysis.js';
import { computeTajakaExtended } from './tajaka-analysis.js';
import { computeAdvancedTajakaAudit } from './tajaka-advanced.js';
import { CAREER, assessCareer, careerEvidence, signal, transitSignal, type CareerAssessment, type CareerSignal } from './career-assessment.js';
import { computeVargaArudhaReport } from './arudha-extended.js';

const EXALT_SIGN: Record<PlanetId, number> = {
  sun: 0, moon: 1, mars: 9, mercury: 5, jupiter: 3, venus: 11, saturn: 6, rahu: 1, ketu: 7,
};
const DEBIL_SIGN: Record<PlanetId, number> = {
  sun: 6, moon: 7, mars: 3, mercury: 11, jupiter: 9, venus: 5, saturn: 0, rahu: 7, ketu: 1,
};

// --- 1. Split Immutable Natal Anchor + Live Dynamic Orientation Card (~140 tokens, 0 idle RAM) ---

export interface ChartOrientationCard {
  referenceDateIso: string;
  immutableNatalText: string;
  liveDynamicText: string;
  fullText: string;
  /** Evidence IDs printed on this card. */
  seededFactIds: string[];
  seededCorpusLines: string[];
}

function summarizeFunctionalRoles(profiles: PlanetFunctionalProfile[]) {
  const yogakaraka = profiles.find((r) => r.role === 'yogakaraka')?.planet ?? null;
  const functionalBenefics = profiles
    .filter((r) => r.role === 'functional_benefic' || r.role === 'yogakaraka')
    .map((r) => r.planet);
  const functionalMalefics = profiles.filter((r) => r.role === 'functional_malefic').map((r) => r.planet);
  const marakas = profiles.filter((r) => r.isMaraka).map((r) => r.planet);
  const byPlanet: Record<string, PlanetFunctionalProfile> = {};
  for (const r of profiles) byPlanet[r.planet] = r;
  return { yogakaraka, functionalBenefics, functionalMalefics, marakas, byPlanet };
}

export function buildChartOrientationCard(
  ws: ChartWorkspace,
  engineSession?: EngineSession,
  referenceDateIso: string = new Date().toISOString().slice(0, 10),
): ChartOrientationCard {
  const seededFactIds: string[] = [];
  const seededCorpusLines: string[] = [];

  if (engineSession && (!engineSession.natal.lagna || engineSession.natal.time.timeCertainty === 'unknown')) {
    // The engine uses a placeholder house for unknown birth times. Expose sign samples only.
    const lines = PLANET_IDS.map((p) => `[placement.${p}] ${p} in ${engineSession.natal.grahas[p].sign}`);
    const immutableNatalText = [
      'Birth time unknown. These are sample sign positions at the entered time. The Moon and signs near boundaries can change during the day.',
      'Use only tentative sign interpretations. Explain that the ascendant, houses, divisional placements and event timing cannot be determined reliably. Leave timing empty.',
      ...lines,
    ].join('\n');
    const liveDynamicText = `Today: ${referenceDateIso}`;
    return {
      referenceDateIso, immutableNatalText, liveDynamicText,
      fullText: `${immutableNatalText}\n${liveDynamicText}`,
      seededFactIds: PLANET_IDS.map((p) => `placement.${p}`),
      seededCorpusLines: [...lines, liveDynamicText],
    };
  }

  const lagnaFact = ws.getFact('lagna.sign');
  const moonPl = ws.getFact('placement.moon');
  const moonNak = ws.getFact('nakshatra.moon');
  const sunPl = ws.getFact('placement.sun');

  const lagnaSign = String(lagnaFact?.value ?? engineSession?.natal.lagna?.sign ?? ws.getFact('lord.house1')?.args.sign ?? 'unknown');
  const lagnaIdx = Number(lagnaFact?.args.signIndex ?? engineSession?.natal.lagna?.signIndex ??
    Math.max(0, SIGN_IDS.findIndex((sign) => sign === lagnaSign.toLowerCase())));
  const lagnaDeg = engineSession?.natal.lagna?.degInSign;
  const moonSign = String(moonPl?.args.sign ?? engineSession?.natal.grahas.moon.sign ?? 'unknown');
  const moonHouse = Number(moonPl?.args.house ?? engineSession?.natal.grahas.moon.houses.houseFromLagna ?? 1);
  const moonNakName = String(moonNak?.value ?? engineSession?.natal.grahas.moon.nakshatra ?? '');
  const sunSign = String(sunPl?.args.sign ?? engineSession?.natal.grahas.sun.sign ?? 'unknown');
  const sunHouse = Number(sunPl?.args.house ?? engineSession?.natal.grahas.sun.houses.houseFromLagna ?? 1);

  const roles = summarizeFunctionalRoles(getFunctionalRolesForLagna(lagnaIdx, engineSession?.isWaxingMoon));
  const badhaka = getBadhakaInfo(lagnaIdx);
  const cusp =
    engineSession?.natal?.lagna && engineSession.natal.time?.birthLocal
      ? assessVargaCuspSensitivity(engineSession.natal)
      : null;
  const sensitiveCusps = cusp
    ? cusp.borderlineVargas.map((v) => `${v.varga}(${v.distanceToCuspDeg}°/~${v.approxMinutesToFlip}m)`)
    : [];

  const natalParts: string[] = [
    `[lagna.sign] Lagna: ${lagnaSign}${lagnaDeg !== undefined ? ` ${lagnaDeg.toFixed(1)}°` : ''}`,
    `[func.summary] Yogakaraka=${roles.yogakaraka ?? 'none'}, Benefics=[${roles.functionalBenefics.join(',')}], Malefics=[${roles.functionalMalefics.join(',')}], Baadhaka=${badhaka.badhakaLord}(H${badhaka.badhakaHouse})`,
  ];
  seededFactIds.push('lagna.sign', 'func.summary');
  if (moonNak) seededFactIds.push('nakshatra.moon');

  // Full 9-graha natal snapshot (immutable & KV-cacheable) so the Lead LLM sees the complete D1 map on Turn 1
  const grahaSnippets: string[] = [];
  for (const p of PLANET_IDS) {
    const plFact = ws.getFact(`placement.${p}`);
    const g = engineSession?.natal.grahas[p];
    const pSign = String(plFact?.args.sign ?? g?.sign ?? '');
    const pHouse = Number(plFact?.args.house ?? g?.houses.houseFromLagna ?? 0);
    if (!pSign || !pHouse) continue;
    const tags: string[] = [];
    if (p === 'moon' && moonNakName) tags.push(moonNak ? `[nakshatra.moon] ${moonNakName}` : moonNakName);
    const dig = String(ws.getFact(`dignity.${p}`)?.value ?? g?.dignity ?? '').toLowerCase();
    if (dig && dig !== 'neutral') {
      tags.push(`[dignity.${p}] ${dig}`);
      seededFactIds.push(`dignity.${p}`);
    }
    if (g?.retrograde && p !== 'rahu' && p !== 'ketu') tags.push('Rx');
    if (ws.getFact(`combust.${p}`)?.value ?? (g?.isCombust || g?.combust)) {
      tags.push(`[combust.${p}] combust`);
      seededFactIds.push(`combust.${p}`);
    }
    const tagStr = tags.length > 0 ? ` (${tags.join(', ')})` : '';
    grahaSnippets.push(`[placement.${p}] ${p}: ${pSign} H${pHouse}${tagStr}`);
    seededFactIds.push(`placement.${p}`);
    seededCorpusLines.push(`${p} in ${pSign} H${pHouse}${tagStr}.`);
  }
  if (grahaSnippets.length > 0) {
    natalParts.push(`Natal D1: ${grahaSnippets.join(' ; ')}`);
  }

  // Key Jaimini & Yoga anchors (immutable natal signatures for autonomous LLM hypothesis-building)
  if (engineSession) {
    try {
      const karakas = engineSession.getKarakas();
      const pickK = (code: string) => karakas.find((k) => k.karaka === code);
      const ak = pickK('AK');
      const amk = pickK('AmK');
      const dk = pickK('DK');
      const kParts: string[] = [];
      if (ak) {
        kParts.push(`[karaka.ak] AK=${ak.graha}`);
        seededFactIds.push('karaka.ak');
      }
      if (amk) {
        kParts.push(`[karaka.amk] AmK=${amk.graha}`);
        seededFactIds.push('karaka.amk');
      }
      if (dk) {
        kParts.push(`[karaka.dk] DK=${dk.graha}`);
        seededFactIds.push('karaka.dk');
      }
      const al = engineSession.getArudhaPadas().find((a) => a.code === 'AL');
      if (al) {
        kParts.push(`[arudha.al] AL=${al.sign}(H${al.houseFromLagna})`);
        seededFactIds.push('arudha.al');
        seededCorpusLines.push(`Arudha Lagna AL in ${al.sign} H${al.houseFromLagna}.`);
      }
      if (kParts.length > 0) {
        natalParts.push(`Soul & Perception Anchors: ${kParts.join(', ')}`);
      }
    } catch {
      // non-fatal if karakas/arudhas unavailable
    }

    try {
      const headlineYogas = engineSession
        .getYogas()
        .filter((y) => y.presence || y.strength === 'cancelled')
        .slice(0, 4);
      if (headlineYogas.length > 0) {
        const yLabels = headlineYogas.map((y) =>
          `[yoga.${y.id}] ${y.name}${y.strength === 'cancelled' ? ' (cancelled/Bhanga)' : ''}`);
        natalParts.push(`Headline Yogas/Doshas: ${yLabels.join('; ')}`);
        for (const y of headlineYogas) {
          seededFactIds.push(`yoga.${y.id}`);
          seededCorpusLines.push(`${y.name} (${y.strength ?? 'active'}).`);
        }
      }
    } catch {
      // non-fatal if yogas unavailable
    }
  }

  if (sensitiveCusps.length > 0) {
    natalParts.push(`[func.cusp_sensitivity] Borderline Varga cusps: ${sensitiveCusps.join(', ')}`);
    seededFactIds.push('func.cusp_sensitivity');
  }
  seededCorpusLines.push(
    `Lagna ${lagnaSign}, Moon in ${moonSign} H${moonHouse} ${moonNakName}, Sun in ${sunSign} H${sunHouse}.`,
    `Yogakaraka ${roles.yogakaraka ?? 'none'}, functional benefics ${roles.functionalBenefics.join(', ')}, functional malefics ${roles.functionalMalefics.join(', ')}, baadhaka ${badhaka.badhakaLord}.`,
  );

  // Live dynamic timing (computed per-request, NEVER frozen into chart_snapshots!)
  const maha = ws.getFact('dasha.current.maha');
  const antar = ws.getFact('dasha.current.antar');
  const praty = ws.getFact('dasha.current.pratyantar');
  const jupTr = ws.getFact('transit.jupiter');
  const satTr = ws.getFact('transit.saturn');
  const sadeSati = ws.getFact('transit.sade_sati');

  const liveParts: string[] = [`Today: ${referenceDateIso} (${engineSession?.natal.time.tzId ?? 'UTC'})`];
  seededCorpusLines.push(liveParts[0]!);
  for (const [period, level] of [[maha, 'MD'], [antar, 'AD'], [praty, 'PD']] as const) {
    if (!period) continue;
    const start = String(period.args.startUtc).slice(0, 10);
    const end = addDaysIso(String(period.args.endUtc), -1);
    const line = `[${period.id}] Active ${level}: ${period.value} (${start}..${end})`;
    liveParts.push(line);
    seededFactIds.push(period.id);
    seededCorpusLines.push(line);
  }
  if (jupTr) {
    const jLine = `[transit.jupiter] Live Jupiter transit: ${jupTr.args.sign} H${jupTr.args.houseFromLagna}`;
    liveParts.push(jLine);
    seededFactIds.push('transit.jupiter');
    seededCorpusLines.push(jLine);
  }
  if (satTr) {
    const sLine = `[transit.saturn] Live Saturn transit: ${satTr.args.sign} H${satTr.args.houseFromLagna}`;
    liveParts.push(sLine);
    seededFactIds.push('transit.saturn');
    seededCorpusLines.push(sLine);
  }
  if (sadeSati && sadeSati.value && sadeSati.value !== 'none') {
    const ssLine = `[transit.sade_sati] Sade Sati: ${sadeSati.value}`;
    liveParts.push(ssLine);
    seededFactIds.push('transit.sade_sati');
    seededCorpusLines.push(ssLine);
  }

  const immutableNatalText = natalParts.join(' | ');
  const liveDynamicText = liveParts.join(' | ');
  return {
    referenceDateIso,
    immutableNatalText,
    liveDynamicText,
    fullText: `Chart Orientation Card (Grounded):\n- Natal Anchor: ${immutableNatalText}\n- Live Timing: ${liveDynamicText}`,
    seededFactIds,
    seededCorpusLines,
  };
}

// --- 2. Retrospective Life-Events Calibration (K.N. Rao Intensive Verification / PVR Pyramid Check) ---

const EVENT_DOMAINS = new Map<string, string[]>(Object.entries({
  career: ['career_vocation', 'political_public_life'],
  job: ['career_vocation'],
  work: ['career_vocation'],
  marriage: ['marriage_relationships'],
  relationship: ['marriage_relationships'],
  relocation: ['travel_relocation', 'home_family_property'],
  move: ['travel_relocation', 'home_family_property'],
  travel: ['travel_relocation'],
  home: ['home_family_property'],
  property: ['home_family_property'],
  health: ['health_vitality'],
  education: ['education_intellect'],
  children: ['children_progeny'],
  finance: ['wealth_finances'],
  wealth: ['wealth_finances'],
}));

export interface LifeEventCalibrationItem {
  id: string;
  title: string;
  eventDate: string;
  category: string;
  mahaLord: string | null;
  antarLord: string | null;
  expectedHouses: number[];
  matchedHouses: number[];
  aligned: boolean;
  note: string;
}

export interface LifeEventsCalibrationReport {
  totalEvents: number;
  alignedCount: number;
  calibrationVerdict: 'no_events' | 'insufficient_history' | 'strong_calibration' | 'partial_calibration' | 'weak_calibration';
  items: LifeEventCalibrationItem[];
  summary: string;
}

export function evaluateLifeEventsCalibration(
  engineSession: EngineSession,
  referenceDateIso = new Date().toISOString().slice(0, 10),
  skillIds: string[] = [],
): LifeEventsCalibrationReport {
  const { natal } = engineSession;
  const allTopics = !skillIds.length || skillIds.every((id) =>
    ['year_ahead_timing', 'birthtime_sensitivity', 'personality_strengths'].includes(id));
  const events: LifeEventContextEntry[] = engineSession.lifeEvents.filter((ev) => {
    const date = ev.eventDate.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        !new Date(date).toISOString().startsWith(date) || date > referenceDateIso ||
        date < natal.time.birthLocal.slice(0, 10)) return false;
    const domains = EVENT_DOMAINS.get(ev.category.toLowerCase().trim()) ?? [];
    return allTopics || domains.some((id) => skillIds.includes(id));
  }).slice(0, 10);
  if (!events.length) {
    return {
      totalEvents: 0, alignedCount: 0, calibrationVerdict: 'no_events', items: [],
      summary: 'No matching confirmed past events. Ask for a dated example if useful.',
    };
  }

  const vim = engineSession.getVimshottari();
  const kp = natal.lagna ? engineSession.getKpChart() : null;
  const items: LifeEventCalibrationItem[] = [];
  let assessed = 0;
  let alignedCount = 0;
  for (const ev of events) {
    const dt = ev.eventDate.slice(0, 10);
    const md = vim.periods.find((m) => m.startDateIso <= dt && dt < m.endDateIso);
    const ad = md?.subPeriods?.find((a) => a.startDateIso <= dt && dt < a.endDateIso);
    const domains = EVENT_DOMAINS.get(ev.category.toLowerCase().trim()) ?? [];
    const domain = domains.find((id) => skillIds.includes(id)) ?? domains[0];
    const expectedHouses = domain ? SKILL_DOMAIN_CONTRACTS[domain]?.primaryHouses ?? [] : [];
    const assessable = !!(md && ad && natal.lagna && expectedHouses.length);
    const activeHouses = new Set(assessable ? [md!.lord, ad!.lord].flatMap((lord) =>
      resolveEffectivePlanetHouses(natal, lord, kp).primaryHouses) : []);
    const matchedHouses = expectedHouses.filter((h) => activeHouses.has(h));
    const aligned = matchedHouses.length > 0;
    if (assessable) assessed++;
    if (aligned) alignedCount++;
    const link = !assessable ? 'house comparison unavailable'
      : aligned ? `shared houses H[${matchedHouses.join(',')}]` : 'no direct house overlap';
    const title = ev.title.replace(/\s+/g, ' ').slice(0, 105);
    items.push({
      id: `life_event.${ev.id}`, title, eventDate: dt, category: ev.category,
      mahaLord: md?.lord ?? null, antarLord: ad?.lord ?? null, expectedHouses, matchedHouses, aligned,
      note: `${dt} MD/AD ${md?.lord ?? '?'}/${ad?.lord ?? '?'}, ${link}. User record: ${JSON.stringify(title)}`,
    });
  }
  const ratio = assessed ? alignedCount / assessed : 0;
  return {
    totalEvents: items.length, alignedCount, items,
    calibrationVerdict: assessed < 3 ? 'insufficient_history'
      : ratio >= 0.7 ? 'strong_calibration' : ratio >= 0.4 ? 'partial_calibration' : 'weak_calibration',
    summary: `${alignedCount} of ${assessed} comparable past records overlap a relevant house. This describes past entries only. Do not infer predictive accuracy or raise confidence.`,
  };
}

// --- 3. Cross-Layer Neuro-Symbolic Convergence & Contradiction Engine ---

interface DomainContract {
  primaryHouses: number[];
  targetVarga: VargaType;
  keyArudha: string;
  sahamId?: string;
  rasiDasha: 'narayana' | 'sudasa' | 'drigdasa' | 'shoola';
  label: string;
}

const SKILL_DOMAIN_CONTRACTS: Record<string, DomainContract> = {
  [CAREER.id]: {
    primaryHouses: [...CAREER.scoredHouses],
    targetVarga: CAREER.varga,
    keyArudha: 'A10',
    sahamId: 'karma',
    rasiDasha: 'narayana',
    label: 'Career & Public Status',
  },
  marriage_relationships: {
    primaryHouses: [7, 2, 11],
    targetVarga: 'D9',
    keyArudha: 'UL',
    sahamId: 'vivaha',
    rasiDasha: 'narayana',
    label: 'Marriage & Partnerships',
  },
  wealth_finances: {
    primaryHouses: [2, 11, 5, 9],
    targetVarga: 'D2',
    keyArudha: 'A11',
    sahamId: 'artha',
    rasiDasha: 'sudasa',
    label: 'Wealth & Prosperity',
  },
  home_family_property: {
    primaryHouses: [4, 2],
    targetVarga: 'D4',
    keyArudha: 'A4',
    sahamId: 'punya',
    rasiDasha: 'narayana',
    label: 'Home, Property & Family',
  },
  children_progeny: {
    primaryHouses: [5, 9, 11],
    targetVarga: 'D7',
    keyArudha: 'A5',
    sahamId: 'putra',
    rasiDasha: 'narayana',
    label: 'Children & Progeny',
  },
  education_intellect: {
    primaryHouses: [5, 4, 9],
    targetVarga: 'D24',
    keyArudha: 'A5',
    sahamId: 'vidya',
    rasiDasha: 'narayana',
    label: 'Education & Intellect',
  },
  travel_relocation: {
    primaryHouses: [9, 12, 4],
    targetVarga: 'D4',
    keyArudha: 'A9',
    sahamId: 'paradesa',
    rasiDasha: 'narayana',
    label: 'Foreign Travel & Relocation',
  },
  spirituality_dharma: {
    primaryHouses: [9, 12, 5],
    targetVarga: 'D20',
    keyArudha: 'AL',
    sahamId: 'punya',
    rasiDasha: 'drigdasa',
    label: 'Spirituality & Dharma',
  },
  disputes_obstacles: {
    primaryHouses: [6, 8, 10],
    targetVarga: 'D6',
    keyArudha: 'A6',
    sahamId: 'kali',
    rasiDasha: 'narayana',
    label: 'Disputes & Obstacles',
  },
  health_vitality: {
    primaryHouses: [1, 6, 8],
    targetVarga: 'D6',
    keyArudha: 'A6',
    sahamId: 'roga',
    rasiDasha: 'narayana',
    label: 'Health & Vitality',
  },
  longevity_vulnerability: {
    primaryHouses: [1, 8, 3],
    targetVarga: 'D8',
    keyArudha: 'A8',
    sahamId: 'mrityu',
    rasiDasha: 'shoola',
    label: 'Longevity & Vulnerability',
  },
  political_public_life: {
    primaryHouses: [10, 4, 7],
    targetVarga: 'D10',
    keyArudha: 'AL',
    sahamId: 'rajya',
    rasiDasha: 'narayana',
    label: 'Political & Public Authority',
  },
  year_ahead_timing: {
    primaryHouses: [1, 10, 9, 11],
    targetVarga: 'D9',
    keyArudha: 'AL',
    sahamId: 'punya',
    rasiDasha: 'narayana',
    label: 'Year Ahead Timing',
  },
  personality_strengths: {
    primaryHouses: [1, 5, 9],
    targetVarga: 'D9',
    keyArudha: 'AL',
    sahamId: 'punya',
    rasiDasha: 'narayana',
    label: 'Personality & Chart Strengths',
  },
  remedies_guidance: {
    primaryHouses: [1, 5, 9, 12],
    targetVarga: 'D9',
    keyArudha: 'UL',
    sahamId: 'punya',
    rasiDasha: 'narayana',
    label: 'Rule-Safe Remedies',
  },
  astro_psychology_counseling: {
    primaryHouses: [4, 1, 5, 6],
    targetVarga: 'D9',
    keyArudha: 'AL',
    rasiDasha: 'narayana',
    label: 'Astro-Psychology & Emotional Balance',
  },
  daily_muhurta_transits: {
    primaryHouses: [1, 9, 10, 11],
    targetVarga: 'D1',
    keyArudha: 'AL',
    rasiDasha: 'narayana',
    label: 'Daily Muhurta & Micro-Transits',
  },
  birthtime_sensitivity: {
    primaryHouses: [1, 4, 7, 10],
    targetVarga: 'D9',
    keyArudha: 'AL',
    rasiDasha: 'narayana',
    label: 'Birthtime Sensitivity & Verification',
  },
};

export interface MustDiscloseItem {
  code: string;
  severity: 'critical' | 'important';
  keywords: string[]; // At least one keyword or synonym should be reflected in answer/uncertainty
  summary: string;
}

export interface ForwardTimelinePhase {
  assessment?: CareerAssessment;
  id: string;
  startUtc: string;
  endUtc: string;
  mahaLord: PlanetId;
  antarLord: PlanetId;
  pratyantarLord?: PlanetId;
  dashaLabel: string;
  phaseTag: 'Peak Window' | 'Inflection' | 'Build & Leverage' | 'Consolidation / Caution';
  conviction: 'High' | 'Moderate' | 'Conditional';
  score: number;
  activatedHouses: number[];
  doubleTransitActive: boolean;
  savGateBlocked: boolean;
  transitNote: string;
  engineNote: string;
  brakeNote: string;
  summary: string;
}

export type TimelineHorizon = 'micro' | 'quarter' | 'half_year' | 'annual' | 'multi_year';
export type TimelineGranularity = 'micro_days' | 'pd_tactical' | 'pd_quarterly' | 'ad_macro';

export interface ForwardTimelineReport {
  skillId: string;
  horizon: TimelineHorizon;
  granularity: TimelineGranularity;
  fromIso: string;
  toIso: string;
  currentAnchor: string;
  pastCalibrationAnchor: string | null;
  promiseCeilingApplied?: boolean;
  phases: ForwardTimelinePhase[];
  ingresses: SlowTransitIngress[];
  yearlyStrip?: string[];
  microDigest?: string;
  seededWindows: Array<{
    id: string;
    startUtc: string;
    endUtc: string;
    lord: string;
    level: number;
    score: number;
    activatedHouses: number[];
    reason: string;
  }>;
}

const SKILL_TO_KP_DOMAIN: Partial<Record<string, KpDomain>> = {
  career_vocation: 'career',
  wealth_finances: 'wealth',
  marriage_relationships: 'marriage',
  health_vitality: 'health',
  education_intellect: 'education',
  home_family_property: 'property',
  children_progeny: 'children',
  travel_relocation: 'foreign',
  spirituality_dharma: 'spirituality',
};

const SKILL_TO_BNN_KARAKA: Partial<Record<string, PlanetId>> = {
  career_vocation: 'saturn',
  wealth_finances: 'jupiter',
  marriage_relationships: 'venus',
  health_vitality: 'sun',
  education_intellect: 'mercury',
  home_family_property: 'mars',
  children_progeny: 'jupiter',
  travel_relocation: 'moon',
  spirituality_dharma: 'jupiter',
};

export interface EffectivePlanetHouses {
  primaryHouses: number[];
  secondaryNakshatraHouses: number[];
  starLord: PlanetId | null;
  agencyNote?: string;
}

/**
 * Resolves the effective houses a planet activates in Dasha / Timing:
 * - For Rahu & Ketu, resolves KP 4-step agency (conjunct -> aspecting -> dispositor -> star lord)
 *   so nodes deliver the houses of the planets they represent, not just their raw sign.
 * - For all planets, computes the planet's Nakshatra Lord's occupied + owned houses as secondary activation.
 */
export function resolveEffectivePlanetHouses(
  natal: NatalChart,
  planet: PlanetId,
  kpChart?: KpChartResult | null,
): EffectivePlanetHouses {
  const lagnaIdx = natal.lagna?.signIndex ?? 0;
  const ownAndPlaced = (p: PlanetId): number[] => {
    const g = natal.grahas[p];
    if (!g) return [];
    const owned: number[] = [];
    for (let h = 1; h <= 12; h++) {
      if (SIGN_LORDS[(lagnaIdx + h - 1) % 12] === p) owned.push(h);
    }
    return Array.from(new Set([g.houses.houseFromLagna, ...owned]));
  };

  let primaryHouses = ownAndPlaced(planet);
  let agencyNote: string | undefined;

  if ((planet === 'rahu' || planet === 'ketu') && kpChart) {
    const na = kpChart.nodeAgency[planet];
    const agentHouses = na.effectiveAgents.flatMap((ag) => ownAndPlaced(ag as PlanetId));
    primaryHouses = Array.from(new Set([...primaryHouses, ...agentHouses]));
    agencyNote = `${planet} acts for [${na.effectiveAgents.join(',')}]`;
  }

  const kpP = kpChart?.planets[planet];
  const starLord = (kpP?.starLord as PlanetId | undefined) ?? null;
  const starRaw = starLord ? ownAndPlaced(starLord) : [];
  const primarySet = new Set(primaryHouses);
  const secondaryNakshatraHouses = starRaw.filter((h) => !primarySet.has(h));

  return { primaryHouses, secondaryNakshatraHouses, starLord, agencyNote };
}

export interface DomainConvergenceReport {
  assessment?: CareerAssessment;
  skillId: string;
  label: string;
  targetVarga: VargaType;
  primaryHouse: number;
  natalPromise: {
    verdict: 'Strong' | 'Moderate' | 'Conditional' | 'Weak';
    score: number; // 0..100
    supporting: string[];
    opposing: string[];
    summary: string;
  };
  dashaConvergence: {
    verdict: 'High' | 'Moderate' | 'Partial' | 'Unaligned';
    alignedSystems: number;
    totalSystems: number;
    details: string[];
    summary: string;
  };
  transitGate: {
    verdict: 'Open' | 'Partial' | 'Blocked' | 'Unavailable';
    doubleTransitActive: boolean;
    savGateBlocked: boolean;
    summary: string;
  };
  annualConfirmation?: {
    year: number;
    pvrVarsheshwara: string;
    neelakanthaVarsheshwara: string;
    converged: boolean;
    isDwiJanma: boolean;
    summary: string;
  };
  threePlaneSummary: string;
  mustDisclose: MustDiscloseItem[];
  confidenceGrade: 'High' | 'Moderate' | 'Conditional';
  confidenceReason: string;
  forbiddenGemstonePlanets: PlanetId[];
  forwardTimeline?: ForwardTimelineReport;
}

function addMonthsIso(baseIso: string, months: number): string {
  const dt = new Date(`${baseIso.slice(0, 10)}T12:00:00Z`);
  dt.setUTCMonth(dt.getUTCMonth() + months);
  return dt.toISOString().slice(0, 10);
}

function addDaysIso(baseIso: string, days: number): string {
  const dt = new Date(`${baseIso.slice(0, 10)}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function midpointIso(startIso: string, endIso: string): string {
  const s = Date.parse(`${startIso.slice(0, 10)}T12:00:00Z`);
  const e = Date.parse(`${endIso.slice(0, 10)}T12:00:00Z`);
  if (!Number.isFinite(s) || !Number.isFinite(e)) return startIso.slice(0, 10);
  return new Date(Math.floor((s + e) / 2)).toISOString().slice(0, 10);
}

function resolveHorizonSpec(opts: {
  horizon?: TimelineHorizon;
  horizonMonths?: number;
  horizonDays?: number;
  targetYear?: number;
}): { horizon: TimelineHorizon; granularity: TimelineGranularity; spanMonths: number; spanDays: number } {
  let horizon: TimelineHorizon;
  if (opts.horizon) {
    horizon = opts.horizon;
  } else if (typeof opts.horizonDays === 'number' && opts.horizonDays > 0 && opts.horizonDays <= 45) {
    horizon = 'micro';
  } else if (typeof opts.horizonMonths === 'number' && opts.horizonMonths > 0) {
    if (opts.horizonMonths <= 4) horizon = 'quarter';
    else if (opts.horizonMonths <= 8) horizon = 'half_year';
    else if (opts.horizonMonths <= 20) horizon = 'annual';
    else horizon = 'multi_year';
  } else {
    horizon = 'annual';
  }

  switch (horizon) {
    case 'micro': {
      const spanDays = Math.max(7, Math.min(45, Math.round(opts.horizonDays ?? 21)));
      return { horizon, granularity: 'micro_days', spanMonths: 1, spanDays };
    }
    case 'quarter': {
      const spanMonths = Math.max(2, Math.min(4, Math.round(opts.horizonMonths ?? 3)));
      return { horizon, granularity: 'pd_tactical', spanMonths, spanDays: spanMonths * 30 };
    }
    case 'half_year': {
      const spanMonths = Math.max(5, Math.min(8, Math.round(opts.horizonMonths ?? 6)));
      return { horizon, granularity: 'pd_tactical', spanMonths, spanDays: spanMonths * 30 };
    }
    case 'multi_year': {
      const spanMonths = Math.max(24, Math.min(84, Math.round(opts.horizonMonths ?? 48)));
      return { horizon, granularity: 'ad_macro', spanMonths, spanDays: spanMonths * 30 };
    }
    case 'annual':
    default: {
      const spanMonths = Math.max(9, Math.min(20, Math.round(opts.horizonMonths ?? 18)));
      return { horizon: 'annual', granularity: 'pd_quarterly', spanMonths, spanDays: spanMonths * 30 };
    }
  }
}

/**
 * Deterministic 5-Tier Adaptive Horizon Forward Timeline Engine:
 * - micro (7–45 days): weekly/multi-day arcs + exact degree hits + Monthly Tajaka + Muhurta digest
 * - quarter (2–4m) / half_year (5–8m): strictly clamped Level-3 PD tactical milestones
 * - annual (9–20m or targetYear): 4-quarter (Q1..Q4) PD+AD+Varshaphala roadmap
 * - multi_year (24–84m): Level-2 Antardasha/Mahadasha macro chapters + Year-by-Year Varshaphala strip
 * Runs deterministically with zero extra LLM calls.
 */
export async function buildForwardTimeline(
  ws: ChartWorkspace,
  engineSession: EngineSession,
  domainSkillId: string,
  opts: {
    targetYear?: number;
    referenceDateIso?: string;
    horizon?: TimelineHorizon;
    horizonMonths?: number;
    horizonDays?: number;
    natalPromiseScore?: number;
    careerBasis?: CareerSignal[];
    timeframe?: { from: string; to: string };
  } = {},
): Promise<ForwardTimelineReport> {
  const contract = SKILL_DOMAIN_CONTRACTS[domainSkillId] ?? SKILL_DOMAIN_CONTRACTS.personality_strengths!;
  const natal = engineSession.natal;
  const lagnaIdx = natal.lagna?.signIndex ?? 0;
  const refIso = (opts.referenceDateIso ?? new Date().toISOString()).slice(0, 10);
  const spec = resolveHorizonSpec(opts);

  let fromIso = refIso;
  let toIso =
    spec.horizon === 'micro'
      ? addDaysIso(refIso, spec.spanDays)
      : addMonthsIso(refIso, spec.spanMonths);

  if (opts.timeframe) {
    fromIso = opts.timeframe.from;
    toIso = opts.timeframe.to;
  } else if (opts.targetYear && spec.horizon !== 'micro') {
    const yrStart = `${opts.targetYear}-01-01`;
    const yrEnd = `${opts.targetYear}-12-31`;
    if (spec.horizon === 'multi_year') {
      fromIso = yrStart;
      toIso = addDaysIso(addMonthsIso(fromIso, spec.spanMonths), -1);
    } else if (spec.horizon === 'annual') {
      fromIso = yrStart;
      toIso = yrEnd;
    }
  }

  const targetHouseSet = new Set<number>(contract.primaryHouses);
  const targetAndLordHouses = new Set<number>(contract.primaryHouses);
  for (const h of contract.primaryHouses) {
    const l = SIGN_LORDS[(lagnaIdx + h - 1) % 12]!;
    targetAndLordHouses.add(natal.grahas[l].houses.houseFromLagna);
  }

  const kpChart = engineSession.getKpChart();
  const planetHouses = (p: PlanetId): number[] => resolveEffectivePlanetHouses(natal, p, kpChart).primaryHouses;
  const planetStarHouses = (p: PlanetId): number[] => resolveEffectivePlanetHouses(natal, p, kpChart).secondaryNakshatraHouses;

  const roles = summarizeFunctionalRoles(getFunctionalRolesForLagna(lagnaIdx, engineSession.isWaxingMoon));
  const vim = engineSession.getVimshottari();
  const yoginiPeriods = engineSession.getYogini().periods;
  const charaPeriods = engineSession.getChara().periods;
  const rasiPeriods =
    contract.rasiDasha === 'sudasa'
      ? computeSudasa(natal, engineSession.getSpecialLagnas()).periods
      : contract.rasiDasha === 'drigdasa'
      ? computeDrigdasa(natal).periods
      : contract.rasiDasha === 'shoola'
      ? computeLongevityAndShoola(natal, engineSession.getArudhaPadas(), engineSession.getKarakas()).shoolaDasa.periods
      : computeNarayanaDasa(natal, contract.targetVarga).periods;
  const vLagnaIdx =
    contract.targetVarga === 'D1'
      ? lagnaIdx
      : calculateVargaSign(natal.lagna?.lon ?? 0, contract.targetVarga);

  // Hydrate pure-JS ephemeris once (<1ms) and compute exact Jupiter/Saturn sign ingresses + exact degree hits in [fromIso, toIso]
  let ingresses: SlowTransitIngress[] = [];
  let precisionHits: PrecisionDegreeHitEvent[] = [];
  try {
    ingresses = await engineSession.getSlowTransitIngresses(fromIso, toIso);
  } catch {
    ingresses = [];
  }
  try {
    const precRep = await engineSession.getPrecisionTransitEvents(fromIso, toIso);
    precisionHits = precRep.exactHits.filter((hit) => hit.exactDateIso >= fromIso && hit.exactDateIso <= toIso);
  } catch {
    precisionHits = [];
  }

  // Locate current MD/AD + past calibration anchor (recent AD transition date for K.N. Rao Intensive Verification)
  let currentAnchor = `Reference date ${refIso}`;
  let pastCalibrationAnchor: string | null = null;
  for (const m of vim.periods) {
    const mStart = m.startDateIso.slice(0, 10);
    const mEnd = m.endDateIso.slice(0, 10);
    if (mStart <= refIso && mEnd > refIso) {
      const mdLord = m.lord.toLowerCase() as PlanetId;
      const tripod = evaluateRathTripodAndDrekkana(natal, mdLord);
      const activeAdIdx = (m.subPeriods ?? []).findIndex(
        (a) => a.startDateIso.slice(0, 10) <= refIso && a.endDateIso.slice(0, 10) > refIso,
      );
      const activeAd = activeAdIdx >= 0 ? m.subPeriods![activeAdIdx]! : null;
      const adStart = activeAd ? activeAd.startDateIso.slice(0, 10) : mStart;
      const adEnd = activeAd ? activeAd.endDateIso.slice(0, 10) : mEnd;
      const activePd = activeAd?.subPeriods?.find(
        (p) => p.startDateIso.slice(0, 10) <= refIso && p.endDateIso.slice(0, 10) > refIso,
      );
      currentAnchor = `Active ${mdLord}${activeAd ? `-${activeAd.lord}` : ''}${activePd ? `-${activePd.lord}` : ''} (MD peak ${tripod.mdDrekkanaTiming}; AD ${adStart}..${addDaysIso(adEnd, -1)}${
        activePd ? `; PD through ${addDaysIso(activePd.endDateIso, -1)}` : ''
      })`;

      // Pick the most meaningful past AD transition within the last 4 years for blind user verification
      const calAd =
        activeAd && adStart < refIso && Date.parse(refIso) - Date.parse(adStart) >= 25 * 86400 * 1000
          ? activeAd
          : activeAdIdx > 0
          ? m.subPeriods![activeAdIdx - 1]!
          : activeAd;
      if (calAd) {
        const calLord = calAd.lord.toLowerCase() as PlanetId;
        const calHouses = planetHouses(calLord);
        const mdHouse = natal.grahas[mdLord].houses.houseFromLagna;
        const calHouse = natal.grahas[calLord].houses.houseFromLagna;
        const axis = analyzeDashaAngularRelation(mdHouse, calHouse);
        pastCalibrationAnchor = `Past AD shift on ${calAd.startDateIso.slice(0, 10)} into ${mdLord}-${calLord} (activates H[${calHouses.join(',')}], MD-AD ${axis.axisLabel} ${axis.category})`;
      }
      break;
    }
  }

  // Helper to locate exact active MD/AD/PD at any given dateIso
  const findDashaAtDate = (
    dateIso: string,
  ): { mahaLord: PlanetId; antarLord: PlanetId; pratyantarLord?: PlanetId } | null => {
    for (const m of vim.periods) {
      if (m.startDateIso.slice(0, 10) <= dateIso && m.endDateIso.slice(0, 10) > dateIso) {
        const mdLord = m.lord.toLowerCase() as PlanetId;
        const activeAd = (m.subPeriods ?? []).find(
          (a) => a.startDateIso.slice(0, 10) <= dateIso && a.endDateIso.slice(0, 10) > dateIso,
        );
        const adLord = (activeAd?.lord.toLowerCase() as PlanetId | undefined) ?? mdLord;
        const activePd = activeAd?.subPeriods?.find(
          (p) => p.startDateIso.slice(0, 10) <= dateIso && p.endDateIso.slice(0, 10) > dateIso,
        );
        const pdLord = activePd ? (activePd.lord.toLowerCase() as PlanetId) : undefined;
        return { mahaLord: mdLord, antarLord: adLord, pratyantarLord: pdLord };
      }
    }
    return null;
  };

  // Collect horizon-adapted chronological slices overlapping [fromIso, toIso]
  interface RawSlice {
    id: string;
    startUtc: string;
    endUtc: string;
    mahaLord: PlanetId;
    antarLord: PlanetId;
    pratyantarLord?: PlanetId;
    level: number;
    isCurrent: boolean;
    isAdTransition: boolean;
    isMdTransition: boolean;
    hasIngress: SlowTransitIngress | null;
  }

  const slices: RawSlice[] = [];

  if (spec.granularity === 'micro_days') {
    // Single-day questions get one slice. Never extend into another day to fill a bucket.
    const startMs = Date.parse(`${fromIso}T12:00:00Z`);
    const endMs = Date.parse(`${toIso}T12:00:00Z`);
    const totalDays = Math.round((endMs - startMs) / 86400000) + 1;
    const bucketCount = Math.min(totalDays, totalDays <= 15 ? 3 : 4);
    let prevAdKey = '';
    for (let i = 0; i < bucketCount; i++) {
      const wStartOffset = Math.floor((i * totalDays) / bucketCount);
      const wEndOffset = Math.floor(((i + 1) * totalDays) / bucketCount) - 1;
      const wStart = addDaysIso(fromIso, wStartOffset);
      const wEnd = i === bucketCount - 1 ? toIso : addDaysIso(fromIso, wEndOffset);
      const mid = midpointIso(wStart, wEnd);
      const active = findDashaAtDate(mid);
      if (!active) continue;
      const adKey = `${active.mahaLord}-${active.antarLord}`;
      const isAdTransition = prevAdKey !== '' && prevAdKey !== adKey;
      prevAdKey = adKey;
      const ing = ingresses.find((ig) => ig.dateIso >= wStart && ig.dateIso <= wEnd) ?? null;
      slices.push({
        id: `timeline.${domainSkillId}.micro.${wStart}`,
        startUtc: wStart,
        endUtc: wEnd,
        mahaLord: active.mahaLord,
        antarLord: active.antarLord,
        pratyantarLord: active.pratyantarLord,
        level: 4,
        isCurrent: wStart <= refIso && wEnd >= refIso,
        isAdTransition,
        isMdTransition: false,
        hasIngress: ing,
      });
    }
  } else if (spec.granularity === 'ad_macro') {
    // Multi-year macro zoom: slice strictly by Level-2 Antardasha / Mahadasha chapters (skipping noisy Level-3 PDs)
    let prevMdLord = '';
    let prevAdKey = '';
    for (const m of vim.periods) {
      if (m.endDateIso.slice(0, 10) < fromIso || m.startDateIso.slice(0, 10) > toIso) continue;
      const mdLord = m.lord.toLowerCase() as PlanetId;
      for (const a of m.subPeriods ?? []) {
        const aStart = a.startDateIso.slice(0, 10);
        const aEnd = addDaysIso(a.endDateIso, -1);
        if (aEnd < fromIso || aStart > toIso) continue;
        const clampedStart = aStart < fromIso ? fromIso : aStart;
        const clampedEnd = aEnd > toIso ? toIso : aEnd;
        const adLord = a.lord.toLowerCase() as PlanetId;
        const adKey = `${mdLord}-${adLord}-${aStart}`;
        const isMdTransition = prevMdLord !== '' && prevMdLord !== mdLord;
        const isAdTransition = prevAdKey !== '' && prevAdKey !== adKey;
        prevMdLord = mdLord;
        prevAdKey = adKey;
        const ing = ingresses.find((ig) => ig.dateIso >= clampedStart && ig.dateIso <= clampedEnd) ?? null;
        slices.push({
          id: `timeline.${domainSkillId}.ad.${clampedStart}`,
          startUtc: clampedStart,
          endUtc: clampedEnd,
          mahaLord: mdLord,
          antarLord: adLord,
          level: 2,
          isCurrent: clampedStart <= refIso && clampedEnd >= refIso,
          isAdTransition,
          isMdTransition,
          hasIngress: ing,
        });
      }
    }
  } else {
    // 'pd_tactical' (quarter/half_year) or 'pd_quarterly' (annual): Level-3 PD (or Level-2 fallback)
    let prevMdLord = '';
    let prevAdKey = '';
    for (const m of vim.periods) {
      if (m.endDateIso.slice(0, 10) < fromIso || m.startDateIso.slice(0, 10) > toIso) continue;
      const mdLord = m.lord.toLowerCase() as PlanetId;
      for (const a of m.subPeriods ?? []) {
        const aStart = a.startDateIso.slice(0, 10);
        const aEnd = addDaysIso(a.endDateIso, -1);
        if (aEnd < fromIso || aStart > toIso) continue;
        const adLord = a.lord.toLowerCase() as PlanetId;
        const adKey = `${mdLord}-${adLord}-${aStart}`;

        if (a.subPeriods && a.subPeriods.length > 0) {
          for (const pr of a.subPeriods) {
            const pStart = pr.startDateIso.slice(0, 10);
            const pEnd = addDaysIso(pr.endDateIso, -1);
            if (pEnd < fromIso || pStart > toIso) continue;
            const sStart = pStart < fromIso ? fromIso : pStart;
            const sEnd = pEnd > toIso ? toIso : pEnd;
            const pdLord = pr.lord.toLowerCase() as PlanetId;
            const isMdTransition = prevMdLord !== '' && prevMdLord !== mdLord;
            const isAdTransition = prevAdKey !== '' && prevAdKey !== adKey;
            prevMdLord = mdLord;
            prevAdKey = adKey;
            const ing = ingresses.find((i) => i.dateIso >= sStart && i.dateIso <= sEnd) ?? null;
            slices.push({
              id: `timeline.${domainSkillId}.${sStart}`,
              startUtc: sStart,
              endUtc: sEnd,
              mahaLord: mdLord,
              antarLord: adLord,
              pratyantarLord: pdLord,
              level: 3,
              isCurrent: sStart <= refIso && sEnd >= refIso,
              isAdTransition,
              isMdTransition,
              hasIngress: ing,
            });
          }
        } else {
          const sStart = aStart < fromIso ? fromIso : aStart;
          const sEnd = aEnd > toIso ? toIso : aEnd;
          const isMdTransition = prevMdLord !== '' && prevMdLord !== mdLord;
          const isAdTransition = prevAdKey !== '' && prevAdKey !== adKey;
          prevMdLord = mdLord;
          prevAdKey = adKey;
          const ing = ingresses.find((i) => i.dateIso >= sStart && i.dateIso <= sEnd) ?? null;
          slices.push({
            id: `timeline.${domainSkillId}.${sStart}`,
            startUtc: sStart,
            endUtc: sEnd,
            mahaLord: mdLord,
            antarLord: adLord,
            level: 2,
            isCurrent: sStart <= refIso && sEnd >= refIso,
            isAdTransition,
            isMdTransition,
            hasIngress: ing,
          });
        }
      }
    }

    // If a quarter/half_year span falls inside 1–2 long PDs, subdivide into 3–4 sharp tactical arcs inside [fromIso, toIso]
    if (spec.granularity === 'pd_tactical' && slices.length > 0 && slices.length < 3) {
      const startMs = Date.parse(`${fromIso}T12:00:00Z`);
      const endMs = Date.parse(`${toIso}T12:00:00Z`);
      const totalDays = Math.max(30, Math.round((endMs - startMs) / 86400000));
      const subCount = spec.horizon === 'quarter' ? 3 : 4;
      const subdivided: RawSlice[] = [];
      let prevSubAdKey = '';
      for (let i = 0; i < subCount; i++) {
        const wStartOffset = Math.floor((i * totalDays) / subCount);
        const wEndOffset = i === subCount - 1 ? totalDays : Math.max(wStartOffset + 1, Math.floor(((i + 1) * totalDays) / subCount) - 1);
        const wStart = addDaysIso(fromIso, wStartOffset);
        const wEnd = i === subCount - 1 ? toIso : addDaysIso(fromIso, wEndOffset);
        const mid = midpointIso(wStart, wEnd);
        const active = findDashaAtDate(mid);
        if (!active) continue;
        const adKey = `${active.mahaLord}-${active.antarLord}`;
        const isAdTransition = prevSubAdKey !== '' && prevSubAdKey !== adKey;
        prevSubAdKey = adKey;
        const ing = ingresses.find((ig) => ig.dateIso >= wStart && ig.dateIso <= wEnd) ?? null;
        subdivided.push({
          id: `timeline.${domainSkillId}.tac.${wStart}`,
          startUtc: wStart,
          endUtc: wEnd,
          mahaLord: active.mahaLord,
          antarLord: active.antarLord,
          pratyantarLord: active.pratyantarLord,
          level: 3,
          isCurrent: wStart <= refIso && wEnd >= refIso,
          isAdTransition,
          isMdTransition: false,
          hasIngress: ing,
        });
      }
      if (subdivided.length >= 3) {
        slices.splice(0, slices.length, ...subdivided);
      }
    }
  }

  // Score every chronological slice using TRUE future midpoint Jupiter & Saturn transits + Multi-Dasha
  const promiseCeilingApplied = (opts.natalPromiseScore ?? 55) < 40;
  const scoredPhases: Array<
    ForwardTimelinePhase & {
      isCurrent: boolean;
      isAdTransition: boolean;
      isMdTransition: boolean;
      hasIngress: boolean;
      hasExactHit: boolean;
      level: number;
      primaryLord: PlanetId;
    }
  > = [];

  for (const s of slices) {
    const mid = midpointIso(s.startUtc, s.endUtc);
    const mdHouses = planetHouses(s.mahaLord);
    const adHouses = planetHouses(s.antarLord);
    const pdHouses = s.pratyantarLord ? planetHouses(s.pratyantarLord) : [];
    const mdStarHits = planetStarHouses(s.mahaLord).filter((h) => targetHouseSet.has(h));
    const adStarHits = planetStarHouses(s.antarLord).filter((h) => targetHouseSet.has(h));
    const pdStarHits = s.pratyantarLord ? planetStarHouses(s.pratyantarLord).filter((h) => targetHouseSet.has(h)) : [];

    const mdHits = mdHouses.filter((h) => targetHouseSet.has(h));
    const adHits = adHouses.filter((h) => targetHouseSet.has(h));
    const pdHits = pdHouses.filter((h) => targetHouseSet.has(h));
    const activatedHouses = Array.from(
      new Set([...mdHits, ...adHits, ...pdHits, ...mdStarHits, ...adStarHits, ...pdStarHits]),
    );

    const mdHouse = natal.grahas[s.mahaLord].houses.houseFromLagna;
    const adHouse = natal.grahas[s.antarLord].houses.houseFromLagna;
    const axis = analyzeDashaAngularRelation(mdHouse, adHouse);
    const quirks = analyzeKnRaoDashaQuirks(natal, s.mahaLord, s.antarLord);

    // Real future slow-mover transit evaluation at slice midpoint!
    const snap = engineSession.getSlowTransitAtDateSync(mid);
    const { jupHits, satHits, savGateBlocked, doubleTransitActive } = evaluateDoubleTransit(targetAndLordHouses, snap);
    const jupBav = snap?.jupiter.bav ?? 4;
    const satBav = snap?.saturn.bav ?? 4;
    const transitNote = snap
      ? `Midpoint ${mid}: Jup ${snap.jupiter.sign}(H${snap.jupiter.houseFromLagna},SAV ${snap.jupiter.sav},BAV ${jupBav}${snap.jupiter.retrograde ? 'R' : ''}) + Sat ${snap.saturn.sign}(H${snap.saturn.houseFromLagna},SAV ${snap.saturn.sav},BAV ${satBav}${snap.saturn.retrograde ? 'R' : ''})`
      : 'Midpoint transits unavailable';
    // A close pass can mark a change in emphasis. Its direction depends on the chart.
    const exactHitInSlice = precisionHits.find((hit) => {
      if (hit.exactDateIso < s.startUtc || hit.exactDateIso > s.endUtc) return false;
      const target = hit.targetPoint as PlanetId;
      return targetHouseSet.has(hit.houseFromLagna) ||
        (PLANET_IDS.includes(target) && planetHouses(target).some((h) => targetHouseSet.has(h)));
    });

    // Cross-system dasha convergence at slice midpoint
    const activeLord = s.pratyantarLord ?? s.antarLord;
    // Periods share boundaries. At a transition, the new lord owns the day.
    const spansMid = (start: string, end: string) => start <= mid && (opts.careerBasis ? end > mid : end >= mid);
    const yogMatch = yoginiPeriods.find((y) => spansMid(y.startDateIso, y.endDateIso) && (y.lord === activeLord || y.lord === s.antarLord));
    const charaMatch = charaPeriods.find(
      (c) => spansMid(c.startDateIso, c.endDateIso) && targetHouseSet.has(houseFromSign(c.signIndex, lagnaIdx)),
    );
    const rasiMatch = rasiPeriods.find(
      (r) => spansMid(r.startIso, r.endIso) && targetHouseSet.has(houseFromSign(r.signIndex, vLagnaIdx)),
    );

    let score = 35;
    if (opts.careerBasis) {
      // Rank each house by its closest link, even if several periods repeat it.
      for (const h of activatedHouses) {
        score += pdHits.includes(h) ? 16 : adHits.includes(h) ? 14 : pdStarHits.includes(h) ? 9
          : adStarHits.includes(h) ? 8 : mdHits.includes(h) ? 6 : 4;
      }
    } else {
      score += adHits.length * 14 + pdHits.length * 16 + mdHits.length * 6;
      score += adStarHits.length * 8 + pdStarHits.length * 9 + mdStarHits.length * 4;
    }
    if (doubleTransitActive) score += 20;
    else if ((jupHits || satHits) && !savGateBlocked) score += 8;
    if (jupBav >= 5 && jupHits) score += 4;
    if (satBav >= 5 && satHits) score += 4;
    if ((jupHits && jupBav <= 2) || (satHits && satBav <= 2)) score -= 5;
    if (savGateBlocked) score -= 12;
    if (axis.harmony === 'harmonious') score += 8;
    if (axis.harmony === 'challenging') score -= 10;
    if (roles.yogakaraka && (s.antarLord === roles.yogakaraka || s.pratyantarLord === roles.yogakaraka)) score += 10;
    if (opts.careerBasis) {
      const stable = !opts.careerBasis.some((r) => r.family === 'division' && r.status === 'unstable');
      score += rasiMatch && stable ? 9 : charaMatch ? 7 : 0;
    } else {
      if (yogMatch) score += 7;
      if (charaMatch) score += 7;
      if (rasiMatch) score += 9;
    }
    if (quirks.d1AndD9Both68) score -= 12;
    score = Math.max(5, Math.min(98, score));
    if (promiseCeilingApplied) {
      score = Math.min(58, score);
    }

    const engines: string[] = [];
    const brakes: string[] = [];
    if (roles.yogakaraka && (s.antarLord === roles.yogakaraka || s.pratyantarLord === roles.yogakaraka)) {
      engines.push(`Yogakaraka ${roles.yogakaraka}`);
    }
    if (activatedHouses.length > 0) engines.push(`H[${activatedHouses.join(',')}] active`);
    if (doubleTransitActive) engines.push('Double Transit OPEN');
    else if (jupHits || satHits) engines.push(`${jupHits ? 'Jupiter' : 'Saturn'} transit aspect`);
    if (exactHitInSlice) {
      engines.push(`Contact ${exactHitInSlice.exactDateIso} ${exactHitInSlice.transitPlanet}->${exactHitInSlice.targetPoint} (${exactHitInSlice.minOrbDeg}°)`);
    }
    if (rasiMatch && !opts.careerBasis?.some((r) => r.family === 'division' && r.status === 'unstable')) engines.push(`${contract.targetVarga} Narayana(${rasiMatch.sign})`);
    if (yogMatch) engines.push(`Yogini(${yogMatch.name})`);

    if (promiseCeilingApplied) brakes.push('Natal promise ceiling (<40)');
    if (savGateBlocked && snap) brakes.push(`low transit SAV (${Math.min(snap.jupiter.sav, snap.saturn.sav)}<25)`);
    if (axis.harmony === 'challenging') brakes.push(`MD-AD ${axis.axisLabel} ${axis.category}`);
    if (quirks.flags.length > 0) brakes.push(quirks.flags[0]!.slice(0, 48));
    if (activatedHouses.length === 0) brakes.push('indirect Dasha link');

    let phaseTag: ForwardTimelinePhase['phaseTag'] =
      snap && score >= 70 && !savGateBlocked && (doubleTransitActive || Boolean(rasiMatch) || adHits.length + pdHits.length >= 2)
        ? 'Peak Window'
        : s.isAdTransition || Boolean(s.hasIngress)
        ? 'Inflection'
        : score >= 52 && axis.harmony !== 'challenging' && !savGateBlocked
        ? 'Build & Leverage'
        : 'Consolidation / Caution';
    if (promiseCeilingApplied && phaseTag === 'Peak Window') {
      phaseTag = 'Build & Leverage';
    }

    const promiseOk = (opts.natalPromiseScore ?? 55) >= 52;
    let conviction: ForwardTimelinePhase['conviction'] =
      promiseOk && doubleTransitActive && (Boolean(rasiMatch) || activatedHouses.length >= 2)
        ? 'High'
        : activatedHouses.length >= 1 || jupHits || satHits
        ? 'Moderate'
        : 'Conditional';
    if (promiseCeilingApplied || !snap) {
      conviction = 'Conditional';
    }

    const dashaLabel = s.pratyantarLord
      ? `${s.mahaLord}-${s.antarLord}-${s.pratyantarLord} PD`
      : `${s.mahaLord}-${s.antarLord} AD`;
    const ingressExtra = s.hasIngress
      ? ` | INGRESS: ${s.hasIngress.planet} -> ${s.hasIngress.toSign} on ${s.hasIngress.dateIso} (H${s.hasIngress.toHouseFromLagna}, SAV ${s.hasIngress.toSav})`
      : '';
    const engineNote = engines.slice(0, 3).join(' + ') || 'Steady baseline';
    const brakeNote = brakes.slice(0, 2).join(' + ') || 'No major friction';

    let assessment: CareerAssessment | undefined;
    if (opts.careerBasis && domainSkillId === CAREER.id) {
      const ids = [s.id];
      const unstable = opts.careerBasis.some((r) => r.family === 'division' && r.status === 'unstable');
      const inPeriod = (periods: { startDateIso: string; endDateIso: string }[]) =>
        periods.some((p) => spansMid(p.startDateIso, p.endDateIso));
      const signals = [
        ...opts.careerBasis,
        signal('vimshottari', 'planetPeriod', 'D1', activatedHouses.length
          ? `${dashaLabel} links to career houses ${activatedHouses.join(', ')}.`
          : `${dashaLabel} has no direct career link.`, ids, activatedHouses.length ? 'active' : 'neutral',
          [...new Set([s.mahaLord, s.antarLord, activeLord])].map((lord) => 'placement.' + lord)),
        signal('yogini', 'planetPeriod', 'D1', yogMatch ? 'Yogini repeats a period lord.' : 'No matching Yogini lord.',
          ids, !inPeriod(yoginiPeriods) ? 'unavailable' : yogMatch && activatedHouses.length ? 'active' : 'neutral'),
        signal('chara', 'signPeriod', 'D1', charaMatch ? 'Chara activates a career house.' : 'No Chara link.',
          ids, !inPeriod(charaPeriods) ? 'unavailable' : charaMatch ? 'active' : 'neutral'),
        signal('narayana', 'signPeriod', 'D10', rasiMatch ? 'D10 Narayana activates a career house.' : 'No D10 period link.',
          ids, unstable ? 'unstable' : !rasiPeriods.some((r) => spansMid(r.startIso, r.endIso))
            ? 'unavailable' : rasiMatch ? 'active' : 'neutral'),
        transitSignal(!!snap, jupHits, satHits, savGateBlocked, ids),
      ];
      const changes = (day: string) => s.startUtc < day && day <= s.endUtc;
      const periodKey = (day: string) => {
        const p = findDashaAtDate(day);
        return [p?.mahaLord, p?.antarLord, p?.pratyantarLord].join('.');
      };
      if (yoginiPeriods.some((p) => changes(p.startDateIso)) || charaPeriods.some((p) => changes(p.startDateIso)) ||
          rasiPeriods.some((p) => changes(p.startIso)) ||
          (s.level === 4 && periodKey(s.startUtc) !== periodKey(s.endUtc))) {
        signals.push(signal('periodChange', 'transition', 'D1',
          'A period changes within this window. Its midpoint cannot describe the entire interval.', ids, 'unstable'));
      }
      if (s.hasIngress) signals.push(signal('ingress', 'transit', 'D1',
        'A sign change falls inside this window. The transit sample describes only its midpoint.', ids, 'unstable'));
      assessment = assessCareer(careerEvidence(mid, 'window', signals, s.id), conviction,
        natal.time.timeCertainty, promiseCeilingApplied);
      conviction = assessment.grade;
      if (conviction === 'Conditional') phaseTag = 'Consolidation / Caution';
      else if (conviction !== 'High' && phaseTag === 'Peak Window') phaseTag = 'Build & Leverage';
    }
    const summary = assessment
      ? `${s.startUtc}..${s.endUtc} [${phaseTag} | ${conviction}] ${assessment.activity}, ${assessment.balance}. Sample ${mid}. ${assessment.limitation} ${dashaLabel}. ${engineNote}. ${brakeNote}.`
      : `${s.startUtc}..${s.endUtc} [${phaseTag} | ${conviction}]: ${dashaLabel}. Engine: ${engineNote}. Brake: ${brakeNote}. ${transitNote}${ingressExtra}.`;
    scoredPhases.push({
      assessment,
      id: s.id,
      startUtc: s.startUtc,
      endUtc: s.endUtc,
      mahaLord: s.mahaLord,
      antarLord: s.antarLord,
      pratyantarLord: s.pratyantarLord,
      dashaLabel,
      phaseTag,
      conviction,
      score,
      activatedHouses,
      doubleTransitActive,
      savGateBlocked,
      transitNote: `${transitNote}${ingressExtra}`,
      engineNote,
      brakeNote,
      summary,
      isCurrent: s.isCurrent,
      isAdTransition: s.isAdTransition,
      isMdTransition: s.isMdTransition,
      hasIngress: Boolean(s.hasIngress),
      hasExactHit: Boolean(exactHitInSlice),
      level: s.level,
      primaryLord: activeLord,
    });
  }

  // Adaptive chronological bucket picker:
  // - multi_year (ad_macro): up to 5 macro chapters spread across the multi-year span, prioritizing MD shifts & ingresses
  // - annual / quarter / half_year / micro: up to 4 chronological milestones across [fromIso, toIso]
  const maxPhases = spec.granularity === 'ad_macro' ? 5 : 4;
  const pickedIdx = new Set<number>();
  if (scoredPhases.length <= maxPhases) {
    for (let i = 0; i < scoredPhases.length; i++) pickedIdx.add(i);
  } else {
    const spanStartMs = Date.parse(`${fromIso}T12:00:00Z`);
    const spanEndMs = Date.parse(`${toIso}T12:00:00Z`);
    const spanMs = Math.max(1, spanEndMs - spanStartMs);
    const isFutureTargetYear = Boolean(opts.targetYear && opts.targetYear > Number(refIso.slice(0, 4)));

    // Partition slices into maxPhases equal chronological buckets across [fromIso, toIso]
    const buckets: number[][] = Array.from({ length: maxPhases }, () => []);
    scoredPhases.forEach((p, idx) => {
      const midMs = Date.parse(`${midpointIso(p.startUtc, p.endUtc)}T12:00:00Z`);
      const ratio = Number.isFinite(midMs) ? Math.max(0, Math.min(0.9999, (midMs - spanStartMs) / spanMs)) : idx / scoredPhases.length;
      const b = Math.min(maxPhases - 1, Math.floor(ratio * maxPhases));
      buckets[b]!.push(idx);
    });

    // Pick the strongest signal in each bucket (preferring active current slice in bucket 0 when not strictly future targetYear)
    for (let b = 0; b < maxPhases; b++) {
      const idxs = buckets[b]!;
      if (idxs.length === 0) continue;
      if (b === 0 && !isFutureTargetYear) {
        const curInBucket = idxs.find((idx) => scoredPhases[idx]!.isCurrent);
        if (curInBucket !== undefined) {
          pickedIdx.add(curInBucket);
          continue;
        }
      }
      let best = idxs[0]!;
      let bestRank = -Infinity;
      for (const idx of idxs) {
        const p = scoredPhases[idx]!;
        const rank =
          (p.assessment?.withholdTiming ? -200 : 0) + p.score +
          (p.isMdTransition ? 16 : 0) +
          (p.hasIngress ? 8 : 0) +
          (p.isAdTransition ? 6 : 0) +
          (p.hasExactHit ? 5 : 0);
        if (rank > bestRank) {
          bestRank = rank;
          best = idx;
        }
      }
      pickedIdx.add(best);
    }

    // If any bucket was empty (e.g., long AD with no PD split), fill remaining slots up to maxPhases by rank
    if (pickedIdx.size < maxPhases) {
      const remaining = scoredPhases
        .map((p, idx) => ({ p, idx }))
        .filter(({ idx }) => !pickedIdx.has(idx))
        .sort((a, b) => (b.p.score + (b.p.isMdTransition ? 16 : 0)) - (a.p.score + (a.p.isMdTransition ? 16 : 0)));
      for (const r of remaining) {
        if (pickedIdx.size >= maxPhases) break;
        pickedIdx.add(r.idx);
      }
    }
  }

  const orderedSelected = Array.from(pickedIdx)
    .sort((a, b) => a - b)
    .map((idx) => scoredPhases[idx]!);

  const phases: ForwardTimelinePhase[] = orderedSelected.map(
    ({
      isCurrent: _c,
      isAdTransition: _a,
      isMdTransition: _m,
      hasIngress: _i,
      hasExactHit: _eh,
      level: _l,
      primaryLord: _pl,
      ...clean
    }) => clean,
  );

  // Horizon-specific deterministic enrichments (zero extra LLM calls):
  // 1. micro_days: Monthly Tajaka (Masaphala) + Reference-Day Muhurta + exact transit degree hits digest
  let microDigest: string | undefined;
  if (spec.granularity === 'micro_days') {
    const parts: string[] = [];
    try {
      const masaphala = await engineSession.getTajakaEntryChart('monthly', fromIso);
      const munthaHitsDomain = targetHouseSet.has(masaphala.munthaHouseInChart);
      parts.push(
        `Masaphala (${masaphala.entryUtc.slice(0, 10)}..${masaphala.endUtc.slice(0, 10)}): Lagna ${masaphala.entryLagnaSign}, Muntha H${masaphala.munthaHouseInChart} (${masaphala.munthaSign}${munthaHitsDomain ? ', hits domain' : ''}), Period Lord ${masaphala.periodLord}`,
      );
    } catch {
      // Ephemeris fallback
    }
    try {
      const dayView = await engineSession.getMuhurta(fromIso);
      const bestFlow = dayView.flowingWindows[0]
        ? `flow ${dayView.flowingWindows[0].startHour}-${dayView.flowingWindows[0].endHour}`
        : 'steady day';
      parts.push(
        `Anchor Day ${fromIso} (${natal.time.tzId}): ${dayView.dayBandLabel} (score ${Math.round(dayView.wakingMeanScore)}), ${dayView.panchang.tithi.name} / ${dayView.panchang.yoga.name} (${dayView.panchang.wara.name}), Rahu Kalam ${dayView.rahuKalam.start}-${dayView.rahuKalam.end}, ${bestFlow}`,
      );
    } catch {
      // Muhurta fallback
    }
    if (precisionHits.length > 0) {
      const hitSummary = precisionHits
        .slice(0, 4)
        .map((h) => `${h.exactDateIso}: ${h.transitPlanet}->${h.targetPoint}(${h.minOrbDeg}°)`)
        .join('; ');
      parts.push(`Exact Hits: ${hitSummary}`);
    }
    if (parts.length > 0) {
      microDigest = parts.join(' | ');
    }
  }

  // 2. ad_macro (multi_year): Compact Year-by-Year Varshaphala strip (up to 5 calendar years, memoized ~1-2ms/yr)
  let yearlyStrip: string[] | undefined;
  if (spec.granularity === 'ad_macro') {
    const startYear = Number(fromIso.slice(0, 4));
    const endYear = Number(toIso.slice(0, 4));
    const years: number[] = [];
    if (Number.isFinite(startYear) && Number.isFinite(endYear)) {
      for (let yr = startYear; yr <= endYear && years.length < 5; yr++) {
        years.push(yr);
      }
    }
    const strip: string[] = [];
    for (const yr of years) {
      try {
        const vp = await engineSession.getVarshaphal(yr);
        const isDwiJanma = vp.varshaLagnaSignIndex === lagnaIdx;
        const munthaDomain = targetHouseSet.has(vp.munthaHouseInVarsha);
        strip.push(
          `${yr}: Varsha Lagna ${vp.varshaLagnaSign}${isDwiJanma ? ' [DWI-JANMA]' : ''}, Muntha H${vp.munthaHouseInVarsha} (${vp.munthaSign}${munthaDomain ? ', domain-active' : ''}), Varsheshwara ${vp.varsheshwara}`,
        );
      } catch {
        // Skip year if ephemeris unavailable
      }
    }
    if (strip.length > 0) {
      yearlyStrip = strip;
    }
  }

  const seededWindows = orderedSelected.filter((p) => !p.assessment?.withholdTiming).map((p) => ({
    id: p.id,
    startUtc: p.startUtc,
    endUtc: p.endUtc,
    lord: p.primaryLord,
    level: p.level,
    score: p.score,
    activatedHouses: p.activatedHouses,
    reason: p.summary,
  }));

  return {
    skillId: domainSkillId,
    horizon: spec.horizon,
    granularity: spec.granularity,
    fromIso,
    toIso,
    currentAnchor,
    pastCalibrationAnchor,
    promiseCeilingApplied,
    phases,
    ingresses,
    yearlyStrip,
    microDigest,
    seededWindows,
  };
}

export type ConvergenceMode = 'natal_only' | 'full';

export async function computeDomainConvergenceMatrix(
  ws: ChartWorkspace,
  engineSession: EngineSession,
  domainSkillId: string,
  opts: {
    targetYear?: number;
    includeAnnual?: boolean;
    referenceDateIso?: string;
    timeframe?: { from: string; to: string };
    mode?: ConvergenceMode;
    careerReasoning?: boolean;
    horizon?: TimelineHorizon;
    horizonMonths?: number;
    horizonDays?: number;
  } = {},
): Promise<DomainConvergenceReport> {
  const mode: ConvergenceMode = opts.mode ?? 'full';
  const contract = SKILL_DOMAIN_CONTRACTS[domainSkillId] ?? SKILL_DOMAIN_CONTRACTS.personality_strengths!;
  const natal = engineSession.natal;
  const lagnaIdx = natal.lagna?.signIndex ?? 0;
  const primaryHouse = contract.primaryHouses[0]!;
  const targetVarga = contract.targetVarga;
  const refIso = (opts.referenceDateIso ?? new Date().toISOString()).slice(0, 10);

  const isWaxingMoon = engineSession.isWaxingMoon;
  const roles = summarizeFunctionalRoles(getFunctionalRolesForLagna(lagnaIdx, isWaxingMoon));
  const d9Chart = engineSession.getVargaChart('D9');
  const remedies = computeRuleSafeRemedies(
    lagnaIdx,
    isWaxingMoon,
    engineSession.getArudhaPadas(),
    engineSession.getKarakas(),
    d9Chart.placements.map((p) => ({ planet: p.planet as PlanetId, signIndex: p.signIndex, sign: p.sign })),
  );
  const forbiddenGemstonePlanets = remedies.excludedGemstonePlanets.map((c) => c.planet);

  const supporting: string[] = [];
  const opposing: string[] = [];
  const mustDisclose: MustDiscloseItem[] = [];

  // --- Layer 1: Natal Promise (D1 + Target Varga + SAV + Argala + Cancellations) ---
  const hSignIdx = (lagnaIdx + primaryHouse - 1) % 12;
  const hLord = SIGN_LORDS[hSignIdx]!;
  const hLordG = natal.grahas[hLord];
  const hLordHouseD1 = hLordG.houses.houseFromLagna;
  const hLordRole = roles.byPlanet[hLord]?.role ?? 'functional_neutral';

  const career = opts.careerReasoning !== false && domainSkillId === CAREER.id && natal.lagna && natal.time.timeCertainty !== 'unknown';
  const cancelled = career && engineSession.getYogas().find((y) => y.id === 'neecha_bhanga' &&
    y.presence && y.cancelledDebilitations?.includes(hLord));
  let promiseScore = 50;
  if (hLordRole === 'yogakaraka' || hLordRole === 'functional_benefic') {
    promiseScore += 14;
    supporting.push(`D1 H${primaryHouse} lord ${hLord} is ${hLordRole} in H${hLordHouseD1} (${hLordG.sign})`);
  } else if (hLordRole === 'functional_malefic') {
    promiseScore -= 6;
    opposing.push(`D1 H${primaryHouse} lord ${hLord} carries functional_malefic edge (placed in H${hLordHouseD1})`);
  }

  if (EXALT_SIGN[hLord] === hLordG.signIndex || SIGN_LORDS[hLordG.signIndex] === hLord) {
    promiseScore += 14;
    supporting.push(`${hLord} has strong D1 dignity (${EXALT_SIGN[hLord] === hLordG.signIndex ? 'exalted' : 'own sign'} in ${hLordG.sign})`);
  } else if (!cancelled && DEBIL_SIGN[hLord] === hLordG.signIndex) {
    promiseScore -= 14;
    opposing.push(`${hLord} is debilitated in D1 (${hLordG.sign})`);
  }

  if ([6, 8, 12].includes(hLordHouseD1) && ![6, 8, 12].includes(primaryHouse)) {
    promiseScore -= 10;
    opposing.push(`D1 H${primaryHouse} lord ${hLord} sits in dusthana H${hLordHouseD1}`);
  } else if ([1, 4, 5, 7, 9, 10, 11].includes(hLordHouseD1)) {
    promiseScore += 8;
  }

  const av = engineSession.getAshtakvarga();
  const d1Sav = av.sarva[hSignIdx] ?? 28;
  if (d1Sav >= 30) {
    promiseScore += 10;
    supporting.push(`D1 H${primaryHouse} SAV is strong (${d1Sav} bindus)`);
  } else if (d1Sav < 25) {
    promiseScore -= 10;
    opposing.push(`D1 H${primaryHouse} SAV is thin (${d1Sav} bindus < 25)`);
  }

  // Argala net intervention on primary house
  const argala = computeArgalaForSign(ws, hSignIdx, `House ${primaryHouse}`);
  const unobstructedSubha = argala.interventions.filter((i) => !i.isObstructed && i.nature === 'subha');
  const unobstructedPaapa = argala.interventions.filter((i) => !i.isObstructed && i.nature === 'paapa');
  if (unobstructedSubha.length > unobstructedPaapa.length) {
    promiseScore += 8;
    supporting.push(
      `Argala on H${primaryHouse}: ${unobstructedSubha.length} unobstructed Subha intervention(s) (${unobstructedSubha.map((i) => i.planets.join('+')).join(', ')})`,
    );
  } else if (unobstructedPaapa.length > unobstructedSubha.length) {
    promiseScore -= 6;
    opposing.push(
      `Argala friction on H${primaryHouse}: ${unobstructedPaapa.length} unobstructed Paapa intervention(s) (${unobstructedPaapa.map((i) => i.planets.join('+')).join(', ')})`,
    );
  }

  // Cusp sensitivity check on target Varga
  let cuspFlagged = false;
  if (natal.lagna && natal.time?.birthLocal) {
    const cuspReport = assessVargaCuspSensitivity(natal);
    const hit = cuspReport.borderlineVargas.find((v) => v.varga === targetVarga);
    if (hit) {
      cuspFlagged = true;
      mustDisclose.push({
        code: 'birthtime_cusp_warning',
        severity: 'important',
        keywords: ['birth time', 'cusp', 'boundary', 'minute', 'sensitive', 'verify', 'approximate'],
        summary: `Birthtime Sensitivity: ${targetVarga} Lagna sits within ${hit.distanceToCuspDeg}° (~${hit.approxMinutesToFlip} min) of a sign boundary — divisional precision depends on exact birth time.`,
      });
    }
  }

  // Keep sign information when a small time shift could change divisional houses.
  // Target Varga check (D10, D9, D4, D7, D24, D6, D8, etc.)
  let vargaWeak = false;
  let vargaStrong = false;
  if (targetVarga !== 'D1' && !(career && cuspFlagged)) {
    const vChart = engineSession.getVargaChart(targetVarga);
    const vLordPos = vChart.placements.find((p) => p.planet === hLord);
    if (vLordPos) {
      const vLordDebil = DEBIL_SIGN[hLord] === vLordPos.signIndex;
      const vLordOwnOrExalt = EXALT_SIGN[hLord] === vLordPos.signIndex || SIGN_LORDS[vLordPos.signIndex] === hLord;
      if (vLordOwnOrExalt || vLordPos.vargottama) {
        promiseScore += 12;
        vargaStrong = true;
        supporting.push(`${targetVarga} confirms: ${hLord} in ${vLordPos.sign} H${vLordPos.house}${vLordPos.vargottama ? ' (Vargottama)' : ' (strong dignity)'}`);
      } else if (vLordDebil || [6, 8, 12].includes(vLordPos.house)) {
        promiseScore -= 12;
        vargaWeak = true;
        opposing.push(`${targetVarga} strain: D1 H${primaryHouse} lord ${hLord} falls in ${vLordPos.sign} H${vLordPos.house}${vLordDebil ? ' (debilitated)' : ''}`);
      }
    }
    if (['D9', 'D10', 'D24', 'D7', 'D4'].includes(targetVarga)) {
      const divAv = computeDivisionalAshtakvarga(vChart);
      const divH = divAv.houseSav.find((x) => x.house === primaryHouse);
      if (divH && divH.bindus >= 30) {
        promiseScore += 6;
        supporting.push(`${targetVarga} H${primaryHouse} Divisional SAV=${divH.bindus}`);
      } else if (divH && divH.bindus < 25) {
        promiseScore -= 6;
        opposing.push(`${targetVarga} H${primaryHouse} Divisional SAV is low (${divH.bindus})`);
      }
    }

    // D1 vs Target Varga divergence check
    if (d1Sav >= 28 && !opposing.some((o) => o.includes('debilitated in D1')) && vargaWeak) {
      mustDisclose.push({
        code: 'd1_varga_divergence',
        severity: 'important',
        keywords: [targetVarga.toLowerCase(), 'friction', 'effort', 'strain', 'challenge', 'nuance', 'mixed', 'careful'],
        summary: `D1 vs ${targetVarga} Divergence: D1 H${primaryHouse} shows solid foundation (SAV ${d1Sav}), but ${hLord} faces dusthana/weakness in ${targetVarga} — external structure exceeds day-to-day ease.`,
      });
    } else if (d1Sav < 25 && vargaStrong) {
      mustDisclose.push({
        code: 'varga_rescue',
        severity: 'important',
        keywords: [targetVarga.toLowerCase(), 'improv', 'matur', 'strengthen', 'support', 'over time'],
        summary: `${targetVarga} Rescue: D1 H${primaryHouse} looks modest (SAV ${d1Sav}), but ${targetVarga} strengthens ${hLord}, indicating delayed or maturing fulfillment.`,
      });
    }
  }

  // Domain-specific classical cancellations & shields
  if (domainSkillId === 'marriage_relationships') {
    const yd = engineSession.getYogas();
    const manglik = yd.find((y) => y.name.toLowerCase().includes('manglik') || y.name.toLowerCase().includes('kuja'));
    if (manglik) {
      const hasCancel = /cancel|bhanga|mitigat|nullif/i.test(manglik.description);
      if (hasCancel) {
        mustDisclose.push({
          code: 'bhanga_cancellation',
          severity: 'critical',
          keywords: ['cancel', 'bhanga', 'mitigat', 'soften', 'reduc', 'balanc'],
          summary: `Classical Cancellation: ${manglik.name} is detected WITH mitigating/Bhanga conditions — do NOT present Manglik fearfully without explaining its cancellation.`,
        });
      }
    }
  }

  if (domainSkillId === 'longevity_vulnerability') {
    const lon = computeLongevityAndShoola(natal, engineSession.getArudhaPadas(), engineSession.getKarakas());
    const shielded = lon.vulnerabilityWindows.filter((w) => w.protectedBy.length > 0);
    if (shielded.length > 0) {
      mustDisclose.push({
        code: 'shoola_protective_shield',
        severity: 'critical',
        keywords: ['protect', 'shield', 'jupiter', 'atmakaraka', 'mitigat', 'buffer'],
        summary: `Protective Shields Active: ${shielded.length} Shoola window(s) carry Atmakaraka/Jupiter protection (${shielded[0]!.protectedBy.join(', ')}).`,
      });
    }
  }

  // K.N. Rao Checklists I-III crossover check
  const knCheck = runKnRaoChecklists(natal);
  if (knCheck.d1DebilD9Strong.length > 0) {
    supporting.push(`K.N. Rao D1-Debil -> D9-Strong reversal: ${knCheck.d1DebilD9Strong.join(', ')}`);
  }
  if (knCheck.d1ExaltD9Debil.length > 0) {
    opposing.push(`K.N. Rao D1-Exalt -> D9-Debil drop: ${knCheck.d1ExaltD9Debil.join(', ')}`);
    if (knCheck.d1ExaltD9Debil.includes(hLord)) {
      mustDisclose.push({
        code: 'd1_exalt_d9_debil_drop',
        severity: 'important',
        keywords: ['navamsha', 'd9', 'debilit', 'weak', 'early promise', 'sustain', 'drop'],
        summary: `K.N. Rao D1/D9 Reversal: H${primaryHouse} lord ${hLord} is exalted in D1 but debilitated in D9 — strong initial start requires sustained backing.`,
      });
    }
  }


  // --- Layer 1b: KP CSL Promise + BNN Karaka Chain + Micro-Conditions / Ishta-Kashta ---
  const kpChart = engineSession.getKpChart();
  const kpDom = SKILL_TO_KP_DOMAIN[domainSkillId];
  const kpEval = kpDom ? evaluateKpDomainPromise(kpChart, kpDom) : undefined;
  if (kpEval) {
    if (kpEval.promiseLevel === 'strong') {
      promiseScore += 12;
      supporting.push(`KP ${kpEval.primaryCusp}th CSL ${kpEval.csl} (Star ${kpEval.cslStarLord}) confirms H[${kpEval.positiveHits.join(',')}]`);
    } else if (kpEval.promiseLevel === 'moderate') {
      promiseScore += 5;
      supporting.push(`KP ${kpEval.primaryCusp}th CSL ${kpEval.csl} gives moderate support H[${kpEval.positiveHits.join(',')}]`);
    } else if (kpEval.promiseLevel === 'denied') {
      promiseScore -= 16;
      opposing.push(`KP ${kpEval.primaryCusp}th CSL ${kpEval.csl} points to negating H[${kpEval.negativeHits.join(',')}]`);
      if (promiseScore > 55) {
        mustDisclose.push({
          code: 'kp_csl_negation',
          severity: 'important',
          keywords: ['sub-lord', 'csl', 'delay', 'condition', 'hurdle', 'kp'],
          summary: `KP Cuspal Nuance: ${kpEval.summary}`,
        });
      }
    } else {
      opposing.push(`KP ${kpEval.primaryCusp}th CSL ${kpEval.csl} mixes H[${kpEval.positiveHits.join(',')}] with H[${kpEval.negativeHits.join(',')}]`);
    }
  }

  const bnn = engineSession.getBnnAnalysis();
  const bnnKarakaKey = SKILL_TO_BNN_KARAKA[domainSkillId];
  const bnnChain = bnnKarakaKey ? bnn.karakaChains[bnnKarakaKey] : undefined;
  if (bnnChain) {
    const beneficNames = new Set(['jupiter', 'venus', 'mercury']);
    const hasBeneficAhead = [...bnnChain.sameSign, ...bnnChain.trineFlowAhead].some((l) =>
      beneficNames.has(l.planet),
    );
    const hasHardAhead = [...bnnChain.sameSign, ...bnnChain.trineFlowAhead].some(
      (l) => l.planet === 'rahu' || l.planet === 'ketu',
    );
    if (hasBeneficAhead) {
      promiseScore += 6;
      supporting.push(`BNN ${bnnChain.karaka} trinal flow receives benefic support`);
    }
    if (hasHardAhead) {
      promiseScore -= 5;
      opposing.push(`BNN ${bnnChain.karaka} trine connects with Rahu/Ketu (karmic twists)`);
    }
  }

  const micro = engineSession.getMicroConditions();
  const warLost = micro.planetaryWars.find((w) => w.loser === hLord);
  if (warLost) {
    promiseScore -= 10;
    opposing.push(`Graha Yuddha loss: H${primaryHouse} lord ${hLord} defeated by ${warLost.winner} (${warLost.separationDeg}°)`);
  }
  const mbHit = micro.mrityuBhagaHits.find((m) => m.body === hLord);
  if (mbHit) {
    promiseScore -= 8;
    opposing.push(`Mrityu Bhaga: H${primaryHouse} lord ${hLord} at ${mbHit.degInSign}° ${mbHit.sign} requires care`);
  }
  if (micro.yogiAvayogi.yogiPlanet === hLord || micro.yogiAvayogi.duplicateYogi === hLord) {
    promiseScore += 8;
    supporting.push(`H${primaryHouse} lord ${hLord} acts as Natal Yogi/Sahayogi`);
  }
  const sbLord = engineSession.getShadbala().planets[hLord];
  if (sbLord?.ishtaPhala !== undefined && sbLord.kashtaPhala !== undefined) {
    if (sbLord.ishtaPhala > sbLord.kashtaPhala + 12) {
      promiseScore += 6;
      supporting.push(`${hLord} Ishta Phala (${sbLord.ishtaPhala.toFixed(0)}) exceeds Kashta (${sbLord.kashtaPhala.toFixed(0)})`);
    } else if (sbLord.kashtaPhala > sbLord.ishtaPhala + 15) {
      promiseScore -= 6;
      opposing.push(`${hLord} Kashta Phala (${sbLord.kashtaPhala.toFixed(0)}) outweighs Ishta (${sbLord.ishtaPhala.toFixed(0)})`);
    }
  }

  promiseScore = Math.max(5, Math.min(98, promiseScore));
  const promiseVerdict: DomainConvergenceReport['natalPromise']['verdict'] =
    promiseScore >= 72 ? 'Strong' : promiseScore >= 52 ? 'Moderate' : promiseScore >= 36 ? 'Conditional' : 'Weak';

  // --- 3-Plane Reality vs Perception Check (Lagna vs AL/KeyArudha vs Moon) ---
  const arudhaReport = computeVargaArudhaReport(natal, targetVarga === 'D10' ? 'D10' : 'D1', false);
  const alSign = arudhaReport.alAnalysis.alSign;
  const keyArudhaItem = arudhaReport.bhavaArudhas.find((a) => a.code === contract.keyArudha);
  const moonSignIdx = natal.grahas.moon.signIndex;
  const moonTargetSign = SIGN_IDS[(moonSignIdx + primaryHouse - 1) % 12]!;
  const threePlaneSummary = `Lagna H${primaryHouse} (${SIGN_IDS[hSignIdx]}, lord ${hLord}) [objective] vs ${contract.keyArudha} in ${keyArudhaItem?.arudhaSign ?? alSign} (AL=${alSign}) [external perception] vs Moon H${primaryHouse} (${moonTargetSign}) [emotional experience].`;

  const displayLord = hLord[0]!.toUpperCase() + hLord.slice(1);
  const d10 = career ? engineSession.getVargaChart(CAREER.varga).placements.find((p) => p.planet === hLord) : undefined;
  const careerSignals = career ? [
    signal('houseLord', 'natal', 'D1', `${displayLord} rules your tenth house of career and sits in house ${hLordHouseD1}.`,
      ['lord.house10', `placement.${hLord}`], [6, 8, 12].includes(hLordHouseD1) ? 'limit'
        : [1, 4, 5, 7, 9, 10, 11].includes(hLordHouseD1) ? 'support' : 'neutral'),
    signal('dignity', 'natal', 'D1', `${displayLord} in ${hLordG.sign} has ${ws.getFact('dignity.' + hLord)?.value ?? 'unrated'} dignity.`,
      [`dignity.${hLord}`], DEBIL_SIGN[hLord] === hLordG.signIndex ? 'limit'
        : EXALT_SIGN[hLord] === hLordG.signIndex || SIGN_LORDS[hLordG.signIndex] === hLord ? 'support' : 'neutral',
      [`placement.${hLord}`]),
    signal('division', 'division', 'D10', !d10 ? 'The professional chart is unavailable.'
      : cuspFlagged ? `The D10 ascendant may change with a small birth-time shift. Only the sign of ${displayLord} (${d10.sign}) is shown.`
      : `In D10, ${displayLord} occupies ${d10.sign} in house ${d10.house}.`,
      d10 ? [`varga.d10.${hLord}`] : [], !d10 ? 'unavailable' : cuspFlagged ? 'unstable'
        : vargaStrong ? 'support' : vargaWeak ? 'limit' : 'neutral'),
    signal('kp', 'kp', 'KP', kpEval ? `The KP career cusp sub-lord ${kpEval.csl} ${kpEval.promiseLevel === 'denied' ? 'does not support this theme' : 'gives ' + kpEval.promiseLevel + ' support'}.`
      : 'No KP evaluation.', ['convergence.career_vocation.natal_promise'], !kpEval ? 'unavailable'
      : kpEval.promiseLevel === 'denied' ? 'limit' : kpEval.promiseLevel === 'mixed' ? 'neutral' : 'support'),
  ] : [];

  // The YAML interpretation is a derivation of the placement, never an extra vote.
  if (career) {
    const id = 'finding.lord.10.in.' + hLordHouseD1;
    const lord = careerSignals.find((s) => s.method === 'houseLord');
    if (lord && ws.db.prepare('SELECT 1 FROM finding WHERE id = ?').get(id)) lord.findingIds = [id];
  }
  const dignity = careerSignals.find((s) => s.method === 'dignity');
  if (cancelled && dignity?.direction === 'limit') {
    dignity.cancelledBy = 'yoga.' + cancelled.id;
    dignity.reason = `Neecha Bhanga offsets the D1 debilitation of ${displayLord}. Other limitations still apply.`;
    mustDisclose.push({
      code: 'career_neecha_bhanga', severity: 'critical',
      keywords: ['bhanga', 'offset', 'cancell', 'mitigat'],
      summary: dignity.reason,
    });
  }

  const careerBasis = career ? careerSignals.slice() : undefined;

  // --- Fast Return in natal_only mode (skips Multi-Dasha, Double Transit, Varshaphal & Forward Timeline) ---
  if (mode === 'natal_only') {
    let natalConf: DomainConvergenceReport['confidenceGrade'] =
      promiseScore >= 72 ? 'High' : promiseScore >= 52 ? 'Moderate' : 'Conditional';
    if (promiseVerdict === 'Weak' || cuspFlagged || mustDisclose.some((m) => m.severity === 'critical')) {
      if (natalConf === 'High') natalConf = 'Moderate';
      if (promiseVerdict === 'Weak') natalConf = 'Conditional';
    }
    const assessment = career ? assessCareer(careerEvidence(refIso, 'natal', careerSignals), natalConf,
      natal.time.timeCertainty, promiseVerdict === 'Weak') : undefined;
    return {
      skillId: domainSkillId,
      label: contract.label,
      targetVarga,
      primaryHouse,
      natalPromise: {
        verdict: promiseVerdict,
        score: promiseScore,
        supporting,
        opposing,
        summary: `Natal Promise [${contract.label}]: ${promiseVerdict} (${promiseScore}/100). Supporting: ${
          supporting.slice(0, 3).join('; ') || 'standard baseline'
        }. Opposing: ${opposing.slice(0, 3).join('; ') || 'no major structural blocks'}.`,
      },
      dashaConvergence: {
        verdict: 'Partial',
        alignedSystems: 0,
        totalSystems: 0,
        details: [],
        summary: 'Skipped in natal_only mode (non-predictive portrait).',
      },
      transitGate: {
        verdict: 'Blocked',
        doubleTransitActive: false,
        savGateBlocked: false,
        summary: 'Skipped in natal_only mode.',
      },
      threePlaneSummary,
      mustDisclose,
      assessment,
      confidenceGrade: assessment?.grade ?? natalConf,
      confidenceReason: `Natal-Only Promise=${promiseVerdict}(${promiseScore}/100)${
        cuspFlagged ? ', borderline Varga cusp' : ''
      }${mustDisclose.length ? `, ${mustDisclose.length} mandatory caveat(s)` : ''}.`,
      forbiddenGemstonePlanets,
    };
  }

  // --- Layer 2: Multi-Dasha Convergence (Vimshottari + Varga Narayana/Sudasa/Drigdasa/Shoola + Sudarshana) ---
  let alignedSystems = 0;
  const dashaDetails: string[] = [];
  const targetHouseSet = new Set(contract.primaryHouses);

  const mahaFact = ws.getFact('dasha.current.maha');
  const antarFact = ws.getFact('dasha.current.antar');
  const mdLord = mahaFact ? (String(mahaFact.value).toLowerCase() as PlanetId) : null;
  const adLord = antarFact ? (String(antarFact.value).toLowerCase() as PlanetId) : null;

  const planetActivates = (p: PlanetId | null): boolean => {
    if (!p || !natal.grahas[p]) return false;
    const eff = resolveEffectivePlanetHouses(natal, p, kpChart);
    return (
      eff.primaryHouses.some((h) => targetHouseSet.has(h)) ||
      eff.secondaryNakshatraHouses.some((h) => targetHouseSet.has(h))
    );
  };

  const vimAligned = planetActivates(mdLord) || planetActivates(adLord);
  if (vimAligned && (!career || (mdLord && adLord))) alignedSystems++;
  if (mdLord && adLord) {
    const axis = analyzeDashaAngularRelation(
      natal.grahas[mdLord].houses.houseFromLagna,
      natal.grahas[adLord].houses.houseFromLagna,
    );
    const quirks = analyzeKnRaoDashaQuirks(natal, mdLord, adLord);
    dashaDetails.push(
      `Vimshottari ${mdLord}-${adLord}: ${vimAligned ? 'activates' : 'indirect to'} H[${contract.primaryHouses.join(',')}], MD-AD ${axis.axisLabel} (${axis.category})${quirks.flags.length ? `; quirks: ${quirks.flags[0]}` : ''}`,
    );
    if (axis.harmony === 'challenging') {
      opposing.push(`Active MD-AD (${mdLord}-${adLord}) forms ${axis.axisLabel} (${axis.category}) axis`);
    }
  }

  // System 2: Rasi Dasha (Varga Narayana / Sudasa / Drigdasa / Shoola)
  const rasiRes =
    contract.rasiDasha === 'sudasa'
      ? computeSudasa(natal, engineSession.getSpecialLagnas())
      : contract.rasiDasha === 'drigdasa'
      ? computeDrigdasa(natal)
      : contract.rasiDasha === 'shoola'
      ? computeLongevityAndShoola(natal, engineSession.getArudhaPadas(), engineSession.getKarakas()).shoolaDasa
      : computeNarayanaDasa(natal, targetVarga);
  const activeRasiPeriod = rasiRes.periods.find((p) => p.startIso <= refIso && (career ? p.endIso > refIso : p.endIso >= refIso));
  let rasiHit = false;
  if (activeRasiPeriod && !(career && cuspFlagged)) {
    const vLagnaIdx = targetVarga === 'D1' ? lagnaIdx : calculateVargaSign(natal.lagna?.lon ?? 0, targetVarga);
    const rasiHouse = houseFromSign(activeRasiPeriod.signIndex, vLagnaIdx);
    rasiHit = targetHouseSet.has(rasiHouse) || activeRasiPeriod.sign === keyArudhaItem?.arudhaSign;
    if (rasiHit) alignedSystems++;
    dashaDetails.push(
      `${rasiRes.system}(${rasiRes.varga}) active sign=${activeRasiPeriod.sign} (H${rasiHouse}, ${activeRasiPeriod.startIso}..${activeRasiPeriod.endIso}) -> ${rasiHit ? 'aligned' : 'neutral'}`,
    );
  }

  // System 3: Sudarshana Chakra
  const sc = engineSession.getSudarshana(refIso);
  const scMdHouse = sc.currentDasha.mahadashaHouse;
  const scAdHouse = sc.currentDasha.antardashaHouse;
  const scHit = targetHouseSet.has(scMdHouse) || targetHouseSet.has(scAdHouse);
  if (scHit) alignedSystems++;
  dashaDetails.push(
    `Sudarshana Chakra Yr ${Math.floor(sc.currentDasha.ageInYears) + 1}: active MD house H${scMdHouse}, AD house H${scAdHouse} (${sc.currentDasha.evaluation.netFavorability}) -> ${scHit ? 'aligned' : 'neutral'}`,
  );

  const dashaVerdict: DomainConvergenceReport['dashaConvergence']['verdict'] =
    alignedSystems >= 3 ? 'High' : alignedSystems === 2 ? 'Moderate' : alignedSystems === 1 ? 'Partial' : 'Unaligned';

  // --- Layer 3: Transit Permission (K.N. Rao Double Transit w/ Retrograde + SAV >= 25 Gate) ---
  const jupTr = ws.getFact('transit.jupiter');
  const satTr = ws.getFact('transit.saturn');
  const targetAndLordHouses = new Set<number>(contract.primaryHouses);
  for (const h of contract.primaryHouses) {
    const l = SIGN_LORDS[(lagnaIdx + h - 1) % 12]!;
    targetAndLordHouses.add(natal.grahas[l].houses.houseFromLagna);
  }
  // transit.*.bindus is the individual planet's BAV. Look up the sign total in the natal SAV table.
  const currentState = (fact: typeof jupTr) => {
    if (!fact) return null;
    const signIndex = SIGN_IDS.findIndex((s) => s === fact.args.sign);
    const sav = av.sarva[signIndex];
    if (sav === undefined) return null;
    return { houseFromLagna: Number(fact.args.houseFromLagna), retrograde: !!fact.args.retrograde, sav };
  };
  const jupiter = currentState(jupTr);
  const saturn = currentState(satTr);
  const sky = jupiter && saturn ? { jupiter, saturn } : null;
  const { jupHits, satHits, savGateBlocked, doubleTransitActive } = evaluateDoubleTransit(targetAndLordHouses, sky);
  const transitVerdict: DomainConvergenceReport['transitGate']['verdict'] = !sky
    ? 'Unavailable'
    : doubleTransitActive ? 'Open' : (jupHits || satHits) && !savGateBlocked ? 'Partial' : 'Blocked';

  // --- Layer 4: Annual Dual-School Varshaphal + Tri-Pataki + Dwi-Janma (when timing/year requested) ---
  let annualConfirmation: DomainConvergenceReport['annualConfirmation'];
  if (opts.includeAnnual || opts.targetYear) {
    const yr = opts.targetYear ?? Number(refIso.slice(0, 4));
    try {
      const vp = await engineSession.getVarshaphal(yr);
      const ext = computeTajakaExtended(natal, vp, targetVarga === 'D1' ? 'D1' : targetVarga);
      const adv = computeAdvancedTajakaAudit(natal, vp, ext.pvb, ext.pvbVarsheshwara.lord, ext.yogas);
      const sahamMatch = contract.sahamId
        ? ext.sahamConfirmations.find((s) => s.sahamId === contract.sahamId)
        : undefined;
      const manahoo = ext.yogas.find((y) => y.type === 'manahoo');

      if (adv.dwiJanma.isDwiJanma) {
        mustDisclose.push({
          code: 'dwi_janma_year',
          severity: 'critical',
          keywords: ['dwi-janma', 'dwijanma', 'second birth', 'caution', 'annual lagna', 'buffer'],
          summary: career
            ? `The annual rising sign in ${yr} matches your birth chart. This calls for caution even with supportive factors.`
            : `Dwi-Janma Year (${yr}): Annual Lagna matches Birth Lagna — disclose caution alongside protective buffers (${adv.dwiJanma.protectiveBuffers.join(', ') || 'check natal dasha'}).`,
        });
      }
      if (manahoo) {
        mustDisclose.push({
          code: 'manahoo_cancellation',
          severity: 'important',
          keywords: ['delay', 'friction', 'manahoo', 'cancel', 'obstruct', 'careful'],
          summary: `Tajaka Manahoo Cancellation (${yr}): ${manahoo.summary}`,
        });
      }
      // Subordination Law Check (K.N. Rao & M.S. Mehta): Strong Annual chart cannot override Weak Natal Promise or 0/3 Unaligned Dashas
      const annualLooksGood =
        !adv.dwiJanma.isDwiJanma &&
        (sahamMatch?.status === 'confirmed_ithasala' || [9, 10, 11, 1, 5].includes(vp.munthaHouseInVarsha));
      const compareCurrent = !career || (yr === Number(refIso.slice(0, 4)) &&
        (!opts.timeframe || (opts.timeframe.from <= refIso && refIso <= opts.timeframe.to)));
      if (annualLooksGood && (promiseVerdict === 'Weak' || (compareCurrent && dashaVerdict === 'Unaligned'))) {
        mustDisclose.push({
          code: 'subordination_law_cap',
          severity: 'critical',
          keywords: ['natal', 'promise', 'dasha', 'moderate', 'subordinate', 'limited', 'condition', 'temper'],
          summary: career
            ? `The annual chart for ${yr} looks supportive, but ${promiseVerdict === 'Weak' ? 'the birth chart gives limited backing' : 'the current periods do not align'}.`
            : `Subordination Law (${yr}): Annual chart looks supportive, BUT Natal Promise is ${promiseVerdict} and Dasha convergence is ${dashaVerdict} — Annual chart cannot override natal promise/dashas.`,
        });
      }

      annualConfirmation = {
        year: yr,
        pvrVarsheshwara: ext.pvbVarsheshwara.lord,
        neelakanthaVarsheshwara: adv.neelakanthaVarsheshwara.lord,
        converged: adv.dualSchoolComparison.converged,
        isDwiJanma: adv.dwiJanma.isDwiJanma,
        summary: `Varshaphal ${yr}: Muntha H${vp.munthaHouseInVarsha} (${vp.munthaSign}), Varsheshwara ${
          adv.dualSchoolComparison.converged
            ? `CONVERGED=${adv.neelakanthaVarsheshwara.lord}`
            : `PVR=${ext.pvbVarsheshwara.lord} vs Neelakantha=${adv.neelakanthaVarsheshwara.lord}`
        }, Tri-Pataki Lagna Vedha=${adv.triPataki.lagnaVedha.map((v) => v.planet).join(',') || 'none'}${
          sahamMatch ? `, ${sahamMatch.sahamName} Saham=${sahamMatch.status}` : ''
        }.`,
      };
    } catch {
      // Ephemeris unavailable in isolated mock mode; omit Layer 4 cleanly
    }
  }

  if (career) {
    const periods = ['convergence.career_vocation.dasha_convergence'];
    careerSignals.push(
      signal('vimshottari', 'planetPeriod', 'D1', mdLord && adLord ? `Current period lords are ${mdLord} and ${adLord}.` : 'Current period unavailable.',
        ['dasha.current.maha', 'dasha.current.antar'], !mdLord || !adLord ? 'unavailable' : vimAligned ? 'active' : 'neutral'),
      signal('narayana', 'signPeriod', 'D10', activeRasiPeriod ? `The active D10 sign is ${activeRasiPeriod.sign}.` : 'No matching D10 period.',
        periods, !activeRasiPeriod ? 'unavailable' : cuspFlagged ? 'unstable' : rasiHit ? 'active' : 'neutral'),
      signal('sudarshana', 'sudarshana', 'D1', `Sudarshana activates houses ${scMdHouse} and ${scAdHouse}.`,
        periods, scHit ? 'active' : 'neutral'),
      transitSignal(!!sky, jupHits, satHits, savGateBlocked, ['transit.jupiter', 'transit.saturn']),
    );
  }

  // --- Deterministic Confidence Grade ---
  let confPoints = 0;
  if (promiseVerdict === 'Strong' || promiseVerdict === 'Moderate') confPoints += 2;
  if (alignedSystems >= 2) confPoints += 2;
  else if (alignedSystems === 1) confPoints += 1;
  if (transitVerdict === 'Open') confPoints += 1;
  if (!career && annualConfirmation?.converged) confPoints += 1;
  if (cuspFlagged) confPoints -= 2;
  if (mustDisclose.some((m) => m.severity === 'critical')) confPoints -= 1;

  let confidenceGrade: DomainConvergenceReport['confidenceGrade'] =
    confPoints >= 4 ? 'High' : confPoints >= 2 ? 'Moderate' : 'Conditional';
  if (promiseVerdict === 'Weak') {
    confidenceGrade = 'Conditional';
  }
  const assessment = career ? assessCareer(careerEvidence(refIso, 'current', careerSignals), confidenceGrade,
    natal.time.timeCertainty, promiseVerdict === 'Weak') : undefined;
  const coverage = assessment?.periods;
  const confidenceReason = assessment ? assessment.limitation : `Promise=${promiseVerdict}(${promiseScore}/100), Dashas=${alignedSystems}/3(${dashaVerdict}), Transit=${transitVerdict}${
    cuspFlagged ? ', borderline Varga cusp' : ''
  }${mustDisclose.length ? `, ${mustDisclose.length} mandatory caveat(s)` : ''}.`;

  // --- Layer 5: Adaptive Horizon Forward Timeline & True Future Transit Ingresses ---
  let forwardTimeline: ForwardTimelineReport | undefined;
  try {
    forwardTimeline = await buildForwardTimeline(ws, engineSession, domainSkillId, {
      targetYear: opts.targetYear,
      referenceDateIso: refIso,
      horizon: opts.horizon,
      horizonMonths: opts.horizonMonths,
      horizonDays: opts.horizonDays,
      natalPromiseScore: promiseScore,
      careerBasis,
      timeframe: opts.timeframe,
    });
  } catch {
    forwardTimeline = undefined;
  }

  return {
    skillId: domainSkillId,
    label: contract.label,
    targetVarga,
    primaryHouse,
    natalPromise: {
      verdict: promiseVerdict,
      score: promiseScore,
      supporting,
      opposing,
      summary: `Natal Promise [${contract.label}]: ${promiseVerdict} (${promiseScore}/100). Supporting: ${
        supporting.slice(0, 3).join('; ') || 'standard baseline'
      }. Opposing: ${opposing.slice(0, 3).join('; ') || 'no major structural blocks'}.`,
    },
    dashaConvergence: {
      verdict: dashaVerdict,
      alignedSystems: coverage?.aligned ?? alignedSystems,
      totalSystems: coverage?.evaluated ?? 3,
      details: dashaDetails,
      summary: coverage
        ? `Current (${refIso}) ${coverage.aligned} of ${coverage.evaluated} periods aligned, ${coverage.missing} unavailable. ${dashaDetails.join(' | ')}.`
        : `Current Multi-Dasha Convergence (${refIso}): ${dashaVerdict} (${alignedSystems}/3 systems aligned). ${dashaDetails.join(' | ')}.`,
    },
    transitGate: {
      verdict: transitVerdict,
      doubleTransitActive,
      savGateBlocked,
      summary: sky
        ? `Current transits (${refIso}): ${transitVerdict}. Jupiter hits=${jupHits} (SAV ${sky.jupiter.sav}), Saturn hits=${satHits} (SAV ${sky.saturn.sav}).`
        : 'Current transit data unavailable. Do not infer support or obstruction.',
    },
    annualConfirmation,
    threePlaneSummary,
    mustDisclose,
    assessment,
    confidenceGrade: assessment?.grade ?? confidenceGrade,
    confidenceReason,
    forbiddenGemstonePlanets,
    forwardTimeline,
  };
}
