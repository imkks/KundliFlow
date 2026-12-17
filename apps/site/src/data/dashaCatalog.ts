import { DASHA_ORDER, DASHA_YEARS, SIGNS, SIGN_LORDS, type VedicGraha } from '@astro/engine';
import { FRIENDSHIP_TABLE } from '@astro/content';

export interface DashaLagnaNote {
  lagna: string;
  mdRole: string;
  adRole: string;
  combinedOutlook: string;
}

export interface PratyantardashaWindow {
  order: number;
  pdLord: VedicGraha;
  pdLabel: string;
  durationText: string;
  daysApprox: number;
  focusTheme: string;
}

export interface AxisSeparationGuide {
  axis: string;
  verdict: string;
  guidance: string;
}

export interface MahadashaPillarGuide {
  slug: string;
  lord: VedicGraha;
  label: string;
  sanskrit: string;
  totalYears: number;
  nakshatras: string[];
  quickAnswer: string;
  overview: string;
  whenItThrives: string;
  whenItTests: string;
  groundingPractice: string;
  subPeriods: Array<{ slug: string; adLabel: string; exactDurationText: string; dynamicTag: string }>;
  faqs: Array<{ question: string; answer: string }>;
}

export interface DashaPairGuide {
  slug: string;
  mdSlug: string;
  mdLord: VedicGraha;
  adLord: VedicGraha;
  mdLabel: string;
  adLabel: string;
  mdTotalYears: number;
  adTotalYears: number;
  exactDurationText: string;
  durationMonthsApprox: number;
  sequencePosition: number;
  dynamicTag: string;
  relationshipTone: string;
  quickAnswer: string;
  editorialOverview: string;
  pairSpecificDeepDive: string;
  classicalExceptionNote: string;
  lifeThemes: {
    careerAndWork: string;
    relationshipsAndHome: string;
    innerLessons: string;
  };
  pratyantardashas: PratyantardashaWindow[];
  axisGuides: AxisSeparationGuide[];
  diagnosticChecklist: string[];
  lagnaNotes: DashaLagnaNote[];
  siblingAntardashas: Array<{ slug: string; label: string; duration: string; isCurrent: boolean }>;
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

function formatDurationFromDays(totalDaysFloat: number): { text: string; daysApprox: number } {
  const totalDaysExact = Math.max(1, Math.round(totalDaysFloat));
  const y = Math.floor(totalDaysExact / 360);
  const remAfterYears = totalDaysExact % 360;
  const m = Math.floor(remAfterYears / 30);
  const d = remAfterYears % 30;
  const parts: string[] = [];
  if (y > 0) parts.push(`${y} year${y === 1 ? '' : 's'}`);
  if (m > 0) parts.push(`${m} month${m === 1 ? '' : 's'}`);
  if (d > 0) parts.push(`${d} day${d === 1 ? '' : 's'}`);
  return {
    text: parts.join(' ') || `${totalDaysExact} days`,
    daysApprox: totalDaysExact,
  };
}

function buildPratyantardashas(md: VedicGraha, ad: VedicGraha): PratyantardashaWindow[] {
  const mdYears = DASHA_YEARS[md];
  const adYears = DASHA_YEARS[ad];
  const startIdx = DASHA_ORDER.indexOf(ad);
  return Array.from({ length: 9 }, (_, idx) => {
    const pdLord = DASHA_ORDER[(startIdx + idx) % 9]!;
    const pdYears = DASHA_YEARS[pdLord];
    // (MD * AD * PD) / 14400 years * 360 days = (MD * AD * PD) / 40
    const daysFloat = (mdYears * adYears * pdYears) / 40;
    const dur = formatDurationFromDays(daysFloat);
    return {
      order: idx + 1,
      pdLord,
      pdLabel: PLANET_VOICE[pdLord].label,
      durationText: dur.text,
      daysApprox: dur.daysApprox,
      focusTheme: `${PLANET_VOICE[pdLord].label} highlights ${PLANET_VOICE[pdLord].focus}.`,
    };
  });
}

function buildAxisSeparationGuides(mdLabel: string, adLabel: string): AxisSeparationGuide[] {
  return [
    {
      axis: '1st / 1st (Conjunction in Same Sign)',
      verdict: 'Unified Intensity',
      guidance: `When natal ${mdLabel} and ${adLabel} occupy the same sign, they fire simultaneously throughout this sub-period—magnifying whichever house they share (verify orb/combustion and benefic aspects).`,
    },
    {
      axis: '5th / 9th (Trikona From Each Other)',
      verdict: 'Smooth Dharma Flow',
      guidance: `When ${adLabel} sits in the 5th or 9th house counted from ${mdLabel}, intentions align naturally—bringing timely mentors, creative openings, and supportive transitions.`,
    },
    {
      axis: '4th / 10th or 3rd / 11th (Kendra / Upachaya Support)',
      verdict: 'Productive Effort',
      guidance: `Mutual angular or Upachaya spacing converts intention into tangible work milestones; steady routines yield measurable career or financial gains.`,
    },
    {
      axis: '6th / 8th (Shadashtaka Separation)',
      verdict: 'Adjustment & Pivot',
      guidance: `If ${adLabel} lands 6th or 8th from natal ${mdLabel}, expect sudden course corrections, health/schedule discipline, or role restructuring before stabilized rewards emerge.`,
    },
    {
      axis: '2nd / 12th (Dwidwadasha Separation)',
      verdict: 'Resource & Expenditure Balance',
      guidance: `When separated by 2/12 houses, watch cashflow versus investments (${adLabel} 12th from ${mdLabel} can trigger relocation, foreign travel, or intentional spending).`,
    },
  ];
}

function buildPairDeepDive(md: VedicGraha, ad: VedicGraha, durationText: string): string {
  const mdV = PLANET_VOICE[md];
  const adV = PLANET_VOICE[ad];
  if (md === 'ketu' && ad === 'venus') {
    return `Ketu Mahadasha – Venus Antardasha (${durationText}) pairs the two seemingly opposite poles of Jyotish: Ketu (spiritual inwardness, releasing ego attachments, technical precision) with Venus (marriage, grace, comforts, luxury, artistic refinement). Because Ketu’s Mahadasha lasts only 7 years total, this opening 14-month stretch sets the relational and financial tone for the entire decade. Classical texts often call Ketu–Venus “Bhagya-Siddha” when Venus sits in a Kendra or Trikona from Lagna or Karakamsha—yet caution that if Venus is afflicted in D1 or debilitated in Virgo without Neecha Bhanga, the period strips away superficial relationships to reveal genuine commitment. In real life, people frequently revise living arrangements, redefine partner expectations, invest in meaningful craft, or travel comfortably for inner reflection.`;
  }
  if (md === 'venus' && ad === 'ketu') {
    return `Venus Mahadasha – Ketu Antardasha (${durationText}) closes out the sweeping 20-year Venusian cycle—prompting a sober, minimalist edit of excess comfort, stale social circles, or unaligned partnerships before transitioning into the Sun Mahadasha. Think of it as auditing what truly brings lasting joy versus mere performance.`;
  }
  if ((md === 'rahu' && ad === 'venus') || (md === 'venus' && ad === 'rahu')) {
    return `${mdV.label} Mahadasha – ${adV.label} Antardasha (${durationText}) unites the two grand 18-to-20-year worldly engines of the zodiac, amplifying desire for status, foreign opportunities, aesthetic upgrades, and relationship turning points. Guard against impulsive financial or romantic over-extension while harnessing bold creative appetite.`;
  }
  if (md === ad) {
    return `During ${mdV.label} Swabhukti (${durationText}), ${mdV.label} carries unblended authority over both the macro theme and the micro trigger. Notice subtle shifts right in this opening chapter: new responsibilities in the house ${mdV.label} rules or occupies quietly sketch the central curriculum of the full ${DASHA_YEARS[md]}-year Mahadasha.`;
  }
  return `Combining ${mdV.label} Mahadasha (${DASHA_YEARS[md]} years) with ${adV.label} Antardasha (${durationText}) weaves ${mdV.focus} together with ${adV.focus}. In practical counseling, astrologers inspect three layers: first, whether ${mdV.label} and ${adV.label} cooperate by Lagna functional lordship; second, whether the dispositor of ${adV.label} supports ${mdV.label}’s house goals; and third, whether transiting Saturn and Jupiter activate the house holding natal ${adV.label} in D9 Navamsha.`;
}

const MAHADASHA_CURRICULUM: Record<
  VedicGraha,
  {
    nakshatras: string[];
    overview: string;
    whenItThrives: string;
    whenItTests: string;
    groundingPractice: string;
  }
> = {
  ketu: {
    nakshatras: ['Ashwini', 'Magha', 'Mula'],
    overview: 'The 7-year Ketu Mahadasha cuts through superficial distractions, spotlighting razor-sharp expertise, ancestral roots, minimalism, intuition, and spiritual self-honesty.',
    whenItThrives: 'When Ketu sits in auspicious signs (Sagittarius/Scorpio/Pisces/Kendras with Jupiter drishti) or its sign dispositor stands in a strong Kendra/Trikona and good D9 dignity.',
    whenItTests: 'When Ketu occupies the 1st/7th/4th under heavy malefic affliction or you fight necessary career/lifestyle simplifications.',
    groundingPractice: 'Anchor daily health and work routines, lean into deep research or specialized mentorship, and honor quiet clarity over external validation.',
  },
  venus: {
    nakshatras: ['Bharani', 'Purva Phalguni', 'Purva Ashadha'],
    overview: 'The 20-year Venus Mahadasha spans nearly a fifth of a lifetime—focusing on marriage, wealth cultivation, diplomacy, artistic craft, vehicles, and balanced enjoyment.',
    whenItThrives: 'When Venus serves as Yogakaraka (Capricorn/Aquarius Lagna), Trikona lord (Taurus/Libra/Gemini/Virgo), or rests strong in Taurus, Libra, Pisces, or Vargottama D9.',
    whenItTests: 'When over-indulgence drains vitality, or when functional malefic Venus for Jupiter/Sun/Moon Lagnas overextends resources without boundaries.',
    groundingPractice: 'Pair gracious ambition and relationship warmth with clean budgeting, steady fitness, and honest partner dialogue.',
  },
  sun: {
    nakshatras: ['Krittika', 'Uttara Phalguni', 'Uttara Ashadha'],
    overview: 'The 6-year Sun Mahadasha clarifies purpose, personal authority, leadership visibility, administrative accountability, and ties with father or institutional mentors.',
    whenItThrives: 'When Sun holds Aries exaltation, Leo own-sign, 10th-house Digbala, or rules Trikona/Kendra houses (Aries, Leo, Sagittarius, Scorpio, Cancer Lagnas).',
    whenItTests: 'When pride turns feedback into friction or burnout creeps in during Saturn/Rahu Antardashas.',
    groundingPractice: 'Keep morning discipline crisp, lead through calm fairness rather than ego defense, and honor elders and mentors.',
  },
  moon: {
    nakshatras: ['Rohini', 'Hasta', 'Shravana'],
    overview: 'The 10-year Moon Mahadasha centers emotional intelligence, home and mother roots, public popularity, nourishment, hospitality, and intuitive memory.',
    whenItThrives: 'With a bright Waxing (Shukla Paksha) Moon backed by Jupiter drishti, Kendra/Trikona strength, Taurus/Cancer dignity, or H4 Digbala.',
    whenItTests: 'When Waning/Kemadruma Moon absorbs stress silently or fluctuates emotionally across rapid Antardasha shifts.',
    groundingPractice: 'Protect consistent sleep, hydration, calming evening routines, and supportive close friendships.',
  },
  mars: {
    nakshatras: ['Mrigashira', 'Chitra', 'Dhanishta'],
    overview: 'The 7-year Mars Mahadasha ignites bold action, engineering mastery, property/real-estate moves, surgical problem-solving, siblings, and firm boundaries.',
    whenItThrives: 'For Cancer/Leo Yogakaraka Mars or Aries/Scorpio/Capricorn strength with H10 Digbala and constructive Jupiter aspects.',
    whenItTests: 'When impatience escalates arguments, reckless risks bypass planning, or Kuja–Rahu/Saturn tensions spark stress.',
    groundingPractice: 'Channel surplus drive into physical training and structured execution before addressing sensitive conflicts.',
  },
  rahu: {
    nakshatras: ['Ardra', 'Swati', 'Shatabhisha'],
    overview: 'The 18-year Rahu Mahadasha breaks provincial ceilings—opening foreign settlement, emerging technology, mass media, rapid reinvention, and unconventional rise.',
    whenItThrives: 'In Taurus, Gemini, Virgo, or Aquarius (and 3rd/6th/10th/11th houses) supported by a strong sign dispositor and steady ethical advisers.',
    whenItTests: 'When restlessness chases illusions, shortcuts strain trust, or ungrounded anxiety spikes during Rahu–Moon / Rahu–Ketu phases.',
    groundingPractice: 'Verify every promise on paper, stick to clear measurable goals, and keep grounded mentors close.',
  },
  jupiter: {
    nakshatras: ['Punarvasu', 'Vishakha', 'Purva Bhadrapada'],
    overview: 'The 16-year Jupiter Mahadasha cultivates ethical wisdom, long-horizon prosperity, children, teaching, higher degrees, dharma, and institutional grace.',
    whenItThrives: 'In Cancer exaltation, Sagittarius/Pisces own sign, H1 Digbala, or supporting Dharma-Karma combinations without tight node affliction.',
    whenItTests: 'When functional malefic Jupiter (Taurus/Libra/Capricorn/Virgo depending on chart nuance) triggers complacency or overlooks financial fine print.',
    groundingPractice: 'Study deeply, teach generously, and back big optimism with disciplined practical execution.',
  },
  saturn: {
    nakshatras: ['Pushya', 'Anuradha', 'Uttara Bhadrapada'],
    overview: 'The 19-year Saturn Mahadasha rewards unhurried craft, real institutional foundations, public duty, property longevity, and earned wisdom that compounds with time.',
    whenItThrives: 'For Taurus and Libra Lagnas (Yogakaraka Shani), own-sign Capricorn/Aquarius, Libra exaltation, H7 Digbala, or 3/6/11 Upachaya grit.',
    whenItTests: 'When perfectionism delays starts, silent martyrdom breeds fatigue, or concurrent Sade-Sati asks for leaner commitments.',
    groundingPractice: 'Honor small daily promises consistently; let patience convert heavy effort into lasting ownership.',
  },
  mercury: {
    nakshatras: ['Ashlesha', 'Jyeshtha', 'Revati'],
    overview: 'The 17-year Mercury Mahadasha empowers commerce, writing, product design, analytical systems, negotiation, youthfulness, and multi-channel communication.',
    whenItThrives: 'In Gemini/Virgo dignity, H1 Digbala, clean Budha-Aditya separation, and benefic Kendra/Trikona lordships.',
    whenItTests: 'When nervous over-analysis stalls action or scattered agreements dilute focus.',
    groundingPractice: 'Put critical thinking in writing, guard deep work hours, and keep contracts transparent.',
  },
};

export function buildAllDashaData(): {
  mahadashas: MahadashaPillarGuide[];
  pairs: DashaPairGuide[];
} {
  const allPairs: Array<{ md: VedicGraha; ad: VedicGraha; slug: string; seqIdx: number }> = [];
  for (const md of DASHA_ORDER) {
    const startIdx = DASHA_ORDER.indexOf(md);
    for (let i = 0; i < 9; i++) {
      const ad = DASHA_ORDER[(startIdx + i) % 9]!;
      allPairs.push({ md, ad, slug: `${md}-mahadasha-${ad}-antardasha`, seqIdx: i + 1 });
    }
  }

  const pairs: DashaPairGuide[] = allPairs.map((item, idx) => {
    const { md, ad, slug, seqIdx } = item;
    const mdV = PLANET_VOICE[md];
    const adV = PLANET_VOICE[ad];
    const mdYears = DASHA_YEARS[md];
    const adYears = DASHA_YEARS[ad];
    const dur = formatExactAntardashaDuration(mdYears, adYears);
    const friend = getDashaPairFriendship(md, ad);
    const exc = getClassicalExceptionNote(md, ad);

    const prevItem = allPairs[(idx + allPairs.length - 1) % allPairs.length]!;
    const nextItem = allPairs[(idx + 1) % allPairs.length]!;
    const siblingAntardashas = allPairs
      .filter((p) => p.md === md)
      .map((p) => ({
        slug: p.slug,
        label: `${PLANET_VOICE[p.md].label}–${PLANET_VOICE[p.ad].label}`,
        duration: formatExactAntardashaDuration(DASHA_YEARS[p.md], DASHA_YEARS[p.ad]).text,
        isCurrent: p.slug === slug,
      }));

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
        ? `${mdV.label} Mahadasha – ${adV.label} Antardasha lasts ${dur.text} (${mdYears}y × ${mdYears}y / 120) and serves as Antardasha #1 (Swabhukti) of your ${mdYears}-year ${mdV.label} cycle. It introduces core themes of ${mdV.focus}, while visible breakthroughs hinge on ${mdV.label}’s Lagna lordship and D9 Navamsha dignity.`
        : `${mdV.label} Mahadasha – ${adV.label} Antardasha is Antardasha #${seqIdx} of 9 in the ${mdV.label} cycle, spanning ${dur.text} (${dur.approxMonths} months). It blends ${mdV.label}’s broad agenda (${mdV.focus}) with ${adV.label}’s immediate trigger (${adV.focus}). Because this is a ${friend.tone.toLowerCase()}, outcomes depend primarily on Lagna lordship, natal distance between ${mdV.label} and ${adV.label}, and D9 Navamsha dignity.`;

    const editorialOverview = [
      `When reading ${mdV.label} Mahadasha alongside ${adV.label} Antardasha in a real consultation, the Mahadasha sets the weather for ${mdYears} years while the Antardasha hands the steering wheel to ${adV.label} for ${dur.text}. ${friend.summary}`,
      `Notice how the two styles interact day to day: ${mdV.label} wants ${mdV.gift}, whereas ${adV.label} asks you to engage ${adV.focus}. Whenever your natal ${mdV.label} and ${adV.label} stand in mutual 1st, 4th, 5th, 9th, 10th, or 11th houses from each other, doors tend to open coherently. When they sit 6/8 (Shadashtaka) or 2/12 (Dwidwadasha) apart, the period asks for thoughtful trade-offs rather than brute force.`,
    ].join(' ');

    return {
      slug,
      mdSlug: `${md}-mahadasha`,
      mdLord: md,
      adLord: ad,
      mdLabel: mdV.label,
      adLabel: adV.label,
      mdTotalYears: mdYears,
      adTotalYears: adYears,
      exactDurationText: dur.text,
      durationMonthsApprox: dur.approxMonths,
      sequencePosition: seqIdx,
      dynamicTag: exc.tag,
      relationshipTone: friend.tone,
      quickAnswer,
      editorialOverview,
      pairSpecificDeepDive: buildPairDeepDive(md, ad, dur.text),
      classicalExceptionNote: exc.note,
      lifeThemes: {
        careerAndWork: `Professionally, ${mdV.label} provides the multi-year canvas while ${adV.label} spotlights ${adV.focus}. Watch whether either lord rules or occupies your 10th, 11th, or 6th house—especially in your D10 Dashamsha chart—and pay close attention to avoid ${adV.caution}.`,
        relationshipsAndHome: `In family and partnership rhythms, ${adV.label} activates whatever houses it rules or occupies around your 4th, 7th, and D9 Lagna. Pair ${mdV.gift} with patience if deadlines tempt you toward ${mdV.caution}.`,
        innerLessons: `The core invitation during this ${dur.text} window is weaving ${mdV.gift} with ${adV.gift} without sliding into ${adV.caution}. Consistent daily grounding turns even mixed 6/8 Antardashas into lasting maturity.`,
      },
      pratyantardashas: buildPratyantardashas(md, ad),
      axisGuides: buildAxisSeparationGuides(mdV.label, adV.label),
      diagnosticChecklist: [
        `Check angular distance between natal ${mdV.label} and ${adV.label}: 1/4/5/7/9/10/11 separation aids momentum; 6/8 or 2/12 highlights adjustments.`,
        `Verify both lords’ functional roles for your exact Lagna in the 12-Ascendant matrix below.`,
        `Inspect D9 Navamsha dignity and Shadbala percentage—a strong ${adV.label} in D9 consistently upgrades a modest D1 Antardasha.`,
        `Overlay live Saturn and Jupiter Double Transit (Gochar): major life milestones trigger when transiting elders touch the houses ruled by ${mdV.label} or ${adV.label}.`,
      ],
      lagnaNotes,
      siblingAntardashas,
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
          answer: `Under exact Vimshottari proportions ((${mdYears} × ${adYears}) / 120 years), ${mdV.label} Mahadasha – ${adV.label} Antardasha lasts ${dur.text} (approximately ${dur.approxMonths} months), containing 9 shorter Pratyantardasha waves starting with ${adV.label}.`,
        },
        {
          question: `Is ${mdV.label}–${adV.label} Dasha considered good or difficult?`,
          answer: `${exc.note} Rather than treating planets as universally good or harsh, inspect whether ${mdV.label} and ${adV.label} serve as Yogakaraka, Lagna/Trikona benefics, or Dusthana lords for your specific Ascendant.`,
        },
        {
          question: `What are the Pratyantardashas inside ${mdV.label}–${adV.label}?`,
          answer: `This ${dur.text} sub-period subdivides into all 9 Pratyantardashas beginning with ${adV.label} itself and following standard Vimshottari order through ${buildPratyantardashas(md, ad)[8]?.pdLabel}. Concrete life events typically trigger inside the exact Pratyantardasha lord linked to your target house.`,
        },
      ],
    };
  });

  const mahadashas: MahadashaPillarGuide[] = DASHA_ORDER.map((lord) => {
    const v = PLANET_VOICE[lord];
    const curr = MAHADASHA_CURRICULUM[lord];
    const yrs = DASHA_YEARS[lord];
    const subs = pairs
      .filter((p) => p.mdLord === lord)
      .map((p) => ({
        slug: p.slug,
        adLabel: p.adLabel,
        exactDurationText: p.exactDurationText,
        dynamicTag: p.dynamicTag,
      }));
    return {
      slug: `${lord}-mahadasha`,
      lord,
      label: v.label,
      sanskrit: v.sanskrit,
      totalYears: yrs,
      nakshatras: curr.nakshatras,
      quickAnswer: `The ${yrs}-year ${v.label} (${v.sanskrit}) Mahadasha focuses on ${v.focus}. Anyone born with their Moon in ${curr.nakshatras.join(', ')} starts life in ${v.label} Mahadasha; for everyone else, it activates whenever its turn arrives in the 120-year Vimshottari sequence.`,
      overview: curr.overview,
      whenItThrives: curr.whenItThrives,
      whenItTests: curr.whenItTests,
      groundingPractice: curr.groundingPractice,
      subPeriods: subs,
      faqs: [
        {
          question: `How many years does ${v.label} Mahadasha last and in what order do its Antardashas run?`,
          answer: `${v.label} Mahadasha spans ${yrs} years divided into 9 Antardashas starting with ${v.label}–${v.label} Swabhukti (${subs[0]?.exactDurationText}) and finishing with ${v.label}–${subs[8]?.adLabel} (${subs[8]?.exactDurationText}).`,
        },
        {
          question: `Which birth Nakshatras begin life in ${v.label} Mahadasha?`,
          answer: `Natives born with natal Moon in ${curr.nakshatras.join(', ')} enter life directly inside ${v.label} Mahadasha, with initial balance depending on degrees traversed inside that Nakshatra.`,
        },
      ],
    };
  });

  return { mahadashas, pairs };
}

const BUILT_DASHA = buildAllDashaData();
export const MAHADASHA_PILLAR_GUIDES = BUILT_DASHA.mahadashas;
export const DASHA_PAIR_GUIDES = BUILT_DASHA.pairs;
