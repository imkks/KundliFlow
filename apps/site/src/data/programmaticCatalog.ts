import fs from 'node:fs';
import path from 'node:path';
import { load as parseYaml } from 'js-yaml';
import {
  calculateSunTimes,
  computeChoghadiya,
  computeDayHoras,
  computeInauspiciousWindows,
  computePanchakaRahita,
  computePanchang,
  evaluateSpecialMuhurtas,
  loadEphemeris,
  siderealSnapshot,
  SIGNS,
  SIGN_LORDS,
  type VedicGraha,
} from '@astro/engine';
import { CITIES, FRIENDSHIP_TABLE, type Place } from '@astro/content';

export const ORDINAL_HOUSES = [
  '1st', '2nd', '3rd', '4th', '5th', '6th',
  '7th', '8th', '9th', '10th', '11th', '12th',
] as const;

export const HOUSE_DOMAINS: Record<number, {
  name: string;
  domain: string;
  karaka: string;
  group: string;
  realLifeStage: string;
  commonMyth: string;
  realityCheck: string;
}> = {
  1: {
    name: 'Lagna (Tanu Bhava)',
    domain: 'self, vitality, physique, appearance, and life direction',
    karaka: 'Sun',
    group: 'Kendra & Trikona',
    realLifeStage: 'first impressions, physical constitution, personal agency, and how you greet unfamiliar situations',
    commonMyth: 'People often assume any malefic planet on the Ascendant ruins health or personality.',
    realityCheck: 'Classical Jyotish views planets in the 1st house as defining the central lens of your temperament; even Saturn or Mars here often produces remarkable durability and unmistakable presence when supported by the Lagna lord.',
  },
  2: {
    name: 'Dhana Bhava',
    domain: 'family roots, speech, accumulated wealth, and food/values',
    karaka: 'Jupiter',
    group: 'Maraka / Wealth',
    realLifeStage: 'household dinner-table culture, vocal delivery, savings habits, and family obligations',
    commonMyth: 'Many learners panic seeing "Maraka" attached to the 2nd house.',
    realityCheck: 'In Parashari rules, the 2nd house primarily governs sustenance—savings, eyesight, speech, and family lineage—and acts smoothly through most Dashas unless the chart is already examining longevity triggers.',
  },
  3: {
    name: 'Sahaja Bhava',
    domain: 'courage, siblings, communication skills, and self-initiative',
    karaka: 'Mars',
    group: 'Upachaya / Tri-Shadaya',
    realLifeStage: 'writing, short travel, negotiating with peers, building skills through repetition, and taking calculated risks',
    commonMyth: 'Because the 3rd belongs to Tri-Shadaya houses, some assume benefic planets waste their grace here.',
    realityCheck: 'While Saturn, Mars, and Rahu shine naturally in this Upachaya (growth-by-effort) house, Mercury, Jupiter, and Venus turn it into articulate authorship, persuasion, and creative entrepreneurship.',
  },
  4: {
    name: 'Sukha Bhava',
    domain: 'home, mother, emotional peace, vehicles, and fixed property',
    karaka: 'Moon & Venus',
    group: 'Kendra',
    realLifeStage: 'emotional safety behind closed doors, early childhood atmosphere, real estate, and academic foundations',
    commonMyth: 'Any intense planet in the 4th is sometimes feared to mean an unhappy childhood.',
    realityCheck: 'The 4th house reflects what keeps your nervous system settled; harder grahas here can show someone who works hard to earn real estate or domestic peace rather than inheriting quiet comfort effortlessly.',
  },
  5: {
    name: 'Putra Bhava',
    domain: 'intellect, higher education, creativity, romance, and progeny',
    karaka: 'Jupiter',
    group: 'Trikona',
    realLifeStage: 'creative problem-solving, speculative judgement, mentoring, heartfelt romance, and children',
    commonMyth: 'The 5th house is reduced only to children or stock-market luck.',
    realityCheck: 'Practically, the 5th is Poorva Punya—intuitive judgement and joy in creative craft. Its condition shows how cleanly your mind generates original ideas under pressure.',
  },
  6: {
    name: 'Ripu Bhava',
    domain: 'daily discipline, service, competition, litigation, and health recovery',
    karaka: 'Mars & Saturn',
    group: 'Dusthana & Upachaya',
    realLifeStage: 'daily work ethic, handling workplace friction, digestive/metabolic hygiene, debt management, and winning debates',
    commonMyth: 'Calling the 6th house a "house of enemies" leads people to dread placements here.',
    realityCheck: 'In modern careers, strong 6th-house energy powers clinicians, trial lawyers, analysts, founders facing fierce competition, and athletes who outlast rivals through daily routine.',
  },
  7: {
    name: 'Kalatra Bhava',
    domain: 'marriage, committed partnerships, business alliances, and public contracts',
    karaka: 'Venus',
    group: 'Kendra & Maraka',
    realLifeStage: 'marriage dynamics, client-facing trust, equal partnerships, and relocating away from your birthplace',
    commonMyth: 'One placement in the 7th house gets blamed for every delay or argument in marriage.',
    realityCheck: 'Marriage compatibility rests on four legs together—the 7th house, the 7th lord, Venus/Jupiter as natural karakas, and the D9 Navamsha. One tight placement rarely dictates destiny on its own.',
  },
  8: {
    name: 'Randhra Bhava',
    domain: 'longevity, research, shared finances, inheritance, and sudden transformation',
    karaka: 'Saturn',
    group: 'Dusthana',
    realLifeStage: 'deep investigative research, insurance/taxes/partner money, psychological crises, and lifelong reinvention',
    commonMyth: 'Nothing raises anxiety faster in pop astrology than planets in the 8th house.',
    realityCheck: 'Every deep specialist—surgeons, researchers, crisis negotiators, actuaries, and authentic astrologers—leans on an active 8th house. It dislikes superficiality and rewards honest transformation.',
  },
  9: {
    name: 'Dharma Bhava',
    domain: 'fortune, higher philosophy, mentors, father, and long-distance journeys',
    karaka: 'Jupiter & Sun',
    group: 'Trikona (Peak Auspicious)',
    realLifeStage: 'ethical compass, doctoral or higher learning, mentors, long overseas journeys, and grace under strain',
    commonMyth: 'People expect a packed 9th house to hand over effortless luck without discipline.',
    realityCheck: 'BPHS calls the 9th Bhava the anchor of Dharma: fortune manifests most reliably when you align with integrity, teachers, and broad horizons rather than small shortcuts.',
  },
  10: {
    name: 'Karma Bhava',
    domain: 'career stature, profession, authority, and visible public legacy',
    karaka: 'Sun, Mercury, Jupiter & Saturn',
    group: 'Kendra (Peak Action)',
    realLifeStage: 'vocational reputation, promotions, institutional leadership, and measurable contribution to society',
    commonMyth: 'The 10th house is assumed to define only your job title or salary.',
    realityCheck: 'Karma Bhava shows what the world remembers you for doing reliably over decades. Always verify D10 Dashamsha alongside the 10th house before forecasting peak career shifts.',
  },
  11: {
    name: 'Labha Bhava',
    domain: 'income gains, elder siblings, networks, and fulfillment of long-term aims',
    karaka: 'Jupiter',
    group: 'Upachaya (Peak Gains)',
    realLifeStage: 'monetizing hard work, communities and patrons, recurring revenue, and major milestones',
    commonMyth: 'Nearly every planet is praised blindly in the 11th house as an automatic windfall.',
    realityCheck: 'While Labha Bhava supports income for almost every graha, classical BPHS cautions that the 11th is also a Tri-Shadaya house—excess attachment to outcomes can test emotional calm if the 12th/2nd balance is ignored.',
  },
  12: {
    name: 'Vyaya Bhava',
    domain: 'expenditure, foreign settlement, solitude, sleep, and spiritual moksha',
    karaka: 'Saturn & Ketu',
    group: 'Dusthana',
    realLifeStage: 'working abroad, hospitals/ashrams/backstage strategy, sleep quality, charitable letting-go, and global companies',
    commonMyth: 'Many assume the 12th house simply means losing money or feeling isolated.',
    realityCheck: 'In a connected global economy, the 12th house frequently powers foreign visas, remote work for overseas teams, retreats, research labs, and generous spiritual maturity.',
  },
};

