import { norm360, angleDiff, signOf, SIGNS } from '../angles.js';
import type { AyanamsaId, EphemerisProvider } from '../ephemeris/types.js';
import { ascendantFromArmc } from '../ephemeris/fallbacks/index.js';
import { calculateSunTimes } from '../timequality/suntimes.js';
import { houseFromSign } from '../natal/positions.js';
import { SIGN_LORDS, type NatalChart, type VedicGraha } from '../natal/types.js';
import { calculateKpPlacement } from './sublords.js';

export interface KpCuspDetail {
  house: number;
  lon: number;
  tropicalLon: number;
  sign: string;
  signIndex: number;
  degInSign: number;
  signLord: VedicGraha;
  nakshatra: string;
  starLord: VedicGraha;
  subLord: VedicGraha;
  subSubLord: VedicGraha;
}

export interface KpHouseSignificators {
  house: number;
  levelA: VedicGraha[]; // Occupants of star of occupants of house H
  levelB: VedicGraha[]; // Occupants of house H
  levelC: VedicGraha[]; // Occupants of star of owner of house H
  levelD: VedicGraha[]; // Owner of house H
  allSignificators: VedicGraha[];
  strongSignificators: VedicGraha[];
}

export interface KpNodeAgency {
  node: 'rahu' | 'ketu';
  conjunct: VedicGraha[];
  aspecting: VedicGraha[];
  dispositor: VedicGraha;
  starLord: VedicGraha;
  effectiveAgents: VedicGraha[];
}

export interface KpPlanetSignificator {
  planet: VedicGraha;
  lon: number;
  sign: string;
  cuspalHouse: number;
  rashiLord: VedicGraha;
  starLord: VedicGraha;
  subLord: VedicGraha;
  subSubLord: VedicGraha;
  ownedHouses: number[];
  occupiedHouse: number;
  starLordHouses: number[];
  signifiesHouses: number[];
  isUntenanted: boolean;
}

export interface KpChartResult {
  houseSystem: 'placidus' | 'porphyry';
  cusps: KpCuspDetail[];
  planets: Record<VedicGraha, KpPlanetSignificator>;
  houses: Record<number, KpHouseSignificators>;
  untenantedPlanets: VedicGraha[];
  nodeAgency: Record<'rahu' | 'ketu', KpNodeAgency>;
}

export type KpDomain =
  | 'career'
  | 'wealth'
  | 'marriage'
  | 'health'
  | 'education'
  | 'property'
  | 'children'
  | 'foreign'
  | 'spirituality';

export interface KpDomainPromiseResult {
  domain: KpDomain;
  primaryCusp: number;
  csl: VedicGraha;
  cslStarLord: VedicGraha;
  cslSubLord: VedicGraha;
  signifiesHouses: number[];
  supportiveHouses: number[];
  negatingHouses: number[];
  positiveHits: number[];
  negativeHits: number[];
  promiseLevel: 'strong' | 'moderate' | 'mixed' | 'denied';
  rulingSignificators: VedicGraha[];
  summary: string;
}

export interface KpRulingPlanetsResult {
  timestampIso: string;
  dayLord: VedicGraha;
  moonSignLord: VedicGraha;
  moonStarLord: VedicGraha;
  moonSubLord: VedicGraha;
  lagnaSignLord: VedicGraha;
  lagnaStarLord: VedicGraha;
  lagnaSubLord: VedicGraha;
  rankedRulingPlanets: VedicGraha[];
}

const NINE_GRAHAS: readonly VedicGraha[] = [
  'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
];

const WEEKDAY_LORDS: readonly VedicGraha[] = [
  'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn',
];

