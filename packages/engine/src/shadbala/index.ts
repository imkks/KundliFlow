import * as Astronomy from 'astronomy-engine';
import { angleDiff, norm360 } from '../angles.js';
import type { NatalChart, VedicGraha } from '../natal/types.js';
import { calculateVargaSign } from '../vargas/index.js';
import { SIGN_LORDS } from '../natal/types.js';
import { computePanchadhaFriendship, type SevenGraha } from '../friendship/index.js';
import { jdToUnixMs } from '../time/julian.js';

export interface PlanetShadbalaSubComponents {
  uchchaBala: number;
  saptavargajaBala: number;
  ojhayugmaBala: number;
  kendradiBala: number;
  drekkanaBala: number;
  natonnataBala: number;
  pakshaBala: number;
  tribhagaBala: number;
  abdaMasaVaraHoraBala: number;
  ayanaBala: number;
}

export interface PlanetShadbala {
  sthanaBala: number; // Positional
  digBala: number; // Directional
  kalaBala: number; // Temporal
  chestaBala: number; // Motional
  naisargikaBala: number; // Natural
  drikBala: number; // Aspectual
  totalShadbala: number; // in Virupas
  shadbalaInRupas: number; // 1 Rupa = 60 Virupas
  minimumRequirement: number; // in Rupas
  strengthRatio: number; // total / required
  rank: number; // 1 to 7
  ishtaPhala?: number;
  kashtaPhala?: number;
  subComponents?: PlanetShadbalaSubComponents;
}

export interface HouseBhavabala {
  house: number; // 1-12
  bhavadhipatiBala: number; // Lord's strength
  bhavDigBala: number; // Directional
  bhavDrishtiBala: number; // Aspectual
  totalBhavBala: number; // in Virupas
  bhavInRupas: number;
  rank: number; // 1 to 12
}

export interface ShadbalaResult {
  planets: Record<string, PlanetShadbala>;
  bhavas: HouseBhavabala[];
}

// Classical Parashara minimum required strengths in Rupas
export const SHADBALA_MINIMUM_REQUIREMENTS: Record<string, number> = {
  sun: 5.0,
  moon: 6.0,
  mars: 5.0,
  mercury: 7.0,
  jupiter: 6.5,
  venus: 5.5,
  saturn: 5.0,
};

/**
 * Classical BPHS Drishti Kendra / Drig Bala piecewise function (BPHS Ch. 28 & Dr. K.S. Charak)
 * Evaluates aspectual strength between aspecting planet and aspected point (in decimal degrees).
 */
export function calculateDrishtiKendra(
  aspectingPlanet: VedicGraha,
  aspectingLon: number,
  aspectedLon: number,
): number {
  const theta = norm360(aspectedLon - aspectingLon);
  if (theta < 30 || theta >= 300) return 0;

  let base = 0;
  if (theta < 60) {
    base = (theta - 30) / 2;
  } else if (theta < 90) {
    base = theta - 45;
  } else if (theta < 120) {
    base = 45 - (theta - 90) / 2;
  } else if (theta < 150) {
    base = 150 - theta;
  } else if (theta < 180) {
    base = 2 * (theta - 150);
  } else {
    // 180 to 300
    base = (300 - theta) / 2;
  }

  // Vishesha Drishti (Special Overrides)
  if (aspectingPlanet === 'mars' && ((theta >= 90 && theta <= 120) || (theta >= 210 && theta <= 240))) {
    base = Math.max(base, 60);
  } else if (aspectingPlanet === 'jupiter' && ((theta >= 120 && theta <= 150) || (theta >= 240 && theta <= 270))) {
    base = Math.max(base, 60);
  } else if (aspectingPlanet === 'saturn' && ((theta >= 60 && theta <= 90) || (theta >= 270 && theta <= 300))) {
    base = Math.max(base, 60);
  }

  return base;
}

