import { norm360, angleDiff, signOf, nakshatraOf, SIGNS } from '../angles.js';
import { houseFromSign } from './positions.js';
import type { NatalChart, VedicGraha } from './types.js';
import type { TransitOverview } from '../transits/index.js';
import { calculateKpPlacement } from '../kp/sublords.js';

export interface BhriguBinduResult {
  lon: number;
  sign: string;
  signIndex: number;
  degInSign: number;
  nakshatra: string;
  starLord: VedicGraha;
  subLord: VedicGraha;
  houseFromLagna: number;
  houseFromMoon: number;
  planetsNearBindu: Array<{ planet: VedicGraha; orbDeg: number }>;
}

export interface BnnDirectionalLink {
  planet: VedicGraha;
  sign: string;
  degInSign: number;
  linkType: 'conjunct' | 'trine_ahead' | 'trine_behind' | 'next_2nd' | 'prev_12th' | 'opposite_7th' | 'upachaya_3_11' | 'retro_prev';
  strength: 'primary' | 'secondary';
}

export interface BnnKarakaChain {
  karaka: VedicGraha;
  theme: string;
  sign: string;
  degInSign: number;
  retrograde: boolean;
  sameSign: BnnDirectionalLink[];
  trineFlowAhead: BnnDirectionalLink[];
  trineFlowBehind: BnnDirectionalLink[];
  support2ndAnd12th: BnnDirectionalLink[];
  opposite7th: BnnDirectionalLink[];
  retroLinks: BnnDirectionalLink[];
  summary: string;
}

export interface BnnTransitActivation {
  transitPlanet: VedicGraha;
  target: string; // e.g. 'bhriguBindu' or natal karaka
  relation: 'conjunct' | 'trine' | 'opposition' | '2nd' | '12th';
  orbDeg?: number;
  note: string;
}

export interface BnnAnalysisResult {
  bhriguBindu: BhriguBinduResult;
  elementalTrines: Array<{
    element: 'Fire' | 'Earth' | 'Air' | 'Water';
    signs: [string, string, string];
    degreeOrderedPlanets: Array<{ planet: VedicGraha; sign: string; degInSign: number; retrograde: boolean }>;
  }>;
  karakaChains: Record<string, BnnKarakaChain>;
  transitActivations: BnnTransitActivation[];
}

const NINE_GRAHAS: readonly VedicGraha[] = [
  'sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu',
];

const ELEMENTS: Array<{ element: 'Fire' | 'Earth' | 'Air' | 'Water'; signIndices: [number, number, number] }> = [
  { element: 'Fire', signIndices: [0, 4, 8] },
  { element: 'Earth', signIndices: [1, 5, 9] },
  { element: 'Air', signIndices: [2, 6, 10] },
  { element: 'Water', signIndices: [3, 7, 11] },
];

const KARAKA_THEMES: Array<{ karaka: VedicGraha; theme: string }> = [
  { karaka: 'jupiter', theme: 'Jeeva Karaka (Self, Wisdom & Children)' },
  { karaka: 'saturn', theme: 'Karma Karaka (Career, Effort & Longevity)' },
  { karaka: 'venus', theme: 'Wealth, Spouse (Male Chart) & Comforts' },
  { karaka: 'mars', theme: 'Husband (Female Chart), Courage & Property' },
  { karaka: 'mercury', theme: 'Intellect, Education, Trade & Communication' },
  { karaka: 'moon', theme: 'Mind, Travel, Changes & Mother' },
  { karaka: 'sun', theme: 'Soul, Father, Authority & Status' },
];

/**
 * Computes the Bhrigu Bindu (exact Rahu-to-Moon midpoint) and checks natal conjunctions.
 */
export function computeBhriguBindu(natal: NatalChart): BhriguBinduResult {
  const rahuLon = natal.grahas.rahu.lon;
  const moonLon = natal.grahas.moon.lon;
  const spanFromRahuToMoon = norm360(moonLon - rahuLon);
  const bbLon = norm360(rahuLon + spanFromRahuToMoon / 2);

  const s = signOf(bbLon);
  const nak = nakshatraOf(bbLon);
  const kp = calculateKpPlacement(bbLon);
  const lagnaSignIndex = natal.lagna?.signIndex ?? 0;

  const planetsNearBindu: Array<{ planet: VedicGraha; orbDeg: number }> = [];
  for (const p of NINE_GRAHAS) {
    const g = natal.grahas[p];
    const orb = Math.abs(angleDiff(g.lon, bbLon));
    if (orb <= 5.0 || g.signIndex === s.signIndex) {
      planetsNearBindu.push({ planet: p, orbDeg: Number(orb.toFixed(2)) });
    }
  }
  planetsNearBindu.sort((a, b) => a.orbDeg - b.orbDeg);

  return {
    lon: Number(bbLon.toFixed(4)),
    sign: s.sign,
    signIndex: s.signIndex,
    degInSign: Number(s.degInSign.toFixed(2)),
    nakshatra: nak.nakshatra,
    starLord: kp.starLord,
    subLord: kp.subLord,
    houseFromLagna: houseFromSign(s.signIndex, lagnaSignIndex),
    houseFromMoon: houseFromSign(s.signIndex, natal.grahas.moon.signIndex),
    planetsNearBindu,
  };
}