function computeArmcAndObliquity(
  jdUt: number,
  lonDeg: number,
  eph?: EphemerisProvider,
  latDeg: number = 0,
): { armcDeg: number; obliquityDeg: number; ascTrop: number; mcTrop: number } {
  if (eph) {
    const a = eph.angles(jdUt, latDeg, lonDeg);
    return {
      armcDeg: a.armc,
      obliquityDeg: a.obliquityTrue,
      ascTrop: a.ascTropical,
      mcTrop: a.mcTropical,
    };
  }
  const T = (jdUt - 2451545.0) / 36525;
  const gmst = norm360(
    280.46061837 +
      360.98564736629 * (jdUt - 2451545.0) +
      0.000387933 * T * T -
      (T * T * T) / 38710000,
  );
  const armcDeg = norm360(gmst + lonDeg);
  const obliquityDeg = 23.439291111 - 0.013004167 * T;
  const { asc, mc } = ascendantFromArmc(armcDeg, obliquityDeg, latDeg);
  return { armcDeg, obliquityDeg, ascTrop: asc, mcTrop: mc };
}

function solvePlacidusIntermediate(
  armcRad: number,
  epsRad: number,
  phiRad: number,
  fraction: number,
  quadrant: 'diurnal' | 'nocturnal',
): number {
  const cosEps = Math.cos(epsRad);
  const sinEps = Math.sin(epsRad);
  const tanPhi = Math.tan(phiRad);

  // Initial RA guess
  let ra =
    quadrant === 'diurnal'
      ? armcRad + fraction * (Math.PI / 2)
      : armcRad + Math.PI - fraction * (Math.PI / 2);

  let lon = Math.atan2(Math.sin(ra), Math.cos(ra) * cosEps);

  for (let i = 0; i < 12; i++) {
    const sinDelta = sinEps * Math.sin(lon);
    const cosDelta = Math.sqrt(Math.max(1e-12, 1 - sinDelta * sinDelta));
    const tanDelta = sinDelta / cosDelta;
    const x = Math.max(-0.999999, Math.min(0.999999, tanPhi * tanDelta));
    const ad = Math.asin(x);

    ra =
      quadrant === 'diurnal'
        ? armcRad + fraction * (Math.PI / 2 + ad)
        : armcRad + Math.PI - fraction * (Math.PI / 2 - ad);

    const nextLon = Math.atan2(Math.sin(ra), Math.cos(ra) * cosEps);
    if (Math.abs(nextLon - lon) < 1e-9) {
      lon = nextLon;
      break;
    }
    lon = nextLon;
  }

  return norm360((lon * 180) / Math.PI);
}

/**
 * Computes 12 sidereal Placidus house cusps (KP standard) with Star/Sub/Sub-Sub lords.
 * Falls back cleanly to Porphyry trisection for extreme polar latitudes (|lat| >= 66°).
 */
export function computePlacidusCusps(
  jdUt: number,
  latDeg: number,
  lonDeg: number,
  ayanamsaDeg: number,
  eph?: EphemerisProvider,
): { houseSystem: 'placidus' | 'porphyry'; cusps: KpCuspDetail[] } {
  const { armcDeg, obliquityDeg, ascTrop, mcTrop } = computeArmcAndObliquity(jdUt, lonDeg, eph, latDeg);
  const icTrop = norm360(mcTrop + 180);
  const dscTrop = norm360(ascTrop + 180);

  let houseSystem: 'placidus' | 'porphyry' = Math.abs(latDeg) >= 66 ? 'porphyry' : 'placidus';
  let tropCusps: number[];

  if (houseSystem === 'placidus') {
    const r = Math.PI / 180;
    const armcRad = armcDeg * r;
    const epsRad = obliquityDeg * r;
    const phiRad = latDeg * r;

    const c11 = solvePlacidusIntermediate(armcRad, epsRad, phiRad, 1 / 3, 'diurnal');
    const c12 = solvePlacidusIntermediate(armcRad, epsRad, phiRad, 2 / 3, 'diurnal');
    const c2 = solvePlacidusIntermediate(armcRad, epsRad, phiRad, 2 / 3, 'nocturnal');
    const c3 = solvePlacidusIntermediate(armcRad, epsRad, phiRad, 1 / 3, 'nocturnal');

    tropCusps = [
      ascTrop,
      c2,
      c3,
      icTrop,
      norm360(c11 + 180),
      norm360(c12 + 180),
      dscTrop,
      norm360(c2 + 180),
      norm360(c3 + 180),
      mcTrop,
      c11,
      c12,
    ];
  } else {
    const arc4 = norm360(icTrop - ascTrop) / 3;
    const arc10 = norm360(ascTrop - mcTrop) / 3;
    const c11 = norm360(mcTrop + arc10);
    const c12 = norm360(mcTrop + 2 * arc10);
    const c2 = norm360(ascTrop + arc4);
    const c3 = norm360(ascTrop + 2 * arc4);
    tropCusps = [
      ascTrop,
      c2,
      c3,
      icTrop,
      norm360(c11 + 180),
      norm360(c12 + 180),
      dscTrop,
      norm360(c2 + 180),
      norm360(c3 + 180),
      mcTrop,
      c11,
      c12,
    ];
  }

  const cusps: KpCuspDetail[] = tropCusps.map((tLon, idx) => {
    const sidLon = norm360(tLon - ayanamsaDeg);
    const s = signOf(sidLon);
    const kp = calculateKpPlacement(sidLon);
    return {
      house: idx + 1,
      lon: Number(sidLon.toFixed(4)),
      tropicalLon: Number(tLon.toFixed(4)),
      sign: s.sign,
      signIndex: s.signIndex,
      degInSign: Number(s.degInSign.toFixed(2)),
      signLord: SIGN_LORDS[s.signIndex]!,
      nakshatra: kp.nakshatra,
      starLord: kp.starLord,
      subLord: kp.subLord,
      subSubLord: kp.subSubLord,
    };
  });

  return { houseSystem, cusps };
}

