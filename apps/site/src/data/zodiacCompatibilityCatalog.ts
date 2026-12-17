import { computeAshtakoota } from '@astro/engine';
import { ZODIAC_SIGN_GUIDES, type ZodiacSignGuide } from './zodiacCatalog.ts';
import { NAKSHATRA_MATCH_MATRIX } from './compatibilityCatalog.ts';
import { NAKSHATRA_GUIDES } from './jyotishCatalog.ts';

export interface ZodiacAxisProfile {
  pairLabel: string; // e.g. '1/7 (Sama-Saptak)', '5/9 (Navapancham)', etc.
  sanskritName: string;
  polaritySummary: string;
  strengthsNote: string;
  frictionNote: string;
}

export interface SubNakshatraSample {
  nakAName: string;
  nakBName: string;
  totalPoints: number;
  verdict: string;
  canonicalSlug: string;
}

export interface ZodiacCompatibilityGuide {
  slug: string; // canonical: idxA <= idxB (e.g. aries-and-leo)
  signA: ZodiacSignGuide;
  signB: ZodiacSignGuide;
  axisFromA: number; // 1..12
  axisFromB: number; // 1..12
  axisProfile: ZodiacAxisProfile;
  maitriPoints: number; // out of 5
  bhakootPoints: number; // out of 7
  bhakootStatus: 'Favorable (7/7)' | 'Cancelled via Sign-Lord Harmony (7/7)' | 'Growth Friction Axis (0/7)';
  elementHarmony: string;
  loveScoreOutOf100: number;
  verdictLabel: 'Natural Soulmates' | 'Strong Synergistic Match' | 'Dynamic Complement' | 'Growth & Patience Required';
  relationshipHeadline: string;
  moonVsMoonSummary: string;
  lagnaDynamicSummary: string;
  topStrengths: string[];
  growthWatchOuts: string[];
  practicalAdvice: string;
  subNakshatraSamples: SubNakshatraSample[];
  faqs: Array<{ question: string; answer: string }>;
}

export interface ZodiacCompatibilityReverseMirror {
  slug: string;
  canonicalSlug: string;
  titleA: string;
  titleB: string;
}

const nakIndexBySlug = new Map(NAKSHATRA_GUIDES.map((n) => [n.slug, n.index]));

function getAxisProfile(dist: number): ZodiacAxisProfile {
  const pair = dist <= 7 ? dist : 14 - dist;
  switch (pair) {
    case 1:
      return {
        pairLabel: '1/1 (Same Rashi)',
        sanskritName: 'Eka-Rashi Mirror',
        polaritySummary: 'Identical elemental instincts and sign lord—unspoken empathy paired with shared blind spots.',
        strengthsNote: 'Effortless shorthand in daily priorities, shared rhythms, and instinctive understanding.',
        frictionNote: 'When stressed, both partners react with the exact same defense mechanism unless individual Nakshatras vary.',
      };
    case 2:
      return {
        pairLabel: '2/12 (Dhan–Vyaya)',
        sanskritName: 'Dwidwadash Resource Axis',
        polaritySummary: 'Adjacent signs where one feels responsible for grounding resources while the other expands horizons or releases control.',
        strengthsNote: 'Complementary life management when financial roles and household expectations stay transparent.',
        frictionNote: 'Classic 2/12 Bhakoot tension can surface as silent budgeting, lifestyle, or communication mismatches.',
      };
    case 3:
      return {
        pairLabel: '3/11 (Effort & Gains)',
        sanskritName: 'Trishadaya Camaraderie',
        polaritySummary: 'Warm friendship-first pairing combining playful dialogue, shared social circles, and collaborative goals.',
        strengthsNote: 'Easy teamwork, loyal friendship underneath romance, and momentum when chasing shared ambitions.',
        frictionNote: 'Can drift into roommate comfort if romance and deeper emotional vulnerability are neglected.',
      };
    case 4:
      return {
        pairLabel: '4/10 (Home & Career Pillars)',
        sanskritName: 'Chatur-Dasham Kendra',
        polaritySummary: 'Quarter-circle square pairing blending emotional rootedness (4th) with outward ambition and reputation (10th).',
        strengthsNote: 'Strong domestic + professional powerhouse—one anchors family/home while the other drives public milestones.',
        frictionNote: 'Modality tension between leadership impulses and private routine needs conscious compromise.',
      };
    case 5:
      return {
        pairLabel: '5/9 (Navapancham Trine)',
        sanskritName: 'Triangular Dharma & Joy',
        polaritySummary: 'Same-element trine connecting heart romance (5th) with shared philosophy and wisdom (9th).',
        strengthsNote: 'High natural affection, creative laughter, and aligned ethical values without exhausting effort.',
        frictionNote: '5/9 still triggers Bhakoot review if sign lords clash—check individual D9 Navamsha and Dasha timing.',
      };
    case 6:
      return {
        pairLabel: '6/8 (Shadashtak Transformation)',
        sanskritName: 'Deep Alchemical Pull',
        polaritySummary: 'Intense magnetic attraction mixed with vastly different coping styles around stress, privacy, and trust.',
        strengthsNote: 'Powerful transformative chemistry that pushes both partners past comfort zones when friendship binds them.',
        frictionNote: 'Classical Shadashtak creates sharp misunderstandings during conflict—unless sign-lord friendship cancels Bhakoot.',
      };
    default:
      return {
        pairLabel: '7/7 (Sama-Saptak Opposite Mirror)',
        sanskritName: 'Full-Opposition Attraction',
        polaritySummary: 'Opposite signs across the zodiac wheel—magnetic balance where each partner possesses what the other lacks.',
        strengthsNote: 'Zero Bhakoot dosha and clear complementary polarity across temperament, social style, and decision pace.',
        frictionNote: 'Opposite approaches to speed or emotion require deliberate listening during major life pivots.',
      };
  }
}

