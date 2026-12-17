import { computeAshtakoota, SIGNS, type AshtakootaResult } from '@astro/engine';
import { NAKSHATRA_GUIDES, type NakshatraGuideEntry } from './jyotishCatalog.ts';

function cap(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Exact Rashi index options for each of the 27 Nakshatras (0=Aries..11=Pisces).
 * Nakshatras straddling a Rashi boundary list their primary (>50% span) sign first,
 * followed by their secondary cusp sign so Ashtakoota reflects Pada-accurate Rashis.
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

const TARA_NAMES: ReadonlyArray<{
  name: string;
  quality: string;
  meaning: string;
}> = [
  { name: 'Janma (1st)', quality: 'Intense Mirror', meaning: 'Immediate familiarity and deep instinctual resonance; emotions can feel magnified together.' },
  { name: 'Sampat (2nd)', quality: 'Prosperity & Ease', meaning: 'Wealth-building support, nurturing steadiness, and shared material momentum.' },
  { name: 'Vipat (3rd)', quality: 'Testing Friction', meaning: 'Occasional abrupt obstacles that teach patience and honest course-correction.' },
  { name: 'Kshema (4th)', quality: 'Well-Being & Sanctuary', meaning: 'Emotional safety, peaceful domestic grounding, and calming support after stress.' },
  { name: 'Pratyak (5th)', quality: 'Pace Mismatch', meaning: 'Differences in daily priorities that resolve smoothly once expectations stay explicit.' },
  { name: 'Sadhaka (6th)', quality: 'Achievement & Mastery', meaning: 'Highly productive teamwork; pushes both partners toward ambitious personal milestones.' },
  { name: 'Naidhana (7th)', quality: 'Deep Transformation', meaning: 'High karmic intensity; asks for kindness, ego restraint, and strong D9 Navamsha anchors.' },
  { name: 'Mitra (8th)', quality: 'Warm Friendship', meaning: 'Easy intellectual rapport, loyal humor, and natural camaraderie.' },
  { name: 'Parama-Mitra (9th)', quality: 'Supreme Alliance', meaning: 'Trusting generosity, ethical alignment, and enduring long-term goodwill.' },
];

const LORD_DYNAMIC_NOTES: Record<string, string> = {
  'Jupiter+Moon': 'Wisdom meets nurturing warmth—classic mentor-and-caretaker empathy.',
  'Jupiter+Venus': 'Expanding ideals paired with affectionate grace; balance optimism with budgeting.',
  'Jupiter+Mercury': 'Lively philosophical conversation meets sharp practical humor.',
  'Jupiter+Saturn': 'Ethical idealism grounded by steady real-world endurance.',
  'Jupiter+Sun': 'High integrity and shared standards around honor, family, and purpose.',
  'Jupiter+Mars': 'Inspiring courage; keep shared goals moving without righteous rigidity.',
  'Jupiter+Rahu': 'Bold cross-cultural horizons; verify fine print before risky leaps.',
  'Jupiter+Ketu': 'Deep contemplative insight; cultivate simple joyful routines together.',
  'Venus+Moon': 'Deep sensory affection and shared love for comfort, beauty, and care.',
  'Venus+Mercury': 'Playful conversation, charm, and adaptable social teamwork.',
  'Venus+Saturn': 'Enduring loyalty that compounds steadily when duties feel fairly shared.',
  'Venus+Mars': 'Magnetic passion and protective vitality; soften blunt arguments early.',
  'Venus+Sun': 'Expressive pride meets gracious warmth; trade admiration freely.',
  'Venus+Rahu': 'Exciting attraction and modern lifestyle goals; ground expectations gently.',
  'Venus+Ketu': 'Quiet spiritual intimacy; protect practical communication alongside depth.',
  'Saturn+Moon': 'Nurturing sensitivity balanced with loyal durability; speak tenderness aloud.',
  'Saturn+Mars': 'Indomitable determination when pointed at shared goals rather than control battles.',
  'Saturn+Mercury': 'Methodical problem-solving and prudent financial discipline.',
  'Saturn+Sun': 'Strong backbone and long-horizon civic respect; let affection thaw formality.',
  'Saturn+Rahu': 'Unconventional ambition plus gritty persistence—huge capacity to build.',
  'Saturn+Ketu': 'Sober, self-reliant companionship; prioritize shared light-hearted fun.',
  'Mars+Moon': 'Passionate protective care; breathe before answering on heated days.',
  'Mars+Mercury': 'Fast wit and decisive execution; aim sharp critique outward, not at each other.',
  'Mars+Sun': 'Bold leadership chemistry; share decision domains clearly.',
  'Mars+Rahu': 'Electric courage and fearless enterprise; pace impulsive reactions calmly.',
  'Mars+Ketu': 'Laser focus and honest directness; pair candor with patient listening.',
  'Mercury+Moon': 'Empathetic dialogue and intuitive emotional translation.',
  'Mercury+Sun': 'Articulate confidence and shared clarity around planning.',
  'Mercury+Rahu': 'Inventive curiosity and global thinking; double-check verbal assumptions.',
  'Mercury+Ketu': 'Sharp investigative mind; stay open to ordinary everyday warmth.',
  'Sun+Moon': 'Balanced solar direction and lunar receptivity—classic complementary partnership.',
  'Sun+Rahu': 'Visible ambition and non-traditional leadership; preserve mutual humility.',
  'Sun+Ketu': 'Principled authenticity; allow private space alongside shared dignity.',
  'Moon+Rahu': 'Intuitive curiosity meets emotional hunger; value calm routines and reassurance.',
  'Moon+Ketu': 'Silent telepathic attunement; check in aloud so nothing stays unvoiced.',
  'Rahu+Ketu': 'Karmic nodal balance—powerful attraction to each other’s unlived growth edge.',
};

function getLordPairNote(lordA: string, lordB: string): string {
  if (lordA === lordB) {
    return `Both Nakshatras share ${lordA} as Vimshottari ruler—so you naturally understand each other’s instinctual pacing, strengths, and blind spots without heavy translation.`;
  }
  const key1 = `${lordA}+${lordB}`;
  const key2 = `${lordB}+${lordA}`;
  return (
    LORD_DYNAMIC_NOTES[key1] ??
    LORD_DYNAMIC_NOTES[key2] ??
    `${lordA} and ${lordB} blend distinct life priorities—staying curious about each other’s natural tempo creates lasting teamwork.`
  );
}

function getTaraInfo(fromIdx: number, toIdx: number): { count: number; name: string; quality: string; meaning: string } {
  const step = (toIdx - fromIdx + 27) % 27;
  const zeroBased = step % 9;
  const meta = TARA_NAMES[zeroBased]!;
  return { count: zeroBased + 1, ...meta };
}

export function getCanonicalMatchSlug(idxA: number, idxB: number, slugA: string, slugB: string): string {
  return idxA <= idxB ? `${slugA}-and-${slugB}` : `${slugB}-and-${slugA}`;
}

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
  canonicalSlug: string;
  reverseSlug: string;
  isCanonical: boolean;
  nakA: NakshatraGuideEntry;
  nakB: NakshatraGuideEntry;
  primarySignALabel: string;
  primarySignBLabel: string;
  primaryResult: AshtakootaResult;
  reverseResult: AshtakootaResult;
  orderDifferenceNote: string;
  taraAtoB: { count: number; name: string; quality: string; meaning: string };
  taraBtoA: { count: number; name: string; quality: string; meaning: string };
  lordPairInsight: string;
  deityDynamic: string;
  padaGuidance: string;
  alternateVariants: RashiVariantScore[];
  minScore: number;
  maxScore: number;
  quickAnswer: string;
  relationshipNarrative: string;
  communicationAndHome: string;
  strengthHighlights: string[];
  watchoutGuidance: string[];
  topRelatedLinks: Array<{ slug: string; label: string; score: number }>;
  faqs: Array<{ question: string; answer: string }>;
}