function findCuspalHouse(lon: number, cusps: KpCuspDetail[]): number {
  const n = norm360(lon);
  for (let i = 0; i < 12; i++) {
    const cStart = cusps[i]!.lon;
    const cEnd = cusps[(i + 1) % 12]!.lon;
    const span = norm360(cEnd - cStart);
    const dist = norm360(n - cStart);
    if (dist < span) return i + 1;
  }
  return 1;
}

/**
 * Computes full Krishnamurti Paddhati chart:
 * Placidus cusps, 4-level ABCD significators, untenanted planets, and Rahu/Ketu 4-step agency.
 */
export function computeKpChart(natal: NatalChart, eph?: EphemerisProvider): KpChartResult {
  const { houseSystem, cusps } = computePlacidusCusps(
    natal.time.julianDayUt,
    natal.place.lat,
    natal.place.lon,
    natal.ayanamsa.value,
    eph,
  );

  // Owned houses per planet by cuspal sign lords
  const ownedHousesByPlanet: Record<VedicGraha, number[]> = {
    sun: [], moon: [], mars: [], mercury: [], jupiter: [], venus: [], saturn: [], rahu: [], ketu: [],
  };
  for (const cusp of cusps) {
    ownedHousesByPlanet[cusp.signLord].push(cusp.house);
  }

  // Planet placements & star lords
  const rawPlanetInfo = {} as Record<
    VedicGraha,
    {
      lon: number;
      sign: string;
      signIndex: number;
      cuspalHouse: number;
      rashiLord: VedicGraha;
      starLord: VedicGraha;
      subLord: VedicGraha;
      subSubLord: VedicGraha;
    }
  >;

  for (const p of NINE_GRAHAS) {
    const g = natal.grahas[p];
    const kp = calculateKpPlacement(g.lon);
    rawPlanetInfo[p] = {
      lon: g.lon,
      sign: kp.sign,
      signIndex: kp.signIndex,
      cuspalHouse: findCuspalHouse(g.lon, cusps),
      rashiLord: kp.rashiLord as VedicGraha,
      starLord: kp.starLord,
      subLord: kp.subLord,
      subSubLord: kp.subSubLord,
    };
  }

  // Planets whose nakshatras have NO occupants are Untenanted (very strong for own houses)
  const tenantedStars = new Set<VedicGraha>(NINE_GRAHAS.map((p) => rawPlanetInfo[p].starLord));
  const untenantedPlanets = NINE_GRAHAS.filter((p) => !tenantedStars.has(p));

  // Rahu/Ketu KP 4-step agency: 1. Conjunct (<= 12° or same rashi) 2. Aspecting 3. Dispositor 4. Star lord
  const resolveNodeAgency = (node: 'rahu' | 'ketu'): KpNodeAgency => {
    const ng = natal.grahas[node];
    const seven: VedicGraha[] = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];
    const conjunct: VedicGraha[] = [];
    const aspecting: VedicGraha[] = [];

    for (const other of seven) {
      const og = natal.grahas[other];
      if (og.signIndex === ng.signIndex || Math.abs(angleDiff(og.lon, ng.lon)) <= 12) {
        conjunct.push(other);
        continue;
      }
      const distHouse = houseFromSign(ng.signIndex, og.signIndex);
      const hits =
        distHouse === 7 ||
        (other === 'mars' && (distHouse === 4 || distHouse === 8)) ||
        (other === 'jupiter' && (distHouse === 5 || distHouse === 9)) ||
        (other === 'saturn' && (distHouse === 3 || distHouse === 10));
      if (hits) aspecting.push(other);
    }

    const dispositor = rawPlanetInfo[node].rashiLord;
    const starLord = rawPlanetInfo[node].starLord;
    const effectiveAgents = Array.from(new Set<VedicGraha>([...conjunct, ...aspecting, dispositor, starLord]));

    return { node, conjunct, aspecting, dispositor, starLord, effectiveAgents };
  };

  const nodeAgency: Record<'rahu' | 'ketu', KpNodeAgency> = {
    rahu: resolveNodeAgency('rahu'),
    ketu: resolveNodeAgency('ketu'),
  };

  // Build 4-level house significators (A -> B -> C -> D)
  const houses: Record<number, KpHouseSignificators> = {};
  for (let h = 1; h <= 12; h++) {
    const cusp = cusps[h - 1]!;
    const owner = cusp.signLord;
    const levelB = NINE_GRAHAS.filter((p) => rawPlanetInfo[p].cuspalHouse === h);
    const levelA = NINE_GRAHAS.filter((p) => levelB.includes(rawPlanetInfo[p].starLord));
    const levelC = NINE_GRAHAS.filter((p) => rawPlanetInfo[p].starLord === owner);
    const levelD: VedicGraha[] = [owner];

    const directAll = Array.from(new Set<VedicGraha>([...levelA, ...levelB, ...levelC, ...levelD]));

    // Include Rahu/Ketu if any of their effective agents signify House h
    for (const node of ['rahu', 'ketu'] as const) {
      const na = nodeAgency[node];
      const representsH = na.effectiveAgents.some((ag) => directAll.includes(ag));
      if (representsH && !directAll.includes(node)) {
        directAll.push(node);
      }
    }

    const strong = Array.from(
      new Set<VedicGraha>([
        ...levelA,
        ...levelB.filter((p) => untenantedPlanets.includes(p)),
        ...levelB,
        ...levelC.filter((p) => untenantedPlanets.includes(owner)),
      ]),
    );

    houses[h] = {
      house: h,
      levelA,
      levelB,
      levelC,
      levelD,
      allSignificators: directAll,
      strongSignificators: strong,
    };
  }

  // Assemble planet significators
  const planets = {} as Record<VedicGraha, KpPlanetSignificator>;
  for (const p of NINE_GRAHAS) {
    const info = rawPlanetInfo[p];
    const starLord = info.starLord;
    const occupiedHouse = info.cuspalHouse;
    const ownedHouses = [...ownedHousesByPlanet[p]];

    const starLordHouses = Array.from(
      new Set<number>([rawPlanetInfo[starLord].cuspalHouse, ...ownedHousesByPlanet[starLord]]),
    ).sort((a, b) => a - b);

    const ownHouses = Array.from(new Set<number>([occupiedHouse, ...ownedHouses]));
    const agentExtra =
      p === 'rahu' || p === 'ketu'
        ? nodeAgency[p].effectiveAgents.flatMap((ag) => [rawPlanetInfo[ag].cuspalHouse, ...ownedHousesByPlanet[ag]])
        : [];

    const signifiesHouses = Array.from(new Set<number>([...starLordHouses, ...ownHouses, ...agentExtra])).sort(
      (a, b) => a - b,
    );

    planets[p] = {
      planet: p,
      lon: info.lon,
      sign: info.sign,
      cuspalHouse: info.cuspalHouse,
      rashiLord: info.rashiLord,
      starLord,
      subLord: info.subLord,
      subSubLord: info.subSubLord,
      ownedHouses,
      occupiedHouse,
      starLordHouses,
      signifiesHouses,
      isUntenanted: untenantedPlanets.includes(p),
    };
  }

  return {
    houseSystem,
    cusps,
    planets,
    houses,
    untenantedPlanets,
    nodeAgency,
  };
}