const PLANET_META: Record<VedicGraha, {
  label: string;
  sanskrit: string;
  karakatwa: string;
  exaltedSign: number;
  debilitatedSign: number;
  ownSigns: number[];
  digbalaHouse: number | null;
  aspectsHousesFromSelf: number[];
  temperament: string;
  overplayRisk: string;
  balancedGift: string;
  groundingPractice: string;
}> = {
  sun: {
    label: 'Sun',
    sanskrit: 'Surya',
    karakatwa: 'soul authority, father, vitality, government, and executive clarity',
    exaltedSign: 0,
    debilitatedSign: 6,
    ownSigns: [4],
    digbalaHouse: 10,
    aspectsHousesFromSelf: [7],
    temperament: 'focused dignity, personal backbone, and the need to stand behind one’s word',
    overplayRisk: 'ego defensiveness, stubborn autonomy, or mistaking visibility for substance',
    balancedGift: 'calm executive clarity that stays steady even when everyone else panics',
    groundingPractice: 'Keep morning routines regular, greet sunlight early, and lead through steady accountability rather than status alone.',
  },
  moon: {
    label: 'Moon',
    sanskrit: 'Chandra',
    karakatwa: 'emotional mind, mother, public receptivity, memory, and fluids',
    exaltedSign: 1,
    debilitatedSign: 7,
    ownSigns: [3],
    digbalaHouse: 4,
    aspectsHousesFromSelf: [7],
    temperament: 'emotional sensitivity, relational attunement, and instinctive pattern memory',
    overplayRisk: 'mood reactivity, over-absorbing other people’s stress, or wavering between choices',
    balancedGift: 'intuitive warmth and public empathy that makes others feel immediately understood',
    groundingPractice: 'Protect consistent sleep hours, hydrate well, and pause before making irreversible promises on emotionally charged days.',
  },
  mars: {
    label: 'Mars',
    sanskrit: 'Mangala',
    karakatwa: 'courage, engineering execution, siblings, property, and decisive boundaries',
    exaltedSign: 9,
    debilitatedSign: 3,
    ownSigns: [0, 7],
    digbalaHouse: 10,
    aspectsHousesFromSelf: [4, 7, 8],
    temperament: 'direct momentum, fierce honesty, and appetite for solving tangible obstacles',
    overplayRisk: 'impatience, blunt tone in conflict, or burning out by sprinting every mile',
    balancedGift: 'fearless follow-through that turns complex plans into finished reality',
    groundingPractice: 'Channel surplus physical drive into regular strength or endurance exercise before stepping into delicate family conversations.',
  },
  mercury: {
    label: 'Mercury',
    sanskrit: 'Budha',
    karakatwa: 'analytical intellect, speech, commerce, writing, and quantitative skill',
    exaltedSign: 5,
    debilitatedSign: 11,
    ownSigns: [2, 5],
    digbalaHouse: 1,
    aspectsHousesFromSelf: [7],
    temperament: 'curious adaptability, wit, linguistic nuance, and commercial sense',
    overplayRisk: 'over-analyzing simple choices, scattered attention, or dry skepticism',
    balancedGift: 'clear synthesis—translating messy details into crisp decisions people trust',
    groundingPractice: 'Write ideas down cleanly to quiet mental noise, verify facts before repeating them, and protect quiet focus blocks.',
  },
  jupiter: {
    label: 'Jupiter',
    sanskrit: 'Guru / Brihaspati',
    karakatwa: 'wisdom, progeny, dharma, wealth counsel, mentorship, and protective grace',
    exaltedSign: 3,
    debilitatedSign: 9,
    ownSigns: [8, 11],
    digbalaHouse: 1,
    aspectsHousesFromSelf: [5, 7, 9],
    temperament: 'moral perspective, steady benevolence, long-horizon optimism, and love of learning',
    overplayRisk: 'over-promising, complacent faith without verification, or preaching instead of listening',
    balancedGift: 'ethical judgement that cushions crises and compounds reputation over decades',
    groundingPractice: 'Mentor younger peers generously, audit financial and legal commitments on paper, and stay a student of your craft.',
  },
  venus: {
    label: 'Venus',
    sanskrit: 'Shukra',
    karakatwa: 'relationships, artistic refinement, diplomacy, vehicles, and material comforts',
    exaltedSign: 11,
    debilitatedSign: 5,
    ownSigns: [1, 6],
    digbalaHouse: 4,
    aspectsHousesFromSelf: [7],
    temperament: 'aesthetic grace, diplomatic tact, sensory appreciation, and relational warmth',
    overplayRisk: 'people-pleasing at your own expense, indulgence, or avoiding healthy confrontation',
    balancedGift: 'tactful harmony that builds thriving partnerships and refined creative value',
    groundingPractice: 'Balance aesthetics and comfort with clear personal boundaries, especially around shared money and expectations in love.',
  },
  saturn: {
    label: 'Saturn',
    sanskrit: 'Shani',
    karakatwa: 'discipline, longevity, masses, perseverance, karma, and institutional foundations',
    exaltedSign: 6,
    debilitatedSign: 0,
    ownSigns: [9, 10],
    digbalaHouse: 7,
    aspectsHousesFromSelf: [3, 7, 10],
    temperament: 'patient endurance, sober realism, respect for craft, and slow-ripening mastery',
    overplayRisk: 'self-criticism, unnecessary delay out of caution, or carrying everyone else’s burdens silently',
    balancedGift: 'unshakeable durability—results built during tough phases remain yours for life',
    groundingPractice: 'Honor small daily promises, avoid shortcuts with people who depend on you, and let time compound steady effort.',
  },
  rahu: {
    label: 'Rahu',
    sanskrit: 'North Node',
    karakatwa: 'unconventional ambition, foreign links, rapid disruption, and technological breakthroughs',
    exaltedSign: 1,
    debilitatedSign: 7,
    ownSigns: [10],
    digbalaHouse: null,
    aspectsHousesFromSelf: [5, 7, 9],
    temperament: 'hungry curiosity, cross-border vision, and refusal to stay boxed into convention',
    overplayRisk: 'restless comparison, obsession with quick status, or neglecting foundational details',
    balancedGift: 'bold pattern-breaking foresight that spots emerging fields years before the crowd',
    groundingPractice: 'Measure ambition against clear metrics, keep trustworthy advisors close, and resist rushing major life moves during anxious spikes.',
  },
  ketu: {
    label: 'Ketu',
    sanskrit: 'South Node',
    karakatwa: 'detachment, spiritual insight, past-life mastery, precision, and liberation',
    exaltedSign: 7,
    debilitatedSign: 1,
    ownSigns: [7],
    digbalaHouse: null,
    aspectsHousesFromSelf: [5, 7, 9],
    temperament: 'razor-sharp intuition, quiet minimalism, and disdain for empty performance',
    overplayRisk: 'sudden withdrawal when bored, self-doubt despite deep skill, or neglecting practical maintenance',
    balancedGift: 'effortless surgical clarity—seeing straight to the root of technical or inner problems',
    groundingPractice: 'Stay anchored in tangible routines and close human check-ins so intuitive insight turns into calm service rather than detachment.',
  },
};