export interface ReverseCompatibilityMirror {
  slug: string;
  canonicalSlug: string;
  nakAName: string;
  nakBName: string;
}

function buildCompatibilityNarrative(
  nakA: NakshatraGuideEntry,
  nakB: NakshatraGuideEntry,
  res: AshtakootaResult,
  revRes: AshtakootaResult,
  taraAtoB: ReturnType<typeof getTaraInfo>,
  taraBtoA: ReturnType<typeof getTaraInfo>,
  minScore: number,
  maxScore: number,
): {
  quickAnswer: string;
  relationshipNarrative: string;
  communicationAndHome: string;
  orderDifferenceNote: string;
  lordPairInsight: string;
  deityDynamic: string;
  padaGuidance: string;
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
      : `${totalPoints} / 36 in primary Rashi pairing (spanning ${minScore} to ${maxScore} / 36 depending on Moon Pada signs)`;

  const orderDiffers = nakA.index !== nakB.index && res.totalPoints !== revRes.totalPoints;
  const orderDifferenceNote =
    nakA.index === nakB.index
      ? `Because both partners share ${nakA.name}, Ashtakoota calculations are identical regardless of partner order—yet knowing exact Charana (Pada 1–4) is vital since distinct Padas automatically activate same-Nakshatra Nadi Dosha cancellation.`
      : orderDiffers
      ? `Role order matters slightly here: ${nakA.name} (Partner A) with ${nakB.name} (Partner B) scores ${res.totalPoints}/36 (${res.verdict}), whereas reversing roles (${nakB.name} first with ${nakA.name} second) scores ${revRes.totalPoints}/36 (${revRes.verdict}) due to classical Varna, Gana, or Chatur/Pancha-Naadi direction rules.`
      : `Whether ${nakA.name} is Partner A or Partner B, both directions yield the exact same ${res.totalPoints}/36 (${res.verdict}) total across all 8 Kootas.`;

  const nadiSummary =
    nadiK.points === 8
      ? nadiK.note.includes('Cancelled')
        ? `Nadi scores full 8/8 via classical Nadi Dosha cancellation (${nadiK.note}).`
        : 'Nadi scores full 8/8 with distinct physiological constitutions.'
      : `Nadi flags 0/8 (${nakA.nadi} / ${nakB.nadi}); check distinct Moon Rashis, different Padas, and 7th-house D9 strength before ruling out compatibility.`;

  const quickAnswer = `${nakA.name} and ${nakB.name} score ${rangeClause} in traditional Ashtakoota Gun Milan${orderDiffers ? ` (or ${revRes.totalPoints}/36 in reverse order)` : ''}. ${nadiSummary} Always combine Moon Koota totals with full Kuja Dosha cross-checks and D9 Navamsha synastry.`;

  const lordPairInsight = getLordPairNote(nakA.lord, nakB.lord);
  const deityDynamic = `${nakA.name} carries the archetypal impulse of ${nakA.deity} (${nakA.symbol.toLowerCase()}) — focused on ${nakA.careerThemes.toLowerCase()} — while ${nakB.name} resonates with ${nakB.deity} (${nakB.symbol.toLowerCase()}). In healthy marriage, those two archetypes balance each other cleanly: ${nakA.relationshipThemes} Alongside that, ${nakB.relationshipThemes}`;

  const padaGuidance =
    NAKSHATRA_RASHIS[nakA.index]!.length > 1 || NAKSHATRA_RASHIS[nakB.index]!.length > 1
      ? `One or both Nakshatras straddle a zodiac boundary—meaning birth time determines which Rashi Pada applies. Checking the exact Moon Pada (e.g., ${nakA.name} in ${nakA.navamshaPadas.join('/')} D9 vs ${nakB.name} in ${nakB.navamshaPadas.join('/')} D9) can shift Graha Maitri, Bhakoot, or even trigger same-Nakshatra different-Rashi Nadi cancellation.`
      : `${nakA.name} sits wholly inside one zodiac sign (${cap(SIGNS[NAKSHATRA_RASHIS[nakA.index]![0]!]!)}), and ${nakB.name} sits wholly inside ${cap(SIGNS[NAKSHATRA_RASHIS[nakB.index]![0]!]!)}. Looking at individual Padas 1–4 reveals finer D9 Navamsha alignment: ${nakA.name} cycles through ${nakA.navamshaPadas.join(', ')}, while ${nakB.name} cycles through ${nakB.navamshaPadas.join(', ')}.`;

  const narrativeP1 =
    `In everyday partnership, ${nakA.name} (${nakA.lord}-ruled, ${nakA.gana} Gana, ${nakA.yoni}) connects with ${nakB.name} (${nakB.lord}-ruled, ${nakB.gana} Gana, ${nakB.yoni}). ` +
    (ganaK.points >= 5
      ? `Temperament harmony (Gana ${ganaK.points}/6) comes naturally—you tend to share an intuitive pace around daily social habits, family gatherings, and disagreement style.`
      : `Temperament compatibility (Gana ${ganaK.points}/6) bridges ${nakA.gana} and ${nakB.gana} instincts, asking both partners to honor different emotional speeds before judging tone.`) +
    ` Counting Tara Bala both ways reveals ${taraAtoB.name} from ${nakA.name} to ${nakB.name} (${taraAtoB.quality.toLowerCase()}) and ${taraBtoA.name} in return (${taraBtoA.quality.toLowerCase()}), netting ${taraK.points}/3 points.`;

  const narrativeP2 =
    `Financially and domestically, Graha Maitri scores ${maitriK.points}/5 and Bhakoot scores ${bhakootK.points}/7. ` +
    (yoniK.points >= 3
      ? `Physical and instinctive ease (Yoni ${yoniK.points}/4) nurtures steady closeness in private life.`
      : yoniK.points === 0
      ? `Yoni carries a traditional Maha-Vaira polarity (${nakA.yoni} vs. ${nakB.yoni}, 0/4)—patience around intimacy cadence, routines, and personal space pays off enormously.`
      : `Yoni sits at ${yoniK.points}/4, describing steady companionship that deepens with mutual trust and humor.`) +
    ` Remember classical Jyotish never relies on Moon scores alone without inspecting Venus, Mars, and both 7th houses.`;

  const communicationAndHome = `${lordPairInsight} For smooth household rhythm between ${nakA.name} (${nakA.nadi} constitution) and ${nakB.name} (${nakB.nadi} constitution), align early on financial transparency, in-law boundaries, and how you decompress after long weeks.`;

  const strengths: string[] = [];
  if (nadiK.points === 8) strengths.push(`Strong Nadi (${nadiK.points}/8): ${nadiK.note}`);
  if (bhakootK.points === 7) strengths.push('Harmonious Bhakoot (7/7): supportive domestic & financial Rashi flow.');
  if (maitriK.points >= 4) strengths.push(`High Graha Maitri (${maitriK.points}/5): shared mental wavelength between Moon-sign lords.`);
  if (ganaK.points >= 5) strengths.push(`Aligned Gana (${ganaK.points}/6): complementary lifestyle & temperament.`);
  if (yoniK.points >= 3) strengths.push(`Warm Yoni (${yoniK.points}/4): strong instinctive affection (${nakA.yoni} + ${nakB.yoni}).`);
  if (taraK.points === 3) strengths.push(`Auspicious Tara Bala (3/3): ${taraAtoB.name} & ${taraBtoA.name} timing rhythm.`);
  if (strengths.length === 0) {
    strengths.push('Practical friendship, benefic 7th-lord aspects, and strong D9 Navamsha synastry frequently outweigh modest Moon totals.');
  }

  const watches: string[] = [];
  if (nadiK.points === 0) watches.push(`Nadi check (0/8): verify distinct Rashi Padas or different Charana numbers (1–4) for classical Nadi Bhanga.`);
  if (bhakootK.points === 0) watches.push('Bhakoot sits at 0/7 (2/12, 5/9, or 6/8 Moon distance without natural lord friendship): verify Venus/Jupiter support.');
  if (ganaK.points <= 1) watches.push(`Gana mismatch (${nakA.gana} vs. ${nakB.gana}): honor different emotional & social pacing explicitly.`);
  if (yoniK.points === 0) watches.push('Yoni polarity (0/4): nurture emotional patience and explicit intimacy communication.');
  if (taraK.points < 3) watches.push(`Tara check (${taraK.points}/3): practice extra patience when difficult Dasha/transit chapters arrive.`);
  if (watches.length === 0) {
    watches.push('Always cross-check both charts for Mangal Dosha (Kuja Dosha) parity and active Mahadashas before finalizing marriage dates.');
  }

  return {
    quickAnswer,
    relationshipNarrative: `${narrativeP1} ${narrativeP2}`,
    communicationAndHome,
    orderDifferenceNote,
    lordPairInsight,
    deityDynamic,
    padaGuidance,
    strengthHighlights: strengths,
    watchoutGuidance: watches,
  };
}