const KP_DOMAIN_RULES: Record<
  KpDomain,
  { primaryCusp: number; supportive: number[]; negative: number[]; label: string }
> = {
  career: { primaryCusp: 10, supportive: [2, 6, 10, 11], negative: [5, 8, 12], label: 'Profession / Status (10th CSL)' },
  wealth: { primaryCusp: 2, supportive: [2, 6, 11], negative: [5, 8, 12], label: 'Wealth / Gains (2nd CSL)' },
  marriage: { primaryCusp: 7, supportive: [2, 7, 11], negative: [1, 6, 10], label: 'Marriage / Partnership (7th CSL)' },
  health: { primaryCusp: 1, supportive: [1, 5, 11], negative: [6, 8, 12], label: 'Vitality / Recovery (1st CSL)' },
  education: { primaryCusp: 4, supportive: [4, 9, 11], negative: [3, 6, 8], label: 'Higher Learning (4th CSL)' },
  property: { primaryCusp: 4, supportive: [4, 11, 12], negative: [3, 5, 8], label: 'Fixed Assets / Home (4th CSL)' },
  children: { primaryCusp: 5, supportive: [2, 5, 11], negative: [1, 4, 10], label: 'Progeny / Creativity (5th CSL)' },
  foreign: { primaryCusp: 12, supportive: [3, 9, 12], negative: [4, 11], label: 'Foreign Travel / Residence (12th CSL)' },
  spirituality: { primaryCusp: 9, supportive: [5, 9, 12], negative: [2, 7], label: 'Dharma / Moksha (9th CSL)' },
};