/**
 * Full Bhrigu Nandi Nadi (BNN) engine:
 * - Degree-ordered 1-5-9 directional planetary flows
 * - 2nd (ahead/support), 12th (behind), 7th (opposite), and 3/11 upachaya links
 * - Retrograde previous-sign influence rule
 * - Slow transit activations onto Bhrigu Bindu and Karakas
 */
export function computeBnnAnalysis(natal: NatalChart, transits?: TransitOverview | null): BnnAnalysisResult {
  const bhriguBindu = computeBhriguBindu(natal);

  const planetEntries = NINE_GRAHAS.map((p) => {
    const g = natal.grahas[p];
    return {
      planet: p,
      signIndex: g.signIndex,
      sign: g.sign,
      degInSign: g.degInSign,
      retrograde: Boolean(g.retrograde),
      lon: g.lon,
    };
  });

  // Trinal elemental chains sorted strictly by degree within sign (BNN directional rule)
  const elementalTrines = ELEMENTS.map(({ element, signIndices }) => {
    const members = planetEntries
      .filter((pe) => signIndices.includes(pe.signIndex))
      .sort((a, b) => a.degInSign - b.degInSign)
      .map((pe) => ({
        planet: pe.planet,
        sign: pe.sign,
        degInSign: Number(pe.degInSign.toFixed(2)),
        retrograde: pe.retrograde,
      }));
    return {
      element,
      signs: [SIGNS[signIndices[0]]!, SIGNS[signIndices[1]]!, SIGNS[signIndices[2]]!] as [string, string, string],
      degreeOrderedPlanets: members,
    };
  });

  const karakaChains: Record<string, BnnKarakaChain> = {};

  for (const { karaka, theme } of KARAKA_THEMES) {
    const k = natal.grahas[karaka];
    const kSign = k.signIndex;
    const trineSet = new Set([kSign, (kSign + 4) % 12, (kSign + 8) % 12]);
    const prevSign = (kSign + 11) % 12;
    const nextSign = (kSign + 1) % 12;
    const oppSign = (kSign + 6) % 12;

    const sameSign: BnnDirectionalLink[] = [];
    const trineFlowAhead: BnnDirectionalLink[] = [];
    const trineFlowBehind: BnnDirectionalLink[] = [];
    const support2ndAnd12th: BnnDirectionalLink[] = [];
    const opposite7th: BnnDirectionalLink[] = [];
    const retroLinks: BnnDirectionalLink[] = [];

    for (const other of planetEntries) {
      if (other.planet === karaka) continue;

      if (other.signIndex === kSign) {
        sameSign.push({
          planet: other.planet,
          sign: other.sign,
          degInSign: Number(other.degInSign.toFixed(2)),
          linkType: 'conjunct',
          strength: 'primary',
        });
      }

      if (trineSet.has(other.signIndex)) {
        const isAhead = other.degInSign >= k.degInSign;
        const targetArr = isAhead ? trineFlowAhead : trineFlowBehind;
        if (other.signIndex !== kSign || isAhead !== false) {
          if (other.signIndex !== kSign) {
            targetArr.push({
              planet: other.planet,
              sign: other.sign,
              degInSign: Number(other.degInSign.toFixed(2)),
              linkType: isAhead ? 'trine_ahead' : 'trine_behind',
              strength: 'primary',
            });
          } else {
            // In same sign, also place in degree-directional flow
            targetArr.push({
              planet: other.planet,
              sign: other.sign,
              degInSign: Number(other.degInSign.toFixed(2)),
              linkType: isAhead ? 'trine_ahead' : 'trine_behind',
              strength: 'primary',
            });
          }
        }
      }

      if (other.signIndex === nextSign) {
        support2ndAnd12th.push({
          planet: other.planet,
          sign: other.sign,
          degInSign: Number(other.degInSign.toFixed(2)),
          linkType: 'next_2nd',
          strength: 'secondary',
        });
      } else if (other.signIndex === prevSign) {
        support2ndAnd12th.push({
          planet: other.planet,
          sign: other.sign,
          degInSign: Number(other.degInSign.toFixed(2)),
          linkType: 'prev_12th',
          strength: 'secondary',
        });
      }

      if (other.signIndex === oppSign) {
        opposite7th.push({
          planet: other.planet,
          sign: other.sign,
          degInSign: Number(other.degInSign.toFixed(2)),
          linkType: 'opposite_7th',
          strength: 'secondary',
        });
      }

      // Retrograde BNN rule: retrograde planet also influences from its previous sign
      if (other.retrograde && other.planet !== 'rahu' && other.planet !== 'ketu') {
        const retroVirtualSign = (other.signIndex + 11) % 12;
        if (trineSet.has(retroVirtualSign) || retroVirtualSign === oppSign) {
          retroLinks.push({
            planet: other.planet,
            sign: other.sign,
            degInSign: Number(other.degInSign.toFixed(2)),
            linkType: 'retro_prev',
            strength: 'secondary',
          });
        }
      }
    }

    // Sort trine flows by degree
    trineFlowAhead.sort((a, b) => a.degInSign - b.degInSign);
    trineFlowBehind.sort((a, b) => a.degInSign - b.degInSign);

    const aheadList = trineFlowAhead.map((l) => `${l.planet}(${l.degInSign.toFixed(1)}°)`).join(' -> ');
    const behindList = trineFlowBehind.map((l) => `${l.planet}(${l.degInSign.toFixed(1)}°)`).join(' -> ');
    const nextList = support2ndAnd12th.map((l) => `${l.planet}[${l.linkType === 'next_2nd' ? '2nd' : '12th'}]`).join(', ');
    const oppList = opposite7th.map((l) => l.planet).join(', ');

    const summary = `${karaka.toUpperCase()} (${k.sign} ${k.degInSign.toFixed(1)}°${k.retrograde ? ' Rx' : ''}): behind=[${behindList || 'none'}] -> ${karaka} -> ahead=[${aheadList || 'none'}]; 2nd/12th=[${nextList || 'none'}]; 7th=[${oppList || 'none'}].`;

    karakaChains[karaka] = {
      karaka,
      theme,
      sign: k.sign,
      degInSign: Number(k.degInSign.toFixed(2)),
      retrograde: Boolean(k.retrograde),
      sameSign,
      trineFlowAhead,
      trineFlowBehind,
      support2ndAnd12th,
      opposite7th,
      retroLinks,
      summary,
    };
  }

  // Current slow transit activations (Jupiter, Saturn, Rahu, Ketu)
  const transitActivations: BnnTransitActivation[] = [];
  if (transits) {
    for (const tpName of ['jupiter', 'saturn', 'rahu', 'ketu'] as const) {
      const tp = transits.transits[tpName];
      if (!tp) continue;
      const tpLon = tp.lon ?? tp.signIndex * 30 + tp.degInSign;

      // 1. Check Bhrigu Bindu activation
      const bbDiff = ((tp.signIndex - bhriguBindu.signIndex + 12) % 12) + 1;
      const bbOrb = Math.abs(angleDiff(tpLon, bhriguBindu.lon));
      if (bbDiff === 1 || bbDiff === 5 || bbDiff === 9 || bbDiff === 7 || bbOrb <= 5) {
        const rel: BnnTransitActivation['relation'] =
          bbDiff === 1 ? 'conjunct' : bbDiff === 7 ? 'opposition' : 'trine';
        transitActivations.push({
          transitPlanet: tpName,
          target: 'bhriguBindu',
          relation: rel,
          orbDeg: Number(Math.abs(angleDiff(tpLon % 30, bhriguBindu.degInSign)).toFixed(2)),
          note: `Transit ${tpName} (${tp.sign} ${tp.degInSign.toFixed(1)}°) ${rel}s Bhrigu Bindu (${bhriguBindu.sign} ${bhriguBindu.degInSign.toFixed(1)}°) — karmic turning point.`,
        });
      }

      // 2. Check Natal Karakas (Jupiter, Saturn, Venus, Sun, Moon)
      for (const { karaka } of KARAKA_THEMES.slice(0, 6)) {
        const ng = natal.grahas[karaka];
        const houseDist = ((tp.signIndex - ng.signIndex + 12) % 12) + 1;
        if ([1, 2, 5, 7, 9, 12].includes(houseDist)) {
          const rel: BnnTransitActivation['relation'] =
            houseDist === 1
              ? 'conjunct'
              : houseDist === 7
                ? 'opposition'
                : houseDist === 2
                  ? '2nd'
                  : houseDist === 12
                    ? '12th'
                    : 'trine';
          if (houseDist === 1 || houseDist === 5 || houseDist === 9 || houseDist === 7) {
            transitActivations.push({
              transitPlanet: tpName,
              target: karaka,
              relation: rel,
              orbDeg: Number(Math.abs(tp.degInSign - ng.degInSign).toFixed(2)),
              note: `Transit ${tpName} (${tp.sign}) ${rel}s natal ${karaka} (${ng.sign} ${ng.degInSign.toFixed(1)}°).`,
            });
          }
        }
      }
    }
  }

  return {
    bhriguBindu,
    elementalTrines,
    karakaChains,
    transitActivations,
  };
}
