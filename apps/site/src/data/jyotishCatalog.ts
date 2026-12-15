import { computeAvakahada } from '@astro/engine';

export interface NakshatraGuideEntry {
  index: number;
  slug: string;
  name: string;
  rashiSpan: string;
  lord: string;
  deity: string;
  symbol: string;
  padas: [string, string, string, string];
  navamshaPadas: [string, string, string, string];
  summary: string;
  careerThemes: string;
  relationshipThemes: string;
  gana: string;
  nadi: string;
  yoni: string;
}

const RAW_NAKSHATRA_DATA: Array<Omit<NakshatraGuideEntry, 'index' | 'gana' | 'nadi' | 'yoni'> & { primarySignIdx: number }> = [
  { slug: 'ashwini', name: 'Ashwini', primarySignIdx: 0, rashiSpan: '0°00′–13°20′ Aries', lord: 'Ketu', deity: 'Ashwini Kumaras', symbol: 'Horse Head', padas: ['Chu', 'Che', 'Cho', 'La'], navamshaPadas: ['Aries', 'Taurus', 'Gemini', 'Cancer'], summary: 'First Nakshatra of the zodiac—marks swift healing, pioneering instinct, direct courage, and spontaneous vitality.', careerThemes: 'Emergency medicine, mobility, startups, athletics, rapid execution.', relationshipThemes: 'Direct, protective, energized by honest momentum and mutual independence.' },
  { slug: 'bharani', name: 'Bharani', primarySignIdx: 0, rashiSpan: '13°20′–26°40′ Aries', lord: 'Venus', deity: 'Yama', symbol: 'Yoni (Womb)', padas: ['Li', 'Lu', 'Le', 'Lo'], navamshaPadas: ['Leo', 'Virgo', 'Libra', 'Scorpio'], summary: 'Creative gestation, moral restraint, endurance through intensity, and stewardship over transformation.', careerThemes: 'Obstetrics, finance, design, legal ethics, transformative leadership.', relationshipThemes: 'Deep loyalty once committed; thrives with emotional maturity and steady trust.' },
  { slug: 'krittika', name: 'Krittika', primarySignIdx: 1, rashiSpan: '26°40′ Aries–10°00′ Taurus', lord: 'Sun', deity: 'Agni', symbol: 'Razor / Flame', padas: ['A', 'I', 'U', 'E'], navamshaPadas: ['Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'], summary: 'Sharp discernment, purifying honesty, culinary and craft skill, and protective dignity.', careerThemes: 'Audit, surgery, culinary arts, military/defense, critique, executive command.', relationshipThemes: 'Warmly protective yet dislikes vagueness; values clear standards.' },
  { slug: 'rohini', name: 'Rohini', primarySignIdx: 1, rashiSpan: '10°00′–23°20′ Taurus', lord: 'Moon', deity: 'Brahma', symbol: 'Ox Cart / Banyan', padas: ['O', 'Va', 'Vi', 'Vu'], navamshaPadas: ['Aries', 'Taurus', 'Gemini', 'Cancer'], summary: 'Fertility, aesthetic richness, steady wealth cultivation, persuasive warmth, and artistic mastery.', careerThemes: 'Luxury retail, music, agriculture, hospitality, creative direction, wealth management.', relationshipThemes: 'Sensory, affectionate, deeply attached to domestic harmony and security.' },
  { slug: 'mrigashira', name: 'Mrigashira', primarySignIdx: 2, rashiSpan: '23°20′ Taurus–6°40′ Gemini', lord: 'Mars', deity: 'Soma (Chandra)', symbol: 'Deer Head', padas: ['Ve', 'Vo', 'Ka', 'Ki'], navamshaPadas: ['Leo', 'Virgo', 'Libra', 'Scorpio'], summary: 'Gentle curiosity, lifelong research, travel, nimble intellect, and constant seeking for truth.', careerThemes: 'Research, journalism, linguistics, UX discovery, product strategy, travel.', relationshipThemes: 'Playful and communicative; requires mental rapport to feel settled.' },
  { slug: 'ardra', name: 'Ardra', primarySignIdx: 2, rashiSpan: '6°40′–20°00′ Gemini', lord: 'Rahu', deity: 'Rudra', symbol: 'Teardrop / Diamond', padas: ['Ku', 'Gha', 'Ng', 'Chha'], navamshaPadas: ['Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'], summary: 'Storm-clearing analytical depth, emotional renewal after crises, and breakthrough engineering.', careerThemes: 'Software engineering, data science, psychiatry, electrical systems, investigative work.', relationshipThemes: 'Intense honesty; grows through emotional clarity and releasing old resentments.' },
  { slug: 'punarvasu', name: 'Punarvasu', primarySignIdx: 3, rashiSpan: '20°00′ Gemini–3°20′ Cancer', lord: 'Jupiter', deity: 'Aditi', symbol: 'Quiver of Arrows', padas: ['Ke', 'Ko', 'Ha', 'Hi'], navamshaPadas: ['Aries', 'Taurus', 'Gemini', 'Cancer'], summary: 'Infinite renewal, resilient optimism, philosophical breadth, and ability to rebuild stronger.', careerThemes: 'Education, mentoring, publishing, architecture, hospitality, ethical counseling.', relationshipThemes: 'Nurturing, forgiving, rooted in home values and shared growth.' },
  { slug: 'pushya', name: 'Pushya', primarySignIdx: 3, rashiSpan: '3°20′–16°40′ Cancer', lord: 'Saturn', deity: 'Brihaspati', symbol: 'Lotus / Cow Udder', padas: ['Hu', 'He', 'Ho', 'Da'], navamshaPadas: ['Leo', 'Virgo', 'Libra', 'Scorpio'], summary: 'Nourishment, ethical duty, steady institutional trust, and classical auspiciousness for learning.', careerThemes: 'Public service, medicine, education, fiduciary finance, agriculture, nutrition.', relationshipThemes: 'Devoted caregiver; thrives when duties are reciprocated rather than silent.' },
  { slug: 'ashlesha', name: 'Ashlesha', primarySignIdx: 3, rashiSpan: '16°40′–30°00′ Cancer', lord: 'Mercury', deity: 'Nagas', symbol: 'Coiled Serpent', padas: ['Di', 'Du', 'De', 'Do'], navamshaPadas: ['Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'], summary: 'Penetrating psychological radar, strategic diplomacy, and deep intuitive defense.', careerThemes: 'Psychology, pharmacology, negotiation, intelligence, hedge funds, Jyotish.', relationshipThemes: 'Fiercely protective; asks for total emotional sincerity and transparency.' },
  { slug: 'magha', name: 'Magha', primarySignIdx: 4, rashiSpan: '0°00′–13°20′ Leo', lord: 'Ketu', deity: 'Pitris (Ancestors)', symbol: 'Royal Throne', padas: ['Ma', 'Mi', 'Mu', 'Me'], navamshaPadas: ['Aries', 'Taurus', 'Gemini', 'Cancer'], summary: 'Ancestral pride, natural dignity, ceremonial authority, and respect for heritage.', careerThemes: 'Executive leadership, governance, heritage institutions, law, genealogy.', relationshipThemes: 'Values mutual honor, loyalty to family ethos, and generous partnership.' },
  { slug: 'purva-phalguni', name: 'Purva Phalguni', primarySignIdx: 4, rashiSpan: '13°20′–26°40′ Leo', lord: 'Venus', deity: 'Bhaga', symbol: 'Hammock / Couch', padas: ['Mo', 'Ta', 'Ti', 'Tu'], navamshaPadas: ['Leo', 'Virgo', 'Libra', 'Scorpio'], summary: 'Artistic warmth, magnetic charm, leisure craftsmanship, and creative union.', careerThemes: 'Media production, design, performing arts, luxury hospitality, events.', relationshipThemes: 'Romantic, expressive, seeks joy and shared warmth in love.' },
  { slug: 'uttara-phalguni', name: 'Uttara Phalguni', primarySignIdx: 5, rashiSpan: '26°40′ Leo–10°00′ Virgo', lord: 'Sun', deity: 'Aryaman', symbol: 'Bedposts / Contract', padas: ['Te', 'To', 'Pa', 'Pi'], navamshaPadas: ['Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'], summary: 'Structured patronage, reliable alliances, marriage stewardship, and civic fairness.', careerThemes: 'Contracts, human resources, philanthropy leadership, consulting, administration.', relationshipThemes: 'Dependable partner focused on clear commitments and long-term partnership stability.' },
  { slug: 'hasta', name: 'Hasta', primarySignIdx: 5, rashiSpan: '10°00′–23°20′ Virgo', lord: 'Moon', deity: 'Savitar', symbol: 'Open Hand', padas: ['Pu', 'Sha', 'Na', 'Tha'], navamshaPadas: ['Aries', 'Taurus', 'Gemini', 'Cancer'], summary: 'Manual dexterity, quick wit, pragmatic problem solving, and skilled manifestation.', careerThemes: 'Surgery, craftsmanship, engineering, writing, trade, precision therapy.', relationshipThemes: 'Shows love through practical reliability, thoughtfulness, and humor.' },
  { slug: 'chitra', name: 'Chitra', primarySignIdx: 6, rashiSpan: '23°20′ Virgo–6°40′ Libra', lord: 'Mars', deity: 'Vishwakarma', symbol: 'Bright Jewel', padas: ['Pe', 'Po', 'Ra', 'Ri'], navamshaPadas: ['Leo', 'Virgo', 'Libra', 'Scorpio'], summary: 'Architectural beauty, visual brilliance, structural balance, and dynamic originality.', careerThemes: 'Architecture, fashion, software design, cinematography, industrial engineering.', relationshipThemes: 'Charismatic and selective; needs space for creative excellence alongside harmony.' },
  { slug: 'swati', name: 'Swati', primarySignIdx: 6, rashiSpan: '6°40′–20°00′ Libra', lord: 'Rahu', deity: 'Vayu', symbol: 'Young Shoot / Coral', padas: ['Ru', 'Re', 'Ro', 'Ta'], navamshaPadas: ['Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'], summary: 'Independent resilience, diplomatic flexibility, commercial aptitude, and wind-like adaptability.', careerThemes: 'Commerce, aviation, law, international trade, independent consulting.', relationshipThemes: 'Fiercely values freedom alongside fairness; dislikes rigid control.' },
  { slug: 'vishakha', name: 'Vishakha', primarySignIdx: 7, rashiSpan: '20°00′ Libra–3°20′ Scorpio', lord: 'Jupiter', deity: 'Indragni', symbol: 'Triumphal Archway', padas: ['Ti', 'Tu', 'Te', 'To'], navamshaPadas: ['Aries', 'Taurus', 'Gemini', 'Cancer'], summary: 'Relentless goal orientation, persuasive conviction, and transforming competition into triumph.', careerThemes: 'Politics, debate, leadership, entrepreneurship, research strategy.', relationshipThemes: 'Passionate and goal-driven; blossoms with shared long-term purpose.' },
  { slug: 'anuradha', name: 'Anuradha', primarySignIdx: 7, rashiSpan: '3°20′–16°40′ Scorpio', lord: 'Saturn', deity: 'Mitra', symbol: 'Lotus in Mud', padas: ['Na', 'Ni', 'Nu', 'Ne'], navamshaPadas: ['Leo', 'Virgo', 'Libra', 'Scorpio'], summary: 'Devoted friendship, organizational grit, cross-cultural harmony, and quiet depth.', careerThemes: 'Diplomacy, analytics, finance, community leadership, overseas collaboration.', relationshipThemes: 'Deeply loyal ally; thrives when trust replaces unspoken suspicion.' },
  { slug: 'jyeshtha', name: 'Jyeshtha', primarySignIdx: 7, rashiSpan: '16°40′–30°00′ Scorpio', lord: 'Mercury', deity: 'Indra', symbol: 'Earring / Amulet', padas: ['No', 'Ya', 'Yi', 'Yu'], navamshaPadas: ['Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'], summary: 'Senior responsibility, strategic vigilance, crisis leadership, and intellectual authority.', careerThemes: 'Executive operations, cybersecurity, military strategy, investigative journalism.', relationshipThemes: 'Protective elder energy; learns to share burdens instead of carrying everything alone.' },
  { slug: 'mula', name: 'Mula', primarySignIdx: 8, rashiSpan: '0°00′–13°20′ Sagittarius', lord: 'Ketu', deity: 'Nirriti', symbol: 'Tied Roots', padas: ['Ye', 'Yo', 'Bha', 'Bhi'], navamshaPadas: ['Aries', 'Taurus', 'Gemini', 'Cancer'], summary: 'Root-cause inquiry, stripping away illusions, philosophical intensity, and radical clarity.', careerThemes: 'Root-cause engineering, herbalism, surgery, philosophy, deep analytics.', relationshipThemes: 'Demands unvarnished authenticity; transforms crises into grounded truth.' },
  { slug: 'purva-ashadha', name: 'Purva Ashadha', primarySignIdx: 8, rashiSpan: '13°20′–26°40′ Sagittarius', lord: 'Venus', deity: 'Apas (Waters)', symbol: 'Winnowing Fan', padas: ['Bhu', 'Dha', 'Pha', 'Dha'], navamshaPadas: ['Leo', 'Virgo', 'Libra', 'Scorpio'], summary: 'Invincible persuasion, refreshing vision, artistic refinement, and forward-looking confidence.', careerThemes: 'Advocacy, publishing, naval/water industries, strategy, philosophy.', relationshipThemes: 'Idealistic and lively; flourishes with respectful debate and shared ideals.' },
  { slug: 'uttara-ashadha', name: 'Uttara Ashadha', primarySignIdx: 9, rashiSpan: '26°40′ Sagittarius–10°00′ Capricorn', lord: 'Sun', deity: 'Vishwadevas', symbol: 'Elephant Tusk', padas: ['Bhe', 'Bho', 'Ja', 'Ji'], navamshaPadas: ['Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'], summary: 'Unshakeable ethics, patient victory, institutional endurance, and universal alliance.', careerThemes: 'Civil service, judiciary, long-horizon entrepreneurship, governance.', relationshipThemes: 'Serious about honoring commitments; builds lasting partnership foundations.' },
  { slug: 'shravana', name: 'Shravana', primarySignIdx: 9, rashiSpan: '10°00′–23°20′ Capricorn', lord: 'Moon', deity: 'Vishnu', symbol: 'Ear / Three Footprints', padas: ['Ju', 'Je', 'Jo', 'Gha'], navamshaPadas: ['Aries', 'Taurus', 'Gemini', 'Cancer'], summary: 'Deep listening, preservation of knowledge, scholarly precision, and steady diplomacy.', careerThemes: 'Acoustics, counseling, media, linguistics, teaching, systems operations.', relationshipThemes: 'Attentive and steady; creates peace through genuine listening.' },
  { slug: 'dhanishta', name: 'Dhanishta', primarySignIdx: 10, rashiSpan: '23°20′ Capricorn–6°40′ Aquarius', lord: 'Mars', deity: 'Ashta Vasus', symbol: 'Drum (Mridanga)', padas: ['Ga', 'Gi', 'Gu', 'Ge'], navamshaPadas: ['Leo', 'Virgo', 'Libra', 'Scorpio'], summary: 'Rhythmic ambition, resource abundance, group orchestration, and bold timing.', careerThemes: 'Music, asset management, real estate, engineering teams, philanthropy.', relationshipThemes: 'Energetic and proud; thrives when both partners share ambitions and space.' },
  { slug: 'shatabhisha', name: 'Shatabhisha', primarySignIdx: 10, rashiSpan: '6°40′–20°00′ Aquarius', lord: 'Rahu', deity: 'Varuna', symbol: 'Empty Circle / 100 Physicians', padas: ['Go', 'Sa', 'Si', 'Su'], navamshaPadas: ['Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'], summary: 'Systems healing, scientific abstraction, independent privacy, and cosmic pattern recognition.', careerThemes: 'Biotech, cryptography, astronomy, epidemiology, AI engineering.', relationshipThemes: 'Needs thoughtful solitude alongside loyal, intellectually open bonds.' },
  { slug: 'purva-bhadrapada', name: 'Purva Bhadrapada', primarySignIdx: 11, rashiSpan: '20°00′ Aquarius–3°20′ Pisces', lord: 'Jupiter', deity: 'Aja Ekapada', symbol: 'Two-Faced Sword', padas: ['Se', 'So', 'Da', 'Di'], navamshaPadas: ['Aries', 'Taurus', 'Gemini', 'Cancer'], summary: 'Fierce idealism, transformative teaching, ascetic intensity, and visionary drive.', careerThemes: 'Research ethics, reform, philosophy, deep technical specialization.', relationshipThemes: 'Deeply earnest; learns to pair high ideals with everyday tenderness.' },
  { slug: 'uttara-bhadrapada', name: 'Uttara Bhadrapada', primarySignIdx: 11, rashiSpan: '3°20′–16°40′ Pisces', lord: 'Saturn', deity: 'Ahir Budhnya', symbol: 'Twins / Back of Cot', padas: ['Du', 'Tha', 'Jha', 'Da'], navamshaPadas: ['Leo', 'Virgo', 'Libra', 'Scorpio'], summary: 'Calm spiritual depths, compassionate discipline, enduring patience, and wise counsel.', careerThemes: 'Advisory, psychology, non-profit leadership, esoteric studies, healthcare.', relationshipThemes: 'Anchored, forgiving, seeks gentle spiritual and emotional serenity.' },
  { slug: 'revati', name: 'Revati', primarySignIdx: 11, rashiSpan: '16°40′–30°00′ Pisces', lord: 'Mercury', deity: 'Pushan', symbol: 'Fish / Drum', padas: ['De', 'Do', 'Cha', 'Chi'], navamshaPadas: ['Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'], summary: 'Safe passage, gentle completion, creative empathy, and generous care for travelers.', careerThemes: 'Creative arts, veterinary/care work, diplomacy, international logistics, publishing.', relationshipThemes: 'Warm, empathetic, dedicated to nurturing safe and harmonious bonds.' },
];