/**
 * Evaluates KP Cusp Sub-Lord (CSL) promise for a domain.
 * In KP, the CSL acts as the judge while its Star Lord reveals the actual outcome houses.
 */
export function evaluateKpDomainPromise(kpChart: KpChartResult, domain: KpDomain): KpDomainPromiseResult {
  const rule = KP_DOMAIN_RULES[domain];
  const cusp = kpChart.cusps[rule.primaryCusp - 1]!;
  const csl = cusp.subLord;
  const cslSig = kpChart.planets[csl];
  const cslStarLord = cslSig.starLord;
  const cslSubLord = cslSig.subLord;

  // KP gives primary weight to the CSL's Star Lord, plus CSL's own signified houses
  const decisionHouses = Array.from(
    new Set<number>([...cslSig.starLordHouses, cslSig.occupiedHouse, ...cslSig.ownedHouses]),
  ).sort((a, b) => a - b);

  const positiveHits = decisionHouses.filter((h) => rule.supportive.includes(h));
  const negativeHits = decisionHouses.filter((h) => rule.negative.includes(h));

  // Sub-lord of CSL fine-tunes final verdict
  const subSigHouses = kpChart.planets[cslSubLord].signifiesHouses;
  const subPos = subSigHouses.filter((h) => rule.supportive.includes(h)).length;
  const subNeg = subSigHouses.filter((h) => rule.negative.includes(h)).length;

  let promiseLevel: KpDomainPromiseResult['promiseLevel'];
  if (positiveHits.length >= 2 && negativeHits.length === 0) {
    promiseLevel = 'strong';
  } else if (positiveHits.length > negativeHits.length && subPos >= subNeg) {
    promiseLevel = positiveHits.length >= 2 ? 'strong' : 'moderate';
  } else if (positiveHits.length > 0) {
    promiseLevel = 'mixed';
  } else {
    promiseLevel = 'denied';
  }

  // Find planets signifying all supportive houses for ruling timing
  const supportSet = new Set(rule.supportive);
  const rulingSignificators = NINE_GRAHAS.filter((p) => {
    const hs = kpChart.planets[p].signifiesHouses;
    return hs.some((h) => supportSet.has(h) && hs.includes(rule.primaryCusp));
  });

  const summary = `${rule.label}: CSL is ${csl.toUpperCase()} in star of ${cslStarLord.toUpperCase()} -> signifies H[${decisionHouses.join(',')}] (Supportive H[${positiveHits.join(',') || 'none'}], Negating H[${negativeHits.join(',') || 'none'}]) -> KP Promise: ${promiseLevel.toUpperCase()}.`;

  return {
    domain,
    primaryCusp: rule.primaryCusp,
    csl,
    cslStarLord,
    cslSubLord,
    signifiesHouses: decisionHouses,
    supportiveHouses: rule.supportive,
    negatingHouses: rule.negative,
    positiveHits,
    negativeHits,
    promiseLevel,
    rulingSignificators: rulingSignificators.length > 0 ? rulingSignificators : kpChart.houses[rule.primaryCusp]!.strongSignificators,
    summary,
  };
}

