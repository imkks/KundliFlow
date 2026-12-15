import { DASHA_ORDER, DASHA_YEARS, SIGNS, SIGN_LORDS, type VedicGraha } from '@astro/engine';
import { FRIENDSHIP_TABLE } from '@astro/content';

export interface DashaLagnaNote {
  lagna: string;
  mdRole: string;
  adRole: string;
  combinedOutlook: string;
}

export interface DashaPairGuide {
  slug: string;
  mdLord: VedicGraha;
  adLord: VedicGraha;
  mdLabel: string;
  adLabel: string;
  mdTotalYears: number;
  adTotalYears: number;
  exactDurationText: string;
  durationMonthsApprox: number;
  dynamicTag: string;
  relationshipTone: string;
  quickAnswer: string;
  editorialOverview: string;
  classicalExceptionNote: string;
  lifeThemes: {
    careerAndWork: string;
    relationshipsAndHome: string;
    innerLessons: string;
  };
  diagnosticChecklist: string[];
  lagnaNotes: DashaLagnaNote[];
  prevLink: { slug: string; label: string };
  nextLink: { slug: string; label: string };
  faqs: Array<{ question: string; answer: string }>;
}

const PLANET_VOICE: Record<
  VedicGraha,
  {
    label: string;
    sanskrit: string;
    focus: string;
    gift: string;
    caution: string;
  }
> = {
  sun: {
    label: 'Sun',
    sanskrit: 'Surya',
    focus: 'identity, executive visibility, father/mentors, governance, and vital confidence',
    gift: 'decisive leadership and principled clarity',
    caution: 'rigid pride or over-identification with title',
  },
  moon: {
    label: 'Moon',
    sanskrit: 'Chandra',
    focus: 'emotional rhythm, home roots, mother, public intuition, and nurturing bonds',
    gift: 'empathetic composure and relational warmth',
    caution: 'fluctuating moods or over-absorbing household stress',
  },
  mars: {
    label: 'Mars',
    sanskrit: 'Mangala',
    focus: 'bold initiative, technical execution, siblings, property, and crisp boundaries',
    gift: 'courageous follow-through that breaks inertia',
    caution: 'impatience, blunt friction, or rushed confrontation',
  },
  mercury: {
    label: 'Mercury',
    sanskrit: 'Budha',
    focus: 'analytical fluency, business acumen, writing, contracts, and adaptive strategy',
    gift: 'sharp synthesis and profitable negotiation',
    caution: 'over-thinking simple choices or scattered commitments',
  },
  jupiter: {
    label: 'Jupiter',
    sanskrit: 'Guru',
    focus: 'mentorship, dharma, long-horizon expansion, progeny, and institutional grace',
    gift: 'wise judgment and protective counsel',
    caution: 'complacent optimism without verifying fine print',
  },
  venus: {
    label: 'Venus',
    sanskrit: 'Shukra',
    focus: 'partnerships, aesthetic harmony, comfort, finance, diplomacy, and creative joy',
    gift: 'gracious collaboration and refined material growth',
    caution: 'over-indulgence or postponing difficult conversations',
  },
  saturn: {
    label: 'Saturn',
    sanskrit: 'Shani',
    focus: 'structured discipline, long-term career foundations, karma, and patient mastery',
    gift: 'enduring stature built stone by stone',
    caution: 'unnecessary self-doubt, delay, or silent overwork',
  },
  rahu: {
    label: 'Rahu',
    sanskrit: 'North Node',
    focus: 'unconventional ambition, foreign connections, technology, and breaking plateaus',
    gift: 'rapid reinvention and cross-border opportunity',
    caution: 'restless comparison or skipping foundational steps',
  },
  ketu: {
    label: 'Ketu',
    sanskrit: 'South Node',
    focus: 'surgical intuition, spiritual depth, simplification, and releasing outdated roles',
    gift: 'effortless precision and inner clarity',
    caution: 'sudden detachment or underestimating steady routines',
  },
};