export const NAKSHATRA_GUIDES: NakshatraGuideEntry[] = RAW_NAKSHATRA_DATA.map((item, idx) => {
  const av = computeAvakahada(idx, item.primarySignIdx);
  return {
    index: idx,
    slug: item.slug,
    name: item.name,
    rashiSpan: item.rashiSpan,
    lord: item.lord,
    deity: item.deity,
    symbol: item.symbol,
    padas: item.padas,
    navamshaPadas: item.navamshaPadas,
    summary: item.summary,
    careerThemes: item.careerThemes,
    relationshipThemes: item.relationshipThemes,
    gana: av.gana,
    nadi: av.nadi,
    yoni: av.yoni,
  };
});

export interface YogaGuideEntry {
  slug: string;
  name: string;
  category: 'Raja Yoga' | 'Mahapurusha' | 'Dhana / Auspicious' | 'Dosha';
  planets: string;
  rule: string;
  cancellation: string;
  interpretation: string;
  toolHref: string;
  aiPrompt: string;
}

export const YOGA_GUIDES: YogaGuideEntry[] = [
  {
    slug: 'gaja-kesari-yoga',
    name: 'Gaja-Kesari Yoga',
    category: 'Raja Yoga',
    planets: 'Jupiter + Moon',
    rule: 'Jupiter occupies an angular Kendra (1st, 4th, 7th, or 10th house) counted from the natal Moon or Lagna.',
    cancellation: 'Weakened if Jupiter is severely combust, debilitated in Capricorn without Neecha Bhanga, or hemmed solely by malefics.',
    interpretation: 'Confers respected counsel, resilient optimism, scholarly recognition, and recovery through wisdom during Jupiter or Moon Dashas.',
    toolHref: '/tools/free-kundli/',
    aiPrompt: 'Do I have Gaja-Kesari Yoga in my chart, how strong is Jupiter by Shadbala and D9, and when does its Dasha activate?',
  },
  {
    slug: 'budha-aditya-yoga',
    name: 'Budha-Aditya Yoga',
    category: 'Dhana / Auspicious',
    planets: 'Sun + Mercury',
    rule: 'Sun and Mercury occupy the same Rashi (conjunction), strongest in Kendras or Trikonas with >3° solar separation.',
    cancellation: 'Very tight combustion (within ~3° of Sun) can turn sharp intellect inward or make speech overly intense.',
    interpretation: 'Amplifies analytical intelligence, articulation, commercial acumen, and administrative leadership.',
    toolHref: '/tools/free-kundli/',
    aiPrompt: 'Evaluate Sun and Mercury in my chart for Budha-Aditya Yoga, combustion orb, and house lordship effects.',
  },
  {
    slug: 'pancha-mahapurusha-yoga',
    name: 'Pancha Mahapurusha Yogas (Hamsa, Malavya, Ruchaka, Bhadra, Shasha)',
    category: 'Mahapurusha',
    planets: 'Mars, Mercury, Jupiter, Venus, or Saturn',
    rule: 'Any of the five non-luminary Tara Grahas occupies its own, Moolatrikona, or exalted sign inside a Kendra (1, 4, 7, 10) from Lagna.',
    cancellation: 'Affliction by nodes or weak D9 dignity scales down results from extraordinary prominence to steady capability.',
    interpretation: 'Builds signature life stature: Hamsa (wisdom), Malavya (aesthetics & diplomacy), Ruchaka (courage), Bhadra (intellect), Shasha (enduring authority).',
    toolHref: '/tools/free-kundli/',
    aiPrompt: 'Check if any planet forms Pancha Mahapurusha Yoga in my chart and verify its D9 Navamsha and Shadbala.',
  },
  {
    slug: 'vipareeta-raja-yoga',
    name: 'Vipareeta Raja Yoga (Harsha, Sarala, Vimala)',
    category: 'Raja Yoga',
    planets: '6th, 8th, or 12th Lords',
    rule: 'Lord of a Dusthana (6th, 8th, or 12th) sits in another Dusthana without confounding weak Lagna lordship.',
    cancellation: 'Best realized when the Lagna lord retains independent strength so challenges turn into breakthroughs rather than exhaustion.',
    interpretation: 'Converts competition, sudden upheaval, or losses into unexpected rise, independence, and resilience.',
    toolHref: '/tools/free-kundli/',
    aiPrompt: 'Check my 6th, 8th, and 12th house lords for Vipareeta Raja Yoga and how my Lagna lord supports it.',
  },
  {
    slug: 'neecha-bhanga-raja-yoga',
    name: 'Neecha Bhanga Raja Yoga',
    category: 'Raja Yoga',
    planets: 'Debilitated Planet + Dispositor / Exaltation Lord',
    rule: 'Debilitation cancels when the dispositor or exaltation lord occupies a Kendra from Lagna/Moon, or the planet gains exalted D9 dignity.',
    cancellation: 'Still demands early persistence; full Raja results typically emerge after initial testing or in the second half of its Dasha.',
    interpretation: 'Turns early insecurity or struggle in a life area into seasoned mastery and enduring respect.',
    toolHref: '/tools/free-kundli/',
    aiPrompt: 'Are any debilitated planets in my chart receiving Neecha Bhanga cancellation in D1 or D9?',
  },
  {
    slug: 'kuja-dosha-mangal-dosha',
    name: 'Mangal Dosha (Kuja Dosha & Bhanga Rules)',
    category: 'Dosha',
    planets: 'Mars (Lagna & Moon Charts)',
    rule: 'Mars placed in houses 1, 2, 4, 7, 8, or 12 from Lagna (or Moon/Venus in stricter checks).',
    cancellation: 'Neutralized classically in Leo/Aquarius, under Jupiter aspect/conjunction, or house-specific sign exemptions (BPHS / Muhurta Chintamani).',
    interpretation: 'Indicates direct drive and high relational intensity rather than doom; checking Bhanga and D9 avoids unnecessary fear.',
    toolHref: '/tools/mangal-dosha/',
    aiPrompt: 'Check Mangal Dosha in my chart from Lagna and Moon, verify all Bhanga cancellations, and inspect my 7th house.',
  },
  {
    slug: 'kaal-sarp-yoga',
    name: 'Kaal Sarp & Kaal Amrit Axis (12 Varieties)',
    category: 'Dosha',
    planets: 'Rahu & Ketu + 7 Classical Grahas',
    rule: 'All seven classical planets fall strictly inside one 180° hemisphere between Rahu and Ketu (or Ketu to Rahu for Kaal Amrit).',
    cancellation: 'Mitigated when Jupiter or Venus holds a Kendra, the Ascendant degree stands outside the nodal arc, or Rahu sits in Taurus/Gemini.',
    interpretation: 'Marks concentrated karmic drive that rewards disciplined routines and avoids all-or-nothing extremes.',
    toolHref: '/tools/free-kundli/',
    aiPrompt: 'Does my chart have full or partial Kaal Sarp / Kaal Amrit alignment, and what classical mitigations apply?',
  },
  {
    slug: 'kemadruma-yoga',
    name: 'Kemadruma Yoga & Cancellations',
    category: 'Dosha',
    planets: 'Moon',
    rule: 'No classical planet (other than Sun, Rahu, Ketu) occupies the 2nd or 12th house from the natal Moon.',
    cancellation: 'Classically cancelled when planets occupy Kendras from Lagna or Moon, or Jupiter aspects the Moon.',
    interpretation: 'Highlights bouts of emotional self-reliance that mature into independent leadership once grounded.',
    toolHref: '/tools/free-kundli/',
    aiPrompt: 'Check whether Kemadruma Yoga forms around my Moon and if Kendra or Jupiter cancellations neutralize it.',
  },
];