// Fixed Parashara Naisargika Bala constants in Virupas
export const NAISARGIKA_BALA: Record<string, number> = {
  sun: 60.0,
  moon: 51.42,
  venus: 42.84,
  jupiter: 34.26,
  mercury: 25.74,
  mars: 17.16,
  saturn: 8.58,
};

// Deep Debilitation Points (Neecha) in decimal degrees
const DEEP_DEBILITATION: Record<string, number> = {
  sun: 190, // Libra 10°
  moon: 213, // Scorpio 3°
  mars: 118, // Cancer 28°
  mercury: 345, // Pisces 15°
  jupiter: 275, // Capricorn 5°
  venus: 177, // Virgo 27°
  saturn: 20, // Aries 20°
};

// Zero Dig Bala Points relative to Lagna in degrees
// Jupiter & Mercury peak at Lagna (0°), zero at 7th (180°)
// Sun & Mars peak at 10th (270°), zero at 4th (90°)
// Saturn peaks at 7th (180°), zero at Lagna (0°)
// Moon & Venus peak at 4th (90°), zero at 10th (270°)
const ZERO_DIG_BALA_OFFSET: Record<string, number> = {
  jupiter: 180,
  mercury: 180,
  sun: 90,
  mars: 90,
  saturn: 0,
  moon: 270,
  venus: 270,
};

const SEVEN_PLANETS: readonly VedicGraha[] = [
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn',
];

const MOOLATRIKONA_SPANS: Record<SevenGraha, { signIndex: number; minDeg: number; maxDeg: number }> = {
  sun: { signIndex: 4, minDeg: 0, maxDeg: 20 },
  moon: { signIndex: 1, minDeg: 4, maxDeg: 30 },
  mars: { signIndex: 0, minDeg: 0, maxDeg: 12 },
  mercury: { signIndex: 5, minDeg: 16, maxDeg: 20 },
  jupiter: { signIndex: 8, minDeg: 0, maxDeg: 10 },
  venus: { signIndex: 6, minDeg: 0, maxDeg: 15 },
  saturn: { signIndex: 10, minDeg: 0, maxDeg: 20 },
};

// BPHS Chesta Bala astronomical helper: returns heliocentric sidereal longitude for Tara grahas
function getHelioSiderealLon(planet: SevenGraha, jdUt: number, ayanamsaDeg: number): number | null {
  try {
    const bodyMap: Partial<Record<SevenGraha, Astronomy.Body>> = {
      mars: Astronomy.Body.Mars,
      mercury: Astronomy.Body.Mercury,
      jupiter: Astronomy.Body.Jupiter,
      venus: Astronomy.Body.Venus,
      saturn: Astronomy.Body.Saturn,
    };
    const body = bodyMap[planet];
    if (!body) return null;
    const astroTime = Astronomy.MakeTime(new Date(jdToUnixMs(jdUt)));
    const helioVec = Astronomy.HelioVector(body, astroTime);
    const ecl = Astronomy.Ecliptic(helioVec);
    return norm360(ecl.elon - ayanamsaDeg);
  } catch {
    return null;
  }
}

const HORA_SEQUENCE: readonly SevenGraha[] = [
  'sun', 'venus', 'mercury', 'moon', 'saturn', 'jupiter', 'mars',
];
const WEEKDAY_LORDS: readonly SevenGraha[] = [
  'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn',
];

function computeDeclinationDeg(tropicalLonDeg: number, latDeg: number = 0): number {
  const rad = Math.PI / 180;
  const eps = 23.43929 * rad;
  const lam = tropicalLonDeg * rad;
  const beta = latDeg * rad;
  const sinDelta = Math.sin(beta) * Math.cos(eps) + Math.cos(beta) * Math.sin(eps) * Math.sin(lam);
  return Math.asin(Math.max(-1, Math.min(1, sinDelta))) / rad;
}

/**
 * Computes authentic Shadbala and Bhavabala metrics conforming to classical Parashara principles (BPHS Ch. 27–39).
 */