function cap(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Exact Vimshottari Antardasha duration: (MD_years * AD_years) / 120 years,
 * converted cleanly to Years, Months (30-day Julian equivalent), and Days.
 */
function formatExactAntardashaDuration(mdYears: number, adYears: number): {
  text: string;
  approxMonths: number;
} {
  const totalYears = (mdYears * adYears) / 120;
  const totalDaysExact = Math.round(totalYears * 360);
  const y = Math.floor(totalDaysExact / 360);
  const remAfterYears = totalDaysExact % 360;
  const m = Math.floor(remAfterYears / 30);
  const d = remAfterYears % 30;
  const parts: string[] = [];
  if (y > 0) parts.push(`${y} year${y === 1 ? '' : 's'}`);
  if (m > 0) parts.push(`${m} month${m === 1 ? '' : 's'}`);
  if (d > 0) parts.push(`${d} day${d === 1 ? '' : 's'}`);
  return {
    text: parts.join(' '),
    approxMonths: Number((totalYears * 12).toFixed(1)),
  };
}

function getDashaPairFriendship(md: VedicGraha, ad: VedicGraha): { tone: string; summary: string } {
  if (md === ad) {
    return {
      tone: 'Swabhukti (Same-Planet Keynote)',
      summary: `${PLANET_VOICE[md].label} rules both the Mahadasha macro-theme and this opening Antardasha, planting the core seed for the entire period.`,
    };
  }
  if (md === 'rahu' || ad === 'rahu' || md === 'ketu' || ad === 'ketu') {
    const node = md === 'rahu' || md === 'ketu' ? md : ad;
    const partner = node === md ? ad : md;
    const isRahuFriend = ['venus', 'saturn', 'mercury'].includes(partner);
    const isKetuFriend = ['mars', 'jupiter', 'sun', 'venus'].includes(partner);
    const harmonious = node === 'rahu' ? isRahuFriend : isKetuFriend;
    return harmonious
      ? {
          tone: 'Nodal Affinity Pair',
          summary: `${PLANET_VOICE[node].label} generally channels ${PLANET_VOICE[partner].label}'s agenda intensely—magnifying ambition (Rahu) or focused mastery (Ketu) whenever its sign dispositor stands strong.`,
        }
      : {
          tone: 'Karmic Contrast Pair',
          summary: `${PLANET_VOICE[md].label} and ${PLANET_VOICE[ad].label} carry contrasting temperaments, making house distance (5/9 vs. 6/8) and the node’s sign lord decisive for calm execution.`,
        };
  }
  const rel1 = FRIENDSHIP_TABLE[md]?.[ad] || 'neutral';
  const rel2 = FRIENDSHIP_TABLE[ad]?.[md] || 'neutral';
  if (rel1 === 'friend' && rel2 === 'friend') {
    return {
      tone: 'Mutual Friends (Smooth Synergy)',
      summary: `${PLANET_VOICE[md].label} and ${PLANET_VOICE[ad].label} share natural planetary friendship—often translating intentions into visible momentum when placed harmoniously in D1 and D9.`,
    };
  }
  if (rel1 === 'enemy' || rel2 === 'enemy') {
    return {
      tone: 'Dynamic Friction Pair',
      summary: `${PLANET_VOICE[md].label} and ${PLANET_VOICE[ad].label} pull toward different priorities, rewarding clear boundaries and realistic pacing instead of forcing sudden shortcuts.`,
    };
  }
  return {
    tone: 'Balanced Neutral Partnership',
    summary: `${PLANET_VOICE[md].label} and ${PLANET_VOICE[ad].label} collaborate flexibly—outcomes lean constructive or demanding strictly based on your Lagna lordships and Ashtakavarga bindus.`,
  };
}

function getClassicalExceptionNote(md: VedicGraha, ad: VedicGraha): { tag: string; note: string } {
  if (md === ad) {
    if (md === 'venus' || md === 'saturn') {
      return {
        tag: `Swabhukti · ${cap(md)}–${cap(ad)} Re-anchoring Rule`,
        note: `Classical commentators highlight a subtle paradox in ${cap(md)}–${cap(ad)} Swabhukti: despite ${cap(md)}’s promise, the opening Swabhukti frequently feels like adjusting foundations or recalibrating expectations before steady rewards unfold in subsequent Antardashas.`,
      };
    }
    return {
      tag: 'Swabhukti (Opening Sub-Period)',
      note: `During any Swabhukti (${cap(md)}–${cap(ad)}), the Mahadasha lord introduces its core themes quietly or rewires priorities; major public milestones frequently arrive once the second Antardasha begins.`,
    };
  }
  if ((md === 'venus' && ad === 'saturn') || (md === 'saturn' && ad === 'venus')) {
    return {
      tag: 'Venus–Saturn Classical Paradox',
      note: `Though Venus and Saturn are natural friends, K.N. Rao and classical texts note their mutual Dasha often brings sharp testing followed by elevation depending on Kendra/Trikona linkage and 6/8 separation in the birth chart.`,
    };
  }
  if ((md === 'venus' && ad === 'rahu') || (md === 'rahu' && ad === 'venus')) {
    return {
      tag: 'Rahu–Venus Ambition & Desire Surge',
      note: `Two big-horizon Dasha lords (20y Venus & 18y Rahu) amplify worldly cravings, relocation, creative leaps, and relationship turning points—anchored best by Venusian D9 dignity and Jupiter’s drishti.`,
    };
  }
  if ((md === 'jupiter' && ad === 'ketu') || (md === 'ketu' && ad === 'jupiter') || (md === 'jupiter' && ad === 'saturn') || (md === 'saturn' && ad === 'jupiter')) {
    return {
      tag: 'Dharma–Karma Maturation Window',
      note: `These long-horizon teachers emphasize authentic ethics, specialized study, and structural service over flashy luck—what you refine carefully here lasts decades.`,
    };
  }
  if ((md === 'sun' && ad === 'moon') || (md === 'moon' && ad === 'sun')) {
    return {
      tag: 'Luminary Axis (Outer Role vs. Inner Calm)',
      note: `The Sun–Moon sub-period spotlights career duty alongside emotional roots—harmony rises when daily pace respects both family presence and public leadership.`,
    };
  }
  return {
    tag: 'Laghu Parashari Axis Check',
    note: `Under Laghu Parashari rules, verify whether ${cap(md)} and ${cap(ad)} stand 1/5/9/4/10 houses apart (cooperative flow) or 6/8 and 2/12 houses apart (demanding adjustment and Double Transit confirmation).`,
  };
}

function getOwnedHouses(planet: VedicGraha, lagnaIdx: number): number[] {
  if (planet === 'rahu' || planet === 'ketu') return [];
  const res: number[] = [];
  for (let h = 1; h <= 12; h++) {
    if (SIGN_LORDS[(lagnaIdx + h - 1) % 12] === planet) res.push(h);
  }
  return res;
}

function roleLabel(planet: VedicGraha, lagnaIdx: number): { label: string; score: number } {
  if (planet === 'rahu' || planet === 'ketu') {
    return { label: 'Node (Reflects Dispositor & House)', score: 0 };
  }
  const houses = getOwnedHouses(planet, lagnaIdx);
  const tag = `H${houses.join(', H')}`;
  const hasKendra = houses.some((h) => [4, 7, 10].includes(h));
  const hasTrikona = houses.some((h) => [5, 9].includes(h));
  if (hasKendra && hasTrikona) return { label: `${tag} · Yogakaraka`, score: 3 };
  if (houses.includes(1)) return { label: `${tag} · Lagna Lord`, score: 2 };
  if (houses.includes(9) || houses.includes(5)) return { label: `${tag} · Trikona Benefic`, score: 2 };
  if (houses.every((h) => [6, 8, 12].includes(h))) return { label: `${tag} · Dusthana Lord`, score: -1 };
  if (houses.some((h) => [4, 7, 10].includes(h))) return { label: `${tag} · Kendra Lord`, score: 1 };
  return { label: `${tag} · Mixed / Upachaya`, score: 0 };
}

export function buildAllDashaPairGuides(): DashaPairGuide[] {
  const allPairs: Array<{ md: VedicGraha; ad: VedicGraha; slug: string }> = [];
  for (const md of DASHA_ORDER) {
    // Sub-periods in Vimshottari always begin with the Mahadasha lord and cycle through DASHA_ORDER
    const startIdx = DASHA_ORDER.indexOf(md);
    for (let i = 0; i < 9; i++) {
      const ad = DASHA_ORDER[(startIdx + i) % 9]!;
      allPairs.push({ md, ad, slug: `${md}-mahadasha-${ad}-antardasha` });
    }
  }

  return allPairs.map((item, idx) => {
    const { md, ad, slug } = item;
    const mdV = PLANET_VOICE[md];
    const adV = PLANET_VOICE[ad];
    const mdYears = DASHA_YEARS[md];
    const adYears = DASHA_YEARS[ad];
    const dur = formatExactAntardashaDuration(mdYears, adYears);
    const friend = getDashaPairFriendship(md, ad);
    const exc = getClassicalExceptionNote(md, ad);

    const prevItem = allPairs[(idx + allPairs.length - 1) % allPairs.length]!;
    const nextItem = allPairs[(idx + 1) % allPairs.length]!;

    const lagnaNotes: DashaLagnaNote[] = SIGNS.map((signName, lagnaIdx) => {
      const mdR = roleLabel(md, lagnaIdx);
      const adR = roleLabel(ad, lagnaIdx);
      const sum = mdR.score + adR.score;
      const combinedOutlook =
        sum >= 3
          ? 'Highly Supportive Functional Axis — rewards initiative & D9 dignity'
          : sum >= 1
          ? 'Constructive — verify D9 and mutual house separation'
          : sum <= -1
          ? 'Transformative / Effort-Heavy — verify Vipareeta, Neecha Bhanga & Ashtakavarga'
          : 'Dispositor & Natal House Placement Decide Tone';
      return {
        lagna: cap(signName),
        mdRole: mdR.label,
        adRole: adR.label,
        combinedOutlook,
      };
    });

    const quickAnswer =
      md === ad
        ? `${mdV.label} Mahadasha – ${adV.label} Antardasha lasts ${dur.text} (${mdYears}y × ${mdYears}y / 120) and serves as the opening Swabhukti of your ${mdYears}-year ${mdV.label} cycle. It introduces core themes of ${mdV.focus}, while visible breakthroughs hinge on ${mdV.label}’s Lagna lordship and D9 Navamsha dignity.`
        : `${mdV.label} Mahadasha – ${adV.label} Antardasha spans ${dur.text} (${dur.approxMonths} months), blending ${mdV.label}’s broad agenda (${mdV.focus}) with ${adV.label}’s immediate trigger (${adV.focus}). Because this is a ${friend.tone.toLowerCase()}, final results depend primarily on how both planets sit from Lagna, from each other (5/9 vs. 6/8), and inside D9.`;

    const editorialOverview = [
      `When reading ${mdV.label} Mahadasha alongside ${adV.label} Antardasha in a real consultation, the Mahadasha sets the weather for ${mdYears} years while the Antardasha hands the steering wheel to ${adV.label} for ${dur.text}. ${friend.summary}`,
      `Notice how the two styles interact day to day: ${mdV.label} wants ${mdV.gift}, whereas ${adV.label} asks you to engage ${adV.focus}. Whenever your natal ${mdV.label} and ${adV.label} stand in mutual 1st, 4th, 5th, 9th, 10th, or 11th houses from each other, doors tend to open coherently. When they sit 6/8 (Shadashtaka) or 2/12 (Dwidwadasha) apart, the period asks for thoughtful trade-offs rather than brute force.`,
    ].join(' ');

    return {
      slug,
      mdLord: md,
      adLord: ad,
      mdLabel: mdV.label,
      adLabel: adV.label,
      mdTotalYears: mdYears,
      adTotalYears: adYears,
      exactDurationText: dur.text,
      durationMonthsApprox: dur.approxMonths,
      dynamicTag: exc.tag,
      relationshipTone: friend.tone,
      quickAnswer,
      editorialOverview,
      classicalExceptionNote: exc.note,
      lifeThemes: {
        careerAndWork: `Professionally, ${mdV.label} provides the multi-year canvas while ${adV.label} spotlights ${adV.focus}. Watch whether either lord rules or occupies your 10th, 11th, or 6th house—especially in your D10 Dashamsha chart—and pay close attention to avoid ${adV.caution}.`,
        relationshipsAndHome: `In family and partnership rhythms, ${adV.label} activates whatever houses it rules or occupies around your 4th, 7th, and D9 Lagna. Pair ${mdV.gift} with patience if deadlines tempt you toward ${mdV.caution}.`,
        innerLessons: `The core invitation during this ${dur.text} window is weaving ${mdV.gift} with ${adV.gift} without sliding into ${adV.caution}. Consistent daily grounding turns even mixed 6/8 Antardashas into lasting maturity.`,
      },
      diagnosticChecklist: [
        `Check angular distance between natal ${mdV.label} and ${adV.label}: 1/4/5/7/9/10/11 separation aids momentum; 6/8 or 2/12 highlights adjustments.`,
        `Verify both lords’ functional roles for your exact Lagna in the 12-Ascendant matrix below.`,
        `Inspect D9 Navamsha dignity and Shadbala percentage—a strong ${adV.label} in D9 consistently upgrades a modest D1 Antardasha.`,
        `Overlay live Saturn and Jupiter Double Transit (Gochar): major life milestones trigger when transiting elders touch the houses ruled by ${mdV.label} or ${adV.label}.`,
      ],
      lagnaNotes,
      prevLink: {
        slug: prevItem.slug,
        label: `${PLANET_VOICE[prevItem.md].label}–${PLANET_VOICE[prevItem.ad].label}`,
      },
      nextLink: {
        slug: nextItem.slug,
        label: `${PLANET_VOICE[nextItem.md].label}–${PLANET_VOICE[nextItem.ad].label}`,
      },
      faqs: [
        {
          question: `How long does ${mdV.label} Mahadasha ${adV.label} Antardasha last?`,
          answer: `Under exact Vimshottari proportions ((${mdYears} × ${adYears}) / 120 years), ${mdV.label} Mahadasha – ${adV.label} Antardasha lasts ${dur.text} (approximately ${dur.approxMonths} months).`,
        },
        {
          question: `Is ${mdV.label}–${adV.label} Dasha considered good or difficult?`,
          answer: `${exc.note} Rather than treating planets as universally good or harsh, inspect whether ${mdV.label} and ${adV.label} serve as Yogakaraka, Lagna/Trikona benefics, or Dusthana lords for your specific Ascendant.`,
        },
        {
          question: `When do concrete events happen inside this ${dur.text} period?`,
          answer: `Events crystallize inside specific Pratyantardasha sub-windows of the planet ruling the target house, synchronized with Double Transit activations of Saturn and Jupiter.`,
        },
      ],
    };
  });
}

export const DASHA_PAIR_GUIDES = buildAllDashaPairGuides();
