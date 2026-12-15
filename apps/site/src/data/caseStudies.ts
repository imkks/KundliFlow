import {
  calculateVargaSign,
  computePositions,
  computeVimshottariDashas,
  detectYogasAndDoshas,
  loadEphemeris,
  resolveBirthTime,
  SIGNS,
  SIGN_LORDS,
  type NatalChart,
  type YogaDetection,
} from '@astro/engine';

export interface CaseStudyMilestone {
  year: number;
  event: string;
  runningMahadasha: string;
  runningAntardasha: string;
  astrologicalTakeaway: string;
}

export interface CaseStudyEntry {
  slug: string;
  name: string;
  subtitle: string;
  roleTag: string;
  birthDisplay: string;
  placeDisplay: string;
  roddenNote: string;
  lagnaSign: string;
  lagnaSignIndex: number;
  d9LagnaSign: string;
  d9LagnaSignIndex: number;
  moonSign: string;
  moonNakshatra: string;
  moonPada: number;
  natal: NatalChart;
  d9Grahas: Record<string, { signIndex: number; retrograde: boolean }>;
  detectedYogas: YogaDetection[];
  mahadashas: Array<{ lord: string; startYear: number; endYear: number }>;
  milestones: CaseStudyMilestone[];
  keyTakeaways: string[];
  faqs: Array<{ question: string; answer: string }>;
}

interface RawCaseSpec {
  slug: string;
  name: string;
  subtitle: string;
  roleTag: string;
  date: string;
  time: string;
  tzId: string;
  placeDisplay: string;
  lat: number;
  lon: number;
  roddenNote: string;
  milestones: Array<{ year: number; event: string; takeawayFocus: string }>;
  historicalSummaryNote: string;
}