export function buildCanonicalCompatibilityCatalog(): {
  canonicalGuides: NakshatraCompatibilityGuide[];
  reverseMirrors: ReverseCompatibilityMirror[];
  allPairsMatrix: Map<string, { slug: string; score: number; verdict: AshtakootaResult['verdict'] }>;
} {
  const canonicalGuides: NakshatraCompatibilityGuide[] = [];
  const reverseMirrors: ReverseCompatibilityMirror[] = [];
  const allPairsMatrix = new Map<string, { slug: string; score: number; verdict: AshtakootaResult['verdict'] }>();

  // Precompute pair lookup first so every canonical page can link cleanly to top canonical matches
  const preScores: Array<{
    nakA: NakshatraGuideEntry;
    nakB: NakshatraGuideEntry;
    canonicalSlug: string;
    total: number;
    verdict: AshtakootaResult['verdict'];
  }> = [];

  for (const nakA of NAKSHATRA_GUIDES) {
    const sA = NAKSHATRA_RASHIS[nakA.index]![0]!;
    for (const nakB of NAKSHATRA_GUIDES) {
      const sB = NAKSHATRA_RASHIS[nakB.index]![0]!;
      const res = computeAshtakoota(
        { moonSignIndex: sA, moonNakshatraIndex: nakA.index },
        { moonSignIndex: sB, moonNakshatraIndex: nakB.index },
      );
      const canonicalSlug = getCanonicalMatchSlug(nakA.index, nakB.index, nakA.slug, nakB.slug);
      allPairsMatrix.set(`${nakA.slug}:${nakB.slug}`, {
        slug: canonicalSlug,
        score: res.totalPoints,
        verdict: res.verdict,
      });
      if (nakA.index <= nakB.index) {
        preScores.push({ nakA, nakB, canonicalSlug, total: res.totalPoints, verdict: res.verdict });
      }
    }
  }

  const pickTopForNak = (targetNak: NakshatraGuideEntry, excludeOtherSlug: string) =>
    NAKSHATRA_GUIDES.filter((other) => other.slug !== targetNak.slug && other.slug !== excludeOtherSlug)
      .map((other) => {
        const entry = allPairsMatrix.get(`${targetNak.slug}:${other.slug}`)!;
        return {
          slug: entry.slug,
          label: `${targetNak.name} + ${other.name}`,
          score: entry.score,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

  for (const nakA of NAKSHATRA_GUIDES) {
    const signsA = NAKSHATRA_RASHIS[nakA.index]!;
    for (const nakB of NAKSHATRA_GUIDES) {
      const canonicalSlug = getCanonicalMatchSlug(nakA.index, nakB.index, nakA.slug, nakB.slug);

      if (nakA.index > nakB.index) {
        reverseMirrors.push({
          slug: `${nakA.slug}-and-${nakB.slug}`,
          canonicalSlug,
          nakAName: nakA.name,
          nakBName: nakB.name,
        });
        continue;
      }

      const signsB = NAKSHATRA_RASHIS[nakB.index]!;
      const primarySignA = signsA[0]!;
      const primarySignB = signsB[0]!;

      const primaryResult = computeAshtakoota(
        { moonSignIndex: primarySignA, moonNakshatraIndex: nakA.index },
        { moonSignIndex: primarySignB, moonNakshatraIndex: nakB.index },
      );
      const reverseResult = computeAshtakoota(
        { moonSignIndex: primarySignB, moonNakshatraIndex: nakB.index },
        { moonSignIndex: primarySignA, moonNakshatraIndex: nakA.index },
      );

      const taraAtoB = getTaraInfo(nakA.index, nakB.index);
      const taraBtoA = getTaraInfo(nakB.index, nakA.index);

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

      const allTotals = [primaryResult.totalPoints, reverseResult.totalPoints, ...variants.map((v) => v.totalPoints)];
      const minScore = Math.min(...allTotals);
      const maxScore = Math.max(...allTotals);

      const narrative = buildCompatibilityNarrative(
        nakA,
        nakB,
        primaryResult,
        reverseResult,
        taraAtoB,
        taraBtoA,
        minScore,
        maxScore,
      );
      const signALabel = cap(SIGNS[primarySignA]!);
      const signBLabel = cap(SIGNS[primarySignB]!);

      const topA = pickTopForNak(nakA, nakB.slug);
      const topB = nakA.index === nakB.index ? [] : pickTopForNak(nakB, nakA.slug);
      const seenLinks = new Set<string>([canonicalSlug]);
      const topRelatedLinks: Array<{ slug: string; label: string; score: number }> = [];
      for (const item of [...topA, ...topB]) {
        if (seenLinks.has(item.slug)) continue;
        seenLinks.add(item.slug);
        topRelatedLinks.push(item);
      }

      canonicalGuides.push({
        slug: canonicalSlug,
        canonicalSlug,
        reverseSlug: `${nakB.slug}-and-${nakA.slug}`,
        isCanonical: true,
        nakA,
        nakB,
        primarySignALabel: signALabel,
        primarySignBLabel: signBLabel,
        primaryResult,
        reverseResult,
        taraAtoB,
        taraBtoA,
        ...narrative,
        alternateVariants: variants,
        minScore,
        maxScore,
        topRelatedLinks: topRelatedLinks.slice(0, 6),
        faqs: [
          {
            question: `How many Gunas match between ${nakA.name} and ${nakB.name} Nakshatra?`,
            answer: `${nakA.name} (${signALabel} Moon) and ${nakB.name} (${signBLabel} Moon) score ${primaryResult.totalPoints} out of 36 Gunas (${primaryResult.verdict})${primaryResult.totalPoints !== reverseResult.totalPoints ? `—or ${reverseResult.totalPoints}/36 if ${nakB.name} is evaluated as Partner A and ${nakA.name} as Partner B` : ''}${variants.length > 0 ? `, spanning ${minScore}–${maxScore} points when cusp Rashi Padas apply` : ''}.`,
          },
          {
            question: `Is there Nadi Dosha between ${nakA.name} and ${nakB.name}?`,
            answer: `${nakA.name} has ${nakA.nadi} Nadi and ${nakB.name} has ${nakB.nadi} Nadi, scoring ${primaryResult.kootas.find((k) => k.name === 'Nadi')?.points ?? 0}/8 (${primaryResult.kootas.find((k) => k.name === 'Nadi')?.note ?? ''}).${nakA.index === nakB.index ? ' Importantly, same-Nakshatra partners occupying different Charanas (Pada 1–4) receive classical Nadi Dosha cancellation.' : ''}`,
          },
          {
            question: `What Tara Bala do ${nakA.name} and ${nakB.name} share?`,
            answer: `Counting from ${nakA.name} to ${nakB.name} falls on ${taraAtoB.name} (${taraAtoB.quality}), while counting back from ${nakB.name} to ${nakA.name} falls on ${taraBtoA.name} (${taraBtoA.quality}), yielding ${primaryResult.kootas.find((k) => k.name === 'Tara')?.points ?? 0}/3 points.`,
          },
          {
            question: `Are 36-point Nakshatra scores enough to decide marriage?`,
            answer: `No. Experienced Jyotishis always combine Moon Ashtakoota matching with full Kundli comparison: Lagna harmony, D9 Navamsha synastry, 7th-lord strength, Mangal Dosha parity, and active Dashas.`,
          },
        ],
      });
    }
  }

  return { canonicalGuides, reverseMirrors, allPairsMatrix };
}

const BUILT_COMPAT = buildCanonicalCompatibilityCatalog();
export const NAKSHATRA_MATCH_GUIDES = BUILT_COMPAT.canonicalGuides;
export const NAKSHATRA_REVERSE_MIRRORS = BUILT_COMPAT.reverseMirrors;
export const NAKSHATRA_MATCH_MATRIX = BUILT_COMPAT.allPairsMatrix;
