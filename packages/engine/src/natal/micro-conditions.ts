import { angleDiff, norm360, SIGNS } from '../angles.js';
import { calculateVargaSign } from '../vargas/index.js';
import { NAKSHATRA_LORDS } from '../dasha/vimshottari.js';
import { SIGN_LORDS, type NatalChart, type VedicGraha } from './types.js';
import { computePanchang } from '../panchang/index.js';

export interface GrahaYuddhaPair {
  winner: VedicGraha;
  loser: VedicGraha;
  separationDeg: number;
  sign: string;
  houseFromLagna: number;
  reason: string;
}

export interface YogiAvayogiResult {
  yogiPointLon: number;
  yogiPointSign: string;
  yogiPlanet: VedicGraha;
  duplicateYogi: VedicGraha; // Sign lord of Yogi Point (Sahayogi)
  avayogiPointLon: number;
  avayogiPlanet: VedicGraha;
  avayogiSignLord: VedicGraha;
  tithiIndex: number; // 1..15 within paksha
  tithiName: string;
  dagdhaRashis: Array<{ sign: string; signIndex: number; houseFromLagna: number }>;
  planetsInDagdhaRashi: VedicGraha[];
}

export interface MrityuBhagaHit {
  body: string; // graha or 'lagna'
  sign: string;
  degInSign: number;
  mrityuDeg: number;
  orbDeg: number;
  severity: 'exact' | 'close';
  houseFromLagna: number;
}

export interface SensitiveNavamshaDrekkana {
  point: 'lagna' | 'moon';
  navamsha64Sign: string;
  navamsha64SignIndex: number;
  khara64Lord: VedicGraha;
  drekkana22Sign: string;
  drekkana22SignIndex: number;
  khara22Lord: VedicGraha;
  natalPlanetsIn64th: VedicGraha[];
  natalPlanetsIn22nd: VedicGraha[];
}

export interface MicroConditionsResult {
  planetaryWars: GrahaYuddhaPair[];
  yogiAvayogi: YogiAvayogiResult;
  mrityuBhagaHits: MrityuBhagaHit[];
  navamsha64AndDrekkana22: {
    fromLagna: SensitiveNavamshaDrekkana;
    fromMoon: SensitiveNavamshaDrekkana;
  };
  summaryFlags: string[];
}

const WAR_PLANETS: readonly VedicGraha[] = ['mars', 'mercury', 'jupiter', 'venus', 'saturn'];
const NINE_GRAHAS: readonly VedicGraha[] = [
  'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
];

// Classical Phaladeepika / Jataka Parijata Mrityu Bhaga degrees per sign (Aries=0 .. Pisces=11)
export const MRITYU_BHAGA_TABLE: Record<string, readonly number[]> = {
  sun:     [20, 9, 12, 6, 8, 24, 16, 17, 22, 2, 3, 23],
  moon:    [26, 12, 13, 25, 24, 11, 26, 14, 13, 25, 5, 12],
  mars:    [19, 28, 25, 23, 29, 28, 14, 21, 2, 15, 11, 6],
  mercury: [15, 14, 13, 12, 8, 18, 20, 10, 21, 22, 7, 5],
  jupiter: [19, 29, 12, 27, 6, 4, 13, 10, 17, 11, 15, 28],
  venus:   [28, 15, 11, 17, 10, 13, 4, 6, 27, 12, 29, 19],
  saturn:  [10, 4, 7, 9, 12, 16, 3, 18, 28, 14, 13, 15],
  rahu:    [14, 13, 12, 11, 24, 23, 22, 21, 10, 20, 18, 8],
  ketu:    [8, 18, 20, 10, 21, 22, 23, 24, 11, 12, 13, 14],
  lagna:   [1, 9, 22, 22, 25, 2, 4, 23, 18, 20, 24, 10],
};

// Classical Dagdha Rashi (Burnt Signs) by Tithi number within Paksha (1..15, 0-based signs Aries=0..Pisces=11)
const DAGDHA_RASHIS_BY_TITHI: Record<number, number[]> = {
  1: [6, 9],
  2: [8, 11],
  3: [4, 9],
  4: [1, 10],
  5: [2, 5],
  6: [0, 4],
  7: [3, 8],
  8: [2, 5],
  9: [4, 10],
  10: [4, 10],
  11: [8, 11],
  12: [6, 9],
  13: [1, 4],
  14: [2, 5, 8, 11],
  15: [],
};

function computeDeclinationDeg(tropicalLonDeg: number, latDeg: number = 0): number {
  const rad = Math.PI / 180;
  const eps = 23.43929 * rad;
  const lam = tropicalLonDeg * rad;
  const beta = latDeg * rad;
  const sinDelta = Math.sin(beta) * Math.cos(eps) + Math.cos(beta) * Math.sin(eps) * Math.sin(lam);
  return Math.asin(Math.max(-1, Math.min(1, sinDelta))) / rad;
}

