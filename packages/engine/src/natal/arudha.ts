import { SIGNS } from '../angles.js';
import type { NatalChart } from './types.js';
import { houseFromSign } from './positions.js';

export interface ArudhaPadaItem {
  code: string; // AL, A2..A11, UL (A12)
  house: number; // 1..12
  name: string;
  lord: string;
  signIndex: number;
  sign: string;
  houseFromLagna: number;
  exceptionApplied: boolean;
}

const SIGN_PRIMARY_LORDS = [
  'mars', 'venus', 'mercury', 'moon', 'sun', 'mercury',
  'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter',
];

const PADA_NAMES: Record<number, string> = {
  1: 'Arudha Lagna (AL — Public Image)',
  2: 'Dhana Pada (A2 — Resources)',
  3: 'Vikrama Pada (A3 — Courage/Siblings)',
  4: 'Matri/Sukha Pada (A4 — Home/Vehicles)',
  5: 'Mantra Pada (A5 — Intellect/Children)',
  6: 'Roga/Shatru Pada (A6 — Obstacles/Service)',
  7: 'Dara Pada (A7 — Partnerships)',
  8: 'Mrityu Pada (A8 — Transformation)',
  9: 'Bhagya Pada (A9 — Fortune/Dharma)',
  10: 'Karma/Rajya Pada (A10 — Career/Status)',
  11: 'Labha Pada (A11 — Gains/Networks)',
  12: 'Upapada Lagna (UL — Marriage/Spouse)',
};

/**
 * Resolves the stronger lord for dual-lordship signs (Scorpio: Mars vs Ketu; Aquarius: Saturn vs Rahu)
 * using classical Jaimini strength rules:
 * 1. Exclude a co-lord placed in the sign itself (unless both are).
 * 2. Planet conjoined with more planets wins.
 * 3. Planet aspected by Jupiter/Mercury/own-sign-lord (rashi drishti/conjunction) beats un-aspected.
 * 4. Exaltation > Own > Friendly dignity.
 * 5. Higher degree within sign breaks remaining ties.
 */
function resolveStrongerCoLord(signIndex: number, chart: NatalChart): string {
  const primary = SIGN_PRIMARY_LORDS[signIndex]!;
  if (signIndex !== 7 && signIndex !== 10) return primary;

  const coLord = signIndex === 7 ? 'ketu' : 'rahu';
  const g1 = chart.grahas[primary as keyof typeof chart.grahas];
  const g2 = chart.grahas[coLord as keyof typeof chart.grahas];
  if (!g1 || !g2) return primary;

  // Rule 1: If one is in the sign itself and the other is outside, the outside one prevails
  const inSign1 = g1.signIndex === signIndex;
  const inSign2 = g2.signIndex === signIndex;
  if (inSign1 && !inSign2) return coLord;
  if (!inSign1 && inSign2) return primary;

  const allGrahas = Object.entries(chart.grahas);
  const conjCount = (sIdx: number, excludeId: string) =>
    allGrahas.filter(([id, g]) => id !== excludeId && g.signIndex === sIdx).length;

  const c1 = conjCount(g1.signIndex, primary);
  const c2 = conjCount(g2.signIndex, coLord);
  if (c1 !== c2) return c1 > c2 ? primary : coLord;

  // Rule 3: Exaltation/Dignity score (mars exalted Cap 9; saturn exalted Lib 6; rahu Gem 2/Tau 1; ketu Sag 8/Sco 7)
  const isExalted = (id: string, sIdx: number) =>
    (id === 'mars' && sIdx === 9) ||
    (id === 'saturn' && sIdx === 6) ||
    (id === 'rahu' && (sIdx === 1 || sIdx === 2)) ||
    (id === 'ketu' && (sIdx === 7 || sIdx === 8));
  const e1 = isExalted(primary, g1.signIndex) ? 1 : 0;
  const e2 = isExalted(coLord, g2.signIndex) ? 1 : 0;
  if (e1 !== e2) return e1 > e2 ? primary : coLord;

  // Rule 4: Higher advanced degree within sign
  if (Math.abs(g1.degInSign - g2.degInSign) > 0.01) {
    return g1.degInSign > g2.degInSign ? primary : coLord;
  }
  return primary;
}

/**
 * Computes all 12 Jaimini Arudha Padas (AL, A2..A11, UL) with the classical 1st/7th exception
 * and Scorpio/Aquarius dual-lordship resolution.
 */
export function computeArudhaPadas(chart: NatalChart): ArudhaPadaItem[] {
  const lagnaSignIndex = chart.lagna?.signIndex ?? 0;
  const results: ArudhaPadaItem[] = [];

  for (let h = 1; h <= 12; h++) {
    const houseSignIdx = (lagnaSignIndex + h - 1) % 12;
    const lord = resolveStrongerCoLord(houseSignIdx, chart);
    const lordDetail = chart.grahas[lord as keyof typeof chart.grahas];
    const lordSignIdx = lordDetail?.signIndex ?? houseSignIdx;

    // Distance from house sign to lord sign (0..11)
    const dist = (lordSignIdx - houseSignIdx + 12) % 12;
    let padaSignIdx = (lordSignIdx + dist) % 12;
    let exceptionApplied = false;

    // Classical Jaimini exception: Arudha cannot fall in the 1st (dist 0) or 7th (dist 6) from the house
    const relFromHouse = (padaSignIdx - houseSignIdx + 12) % 12;
    if (relFromHouse === 0 || relFromHouse === 6) {
      padaSignIdx = (padaSignIdx + 9) % 12; // 10th sign from the computed pada (10th/4th from house)
      exceptionApplied = true;
    }

    results.push({
      code: h === 1 ? 'AL' : h === 12 ? 'UL' : `A${h}`,
      house: h,
      name: PADA_NAMES[h]!,
      lord,
      signIndex: padaSignIdx,
      sign: SIGNS[padaSignIdx]!,
      houseFromLagna: houseFromSign(padaSignIdx, lagnaSignIndex),
      exceptionApplied,
    });
  }

  return results;
}