export const computeShadbala = (natal: NatalChart): ShadbalaResult => {
  const lagnaLon = natal.lagna?.lon ?? natal.grahas.sun.lon;
  const sunLon = natal.grahas.sun.lon;
  const moonLon = natal.grahas.moon.lon;

  // Day vs night birth: Sun above horizon (Houses 7 to 12) = Day, Houses 1 to 6 = Night
  const sunHouse = Math.floor(norm360(sunLon - lagnaLon) / 30) + 1;
  const isDayBirth = sunHouse >= 7 && sunHouse <= 12;

  // Moon phase: distance between Moon and Sun (0° = Amavasya, 180° = Purnima)
  const moonSunDist = norm360(moonLon - sunLon);
  const pakshaRaw = (moonSunDist <= 180 ? moonSunDist : 360 - moonSunDist) / 3; // 0..60 Virupas
  // Classical Shukla Paksha (0..180°) = Waxing benefic Moon; Krishna Paksha (180..360°) = Waning malefic Moon
  const isBrightMoon = moonSunDist <= 180;
  // In Drik Bala (B.V. Raman / BPHS Ch. 28), Moon with >= ~25% digital illumination (Shukla Panchami to Krishna Dashami: 60°..300°) casts benefic rays
  const isMoonDrikBenefic = moonSunDist >= 60 && moonSunDist <= 300;

  // Determine Mercury's functional beneficence (conjunction with natural cruel malefics Mars/Saturn/Rahu/Ketu without benefics)
  const mercSign = natal.grahas.mercury.signIndex;
  const mercHasMaleficConj = ['mars', 'saturn', 'rahu', 'ketu'].some(
    (m) => natal.grahas[m as VedicGraha]?.signIndex === mercSign,
  );
  const mercHasBeneficConj = ['jupiter', 'venus', ...(isBrightMoon ? ['moon'] : [])].some(
    (b) => natal.grahas[b as VedicGraha]?.signIndex === mercSign,
  );
  const isMercuryBenefic = !mercHasMaleficConj || mercHasBeneficConj;

  // Panchadha Maitri (5-fold compound friendship) in D1
  const d1SignMap: Record<SevenGraha, number> = {
    sun: natal.grahas.sun.signIndex,
    moon: natal.grahas.moon.signIndex,
    mars: natal.grahas.mars.signIndex,
    mercury: natal.grahas.mercury.signIndex,
    jupiter: natal.grahas.jupiter.signIndex,
    venus: natal.grahas.venus.signIndex,
    saturn: natal.grahas.saturn.signIndex,
  };
  const panchadha = computePanchadhaFriendship(d1SignMap);

  // Local solar hour for Natonnata, Tribhaga, Vara, Hora Bala
  const utcMs = Date.parse(natal.time.birthUtc || natal.time.birthLocal);
  const utcDate = Number.isFinite(utcMs) ? new Date(utcMs) : new Date();
  const utcHour = utcDate.getUTCHours() + utcDate.getUTCMinutes() / 60 + utcDate.getUTCSeconds() / 3600;
  const localSolarHour = (((utcHour + (natal.place?.lon ?? 0) / 15) % 24) + 24) % 24;
  const distFromMidnight = Math.min(localSolarHour, 24 - localSolarHour); // 0 at midnight .. 12 at noon
  const unnataVirupas = (distFromMidnight / 12) * 60; // 0 at midnight, 60 at noon

  // Weekday & Hora lords (sunrise-to-sunrise Vara; sunrise approximated ~06:00 local solar time)
  const localHoursSinceSunrise = ((localSolarHour - 6 + 24) % 24);
  const birthLocalDate = natal.time.birthLocal.slice(0, 10);
  const localDateDow = new Date(`${birthLocalDate}T12:00:00Z`).getUTCDay();
  const baseDow = Number.isFinite(localDateDow) ? localDateDow : utcDate.getUTCDay();
  const effectiveDow = localSolarHour < 6 ? (baseDow + 6) % 7 : baseDow;
  const varaLord = WEEKDAY_LORDS[effectiveDow]!;
  const horaIndex = Math.floor(localHoursSinceSunrise) % 24;
  const varaStartHoraIdx = HORA_SEQUENCE.indexOf(varaLord);
  const horaLord = HORA_SEQUENCE[(varaStartHoraIdx + horaIndex) % 7]!;

  // Ahargana Year & Month lords from classical Kaliyuga epoch (Day 1 = Friday -> index 4 base for 0-offset cycles)
  const kaliDays = Math.floor((natal.time.julianDayUt ?? 2451545) - 588465.5);
  const yearLord = WEEKDAY_LORDS[((Math.floor(kaliDays / 360) * 3 + 4) % 7 + 7) % 7]!;
  const monthLord = WEEKDAY_LORDS[((Math.floor(kaliDays / 30) * 2 + 4) % 7 + 7) % 7]!;

  // Tribhaga Bala active lord
  let tribhagaLord: SevenGraha;
  if (isDayBirth) {
    const dayFrac = Math.min(2, Math.floor(Math.max(0, localSolarHour - 6) / 4));
    tribhagaLord = dayFrac === 0 ? 'mercury' : dayFrac === 1 ? 'sun' : 'saturn';
  } else {
    const nightHour = (localSolarHour - 18 + 24) % 24;
    const nightFrac = Math.min(2, Math.floor(nightHour / 4));
    tribhagaLord = nightFrac === 0 ? 'moon' : nightFrac === 1 ? 'venus' : 'mars';
  }

  const planetEntries = SEVEN_PLANETS.map((planet) => {
    const g = natal.grahas[planet];
    if (!g) {
      const minReq = SHADBALA_MINIMUM_REQUIREMENTS[planet] ?? 5.0;
      return {
        planet,
        sthanaBala: 120,
        digBala: 30,
        kalaBala: 100,
        chestaBala: 30,
        naisargikaBala: NAISARGIKA_BALA[planet] ?? 30,
        drikBala: 0,
        totalShadbala: 300,
        shadbalaInRupas: 5.0,
        minimumRequirement: minReq,
        strengthRatio: 1.0,
        rank: 1,
      };
    }

    // 1. Dig Bala (Directional Strength: 0 to 60 Virupas)
    const zeroPoint = norm360(lagnaLon + (ZERO_DIG_BALA_OFFSET[planet] ?? 180));
    let digArc = Math.abs(g.lon - zeroPoint);
    if (digArc > 180) digArc = 360 - digArc;
    const digBala = +(digArc / 3).toFixed(2);

    // 2. Sthana Bala (Uchcha + Saptavargaja + Ojhayugma + Kendradi + Drekkana)
    // 2a. Uchcha Bala (0 to 60 Virupas)
    const debilLon = DEEP_DEBILITATION[planet] ?? 180;
    let uchchaDist = norm360(g.lon - debilLon);
    if (uchchaDist > 180) uchchaDist = 360 - uchchaDist;
    const uchchaBala = +(uchchaDist / 3).toFixed(2);

    // 2b. Saptavargaja Bala (D1, D2, D3, D7, D9, D12, D30 with BPHS Panchadha Maitri weights)
    const vargasToCheck = ['D1', 'D2', 'D3', 'D7', 'D9', 'D12', 'D30'] as const;
    const moolCfg = MOOLATRIKONA_SPANS[planet as SevenGraha];
    let saptavargajaBala = 0;
    for (const v of vargasToCheck) {
      const vSign = calculateVargaSign(g.lon, v);
      const vLord = SIGN_LORDS[vSign] as SevenGraha;
      if (
        v === 'D1' &&
        moolCfg &&
        vSign === moolCfg.signIndex &&
        g.degInSign >= moolCfg.minDeg &&
        g.degInSign < moolCfg.maxDeg
      ) {
        saptavargajaBala += 45;
      } else if (vLord === planet) {
        saptavargajaBala += 30;
      } else {
        const rel = panchadha[planet as SevenGraha]?.[vLord] ?? 'neutral';
        if (rel === 'great_friend') saptavargajaBala += 22.5;
        else if (rel === 'friend') saptavargajaBala += 15;
        else if (rel === 'neutral') saptavargajaBala += 7.5;
        else if (rel === 'enemy') saptavargajaBala += 3.75;
        else saptavargajaBala += 1.875;
      }
    }
    saptavargajaBala = +saptavargajaBala.toFixed(2);

    // 2c. Kendradi Bala (Kendra: 60, Panaphara: 30, Apoklima: 15)
    const houseFromLagna = g.houses?.houseFromLagna ?? (Math.floor(norm360(g.lon - lagnaLon) / 30) + 1);
    let kendradiBala = 15;
    if ([1, 4, 7, 10].includes(houseFromLagna)) kendradiBala = 60;
    else if ([2, 5, 8, 11].includes(houseFromLagna)) kendradiBala = 30;

    // 2d. Ojhayugmarasyamsa Bala (D1 + D9 sign oddity: Moon/Venus even=15 each; others odd=15 each)
    const d1Odd = g.signIndex % 2 === 0;
    const d9Odd = calculateVargaSign(g.lon, 'D9') % 2 === 0;
    const prefersEven = planet === 'moon' || planet === 'venus';
    const ojhayugmaBala =
      ((prefersEven ? !d1Odd : d1Odd) ? 15 : 0) + ((prefersEven ? !d9Odd : d9Odd) ? 15 : 0);

    // 2e. Drekkana Bala (+15 if planet matches its gender decan)
    const decan = g.degInSign < 10 ? 1 : g.degInSign < 20 ? 2 : 3;
    const drekkanaBala =
      ((planet === 'sun' || planet === 'mars' || planet === 'jupiter') && decan === 1) ||
      ((planet === 'mercury' || planet === 'saturn') && decan === 2) ||
      ((planet === 'moon' || planet === 'venus') && decan === 3)
        ? 15
        : 0;

    const sthanaBala = +(
      uchchaBala +
      saptavargajaBala +
      kendradiBala +
      ojhayugmaBala +
      drekkanaBala
    ).toFixed(2);

    // 3. Kala Bala (Natonnata + Paksha + Tribhaga + Abda/Masa/Vara/Hora + Ayana)
    let natonnataBala = 60; // Mercury always 60
    if (planet === 'sun' || planet === 'jupiter' || planet === 'venus') {
      natonnataBala = +unnataVirupas.toFixed(2);
    } else if (planet === 'moon' || planet === 'mars' || planet === 'saturn') {
      natonnataBala = +(60 - unnataVirupas).toFixed(2);
    }

    const planetBenefic =
      planet === 'jupiter' ||
      planet === 'venus' ||
      (planet === 'moon' && isBrightMoon) ||
      (planet === 'mercury' && isMercuryBenefic);
    const pakshaBala = +(planetBenefic ? pakshaRaw : 60 - pakshaRaw).toFixed(2);

    const tribhagaBala = planet === 'jupiter' || planet === tribhagaLord ? 60 : 0;

    let abdaMasaVaraHoraBala = 0;
    if (planet === yearLord) abdaMasaVaraHoraBala += 15;
    if (planet === monthLord) abdaMasaVaraHoraBala += 30;
    if (planet === varaLord) abdaMasaVaraHoraBala += 45;
    if (planet === horaLord) abdaMasaVaraHoraBala += 60;

    // Exact Equatorial Declination Ayana Bala (BPHS Ch. 27 v.15-17)
    const declDeg = computeDeclinationDeg(g.tropicalLon ?? g.lon, g.lat ?? 0);
    const clampedDecl = Math.max(-24, Math.min(24, declDeg));
    let ayanaRaw = 30;
    if (planet === 'sun' || planet === 'mars' || planet === 'jupiter' || planet === 'venus') {
      ayanaRaw = ((24 + clampedDecl) / 48) * 60;
    } else if (planet === 'moon' || planet === 'saturn') {
      ayanaRaw = ((24 - clampedDecl) / 48) * 60;
    } else {
      ayanaRaw = ((24 + Math.abs(clampedDecl)) / 48) * 60;
    }
    const ayanaBala = +(planet === 'sun' ? ayanaRaw * 2 : ayanaRaw).toFixed(2); // Sun's Ayana Bala is doubled per BPHS

    const kalaBala = +(
      natonnataBala +
      pakshaBala +
      tribhagaBala +
      abdaMasaVaraHoraBala +
      ayanaBala
    ).toFixed(2);

    // 4. Chesta Bala (BPHS Ch. 27 v.21-25 using Seeghrochcha & Mean/Heliocentric longitudes)
    let chestaBala = 30;
    if (planet === 'sun') {
      chestaBala = +Math.min(60, ayanaRaw).toFixed(2); // Sun's Chesta Bala = single Ayana Bala
    } else if (planet === 'moon') {
      chestaBala = +Math.min(60, pakshaRaw).toFixed(2); // Moon's Chesta Bala = Paksha Bala
    } else {
      const helioSid = getHelioSiderealLon(planet as SevenGraha, natal.time.julianDayUt, natal.ayanamsa.value);
      if (helioSid !== null) {
        const isInferior = planet === 'mercury' || planet === 'venus';
        const meanLon = isInferior ? sunLon : helioSid;
        const seeghrochcha = isInferior ? helioSid : sunLon;
        const midLon = norm360(g.lon + angleDiff(meanLon, g.lon) / 2);
        const chestaKendra = Math.abs(angleDiff(seeghrochcha, midLon));
        chestaBala = +(chestaKendra / 3).toFixed(2);
      } else if (g.retrograde) {
        chestaBala = 54;
      } else {
        chestaBala = 25;
      }
    }

    // 5. Naisargika Bala
    const naisargikaBala = NAISARGIKA_BALA[planet] ?? 30;

    // 6. Drik Bala (Aspectual strength per BPHS Ch. 28)
    let beneficAspects = 0;
    let maleficAspects = 0;
    for (const aspPlanet of SEVEN_PLANETS) {
      if (aspPlanet === planet) continue;
      const aspG = natal.grahas[aspPlanet];
      if (!aspG) continue;
      const aspectVal = calculateDrishtiKendra(aspPlanet, aspG.lon, g.lon);
      const isAspBenefic =
        aspPlanet === 'jupiter' ||
        aspPlanet === 'venus' ||
        (aspPlanet === 'mercury' && isMercuryBenefic) ||
        (aspPlanet === 'moon' && isMoonDrikBenefic);
      if (isAspBenefic) {
        beneficAspects += aspectVal;
      } else {
        maleficAspects += aspectVal;
      }
    }
    const drikBala = +((beneficAspects - maleficAspects) / 4).toFixed(2);

    const total = sthanaBala + digBala + kalaBala + chestaBala + naisargikaBala + drikBala;
    const inRupas = +(total / 60).toFixed(2);
    const minReq = SHADBALA_MINIMUM_REQUIREMENTS[planet] ?? 5.0;
    const ratio = +(inRupas / minReq).toFixed(2);

    // Ishta Phala & Kashta Phala (BPHS Ch. 27 v.37-38)
    const ishtaPhala = +Math.sqrt(Math.max(0, uchchaBala) * Math.max(0, chestaBala)).toFixed(2);
    const kashtaPhala = +Math.sqrt(Math.max(0, 60 - uchchaBala) * Math.max(0, 60 - chestaBala)).toFixed(2);

    return {
      planet,
      sthanaBala,
      digBala,
      kalaBala,
      chestaBala,
      naisargikaBala,
      drikBala,
      totalShadbala: +total.toFixed(2),
      shadbalaInRupas: inRupas,
      minimumRequirement: minReq,
      strengthRatio: ratio,
      rank: 1,
      ishtaPhala,
      kashtaPhala,
      subComponents: {
        uchchaBala,
        saptavargajaBala,
        ojhayugmaBala,
        kendradiBala,
        drekkanaBala,
        natonnataBala,
        pakshaBala,
        tribhagaBala,
        abdaMasaVaraHoraBala,
        ayanaBala,
      },
    };
  });

  // Sort by strength ratio descending to assign ranks 1 to 7
  planetEntries.sort((a, b) => b.strengthRatio - a.strengthRatio);
  planetEntries.forEach((p, idx) => {
    p.rank = idx + 1;
  });

  const planetsRecord: Record<string, PlanetShadbala> = {};

  for (const p of planetEntries) {
    planetsRecord[p.planet] = p;
  }

  // 12 Bhavas Bhavabala derived from house lords, dig, and aspects
  const bhavas: HouseBhavabala[] = [];
  const lagnaSignIndex = natal.lagna?.signIndex ?? 0;

  for (let h = 1; h <= 12; h++) {
    const houseSign = (lagnaSignIndex + h - 1) % 12;
    const lord = SIGN_LORDS[houseSign]!;
    const lordShadbala = planetsRecord[lord]?.totalShadbala ?? 350;
    const midHouseLon = norm360(lagnaLon + (h - 1) * 30);

    // Bhava Dig Bala per Section 8.5
    // Dwipada (2, 5, 6, 10, 8) -> C7 (180°), Chatushpada (0, 1, 4, 8, 9) -> C4 (90°),
    // Keeta (3, 7) -> C1 (0°), Jalachara (11, 9) -> C10 (270°)
    let refLon = norm360(lagnaLon + 180); // Default Dwipada -> Descendant
    if ([0, 1, 4].includes(houseSign)) {
      refLon = norm360(lagnaLon + 90); // Chatushpada -> Nadir (4th)
    } else if ([3, 7].includes(houseSign)) {
      refLon = lagnaLon; // Keeta -> Lagna (1st)
    } else if (houseSign === 11) {
      refLon = norm360(lagnaLon + 270); // Jalachara -> Zenith (10th)
    }

    let alpha = Math.abs(midHouseLon - refLon);
    if (alpha > 180) alpha = 360 - alpha;
    const dig = +(alpha / 3).toFixed(2);

    // Bhava Drishti Bala: Net aspect cast onto Bhava Madhya per Section 8.5
    let bBenefic = 0;
    let bMalefic = 0;
    for (const aspPlanet of SEVEN_PLANETS) {
      const aspG = natal.grahas[aspPlanet];
      if (!aspG) continue;
      const aspectVal = calculateDrishtiKendra(aspPlanet, aspG.lon, midHouseLon);
      const isAspBenefic =
        aspPlanet === 'jupiter' || aspPlanet === 'venus' || aspPlanet === 'mercury' || aspPlanet === 'moon';
      if (isAspBenefic) bBenefic += aspectVal;
      else bMalefic += aspectVal;
    }
    const drishti = +((bBenefic - bMalefic) / 4).toFixed(2);
    const total = +(lordShadbala + dig + drishti).toFixed(2);

    bhavas.push({
      house: h,
      bhavadhipatiBala: lordShadbala,
      bhavDigBala: dig,
      bhavDrishtiBala: drishti,
      totalBhavBala: total,
      bhavInRupas: +(total / 60).toFixed(2),
      rank: 1,
    });
  }

  // Sort bhavas by total strength to assign ranks 1 to 12
  const sortedBhavas = [...bhavas].sort((a, b) => b.totalBhavBala - a.totalBhavBala);
  sortedBhavas.forEach((b, idx) => {
    const orig = bhavas.find((origB) => origB.house === b.house);
    if (orig) orig.rank = idx + 1;
  });

  return {
    planets: planetsRecord,
    bhavas,
  };
};

export * from './bhavabala.js';