function cap(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function getSignDignityLabel(planet: VedicGraha, signIndex: number): { label: string; score: number } {
  const meta = PLANET_META[planet];
  if (signIndex === meta.exaltedSign) return { label: 'Exalted (Uchcha)', score: 3 };
  if (signIndex === meta.debilitatedSign) return { label: 'Debilitated (Neecha)', score: -2 };
  if (meta.ownSigns.includes(signIndex)) return { label: 'Own Sign (Swakshetra)', score: 2 };
  if (planet === 'rahu' || planet === 'ketu') {
    if (planet === 'rahu' && signIndex === 2) return { label: 'Moolatrikona / Friendly (Gemini)', score: 2 };
    if (planet === 'ketu' && signIndex === 8) return { label: 'Friendly Spiritual Sign (Sagittarius)', score: 1 };
    const signLord = SIGN_LORDS[signIndex]!;
    if (['mercury', 'venus', 'saturn'].includes(signLord) && planet === 'rahu') return { label: 'Friendly Sign', score: 1 };
    if (['jupiter', 'mars', 'sun'].includes(signLord) && planet === 'ketu') return { label: 'Friendly Sign', score: 1 };
    return { label: 'Neutral / Variable', score: 0 };
  }
  const signLord = SIGN_LORDS[signIndex]!;
  const rel = FRIENDSHIP_TABLE[planet]?.[signLord] || 'neutral';
  if (rel === 'friend') return { label: `Friendly (${cap(signLord)})`, score: 1 };
  if (rel === 'enemy') return { label: `Enemy (${cap(signLord)})`, score: -1 };
  return { label: `Neutral (${cap(signLord)})`, score: 0 };
}

function getOwnedHouses(planet: VedicGraha, lagnaSignIdx: number): number[] {
  if (planet === 'rahu' || planet === 'ketu') return [];
  const houses: number[] = [];
  for (let h = 1; h <= 12; h++) {
    const s = (lagnaSignIdx + h - 1) % 12;
    if (SIGN_LORDS[s] === planet) houses.push(h);
  }
  return houses;
}

function classifyFunctionalRole(ownedHouses: number[]): string {
  if (ownedHouses.length === 0) return 'Shadow Node (Reflects Sign & Star Lord)';
  const hasKendra = ownedHouses.some((h) => [4, 7, 10].includes(h));
  const hasTrikona = ownedHouses.some((h) => [5, 9].includes(h));
  if (hasKendra && hasTrikona) return 'Yogakaraka (Supreme Functional Benefic)';
  if (ownedHouses.includes(1)) return 'Lagna Lord (Primary Chart Benefic)';
  if (ownedHouses.includes(9) || ownedHouses.includes(5)) return 'Trikona Lord (Functional Benefic)';
  const allDusthana = ownedHouses.every((h) => [6, 8, 12].includes(h));
  if (allDusthana) return 'Dusthana Lord (Karmic / Vipareeta Potential)';
  if (ownedHouses.includes(8) && !ownedHouses.includes(9)) return '8th-House Lord (Transformative)';
  if (ownedHouses.some((h) => [3, 6, 11].includes(h))) return 'Tri-Shadaya / Upachaya Lord (Effort & Gains)';
  if (ownedHouses.includes(2) || ownedHouses.includes(7)) return 'Maraka / Resource & Partnership Lord';
  return 'Mixed Kendra / Neutral Lord';
}

export interface LagnaImpactRow {
  lagna: string;
  signInHouse: string;
  dignity: string;
  functionalRole: string;
  note: string;
}

export interface PlanetInHouseGuide {
  slug: string;
  planet: VedicGraha;
  planetLabel: string;
  sanskritName: string;
  house: number;
  ordinal: string;
  houseDomain: string;
  theme: string;
  polarity: string;
  source: string;
  statement: string;
  karakatwa: string;
  aspectHouses: number[];
  digbalaNote: string;
  specialNotes: string[];
  lifeExpression: {
    careerAndMoney: string;
    relationshipsAndFamily: string;
    innerMindset: string;
  };
  misconception: {
    myth: string;
    reality: string;
  };
  groundingPractice: string;
  prevLink: { slug: string; label: string };
  nextLink: { slug: string; label: string };
  relatedBlog: { slug: string; title: string };
  lagnaMatrix: LagnaImpactRow[];
  faqs: Array<{ question: string; answer: string }>;
}

export interface LordInHouseRow {
  lagna: string;
  lordPlanet: string;
  placedSign: string;
  dignity: string;
  yogaNote: string;
}

export interface LordInHouseGuide {
  slug: string;
  ownerHouse: number;
  ownerOrdinal: string;
  placedHouse: number;
  placedOrdinal: string;
  ownerDomain: string;
  placedDomain: string;
  polarity: string;
  source: string;
  statement: string;
  specialTag: string;
  editorialSummary: string;
  timingAndD9Guidance: string;
  misconception: {
    myth: string;
    reality: string;
  };
  prevLink: { slug: string; label: string };
  nextLink: { slug: string; label: string };
  relatedBlog: { slug: string; title: string };
  lagnaMatrix: LordInHouseRow[];
  faqs: Array<{ question: string; answer: string }>;
}

function pickRelatedBlogForPlacement(planet: VedicGraha, house: number): { slug: string; title: string } {
  if (planet === 'mars' && [1, 2, 4, 7, 8, 12].includes(house)) {
    return {
      slug: 'mangal-dosha-myths-and-bhanga-cancellations',
      title: 'Mangal Dosha Explained: Real Formation Rules vs. Bhanga Cancellations',
    };
  }
  if (planet === 'saturn') {
    return {
      slug: 'shani-sade-sati-phases-ashtakvarga-and-real-effects',
      title: 'Shani Sade Sati & Saturn Transits Through Ashtakavarga',
    };
  }
  if (house === 7 || house === 12 || house === 9) {
    return {
      slug: 'navamsha-d9-chart-and-d1-crossover-guide',
      title: 'Navamsha Chart (D9) & D1–D9 Crossovers Explained',
    };
  }
  if ([6, 8, 10, 11].includes(house)) {
    return {
      slug: 'double-transit-saturn-jupiter-timing-guide',
      title: 'Double Transit of Saturn & Jupiter (K.N. Rao Timing Guide)',
    };
  }
  return {
    slug: 'vimshottari-mahadasha-antardasha-laghu-parashari-exceptions',
    title: 'Vimshottari Mahadasha & Laghu Parashari Timing Exceptions',
  };
}

interface RawRule {
  id: string;
  kind: string;
  source?: string;
  when?: { all?: Array<Record<string, any>> };
  effect?: { theme?: string; polarity?: string; base_strength?: number; statement?: string };
}

export function loadPlanetInHouseGuides(repoRoot: string): PlanetInHouseGuide[] {
  const filePath = path.join(repoRoot, 'packages/content/rules/planet_in_house.yaml');
  const parsed = parseYaml(fs.readFileSync(filePath, 'utf8')) as { rules: RawRule[] };
  const guides: PlanetInHouseGuide[] = [];

  for (const rule of parsed.rules ?? []) {
    const placement = rule.when?.all?.find((c) => c.fact === 'placement');
    const planet = placement?.planet as VedicGraha | undefined;
    const house = Number(placement?.house);
    if (!planet || !PLANET_META[planet] || !Number.isInteger(house) || house < 1 || house > 12) continue;

    const meta = PLANET_META[planet];
    const ord = ORDINAL_HOUSES[house - 1]!;
    const hInfo = HOUSE_DOMAINS[house]!;
    const slug = `${planet}-in-${ord}-house`;
    const aspectTargets = meta.aspectsHousesFromSelf.map((offset) => ((house - 1 + offset - 1) % 12) + 1);

    const lagnaMatrix: LagnaImpactRow[] = SIGNS.map((lagnaSign, lagnaIdx) => {
      const signIdx = (lagnaIdx + house - 1) % 12;
      const signName = cap(SIGNS[signIdx]!);
      const dignity = getSignDignityLabel(planet, signIdx);
      const owned = getOwnedHouses(planet, lagnaIdx);
      const role = classifyFunctionalRole(owned);
      const ownedTxt = owned.length > 0 ? `Rules H${owned.join(', H')}` : 'Shadow node';

      const notes: string[] = [ownedTxt];
      if (meta.digbalaHouse === house) notes.push('Gains Digbala (Directional Strength)');
      if (dignity.score <= -2 && [3, 6, 8].includes(house)) {
        notes.push("K.N. Rao Empirical Raja Yoga (debilitation in 3/6/8)");
      }
      if (planet === 'mars' && [1, 2, 4, 7, 8, 12].includes(house)) {
        const sign = SIGNS[signIdx]!;
        const exempt =
          sign === 'leo' ||
          sign === 'aquarius' ||
          (house === 2 && ['gemini', 'virgo'].includes(sign)) ||
          (house === 4 && ['aries', 'scorpio'].includes(sign)) ||
          (house === 7 && ['cancer', 'capricorn'].includes(sign)) ||
          (house === 8 && ['sagittarius', 'pisces'].includes(sign)) ||
          (house === 12 && ['taurus', 'libra'].includes(sign));
        notes.push(exempt ? 'Kuja Dosha classically cancelled by sign' : 'Triggers Kuja Dosha check (audit Jupiter aspect)');
      }

      return {
        lagna: cap(lagnaSign),
        signInHouse: signName,
        dignity: dignity.label,
        functionalRole: role,
        note: notes.join(' · '),
      };
    });

    const specialNotes: string[] = [
      `From the ${ord} house, ${meta.label} casts Drishti (planetary aspect) onto House${aspectTargets.length > 1 ? 's' : ''} ${aspectTargets.join(', ')}.`,
      `Evaluate ${meta.label}'s D9 Navamsha dignity and Shadbala before timing results in ${meta.label} Mahadasha or Antardasha.`,
    ];
    if (meta.digbalaHouse === house) {
      specialNotes.unshift(`Directional Strength (Digbala): ${meta.label} reaches maximum directional potency specifically in the ${ord} house.`);
    }
    if (planet === 'mars' && [1, 2, 4, 7, 8, 12].includes(house)) {
      specialNotes.push(`Mars in the ${ord} house initiates a Mangal Dosha audit, which cancels in Leo/Aquarius, under Jupiter's 5th/7th/9th aspect, or by classical sign exemptions.`);
    }

    const statement = String(rule.effect?.statement || '');
    const prevH = house === 1 ? 12 : house - 1;
    const nextH = house === 12 ? 1 : house + 1;
    const prevOrd = ORDINAL_HOUSES[prevH - 1]!;
    const nextOrd = ORDINAL_HOUSES[nextH - 1]!;
    const strongLagnas = lagnaMatrix
      .filter((r) => r.dignity.includes('Exalted') || r.dignity.includes('Own Sign'))
      .map((r) => r.lagna)
      .slice(0, 3);
    const benefRoleLagnas = lagnaMatrix
      .filter((r) => r.functionalRole.includes('Yogakaraka') || r.functionalRole.includes('Lagna Lord') || r.functionalRole.includes('Trikona'))
      .map((r) => r.lagna)
      .slice(0, 3);

    const lifeExpression = {
      careerAndMoney: [2, 6, 10, 11].includes(house)
        ? `Because ${hInfo.name} shapes ${hInfo.realLifeStage}, ${meta.label} directly flavors how you earn, negotiate, and handle day-to-day responsibility. When well supported—such as for ${strongLagnas.join(', ') || 'friendly'} Lagnas—it brings ${meta.balancedGift}.`
        : `${meta.label}'s placement in the ${ord} house indirectly shapes vocation through its aspect onto House${aspectTargets.length > 1 ? 's' : ''} ${aspectTargets.join(', ')}. ${benefRoleLagnas.length > 0 ? `For ${benefRoleLagnas.join('/')} Ascendants where ${meta.label} carries functional benefic lordship, this becomes a quiet career asset whenever ${meta.label}'s Dasha activates.` : `Check which Kendra or Artha house ${meta.label} rules in your Lagna to see whether this placement accelerates ambition or rewards steady specialization.`}`,
      relationshipsAndFamily: [1, 4, 5, 7, 8].includes(house)
        ? `In close relationships and family life, ${meta.label} expresses ${meta.temperament} right inside ${hInfo.realLifeStage}. The growth edge is noticing when stress triggers ${meta.overplayRisk}; pausing for mutual perspective transforms intensity into dependability.`
        : `Even outside the primary relationship houses, ${meta.label} colors how loved ones experience your ${meta.temperament}. Check the condition of the ${ord}-house sign lord and Jupiter/Venus in your D9 Navamsha before drawing conclusions about partnership compatibility.`,
      innerMindset: `Psychologically, ${meta.label} in ${hInfo.name} asks you to honor ${meta.temperament} without sliding into ${meta.overplayRisk}. Notice how the ${aspectTargets.join(' and ')} house axis mirrors this inner habit in your daily choices.`,
    };

    guides.push({
      slug,
      planet,
      planetLabel: meta.label,
      sanskritName: meta.sanskrit,
      house,
      ordinal: ord,
      houseDomain: hInfo.domain,
      theme: String(rule.effect?.theme || 'general'),
      polarity: String(rule.effect?.polarity || 'mixed'),
      source: String(rule.source || 'Brihat Parashara Hora Shastra'),
      statement,
      karakatwa: meta.karakatwa,
      aspectHouses: aspectTargets,
      digbalaNote:
        meta.digbalaHouse === house
          ? `Peak Digbala in ${ord} house`
          : meta.digbalaHouse
          ? `Digbala peak is in ${ORDINAL_HOUSES[meta.digbalaHouse - 1]} house`
          : 'Operates via sign dispositor and Nakshatra lord',
      specialNotes,
      lifeExpression,
      misconception: {
        myth: hInfo.commonMyth,
        reality: `${hInfo.realityCheck} Practically, ${meta.label}'s dignity (${strongLagnas.length > 0 ? `strongest in ${strongLagnas.join(', ')} Lagna` : 'dispositor-led'}), Navamsha strength, and active Vimshottari Dasha determine 70% of how this verse lands in real life.`,
      },
      groundingPractice: meta.groundingPractice,
      prevLink: { slug: `${planet}-in-${prevOrd}-house`, label: `${meta.label} in ${prevOrd} House` },
      nextLink: { slug: `${planet}-in-${nextOrd}-house`, label: `${meta.label} in ${nextOrd} House` },
      relatedBlog: pickRelatedBlogForPlacement(planet, house),
      lagnaMatrix,
      faqs: [
        {
          question: `Is ${meta.label} in the ${ord} house good or challenging in Vedic astrology?`,
          answer: `${statement} Its real outcome shifts sharply by Ascendant—for example, ${lagnaMatrix.find((r) => r.dignity.includes('Exalted'))?.lagna ?? 'favorable'} Lagnas experience stronger dignity, while ${meta.label}'s Navamsha (D9) and Jupiter's aspect modify final results.`,
        },
        {
          question: `Which houses does ${meta.label} aspect from the ${ord} house?`,
          answer: `${meta.label} aspects House${aspectTargets.length > 1 ? 's' : ''} ${aspectTargets.join(', ')} counted from Lagna, linking ${hInfo.name} themes directly into those life areas.`,
        },
        {
          question: `When does ${meta.label} in the ${ord} house activate most strongly?`,
          answer: `Results crystallize during ${meta.label} Mahadasha, Antardasha, or Pratyantar Dasha—especially when transiting Saturn and Jupiter form a Double Transit over the ${ord} house or its sign lord.`,
        },
      ],
    });
  }

  return guides;
}

export function loadLordInHouseGuides(repoRoot: string): LordInHouseGuide[] {
  const filePath = path.join(repoRoot, 'packages/content/rules/lord_in_house.yaml');
  const parsed = parseYaml(fs.readFileSync(filePath, 'utf8')) as { rules: RawRule[] };
  const guides: LordInHouseGuide[] = [];

  for (const rule of parsed.rules ?? []) {
    const cond = rule.when?.all?.find((c) => c.fact === 'lordship');
    const ownerHouse = Number(cond?.house);
    const placedHouse = Number(cond?.placedHouseLagna);
    if (!Number.isInteger(ownerHouse) || !Number.isInteger(placedHouse)) continue;
    if (ownerHouse < 1 || ownerHouse > 12 || placedHouse < 1 || placedHouse > 12) continue;

    const ownerOrd = ORDINAL_HOUSES[ownerHouse - 1]!;
    const placedOrd = ORDINAL_HOUSES[placedHouse - 1]!;
    const oInfo = HOUSE_DOMAINS[ownerHouse]!;
    const pInfo = HOUSE_DOMAINS[placedHouse]!;
    const slug = `${ownerOrd}-lord-in-${placedOrd}-house`;

    let specialTag = 'Bhavesha Placement';
    if (ownerHouse === placedHouse) specialTag = 'Swakshetra (Own-House Strength)';
    else if ((ownerHouse === 9 && placedHouse === 10) || (ownerHouse === 10 && placedHouse === 9)) {
      specialTag = 'Dharma-Karmadhipati Raja Yoga Link';
    } else if ([6, 8, 12].includes(ownerHouse) && [6, 8, 12].includes(placedHouse)) {
      specialTag = ownerHouse === 6 ? 'Harsha Vipareeta Yoga Zone' : ownerHouse === 8 ? 'Sarala Vipareeta Yoga Zone' : 'Vimala Vipareeta Yoga Zone';
    } else if (([1, 4, 7, 10].includes(ownerHouse) && [5, 9].includes(placedHouse)) || ([5, 9].includes(ownerHouse) && [1, 4, 7, 10].includes(placedHouse))) {
      specialTag = 'Kendra–Trikona Raja Yoga Connection';
    } else if ([2, 5, 9, 11].includes(ownerHouse) && [2, 5, 9, 11].includes(placedHouse)) {
      specialTag = 'Dhana Yoga Prosperity Linkage';
    }

    const lagnaMatrix: LordInHouseRow[] = SIGNS.map((lagnaSign, lagnaIdx) => {
      const lordPlanet = SIGN_LORDS[(lagnaIdx + ownerHouse - 1) % 12]!;
      const placedSignIdx = (lagnaIdx + placedHouse - 1) % 12;
      const dignity = getSignDignityLabel(lordPlanet, placedSignIdx);
      const yogaNote =
        dignity.score >= 2
          ? 'Strong Bhavesha dignity reinforces positive results'
          : dignity.score <= -2
          ? 'Debilitated lord — inspect Neecha Bhanga & D9 support'
          : 'Check conjunctions, aspects (PAC) & Ashtakavarga bindus';

      return {
        lagna: cap(lagnaSign),
        lordPlanet: cap(lordPlanet),
        placedSign: cap(SIGNS[placedSignIdx]!),
        dignity: dignity.label,
        yogaNote,
      };
    });

    const statement = String(rule.effect?.statement || '');
    const prevPlaced = placedHouse === 1 ? 12 : placedHouse - 1;
    const nextPlaced = placedHouse === 12 ? 1 : placedHouse + 1;
    const prevPlacedOrd = ORDINAL_HOUSES[prevPlaced - 1]!;
    const nextPlacedOrd = ORDINAL_HOUSES[nextPlaced - 1]!;
    const exaltedLagnas = lagnaMatrix
      .filter((r) => r.dignity.includes('Exalted') || r.dignity.includes('Own Sign'))
      .map((r) => `${r.lagna} (${r.lordPlanet})`);

    const editorialSummary = [
      `When astrologers read the ${ownerOrd} lord placed in the ${placedOrd} house (${pInfo.name}), they trace a direct karmic bridge: the promise of ${oInfo.name}—${oInfo.domain}—takes root through the daily arena of ${pInfo.realLifeStage}.`,
      ownerHouse === placedHouse
        ? `Because a house lord sitting in its own Bhava protects and stabilizes its own affairs (Swakshetra principle), the ${ownerOrd} house rarely turns brittle unless heavily afflicted by nodes or weakened in the D9 Navamsha.`
        : `How smoothly this ${specialTag.toLowerCase()} works depends on the distance between the two houses, whether both lords share mutual friendship (Sambandha / Parivartana), and whether benefics like Jupiter or Venus aspect the ${placedOrd} house.${exaltedLagnas.length > 0 ? ` Notably, ${exaltedLagnas.slice(0, 2).join(' and ')} Lagnas gain extra natural dignity right here.` : ''}`,
    ].join(' ');

    const timingAndD9Guidance = `The ${ownerOrd}-lord-in-${placedOrd} link wakes up whenever you enter the Mahadasha or Antardasha of your ${ownerOrd} lord—or the Dasha of any planet sitting inside the ${ownerOrd} or ${placedOrd} house. Always cross-check whether the ${ownerOrd} lord holds Vargottama, own-sign, or friendly Navamsha (D9) placement; strong D9 support turns early friction in ${pInfo.realLifeStage} into mature, compounding stability.`;

    guides.push({
      slug,
      ownerHouse,
      ownerOrdinal: ownerOrd,
      placedHouse,
      placedOrdinal: placedOrd,
      ownerDomain: oInfo.domain,
      placedDomain: pInfo.domain,
      polarity: String(rule.effect?.polarity || 'mixed'),
      source: String(rule.source || 'Brihat Parashara Hora Shastra'),
      statement,
      specialTag,
      editorialSummary,
      timingAndD9Guidance,
      misconception: {
        myth: oInfo.commonMyth,
        reality: `${oInfo.realityCheck} Likewise, ${pInfo.name} (${pInfo.realLifeStage}) simply defines the stage where your ${ownerOrd}-house themes unfold—never a fixed sentence.`,
      },
      prevLink: { slug: `${ownerOrd}-lord-in-${prevPlacedOrd}-house`, label: `${ownerOrd} Lord in ${prevPlacedOrd}` },
      nextLink: { slug: `${ownerOrd}-lord-in-${nextPlacedOrd}-house`, label: `${ownerOrd} Lord in ${nextPlacedOrd}` },
      relatedBlog: [6, 8, 12].includes(placedHouse) || [6, 8, 12].includes(ownerHouse)
        ? { slug: 'navamsha-d9-chart-and-d1-crossover-guide', title: 'How D9 Navamsha Verifies Difficult D1 Placements' }
        : { slug: 'vimshottari-mahadasha-antardasha-laghu-parashari-exceptions', title: 'Laghu Parashari Rules for Functional Lordship & Dashas' },
      lagnaMatrix,
      faqs: [
        {
          question: `What happens when the ${ownerOrd} lord sits in the ${placedOrd} house?`,
          answer: `${statement} This directly weaves ${oInfo.domain} into ${pInfo.domain}.`,
        },
        {
          question: `Which planet becomes the ${ownerOrd} lord in my chart?`,
          answer: `It depends on your Lagna: for Aries Ascendant it is ${lagnaMatrix[0]!.lordPlanet}, for Leo Ascendant it is ${lagnaMatrix[4]!.lordPlanet}, and for Scorpio Ascendant it is ${lagnaMatrix[7]!.lordPlanet}. Check the full 12-Lagna table on this page.`,
        },
        {
          question: `How does ${specialTag} change the reading?`,
          answer: `In classical Jyotish, when house lords connect Kendra/Trikona or Vipareeta axes, D9 Navamsha dignity and planetary periods (Dashas) of the ${ownerOrd} lord determine whether results feel effortless or delayed.`,
        },
      ],
    });
  }

  return guides;
}

export interface CityPanchangSnapshot {
  city: Place;
  dateStr: string;
  sunriseTime: string;
  sunsetTime: string;
  dayDurationFormatted: string;
  vara: string;
  tithi: string;
  nakshatra: string;
  pada: number;
  moonSign: string;
  yoga: string;
  karana: string;
  rahuKaal: string;
  yamaganda: string;
  gulika: string;
  abhijitMuhurta: string;
  panchakaVerdict: string;
  specialMuhurta: string;
  dayChoghadiya: Array<{ name: string; quality: string; startFormatted: string; endFormatted: string }>;
  bestChoghadiyaWindows: string;
  dayHoras: Array<{ index: number; lord: string; startFormatted: string; endFormatted: string }>;
  faqs: Array<{ question: string; answer: string }>;
}

const FEATURED_PANCHANG_IDS = [
  'new-delhi', 'mumbai', 'bengaluru', 'hyderabad', 'chennai', 'kolkata',
  'pune', 'ahmedabad', 'jaipur', 'varanasi', 'lucknow', 'patna',
  'jamshedpur', 'ranchi', 'bhubaneswar', 'chandigarh', 'indore', 'bhopal',
  'surat', 'nagpur', 'kochi', 'thiruvananthapuram', 'visakhapatnam', 'guwahati',
  'london', 'new-york', 'dubai', 'singapore', 'toronto', 'sydney',
];

export async function buildFeaturedCityPanchangs(): Promise<CityPanchangSnapshot[]> {
  const eph = await loadEphemeris('astronomy-engine');
  const results: CityPanchangSnapshot[] = [];

  for (const id of FEATURED_PANCHANG_IDS) {
    const city = CITIES.find((c) => c.id === id);
    if (!city) continue;
    const dateStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: city.tzId,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    const [y, m, d] = dateStr.split('-').map(Number);
    const nextDateStr = new Date(Date.UTC(y!, m! - 1, d! + 1)).toISOString().slice(0, 10);
    const dow = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();

    const sunTimes = calculateSunTimes(dateStr, city.lat, city.lon, city.tzId);
    const nextSunTimes = calculateSunTimes(nextDateStr, city.lat, city.lon, city.tzId);
    const snap = siderealSnapshot(eph, sunTimes.sunriseJdUt, {
      ayanamsa: 'lahiri',
      nodeType: 'mean',
      place: { lat: city.lat, lon: city.lon },
    });
    const panchang = computePanchang(snap.grahas.sun.lon, snap.grahas.moon.lon, dow);
    const inauspicious = computeInauspiciousWindows(dow, sunTimes.sunriseIso, sunTimes.sunsetIso);
    const vaaraNum = dow + 1;
    const panchaka = computePanchakaRahita(
      panchang.tithi.index,
      vaaraNum,
      snap.grahas.moon.nakshatraIndex + 1,
      (snap.lagna?.signIndex ?? 0) + 1,
    );
    const special = evaluateSpecialMuhurtas(vaaraNum, snap.grahas.moon.nakshatraIndex + 1);
    const dayHorasRaw = computeDayHoras(dow, sunTimes.sunriseIso, sunTimes.sunsetIso, nextSunTimes.sunriseIso);
    const choghadiya = computeChoghadiya(dow, sunTimes.sunriseIso, sunTimes.sunsetIso, nextSunTimes.sunriseIso);
    const bestDaySlots = choghadiya.day
      .filter((s) => s.quality === 'best' || s.quality === 'good')
      .map((s) => `${s.name} (${s.startFormatted}–${s.endFormatted})`)
      .join(', ');
    const rahuStr = `${inauspicious.rahuKalam.startFormatted} – ${inauspicious.rahuKalam.endFormatted}`;
    const abhijitStr = inauspicious.abhijitMuhurta
      ? `${inauspicious.abhijitMuhurta.startFormatted} – ${inauspicious.abhijitMuhurta.endFormatted}`
      : '—';

    results.push({
      city,
      dateStr,
      sunriseTime: sunTimes.sunriseTime,
      sunsetTime: sunTimes.sunsetTime,
      dayDurationFormatted: sunTimes.dayDurationFormatted,
      vara: panchang.wara.name,
      tithi: `${panchang.tithi.paksha} ${panchang.tithi.name}`,
      nakshatra: cap(snap.grahas.moon.nakshatra),
      pada: snap.grahas.moon.pada,
      moonSign: cap(snap.grahas.moon.sign),
      yoga: panchang.yoga.name,
      karana: panchang.karana.name,
      rahuKaal: rahuStr,
      yamaganda: `${inauspicious.yamaganda.startFormatted} – ${inauspicious.yamaganda.endFormatted}`,
      gulika: `${inauspicious.gulika.startFormatted} – ${inauspicious.gulika.endFormatted}`,
      abhijitMuhurta: abhijitStr,
      panchakaVerdict: panchaka.defectName === 'Shuddha' ? 'Shuddha (Clean)' : `${panchaka.defectName} Panchaka`,
      specialMuhurta: special.description,
      dayChoghadiya: choghadiya.day.map((s) => ({
        name: s.name,
        quality: s.quality,
        startFormatted: s.startFormatted,
        endFormatted: s.endFormatted,
      })),
      bestChoghadiyaWindows: bestDaySlots || '—',
      dayHoras: dayHorasRaw.slice(0, 12).map((h) => ({
        index: h.index,
        lord: cap(h.lord),
        startFormatted: h.startFormatted,
        endFormatted: h.endFormatted,
      })),
      faqs: [
        {
          question: `What time is Rahu Kaal in ${city.name} today (${dateStr})?`,
          answer: `For ${dateStr} in ${city.name} (${city.tzId}), sunrise occurs at ${sunTimes.sunriseTime} and sunset at ${sunTimes.sunsetTime}, placing local Rahu Kaal strictly from ${rahuStr}.`,
        },
        {
          question: `Which are the best Shubh Muhurta & Choghadiya times in ${city.name} today?`,
          answer: `Midday Abhijit Muhurta runs ${abhijitStr}, while today's favorable daytime Choghadiya blocks (${panchang.wara.name}) are ${bestDaySlots || 'Amrit/Shubh/Labh intervals'}.`,
        },
      ],
    });
  }

  return results;
}