/**
 * Computes classical micro-conditions:
 * 1. Graha Yuddha (Planetary War <= 1° with northern declination victor)
 * 2. Yogi / Duplicate Yogi / Avayogi / Tithi Dagdha Rashi
 * 3. Mrityu Bhaga fatal degree hits
 * 4. 64th Navamsha & 22nd Drekkana (Khara lords) from both Lagna and Moon
 */
export function computeMicroConditions(natal: NatalChart): MicroConditionsResult {
  const lagnaSignIndex = natal.lagna?.signIndex ?? 0;

  // 1. Graha Yuddha (Planetary War among Mars, Mercury, Jupiter, Venus, Saturn within 1.0°)
  const planetaryWars: GrahaYuddhaPair[] = [];
  for (let i = 0; i < WAR_PLANETS.length; i++) {
    for (let j = i + 1; j < WAR_PLANETS.length; j++) {
      const p1 = WAR_PLANETS[i]!;
      const p2 = WAR_PLANETS[j]!;
      const g1 = natal.grahas[p1];
      const g2 = natal.grahas[p2];
      const sep = Math.abs(angleDiff(g1.lon, g2.lon));
      if (sep <= 1.0) {
        const d1 = computeDeclinationDeg(g1.tropicalLon ?? g1.lon, g1.lat ?? 0);
        const d2 = computeDeclinationDeg(g2.tropicalLon ?? g2.lon, g2.lat ?? 0);
        // Surya Siddhanta / BPHS convention: more northern declination (or brighter Venus) wins
        let winner: VedicGraha;
        let loser: VedicGraha;
        let reason: string;
        if (Math.abs(d1 - d2) >= 0.02) {
          winner = d1 > d2 ? p1 : p2;
          loser = d1 > d2 ? p2 : p1;
          reason = `${winner} has higher northern declination (${Math.max(d1, d2).toFixed(2)}° vs ${Math.min(d1, d2).toFixed(2)}°)`;
        } else if (p1 === 'venus' || p2 === 'venus') {
          winner = 'venus';
          loser = p1 === 'venus' ? p2 : p1;
          reason = 'Venus wins near-exact declination tie by brightness';
        } else {
          winner = g1.lon < g2.lon ? p1 : p2;
          loser = g1.lon < g2.lon ? p2 : p1;
          reason = `${winner} leads in zodiacal arc during near-zero declination delta`;
        }
        planetaryWars.push({
          winner,
          loser,
          separationDeg: Number(sep.toFixed(2)),
          sign: g1.sign,
          houseFromLagna: g1.houses.houseFromLagna,
          reason,
        });
      }
    }
  }

  // 2. Yogi, Duplicate Yogi (Sahayogi), Avayogi & Dagdha Rashi
  const sunLon = natal.grahas.sun.lon;
  const moonLon = natal.grahas.moon.lon;
  const yogiPointLon = norm360(sunLon + moonLon + 93.3333333333); // + 3s 3°20'
  const yogiSignIdx = Math.floor(yogiPointLon / 30);
  const yogiNakIdx = Math.floor(yogiPointLon / (360 / 27));
  const yogiPlanet = NAKSHATRA_LORDS[yogiNakIdx]!;
  const duplicateYogi = SIGN_LORDS[yogiSignIdx]!;

  const avayogiPointLon = norm360(yogiPointLon + 186.6666666667); // 6s 6°40'
  const avayogiNakIdx = Math.floor(avayogiPointLon / (360 / 27));
  const avayogiSignIdx = Math.floor(avayogiPointLon / 30);
  const avayogiPlanet = NAKSHATRA_LORDS[avayogiNakIdx]!;
  const avayogiSignLord = SIGN_LORDS[avayogiSignIdx]!;

  const panchang = computePanchang(sunLon, moonLon, 0);
  const rawTithi = panchang.tithi.index; // 1..30
  const pakshaTithi = rawTithi > 15 ? rawTithi - 15 : rawTithi;
  const dagdhaIndices = rawTithi === 15 || rawTithi === 30 ? [] : DAGDHA_RASHIS_BY_TITHI[pakshaTithi] ?? [];
  const dagdhaRashis = dagdhaIndices.map((idx) => ({
    sign: SIGNS[idx]!,
    signIndex: idx,
    houseFromLagna: ((idx - lagnaSignIndex + 12) % 12) + 1,
  }));
  const dagdhaSet = new Set(dagdhaIndices);
  const planetsInDagdhaRashi = NINE_GRAHAS.filter((p) => dagdhaSet.has(natal.grahas[p].signIndex));

  const yogiAvayogi: YogiAvayogiResult = {
    yogiPointLon: Number(yogiPointLon.toFixed(2)),
    yogiPointSign: SIGNS[yogiSignIdx]!,
    yogiPlanet,
    duplicateYogi,
    avayogiPointLon: Number(avayogiPointLon.toFixed(2)),
    avayogiPlanet,
    avayogiSignLord,
    tithiIndex: pakshaTithi,
    tithiName: panchang.tithi.name,
    dagdhaRashis,
    planetsInDagdhaRashi,
  };

  // 3. Mrityu Bhaga hits
  const mrityuBhagaHits: MrityuBhagaHit[] = [];
  for (const body of NINE_GRAHAS) {
    const g = natal.grahas[body];
    const mbDeg = MRITYU_BHAGA_TABLE[body]?.[g.signIndex];
    if (mbDeg === undefined) continue;
    const orb = Math.abs(g.degInSign - mbDeg);
    if (orb <= 1.5) {
      mrityuBhagaHits.push({
        body,
        sign: g.sign,
        degInSign: Number(g.degInSign.toFixed(2)),
        mrityuDeg: mbDeg,
        orbDeg: Number(orb.toFixed(2)),
        severity: orb <= 0.75 ? 'exact' : 'close',
        houseFromLagna: g.houses.houseFromLagna,
      });
    }
  }
  if (natal.lagna) {
    const mbDeg = MRITYU_BHAGA_TABLE.lagna?.[natal.lagna.signIndex];
    if (mbDeg !== undefined) {
      const orb = Math.abs(natal.lagna.degInSign - mbDeg);
      if (orb <= 1.5) {
        mrityuBhagaHits.push({
          body: 'lagna',
          sign: natal.lagna.sign,
          degInSign: Number(natal.lagna.degInSign.toFixed(2)),
          mrityuDeg: mbDeg,
          orbDeg: Number(orb.toFixed(2)),
          severity: orb <= 0.75 ? 'exact' : 'close',
          houseFromLagna: 1,
        });
      }
    }
  }

  // 4. 64th Navamsha & 22nd Drekkana from Lagna and Moon
  const computeSensitive = (point: 'lagna' | 'moon', lon: number): SensitiveNavamshaDrekkana => {
    const lon8th = norm360(lon + 210);
    const d9Sign64 = calculateVargaSign(lon8th, 'D9');
    const d3Sign22 = calculateVargaSign(lon8th, 'D3');
    const natalPlanetsIn64th = NINE_GRAHAS.filter(
      (p) => calculateVargaSign(natal.grahas[p].lon, 'D9') === d9Sign64,
    );
    const natalPlanetsIn22nd = NINE_GRAHAS.filter(
      (p) => calculateVargaSign(natal.grahas[p].lon, 'D3') === d3Sign22,
    );

    return {
      point,
      navamsha64Sign: SIGNS[d9Sign64]!,
      navamsha64SignIndex: d9Sign64,
      khara64Lord: SIGN_LORDS[d9Sign64]!,
      drekkana22Sign: SIGNS[d3Sign22]!,
      drekkana22SignIndex: d3Sign22,
      khara22Lord: SIGN_LORDS[d3Sign22]!,
      natalPlanetsIn64th,
      natalPlanetsIn22nd,
    };
  };

  const navamsha64AndDrekkana22 = {
    fromLagna: computeSensitive('lagna', natal.lagna?.lon ?? moonLon),
    fromMoon: computeSensitive('moon', moonLon),
  };

  const summaryFlags: string[] = [];
  for (const w of planetaryWars) {
    summaryFlags.push(`Graha Yuddha in ${w.sign} (H${w.houseFromLagna}): ${w.winner} defeats ${w.loser} (${w.separationDeg}° orb)`);
  }
  summaryFlags.push(`Yogi=${yogiPlanet}, DuplicateYogi=${duplicateYogi}, Avayogi=${avayogiPlanet}`);
  if (planetsInDagdhaRashi.length > 0) {
    summaryFlags.push(`Dagdha Rashi (${panchang.tithi.name}): ${planetsInDagdhaRashi.join(', ')}`);
  }
  for (const mb of mrityuBhagaHits) {
    summaryFlags.push(`Mrityu Bhaga (${mb.severity}): ${mb.body} at ${mb.degInSign}° ${mb.sign} (MB ${mb.mrityuDeg}°, orb ${mb.orbDeg}°)`);
  }

  return {
    planetaryWars,
    yogiAvayogi,
    mrityuBhagaHits,
    navamsha64AndDrekkana22,
    summaryFlags,
  };
}