/**
 * Computes KP Ruling Planets (RP) for a given moment and location.
 */
export function computeKpRulingPlanets(
  nowIso: string,
  latDeg: number,
  lonDeg: number,
  eph: EphemerisProvider,
  ayanamsaId: AyanamsaId = 'kp_new',
): KpRulingPlanetsResult {
  const ms = Date.parse(nowIso);
  const utcMs = Number.isFinite(ms) ? ms : Date.now();
  const jdUt = utcMs / 86400000 + 2440587.5;
  const ay = eph.ayanamsa(jdUt, ayanamsaId);

  const moonTrop = eph.bodies(jdUt, ['moon']).moon.lon;
  const moonSid = norm360(moonTrop - ay);
  const moonKp = calculateKpPlacement(moonSid);

  const angles = eph.angles(jdUt, latDeg, lonDeg);
  const ascSid = norm360(angles.ascTropical - ay);
  const ascKp = calculateKpPlacement(ascSid);

  // Day lord sunrise-to-sunrise
  const d = new Date(utcMs);
  let dow = d.getUTCDay();
  try {
    const dateStr = d.toISOString().slice(0, 10);
    const sunTimes = calculateSunTimes(dateStr, latDeg, lonDeg, 'UTC');
    const sunriseMs = Date.parse(sunTimes.sunriseIso);
    if (Number.isFinite(sunriseMs) && utcMs < sunriseMs) {
      dow = (dow + 6) % 7;
    }
  } catch {
    // Keep UTC day
  }
  const dayLord = WEEKDAY_LORDS[dow]!;

  const counts = new Map<VedicGraha, number>();
  const ordered = [
    ascKp.subLord,
    ascKp.starLord,
    ascKp.rashiLord as VedicGraha,
    moonKp.subLord,
    moonKp.starLord,
    moonKp.rashiLord as VedicGraha,
    dayLord,
  ];
  ordered.forEach((p, idx) => {
    const w = 10 - idx; // Higher weight to Lagna Sub & Star
    counts.set(p, (counts.get(p) ?? 0) + w);
  });

  const rankedRulingPlanets = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([p]) => p);

  return {
    timestampIso: new Date(utcMs).toISOString(),
    dayLord,
    moonSignLord: moonKp.rashiLord as VedicGraha,
    moonStarLord: moonKp.starLord,
    moonSubLord: moonKp.subLord,
    lagnaSignLord: ascKp.rashiLord as VedicGraha,
    lagnaStarLord: ascKp.starLord,
    lagnaSubLord: ascKp.subLord,
    rankedRulingPlanets,
  };
}
