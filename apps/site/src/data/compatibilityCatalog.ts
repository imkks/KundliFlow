import { computeAshtakoota, SIGNS, type AshtakootaResult } from '@astro/engine';
import { NAKSHATRA_GUIDES, type NakshatraGuideEntry } from './jyotishCatalog.ts';

function cap(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Exact Rashi index options for each of the 27 Nakshatras (0=Aries..11=Pisces).
 * Nakshatras straddling a Rashi boundary list their primary (>50% span) sign first,
 * followed by their secondary cusp sign so 729 compatibility pages reflect Pada-accurate Ashtakoota nuances.
 */
export const NAKSHATRA_RASHIS: number[][] = [
  [0], // 0 Ashwini
  [0], // 1 Bharani
  [1, 0], // 2 Krittika (P2-4 Taurus, P1 Aries)
  [1], // 3 Rohini
  [1, 2], // 4 Mrigashira (P1-2 Taurus, P3-4 Gemini)
  [2], // 5 Ardra
  [2, 3], // 6 Punarvasu (P1-3 Gemini, P4 Cancer)
  [3], // 7 Pushya
  [3], // 8 Ashlesha
  [4], // 9 Magha
  [4], // 10 Purva Phalguni
  [5, 4], // 11 Uttara Phalguni (P2-4 Virgo, P1 Leo)
  [5], // 12 Hasta
  [5, 6], // 13 Chitra (P1-2 Virgo, P3-4 Libra)
  [6], // 14 Swati
  [6, 7], // 15 Vishakha (P1-3 Libra, P4 Scorpio)
  [7], // 16 Anuradha
  [7], // 17 Jyeshtha
  [8], // 18 Mula
  [8], // 19 Purva Ashadha
  [9, 8], // 20 Uttara Ashadha (P2-4 Capricorn, P1 Sagittarius)
  [9], // 21 Shravana
  [9, 10], // 22 Dhanishta (P1-2 Capricorn, P3-4 Aquarius)
  [10], // 23 Shatabhisha
  [10, 11], // 24 Purva Bhadrapada (P1-3 Aquarius, P4 Pisces)
  [11], // 25 Uttara Bhadrapada
  [11], // 26 Revati
];

export interface RashiVariantScore {
  signALabel: string;
  signBLabel: string;
  totalPoints: number;
  verdict: AshtakootaResult['verdict'];
  bhakootPoints: number;
  nadiPoints: number;
  nadiNote: string;
}

export interface NakshatraCompatibilityGuide {
  slug: string;
  reverseSlug: string;
  nakA: NakshatraGuideEntry;
  nakB: NakshatraGuideEntry;
  primarySignALabel: string;
  primarySignBLabel: string;
  primaryResult: AshtakootaResult;
  alternateVariants: RashiVariantScore[];
  minScore: number;
  maxScore: number;
  quickAnswer: string;
  relationshipNarrative: string;
  strengthHighlights: string[];
  watchoutGuidance: string[];
  faqs: Array<{ question: string; answer: string }>;
}

function buildCompatibilityNarrative(
  nakA: NakshatraGuideEntry,
  nakB: NakshatraGuideEntry,
  res: AshtakootaResult,
  minScore: number,
  maxScore: number,
): {
  quickAnswer: string;
  relationshipNarrative: string;
  strengthHighlights: string[];
  watchoutGuidance: string[];
} {
  const { totalPoints, verdict, kootas } = res;
  const nadiK = kootas.find((k) => k.name === 'Nadi')!;
  const bhakootK = kootas.find((k) => k.name === 'Bhakoot')!;
  const ganaK = kootas.find((k) => k.name === 'Gana')!;
  const yoniK = kootas.find((k) => k.name === 'Yoni')!;
  const taraK = kootas.find((k) => k.name === 'Tara')!;
  const maitriK = kootas.find((k) => k.name === 'Graha Maitri')!;

  const rangeClause =
    minScore === maxScore
      ? `${totalPoints} out of 36 Gunas (${verdict})`
      : `${totalPoints} / 36 in primary Rashi pairing (spanning ${minScore} to ${maxScore} / 36 depending on exact Moon Pada signs)`;

  const nadiSummary =
    nadiK.points === 8
      ? nadiK.note.includes('Cancelled')
        ? `Nadi scores full 8/8 via classical Nadi Dosha cancellation (${nadiK.note}).`
        : 'Nadi scores full 8/8 with distinct constitutions.'
      : `Nadi flags 0/8 (${nakA.nadi} / ${nakB.nadi}); check distinct Moon Rashis, different Padas, and 7th-house D9 strength before rejecting the match.`;

  const quickAnswer = `${nakA.name} and ${nakB.name} score ${rangeClause} in traditional Ashtakoota Gun Milan. ${nadiSummary} Always verify Kuja Dosha balance, 7th-lord dignity, and Navamsha (D9) synergy alongside raw Nakshatra points.`;

  const narrativeP1 =
    `In this pairing, ${nakA.name} (${nakA.lord}-ruled, ${nakA.gana} Gana, ${nakA.yoni}) connects with ${nakB.name} (${nakB.lord}-ruled, ${nakB.gana} Gana, ${nakB.yoni}). ` +
    (ganaK.points >= 5
      ? `Temperament harmony (Gana ${ganaK.points}/6) comes naturally—you tend to share an intuitive pace around daily social habits and conflict tone.`
      : `Temperament compatibility (Gana ${ganaK.points}/6) bridges ${nakA.gana} and ${nakB.gana} styles, asking both partners to respect different emotional speeds before arguing intent.`) +
    (taraK.points === 3
      ? ` Lunar Tara Bala is supportive (3/3), easing mutual timing during major life transitions.`
      : ` Tara Bala scores ${taraK.points}/3, meaning conscious empathy during stressful transit chapters keeps small misunderstandings from lingering.`);

  const narrativeP2 =
    `Structurally, Graha Maitri scores ${maitriK.points}/5 and Bhakoot scores ${bhakootK.points}/7. ` +
    (yoniK.points >= 3
      ? `Physical and instinctive ease (Yoni ${yoniK.points}/4) provides warm day-to-day closeness.`
      : yoniK.points === 0
      ? `Yoni carries a classical Maha-Vaira polarity (${nakA.yoni} vs. ${nakB.yoni}, 0/4)—honest communication around physical rhythm and personal space makes a dramatic difference.`
      : `Yoni sits at ${yoniK.points}/4, reflecting a steady companionship dynamic that deepens with mutual trust.`) +
    ` Remember classical Jyotish pairs this Nakshatra overview with full birth-time Kuja Dosha auditing and D9 Navamsha synastry.`;

  const strengths: string[] = [];
  if (nadiK.points === 8) strengths.push(`Strong Nadi (${nadiK.points}/8): ${nadiK.note}`);
  if (bhakootK.points === 7) strengths.push('Harmonious Bhakoot (7/7): supportive domestic & financial Rashi flow.');
  if (maitriK.points >= 4) strengths.push(`High Graha Maitri (${maitriK.points}/5): shared mental wavelength between Moon-sign lords.`);
  if (ganaK.points >= 5) strengths.push(`Aligned Gana (${ganaK.points}/6): complementary lifestyle & temperament.`);
  if (yoniK.points >= 3) strengths.push(`Warm Yoni (${yoniK.points}/4): strong instinctive affection (${nakA.yoni} + ${nakB.yoni}).`);
  if (strengths.length === 0) {
    strengths.push('Practical friendship and D9 Navamsha alignment can readily outweigh low raw Moon-Koota points.');
  }

  const watches: string[] = [];
  if (nadiK.points === 0) watches.push(`Nadi check (0/8): confirm whether distinct Rashi Padas (for dual-sign stars) or different Padas cancel Nadi Dosha.`);
  if (bhakootK.points === 0) watches.push('Bhakoot sits at 0/7 (2/12, 5/9, or 6/8 Moon Rashi distance without natural sign-lord friendship): review mutual Venus/Jupiter support.');
  if (ganaK.points <= 1) watches.push(`Gana mismatch (${nakA.gana} vs. ${nakB.gana}): honor different conflict resolution rhythms deliberately.`);
  if (yoniK.points === 0) watches.push('Yoni polarity (0/4): nurture emotional patience and explicit intimacy communication.');
  if (watches.length === 0) {
    watches.push('Always cross-check both charts for Mangal Dosha (Kuja Dosha) parity and active Mahadashas before finalizing dates.');
  }

  return {
    quickAnswer,
    relationshipNarrative: `${narrativeP1} ${narrativeP2}`,
    strengthHighlights: strengths,
    watchoutGuidance: watches,
  };
}

export function buildAllCompatibilityGuides(): NakshatraCompatibilityGuide[] {
  const guides: NakshatraCompatibilityGuide[] = [];

  for (const nakA of NAKSHATRA_GUIDES) {
    const signsA = NAKSHATRA_RASHIS[nakA.index]!;
    for (const nakB of NAKSHATRA_GUIDES) {
      const signsB = NAKSHATRA_RASHIS[nakB.index]!;
      const primarySignA = signsA[0]!;
      const primarySignB = signsB[0]!;

      const primaryResult = computeAshtakoota(
        { moonSignIndex: primarySignA, moonNakshatraIndex: nakA.index },
        { moonSignIndex: primarySignB, moonNakshatraIndex: nakB.index },
      );

      const variants: RashiVariantScore[] = [];
      for (const sA of signsA) {
        for (const sB of signsB) {
          if (sA === primarySignA && sB === primarySignB) continue;
          const r = computeAshtakoota(
            { moonSignIndex: sA, moonNakshatraIndex: nakA.index },
            { moonSignIndex: sB, moonNakshatraIndex: nakB.index },
          );
          const bK = r.kootas.find((k) => k.name === 'Bhakoot')!;
          const nK = r.kootas.find((k) => k.name === 'Nadi')!;
          variants.push({
            signALabel: cap(SIGNS[sA]!),
            signBLabel: cap(SIGNS[sB]!),
            totalPoints: r.totalPoints,
            verdict: r.verdict,
            bhakootPoints: bK.points,
            nadiPoints: nK.points,
            nadiNote: nK.note,
          });
        }
      }

      const allTotals = [primaryResult.totalPoints, ...variants.map((v) => v.totalPoints)];
      const minScore = Math.min(...allTotals);
      const maxScore = Math.max(...allTotals);

      const narrative = buildCompatibilityNarrative(nakA, nakB, primaryResult, minScore, maxScore);
      const signALabel = cap(SIGNS[primarySignA]!);
      const signBLabel = cap(SIGNS[primarySignB]!);

      guides.push({
        slug: `${nakA.slug}-and-${nakB.slug}`,
        reverseSlug: `${nakB.slug}-and-${nakA.slug}`,
        nakA,
        nakB,
        primarySignALabel: signALabel,
        primarySignBLabel: signBLabel,
        primaryResult,
        alternateVariants: variants,
        minScore,
        maxScore,
        ...narrative,
        faqs: [
          {
            question: `How many Gunas match between ${nakA.name} and ${nakB.name} Nakshatra?`,
            answer: `${nakA.name} (${signALabel} Moon) and ${nakB.name} (${signBLabel} Moon) score ${primaryResult.totalPoints} out of 36 Gunas (${primaryResult.verdict})${variants.length > 0 ? `, varying between ${minScore} and ${maxScore} points when cusp Rashi Padas apply` : ''}.`,
          },
          {
            question: `Is there Nadi Dosha between ${nakA.name} and ${nakB.name}?`,
            answer: `Both Nakshatras have ${nakA.nadi} and ${nakB.nadi} Nadi respectively, scoring ${primaryResult.kootas.find((k) => k.name === 'Nadi')?.points ?? 0}/8 (${primaryResult.kootas.find((k) => k.name === 'Nadi')?.note ?? ''}).${nakA.index === nakB.index ? ' Note: Same-Nakshatra partners occupying different Padas (Charanas 1–4) receive classical Nadi Dosha cancellation.' : ''}`,
          },
          {
            question: `Are 36-point Nakshatra scores enough to decide marriage?`,
            answer: `No. Experienced Jyotishis always combine Moon Ashtakoota matching with full Kundli comparison: Lagna harmony, D9 Navamsha synastry, 7th-lord strength, Mangal Dosha parity, and upcoming Dasha synchronization.`,
          },
        ],
      });
    }
  }

  return guides;
}

export const NAKSHATRA_MATCH_GUIDES = buildAllCompatibilityGuides();