const CASE_SPECS: RawCaseSpec[] = [
  {
    slug: 'swami-vivekananda-kundli-analysis',
    name: 'Swami Vivekananda',
    subtitle: 'Philosopher-Monk & Global Vedanta Pioneer (1863–1902)',
    roleTag: 'Spiritual Leadership & Rhetoric',
    date: '1863-01-12',
    time: '06:33',
    tzId: 'Asia/Kolkata',
    placeDisplay: 'Kolkata, West Bengal, India',
    lat: 22.5726,
    lon: 88.3639,
    roddenNote: 'Classical Indian Jyotish reference birth record (Sunrise Sagittarius Lagna tradition)',
    historicalSummaryNote: 'Studied widely by K.N. Rao and B.V. Raman for how an active Guru–Rahu / Trikona signature turns scholarly intensity into world-changing oratory.',
    milestones: [
      { year: 1881, event: 'First decisive spiritual meeting with Sri Ramakrishna Paramahamsa', takeawayFocus: 'Awakening of Dharma and 9th/12th house themes' },
      { year: 1893, event: 'Historic Chicago address at the Parliament of the World’s Religions', takeawayFocus: 'Global cross-cultural speech and Dharma recognition' },
      { year: 1897, event: 'Founded the Ramakrishna Mission in Kolkata', takeawayFocus: 'Institutional organization and public service architecture' },
    ],
  },
  {
    slug: 'albert-einstein-vedic-chart-analysis',
    name: 'Albert Einstein',
    subtitle: 'Theoretical Physicist & Relativity Pioneer (1879–1955)',
    roleTag: 'Pure Scientific Insight',
    date: '1879-03-14',
    time: '11:30',
    tzId: 'Europe/Berlin',
    placeDisplay: 'Ulm, Baden-Württemberg, Germany',
    lat: 48.4011,
    lon: 9.9876,
    roddenNote: 'Rodden Rating AA — Recorded Civil Birth Certificate',
    historicalSummaryNote: 'Frequently analyzed in Vedic research for Mercury, Ketu, and 10th/8th house patterns behind abstract theoretical breakthroughs.',
    milestones: [
      { year: 1905, event: 'Annus Mirabilis — published special relativity & photoelectric papers', takeawayFocus: 'Intense intellectual synthesis and Mercury-linked insight' },
      { year: 1919, event: 'Solar eclipse confirmation of General Relativity made him world famous', takeawayFocus: 'Public 10th-house validation after years of solitary work' },
      { year: 1922, event: 'Awarded the Nobel Prize in Physics (for 1921)', takeawayFocus: 'Long-horizon scholarly recognition' },
    ],
  },
  {
    slug: 'indira-gandhi-kundli-analysis',
    name: 'Indira Gandhi',
    subtitle: 'First Female Prime Minister of India (1917–1984)',
    roleTag: 'Political Resilience & Governance',
    date: '1917-11-19',
    time: '23:11',
    tzId: 'Asia/Kolkata',
    placeDisplay: 'Prayagraj (Allahabad), India',
    lat: 25.4358,
    lon: 81.8463,
    roddenNote: 'Standard public biography time studied across Indian Parashari texts',
    historicalSummaryNote: 'Often cited as a textbook study in Kendra–Trikona exchanges, Saturn–Moon restraint, and executive resilience under intense pressure.',
    milestones: [
      { year: 1966, event: 'Sworn in as Prime Minister of India', takeawayFocus: '10th house authority and political elevation' },
      { year: 1971, event: 'Landmark strategic and electoral peak in national politics', takeawayFocus: 'Peak executive agency during assertive sub-periods' },
      { year: 1980, event: 'Dramatic political comeback to national office', takeawayFocus: 'Upachaya recovery and cyclic political renewal' },
    ],
  },
  {
    slug: 'apj-abdul-kalam-kundli-analysis',
    name: 'Dr. A.P.J. Abdul Kalam',
    subtitle: 'Aerospace Scientist & 11th President of India (1931–2015)',
    roleTag: 'Aerospace Engineering & Humility',
    date: '1931-10-15',
    time: '01:15',
    tzId: 'Asia/Kolkata',
    placeDisplay: 'Rameswaram, Tamil Nadu, India',
    lat: 9.2876,
    lon: 79.3129,
    roddenNote: 'Publicly documented Rameswaram night-birth chart cited by Jyotish authors',
    historicalSummaryNote: 'Demonstrates how grounded Saturn/Mars technical endurance pairs with ethical Jupiter/Mercury service to turn humble island roots into national leadership.',
    milestones: [
      { year: 1980, event: 'Directed India’s first indigenous SLV-3 satellite launch', takeawayFocus: 'Applied engineering & Martian/Saturnian precision' },
      { year: 1998, event: 'Key scientific leadership role in Pokhran-II strategic tests', takeawayFocus: 'Peak institutional execution under state secrecy' },
      { year: 2002, event: 'Elected as the 11th President of India', takeawayFocus: 'Public elder-statesman & teacher stature' },
    ],
  },
  {
    slug: 'steve-jobs-vedic-chart-analysis',
    name: 'Steve Jobs',
    subtitle: 'Technology Founder & Design Visionary (1955–2011)',
    roleTag: 'Product Design & Disruption',
    date: '1955-02-24',
    time: '19:15',
    tzId: 'America/Los_Angeles',
    placeDisplay: 'San Francisco, California, USA',
    lat: 37.7749,
    lon: -122.4194,
    roddenNote: 'Rodden Rating AA — Recorded California Birth Certificate',
    historicalSummaryNote: 'An iconic case study showing Rahu–Mars–Mercury product breakthroughs, abrupt executive exile (1985), and dramatic Second Act mastery (1997–2007).',
    milestones: [
      { year: 1976, event: 'Co-founded Apple Computer in California', takeawayFocus: 'Entrepreneurial risk and Rahu/Mercury product instinct' },
      { year: 1985, event: 'Resigned from Apple and founded NeXT; soon acquired Pixar', takeawayFocus: 'Challenging sub-period pivot leading to creative reinvention' },
      { year: 2007, event: 'Unveiled the original iPhone, transforming global computing', takeawayFocus: '10th/11th house commercial mastery & artistic legacy' },
    ],
  },
];