function getElementChemistry(elA: ZodiacSignGuide['element'], elB: ZodiacSignGuide['element']): string {
  if (elA === elB) {
    return `Pure ${elA} × ${elB}: deeply familiar emotional temperature, instinctive values, and shared baseline tempo.`;
  }
  const key = [elA, elB].sort().join('+');
  switch (key) {
    case 'Air+Fire':
      return 'Fire × Air Catalyst: buoyant intellectual spark, lively conversation, and mutual enthusiasm that lifts projects fast.';
    case 'Earth+Water':
      return 'Earth × Water Nurture: deeply protective, loyal bonding that turns romantic tenderness into lasting stability.';
    case 'Earth+Fire':
      return 'Fire × Earth Drive: visionary passion anchored by practical budgeting, craft, and patient execution.';
    case 'Air+Water':
      return 'Water × Air Dialectic: intuitive feeling meets analytical articulation—thrives on gentle honesty.';
    case 'Fire+Water':
      return 'Fire × Water Alchemy: dramatic romantic chemistry balanced by empathy and calm cooling-off rituals.';
    default:
      return 'Earth × Air Balance: pragmatic grounded structure energized by fresh perspective and adaptability.';
  }
}

function buildPair(a: ZodiacSignGuide, b: ZodiacSignGuide): ZodiacCompatibilityGuide {
  const slug = `${a.slug}-and-${b.slug}`;
  const nakIdxA = nakIndexBySlug.get(a.constituentNakshatras[0]!.slug) ?? 0;
  const nakIdxB = nakIndexBySlug.get(b.constituentNakshatras[0]!.slug) ?? 0;

  const rep = computeAshtakoota(
    { moonSignIndex: a.index, moonNakshatraIndex: nakIdxA, pada: 1 },
    { moonSignIndex: b.index, moonNakshatraIndex: nakIdxB, pada: 1 },
  );

  const maitriPoints = rep.kootas.find((k) => k.name === 'Graha Maitri')?.points ?? 3;
  const bhakootPoints = rep.kootas.find((k) => k.name === 'Bhakoot')?.points ?? 7;

  const axisFromA = ((b.index - a.index + 12) % 12) + 1;
  const axisFromB = ((a.index - b.index + 12) % 12) + 1;
  const axisProfile = getAxisProfile(axisFromA);

  const rawDoshaAxis = new Set([2, 12, 5, 9, 6, 8]).has(axisFromA);
  const bhakootStatus: ZodiacCompatibilityGuide['bhakootStatus'] = !rawDoshaAxis
    ? 'Favorable (7/7)'
    : bhakootPoints === 7
      ? 'Cancelled via Sign-Lord Harmony (7/7)'
      : 'Growth Friction Axis (0/7)';

  const elementHarmony = getElementChemistry(a.element, b.element);

  // Score calculation out of 100 combining Bhakoot, Maitri, Element chemistry
  const isSameOrFriendlyElement =
    a.element === b.element ||
    new Set(['Air+Fire', 'Earth+Water']).has([a.element, b.element].sort().join('+'));
  const elementBonus = isSameOrFriendlyElement ? 18 : 10;
  const bhakootContribution = bhakootPoints === 7 ? 42 : 16;
  const maitriContribution = (maitriPoints / 5) * 40;
  const loveScoreOutOf100 = Math.round(
    Math.min(98, Math.max(48, bhakootContribution + maitriContribution + elementBonus)),
  );

  const verdictLabel: ZodiacCompatibilityGuide['verdictLabel'] =
    loveScoreOutOf100 >= 84
      ? 'Natural Soulmates'
      : loveScoreOutOf100 >= 70
        ? 'Strong Synergistic Match'
        : loveScoreOutOf100 >= 58
          ? 'Dynamic Complement'
          : 'Growth & Patience Required';

  const relationshipHeadline = `${a.englishName} (${a.sanskritName}) & ${b.englishName} (${b.sanskritName}) form a ${axisProfile.pairLabel} Vedic pairing ruled by ${a.ruler} and ${b.ruler}.`;

  const moonVsMoonSummary =
    a.index === b.index
      ? `When both partners carry a ${a.englishName} Moon Rashi (${a.element} · ${a.modality}), emotional shorthand is immediate. Classical Gun Milan still inspects exact Moon Nakshatras (${a.constituentNakshatras.map((n) => n.name).join(', ')}) so shared blind spots soften through Nadi Bhanga and Pada variation.`
      : `Comparing ${a.englishName} Moon (${a.ruler}) and ${b.englishName} Moon (${b.ruler}) sets a ${axisProfile.sanskritName} rhythm. With Graha Maitri scoring ${maitriPoints}/5 and Bhakoot ${bhakootStatus.toLowerCase()}, their core emotional communication blends ${a.element.toLowerCase()} drive with ${b.element.toLowerCase()} responsiveness.`;

  const lagnaDynamicSummary = `As Rising Signs (Lagna), ${a.englishName} Ascendant connects directly with ${b.englishName} via the ${axisFromA}th/${axisFromB}th house relationship—meaning ${a.englishName} naturally activates ${b.englishName}’s ${axisFromB === 7 ? 'partnership mirror house' : `${axisFromB}th life house`}, and vice versa.`;

  const topStrengths = [
    axisProfile.strengthsNote,
    elementHarmony,
    maitriPoints >= 4
      ? `Strong planetary friendship (${maitriPoints}/5) between ${a.ruler} and ${b.ruler} keeps goodwill intact during stress.`
      : `Respecting distinct planetary styles (${a.ruler} vs. ${b.ruler}) keeps both partners growing mentally sharp.`,
  ];

  const growthWatchOuts = [
    axisProfile.frictionNote,
    bhakootStatus === 'Growth Friction Axis (0/7)'
      ? `Un-cancelled ${axisProfile.pairLabel} Bhakoot calls for clear money/communication agreements and full D9 Navamsha review.`
      : bhakootStatus === 'Cancelled via Sign-Lord Harmony (7/7)'
        ? `Even though ${axisProfile.pairLabel} appears challenging on paper, ${a.ruler} and ${b.ruler} share classical friendship that grants 7/7 Bhakoot cancellation.`
        : `Verify Venus/Jupiter dignity and Saturn aspects in both personal charts before judging solely by Moon Rashi.`,
  ];

  const practicalAdvice =
    loveScoreOutOf100 >= 75
      ? `Anchor your strong ${a.englishName}–${b.englishName} baseline with exact Nakshatra Gun Milan below, and check whether shared 7th-lord and Venus transits align across 2027.`
      : `Treat ${a.englishName} and ${b.englishName} compatibility as an active skill rather than a passive trait: verify exact 27-Nakshatra Gun Milan below—high Tara, Yoni, and Nadi scores routinely elevate Rashi friction into stable lifelong partnerships.`;

  // Cross-link all 3 x 3 = 9 Nakshatra pairs for these two zodiac signs
  const subNakshatraSamples: SubNakshatraSample[] = [];
  for (const nA of a.constituentNakshatras) {
    for (const nB of b.constituentNakshatras) {
      const m = NAKSHATRA_MATCH_MATRIX.get(`${nA.slug}:${nB.slug}`);
      if (m) {
        subNakshatraSamples.push({
          nakAName: nA.name,
          nakBName: nB.name,
          totalPoints: m.score,
          verdict: m.verdict,
          canonicalSlug: m.slug,
        });
      }
    }
  }

  const faqs = [
    {
      question: `Are ${a.englishName} (${a.sanskritName}) and ${b.englishName} (${b.sanskritName}) compatible in Vedic astrology?`,
      answer: `${a.englishName} and ${b.englishName} score ${loveScoreOutOf100}/100 (${verdictLabel}) on planetary Graha Maitri (${maitriPoints}/5) and ${axisProfile.pairLabel} Bhakoot (${bhakootPoints}/7 — ${bhakootStatus}). Checking individual Nakshatras (${a.constituentNakshatras[0]!.name}–${a.constituentNakshatras[2]!.name} vs. ${b.constituentNakshatras[0]!.name}–${b.constituentNakshatras[2]!.name}) refines the exact 36-point marriage score.`,
    },
    {
      question: `Why does Vedic love compatibility check Moon Rashi and Nakshatra instead of Sun signs alone?`,
      answer: `Vedic Jyotish measures emotional safety, daily habits, and marital harmony through your natal Moon Sign (Sidereal Lahiri Rashi) and Moon Nakshatra via Ashtakoota Gun Milan—plus D9 Navamsha marriage stability—rather than tropical Western Sun dates.`,
    },
    {
      question: `What is the Bhakoot status for ${a.englishName} and ${b.englishName}?`,
      answer: `${a.englishName} and ${b.englishName} sit in a ${axisProfile.pairLabel} distance (${axisProfile.sanskritName}) with Bhakoot evaluated as ${bhakootStatus} based on planetary relationship between ${a.ruler} and ${b.ruler}.`,
    },
  ];

  return {
    slug,
    signA: a,
    signB: b,
    axisFromA,
    axisFromB,
    axisProfile,
    maitriPoints,
    bhakootPoints,
    bhakootStatus,
    elementHarmony,
    loveScoreOutOf100,
    verdictLabel,
    relationshipHeadline,
    moonVsMoonSummary,
    lagnaDynamicSummary,
    topStrengths,
    growthWatchOuts,
    practicalAdvice,
    subNakshatraSamples,
    faqs,
  };
}

