import { calculateVargaSign, houseFromSign, type VargaType } from '@astro/engine';
import { PLANET_IDS, SIGN_IDS, SIGN_LORDS, type ChartWorkspace, type PlanetId } from '@astro/facts';
import type { EngineSession, LifeEventContextEntry } from './engine-session.js';
import {
  analyzeDashaAngularRelation,
  assessVargaCuspSensitivity,
  computeArgalaForSign,
  computeRuleSafeRemedies,
  getBadhakaInfo,
  getFunctionalRolesForLagna,
  type PlanetFunctionalProfile,
} from './jyotish-diagnostics.js';
import { computeDivisionalAshtakvarga } from './transit-av-analysis.js';
import {
  computeDrigdasa,
  computeLongevityAndShoola,
  computeNarayanaDasa,
  computeSudasa,
} from './rasi-dashas-and-longevity.js';
import {
  analyzeKnRaoDashaQuirks,
  getTransitEffectiveHousesWithRetro,
  runKnRaoChecklists,
} from './kn-rao-analysis.js';
import { computeTajakaExtended } from './tajaka-analysis.js';
import { computeAdvancedTajakaAudit } from './tajaka-advanced.js';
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
  /** Exact grounded factIds printed on this card (minimal whitelist — does NOT dump all 9 planets/signs!) */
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

  const lagnaFact = ws.getFact('lagna.sign');
  const moonPl = ws.getFact('placement.moon');
  const moonNak = ws.getFact('nakshatra.moon');
  const sunPl = ws.getFact('placement.sun');

  const lagnaSign = String(lagnaFact?.value ?? engineSession?.natal.lagna?.sign ?? 'unknown');
  const lagnaIdx = Number(lagnaFact?.args.signIndex ?? engineSession?.natal.lagna?.signIndex ?? 0);
  const lagnaDeg = engineSession?.natal.lagna?.degInSign;
  const moonSign = String(moonPl?.args.sign ?? engineSession?.natal.grahas.moon.sign ?? 'unknown');
  const moonHouse = Number(moonPl?.args.house ?? engineSession?.natal.grahas.moon.houses.houseFromLagna ?? 1);
  const moonNakName = String(moonNak?.value ?? engineSession?.natal.grahas.moon.nakshatra ?? '');
  const sunSign = String(sunPl?.args.sign ?? engineSession?.natal.grahas.sun.sign ?? 'unknown');
  const sunHouse = Number(sunPl?.args.house ?? engineSession?.natal.grahas.sun.houses.houseFromLagna ?? 1);

  const roles = summarizeFunctionalRoles(getFunctionalRolesForLagna(lagnaIdx));
  const badhaka = getBadhakaInfo(lagnaIdx);
  const cusp =
    engineSession?.natal?.lagna && engineSession.natal.time?.birthLocal
      ? assessVargaCuspSensitivity(engineSession.natal)
      : null;
  const sensitiveCusps = cusp
    ? cusp.borderlineVargas.map((v) => `${v.varga}(${v.distanceToCuspDeg}°/~${v.approxMinutesToFlip}m)`)
    : [];

  const natalParts = [
    `[lagna.sign] Lagna: ${lagnaSign}${lagnaDeg !== undefined ? ` ${lagnaDeg.toFixed(1)}°` : ''}`,
    `[placement.moon] Moon: ${moonSign} H${moonHouse}${moonNakName ? ` (${moonNakName})` : ''}`,
    `[placement.sun] Sun: ${sunSign} H${sunHouse}`,
    `[func.summary] Yogakaraka=${roles.yogakaraka ?? 'none'}, Benefics=[${roles.functionalBenefics.join(',')}], Malefics=[${roles.functionalMalefics.join(',')}], Baadhaka=${badhaka.badhakaLord}(H${badhaka.badhakaHouse})`,
  ];
  if (sensitiveCusps.length > 0) {
    natalParts.push(`[func.cusp_sensitivity] Borderline Varga cusps: ${sensitiveCusps.join(', ')}`);
    seededFactIds.push('func.cusp_sensitivity');
  }
  seededFactIds.push('lagna.sign', 'placement.moon', 'placement.sun', 'func.summary');
  if (moonNak) seededFactIds.push('nakshatra.moon');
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

  const liveParts: string[] = [`Today: ${referenceDateIso}`];
  if (maha) {
    const mLine = `[dasha.current.maha] Active MD: ${maha.value} (${String(maha.args.startUtc ?? '').slice(0, 10)}..${String(maha.args.endUtc ?? '').slice(0, 10)})`;
    liveParts.push(mLine);
    seededFactIds.push('dasha.current.maha');
    seededCorpusLines.push(mLine);
  }
  if (antar) {
    const aLine = `[dasha.current.antar] Active AD: ${antar.value} (${String(antar.args.startUtc ?? '').slice(0, 10)}..${String(antar.args.endUtc ?? '').slice(0, 10)})`;
    liveParts.push(aLine);
    seededFactIds.push('dasha.current.antar');
    seededCorpusLines.push(aLine);
  }
  if (praty) {
    const pLine = `[dasha.current.pratyantar] Active PD: ${praty.value} (${String(praty.args.startUtc ?? '').slice(0, 10)}..${String(praty.args.endUtc ?? '').slice(0, 10)})`;
    liveParts.push(pLine);
    seededFactIds.push('dasha.current.pratyantar');
    seededCorpusLines.push(pLine);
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

const CATEGORY_TO_HOUSES: Record<string, number[]> = {
  career: [10, 6, 2, 11],
  job: [10, 6, 2, 11],
  work: [10, 6, 2, 11],
  marriage: [7, 2, 11, 5],
  relationship: [7, 2, 11, 5],
  relocation: [9, 12, 4, 3],
  travel: [9, 12, 3],
  home: [4, 2, 11],
  property: [4, 2, 11],
  health: [6, 8, 1, 12],
  education: [5, 4, 9],
  children: [5, 9, 11],
  finance: [2, 11, 5, 9],
  wealth: [2, 11, 5, 9],
};

export interface LifeEventCalibrationItem {
  id: string;
  title: string;
  eventDate: string;
  category: string;
  mahaLord: string | null;
  antarLord: string | null;
  expectedHouses: number[];
  aligned: boolean;
  note: string;
}

export interface LifeEventsCalibrationReport {
  totalEvents: number;
  alignedCount: number;
  calibrationVerdict: 'no_events' | 'strong_calibration' | 'partial_calibration' | 'weak_calibration';
  items: LifeEventCalibrationItem[];
  summary: string;
}

export function evaluateLifeEventsCalibration(engineSession: EngineSession): LifeEventsCalibrationReport {
  const events: LifeEventContextEntry[] = engineSession.lifeEvents ?? [];
  if (events.length === 0) {
    return {
      totalEvents: 0,
      alignedCount: 0,
      calibrationVerdict: 'no_events',
      items: [],
      summary: 'No past dated life events logged yet. Ask 1-2 past milestone dates if birthtime calibration is needed.',
    };
  }

  const vim = engineSession.getVimshottari();
  const natal = engineSession.natal;
  const lagnaIdx = natal.lagna?.signIndex ?? 0;

  const planetHouses = (p: PlanetId): number[] => {
    const placed = natal.grahas[p]?.houses.houseFromLagna ?? 1;
    const owned: number[] = [];
    for (let h = 1; h <= 12; h++) {
      if (SIGN_LORDS[(lagnaIdx + h - 1) % 12] === p) owned.push(h);
    }
    return Array.from(new Set([placed, ...owned]));
  };

  const items: LifeEventCalibrationItem[] = [];
  let alignedCount = 0;

  for (const ev of events.slice(0, 10)) {
    const dt = ev.eventDate.slice(0, 10);
    const md = vim.periods.find((m) => m.startDateIso.slice(0, 10) <= dt && m.endDateIso.slice(0, 10) >= dt);
    const ad = md?.subPeriods?.find((a) => a.startDateIso.slice(0, 10) <= dt && a.endDateIso.slice(0, 10) >= dt);
    const mdLord = md?.lord ? (md.lord.toLowerCase() as PlanetId) : null;
    const adLord = ad?.lord ? (ad.lord.toLowerCase() as PlanetId) : null;

    const catKey = ev.category.toLowerCase().trim();
    const expectedHouses = CATEGORY_TO_HOUSES[catKey] ?? [1, 9, 10];
    const activeHouses = new Set<number>([
      ...(mdLord ? planetHouses(mdLord) : []),
      ...(adLord ? planetHouses(adLord) : []),
    ]);
    const hits = expectedHouses.filter((h) => activeHouses.has(h));
    const aligned = hits.length > 0;
    if (aligned) alignedCount++;

    items.push({
      id: `life_event.${ev.id}`,
      title: ev.title,
      eventDate: dt,
      category: ev.category,
      mahaLord: mdLord,
      antarLord: adLord,
      expectedHouses,
      aligned,
      note: `${dt} "${ev.title}" (${ev.category}): ran ${mdLord ?? '?'}-${adLord ?? '?'} Dasha -> ${
        aligned ? `ALIGNED with H[${hits.join(',')}]` : `weak direct D1 house match (expected H[${expectedHouses.join(',')}])`
      }.`,
    });
  }

  const ratio = alignedCount / items.length;
  const calibrationVerdict: LifeEventsCalibrationReport['calibrationVerdict'] =
    ratio >= 0.7 ? 'strong_calibration' : ratio >= 0.4 ? 'partial_calibration' : 'weak_calibration';

  return {
    totalEvents: items.length,
    alignedCount,
    calibrationVerdict,
    items,
    summary: `Retrospective Calibration (${alignedCount}/${items.length} events aligned with Vimshottari MD-AD, ${calibrationVerdict}): ${items
      .slice(0, 3)
      .map((i) => `${i.eventDate} ${i.title} [${i.mahaLord}-${i.antarLord} ${i.aligned ? 'OK' : 'CHECK'}]`)
      .join('; ')}.`,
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
  career_vocation: {
    primaryHouses: [10, 6, 11],
    targetVarga: 'D10',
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

export interface DomainConvergenceReport {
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
    verdict: 'Open' | 'Partial' | 'Blocked';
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
}

export async function computeDomainConvergenceMatrix(
  ws: ChartWorkspace,
  engineSession: EngineSession,
  domainSkillId: string,
  opts: { targetYear?: number; includeAnnual?: boolean; referenceDateIso?: string } = {},
): Promise<DomainConvergenceReport> {
  const contract = SKILL_DOMAIN_CONTRACTS[domainSkillId] ?? SKILL_DOMAIN_CONTRACTS.personality_strengths!;
  const natal = engineSession.natal;
  const lagnaIdx = natal.lagna?.signIndex ?? 0;
  const primaryHouse = contract.primaryHouses[0]!;
  const targetVarga = contract.targetVarga;
  const refIso = opts.referenceDateIso ?? new Date().toISOString().slice(0, 10);

  const isWaxingMoon = ((natal.grahas.moon.lon - natal.grahas.sun.lon + 360) % 360) < 180;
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
  } else if (DEBIL_SIGN[hLord] === hLordG.signIndex) {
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

  // Target Varga check (D10, D9, D4, D7, D24, D6, D8, etc.)
  let vargaWeak = false;
  let vargaStrong = false;
  if (targetVarga !== 'D1') {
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
    if (targetHouseSet.has(natal.grahas[p].houses.houseFromLagna)) return true;
    for (const h of contract.primaryHouses) {
      if (SIGN_LORDS[(lagnaIdx + h - 1) % 12] === p) return true;
    }
    return false;
  };

  const vimAligned = planetActivates(mdLord) || planetActivates(adLord);
  if (vimAligned) alignedSystems++;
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
  const activeRasiPeriod = rasiRes.periods.find((p) => p.startIso <= refIso && p.endIso >= refIso);
  if (activeRasiPeriod) {
    const vLagnaIdx = targetVarga === 'D1' ? lagnaIdx : calculateVargaSign(natal.lagna?.lon ?? 0, targetVarga);
    const rasiHouse = houseFromSign(activeRasiPeriod.signIndex, vLagnaIdx);
    const rasiHit = targetHouseSet.has(rasiHouse) || activeRasiPeriod.sign === keyArudhaItem?.arudhaSign;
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
  const jupHits = jupTr
    ? getTransitEffectiveHousesWithRetro('jupiter', Number(jupTr.args.houseFromLagna ?? 1), Boolean(jupTr.args.retrograde)).some((h) =>
        targetAndLordHouses.has(h),
      )
    : false;
  const satHits = satTr
    ? getTransitEffectiveHousesWithRetro('saturn', Number(satTr.args.houseFromLagna ?? 1), Boolean(satTr.args.retrograde)).some((h) =>
        targetAndLordHouses.has(h),
      )
    : false;
  const jupSav = jupTr ? Number(jupTr.args.bindus ?? 28) : 28;
  const satSav = satTr ? Number(satTr.args.bindus ?? 28) : 28;
  const savGateBlocked = jupSav < 25 || satSav < 25;
  const doubleTransitActive = jupHits && satHits && !savGateBlocked;
  const transitVerdict: DomainConvergenceReport['transitGate']['verdict'] = doubleTransitActive
    ? 'Open'
    : (jupHits || satHits) && !savGateBlocked
    ? 'Partial'
    : 'Blocked';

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
          summary: `Dwi-Janma Year (${yr}): Annual Lagna matches Birth Lagna — disclose caution alongside protective buffers (${adv.dwiJanma.protectiveBuffers.join(', ') || 'check natal dasha'}).`,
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
      if (annualLooksGood && (promiseVerdict === 'Weak' || dashaVerdict === 'Unaligned')) {
        mustDisclose.push({
          code: 'subordination_law_cap',
          severity: 'critical',
          keywords: ['natal', 'promise', 'dasha', 'moderate', 'subordinate', 'limited', 'condition', 'temper'],
          summary: `Subordination Law (${yr}): Annual chart looks supportive, BUT Natal Promise is ${promiseVerdict} and Dasha convergence is ${dashaVerdict} — Annual chart cannot override natal promise/dashas.`,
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

  // --- Deterministic Confidence Grade ---
  let confPoints = 0;
  if (promiseVerdict === 'Strong' || promiseVerdict === 'Moderate') confPoints += 2;
  if (alignedSystems >= 2) confPoints += 2;
  else if (alignedSystems === 1) confPoints += 1;
  if (transitVerdict === 'Open') confPoints += 1;
  if (annualConfirmation?.converged) confPoints += 1;
  if (cuspFlagged) confPoints -= 2;
  if (mustDisclose.some((m) => m.severity === 'critical')) confPoints -= 1;

  const confidenceGrade: DomainConvergenceReport['confidenceGrade'] =
    confPoints >= 4 ? 'High' : confPoints >= 2 ? 'Moderate' : 'Conditional';
  const confidenceReason = `Promise=${promiseVerdict}(${promiseScore}/100), Dashas=${alignedSystems}/3(${dashaVerdict}), Transit=${transitVerdict}${
    cuspFlagged ? ', borderline Varga cusp' : ''
  }${mustDisclose.length ? `, ${mustDisclose.length} mandatory caveat(s)` : ''}.`;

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
      alignedSystems,
      totalSystems: 3,
      details: dashaDetails,
      summary: `Multi-Dasha Convergence: ${dashaVerdict} (${alignedSystems}/3 systems aligned). ${dashaDetails.join(' | ')}.`,
    },
    transitGate: {
      verdict: transitVerdict,
      doubleTransitActive,
      savGateBlocked,
      summary: `Transit Gate: ${transitVerdict} (Jupiter hits=${jupHits}, Saturn hits=${satHits}, Double Transit=${doubleTransitActive}${
        savGateBlocked ? `, SAV<25 dampening: Jup=${jupSav}/Sat=${satSav}` : ''
      }).`,
    },
    annualConfirmation,
    threePlaneSummary,
    mustDisclose,
    confidenceGrade,
    confidenceReason,
    forbiddenGemstonePlanets,
  };
}