function cap(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function buildCaseStudies(): Promise<CaseStudyEntry[]> {
  const eph = await loadEphemeris('astronomy-engine');
  const results: CaseStudyEntry[] = [];

  for (const spec of CASE_SPECS) {
    const resolved = resolveBirthTime({
      date: spec.date,
      time: spec.time,
      tzId: spec.tzId,
      placeName: spec.placeDisplay,
      lat: spec.lat,
      lon: spec.lon,
      timeCertainty: 'exact',
    });
    if (!resolved.success) {
      throw new Error(`Case study failed time resolution for ${spec.slug}: ${resolved.message}`);
    }

    const natal = computePositions(
      eph,
      resolved.resolved,
      { name: spec.placeDisplay, lat: spec.lat, lon: spec.lon },
      { ayanamsa: 'lahiri', nodeType: 'mean' },
    );
    const yogas = detectYogasAndDoshas(natal).filter((y) => y.presence);
    const moon = natal.grahas.moon;
    const dashaTree = computeVimshottariDashas(
      moon.nakshatraIndex,
      moon.elapsedInNakshatra,
      resolved.resolved.birthLocal,
      2,
    );

    const lagnaSignIndex = natal.lagna?.signIndex ?? moon.signIndex;
    const lagnaSign = cap(SIGNS[lagnaSignIndex]!);
    const d9LagnaSignIndex = natal.lagna ? calculateVargaSign(natal.lagna.lon, 'D9') : calculateVargaSign(moon.lon, 'D9');
    const d9LagnaSign = cap(SIGNS[d9LagnaSignIndex]!);

    const d9Grahas: Record<string, { signIndex: number; retrograde: boolean }> = {};
    for (const [id, g] of Object.entries(natal.grahas)) {
      d9Grahas[id] = {
        signIndex: calculateVargaSign(g.lon, 'D9'),
        retrograde: Boolean(g.retrograde),
      };
    }

    const lagnaLord = SIGN_LORDS[lagnaSignIndex]!;
    const lagnaLordGraha = natal.grahas[lagnaLord];
    const strongestYogaNames = yogas.slice(0, 4).map((y) => y.name);

    const milestones: CaseStudyMilestone[] = spec.milestones.map((m) => {
      const targetIso = `${m.year}-07-01`;
      const md =
        dashaTree.periods.find((p) => targetIso >= p.startDateIso.slice(0, 10) && targetIso < p.endDateIso.slice(0, 10)) ??
        dashaTree.periods[0]!;
      const ad =
        md.subPeriods?.find((p) => targetIso >= p.startDateIso.slice(0, 10) && targetIso < p.endDateIso.slice(0, 10)) ??
        md.subPeriods?.[0];
      return {
        year: m.year,
        event: m.event,
        runningMahadasha: cap(md.lord),
        runningAntardasha: ad ? cap(ad.lord) : '—',
        astrologicalTakeaway: `${m.takeawayFocus} — occurred during ${cap(md.lord)} Mahadasha${ad ? ` / ${cap(ad.lord)} Antardasha` : ''}.`,
      };
    });

    const mahadashas = dashaTree.periods.slice(0, 9).map((p) => ({
      lord: cap(p.lord),
      startYear: Number(p.startDateIso.slice(0, 4)),
      endYear: Number(p.endDateIso.slice(0, 4)),
    }));

    results.push({
      slug: spec.slug,
      name: spec.name,
      subtitle: spec.subtitle,
      roleTag: spec.roleTag,
      birthDisplay: `${spec.date} · ${spec.time} local (${spec.tzId})`,
      placeDisplay: spec.placeDisplay,
      roddenNote: spec.roddenNote,
      lagnaSign,
      lagnaSignIndex,
      d9LagnaSign,
      d9LagnaSignIndex,
      moonSign: cap(moon.sign),
      moonNakshatra: cap(moon.nakshatra),
      moonPada: moon.pada,
      natal,
      d9Grahas,
      detectedYogas: yogas,
      mahadashas,
      milestones,
      keyTakeaways: [
        `Sidereal Lahiri Lagna falls in ${lagnaSign}, governed by ${cap(lagnaLord)} sitting in ${cap(lagnaLordGraha.sign)} (House ${lagnaLordGraha.houses.houseFromLagna} from Lagna).`,
        `Natal Moon occupies ${cap(moon.sign)} in ${cap(moon.nakshatra)} Nakshatra (Pada ${moon.pada}), starting Vimshottari life in ${cap(dashaTree.balance.startingLord)} Mahadasha (${dashaTree.balance.formattedBalance}).`,
        `Navamsha (D9) rises in ${d9LagnaSign}${d9LagnaSignIndex === lagnaSignIndex ? ' — creating Vargottama Lagna strength!' : `, anchoring inner maturation across decades`}.`,
        strongestYogaNames.length > 0
          ? `Engine detects active classical signatures including ${strongestYogaNames.join(', ')}.`
          : spec.historicalSummaryNote,
      ],
      faqs: [
        {
          question: `What is ${spec.name}’s Vedic Moon Sign and Nakshatra under Lahiri Ayanamsha?`,
          answer: `Computed via Lahiri Chitra Paksha Ayanamsha, ${spec.name}’s Moon stands in ${cap(moon.sign)} inside ${cap(moon.nakshatra)} Nakshatra (Pada ${moon.pada}).`,
        },
        {
          question: `Which Lagna (Ascendant) rises in ${spec.name}’s Janam Kundli?`,
          answer: `For the documented birth record (${spec.date} ${spec.time}, ${spec.placeDisplay}), the sidereal Lagna is ${lagnaSign} in D1 Rashi and ${d9LagnaSign} in D9 Navamsha.`,
        },
        {
          question: `How can I compare my chart patterns with ${spec.name}’s chart?`,
          answer: `Generate your free chart on Astoraya with zero sign-up to check your own Lagna lord placement, D9 Navamsha strength, detected Yogas, and active Vimshottari Mahadasha.`,
        },
      ],
    });
  }

  return results;
}