export const ZODIAC_COMPATIBILITY_GUIDES: ZodiacCompatibilityGuide[] = [];
export const ZODIAC_COMPATIBILITY_REVERSE_MIRRORS: ZodiacCompatibilityReverseMirror[] = [];
export const ZODIAC_COMPATIBILITY_LOOKUP = new Map<
  string,
  { canonicalSlug: string; guide: ZodiacCompatibilityGuide }
>();

for (let i = 0; i < ZODIAC_SIGN_GUIDES.length; i++) {
  for (let j = i; j < ZODIAC_SIGN_GUIDES.length; j++) {
    const signA = ZODIAC_SIGN_GUIDES[i]!;
    const signB = ZODIAC_SIGN_GUIDES[j]!;
    const guide = buildPair(signA, signB);
    ZODIAC_COMPATIBILITY_GUIDES.push(guide);
    ZODIAC_COMPATIBILITY_LOOKUP.set(`${signA.slug}::${signB.slug}`, { canonicalSlug: guide.slug, guide });
    if (i !== j) {
      ZODIAC_COMPATIBILITY_LOOKUP.set(`${signB.slug}::${signA.slug}`, { canonicalSlug: guide.slug, guide });
      ZODIAC_COMPATIBILITY_REVERSE_MIRRORS.push({
        slug: `${signB.slug}-and-${signA.slug}`,
        canonicalSlug: guide.slug,
        titleA: signB.englishName,
        titleB: signA.englishName,
      });
    }
  }
}
