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
  mythologyStory: string;
  practicalAdvice: string;
  faqs: Array<{ question: string; answer: string }>;
}

const RAW_NAKSHATRA_DATA: Array<
  Omit<NakshatraGuideEntry, 'index' | 'gana' | 'nadi' | 'yoni' | 'mythologyStory' | 'practicalAdvice' | 'faqs'> & {
    primarySignIdx: number;
  }
> = [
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
  { slug: 'purva-ashadha', name: 'Purva Ashadha', primarySignIdx: 8, rashiSpan: '13°20′–26°40′ Sagittarius', lord: 'Venus', deity: 'Apas (Waters)', symbol: 'Winnowing Fan', padas: ['Bhu', 'Dhaa', 'Pha', 'Dha'], navamshaPadas: ['Leo', 'Virgo', 'Libra', 'Scorpio'], summary: 'Invincible persuasion, refreshing vision, artistic refinement, and forward-looking confidence.', careerThemes: 'Advocacy, publishing, naval/water industries, strategy, philosophy.', relationshipThemes: 'Idealistic and lively; flourishes with respectful debate and shared ideals.' },
  { slug: 'uttara-ashadha', name: 'Uttara Ashadha', primarySignIdx: 9, rashiSpan: '26°40′ Sagittarius–10°00′ Capricorn', lord: 'Sun', deity: 'Vishwadevas', symbol: 'Elephant Tusk', padas: ['Bhe', 'Bho', 'Ja', 'Ji'], navamshaPadas: ['Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'], summary: 'Unshakeable ethics, patient victory, institutional endurance, and universal alliance.', careerThemes: 'Civil service, judiciary, long-horizon entrepreneurship, governance.', relationshipThemes: 'Serious about honoring commitments; builds lasting partnership foundations.' },
  { slug: 'shravana', name: 'Shravana', primarySignIdx: 9, rashiSpan: '10°00′–23°20′ Capricorn', lord: 'Moon', deity: 'Vishnu', symbol: 'Ear / Three Footprints', padas: ['Ju', 'Je', 'Jo', 'Gha'], navamshaPadas: ['Aries', 'Taurus', 'Gemini', 'Cancer'], summary: 'Deep listening, preservation of knowledge, scholarly precision, and steady diplomacy.', careerThemes: 'Acoustics, counseling, media, linguistics, teaching, systems operations.', relationshipThemes: 'Attentive and steady; creates peace through genuine listening.' },
  { slug: 'dhanishta', name: 'Dhanishta', primarySignIdx: 10, rashiSpan: '23°20′ Capricorn–6°40′ Aquarius', lord: 'Mars', deity: 'Ashta Vasus', symbol: 'Drum (Mridanga)', padas: ['Ga', 'Gi', 'Gu', 'Ge'], navamshaPadas: ['Leo', 'Virgo', 'Libra', 'Scorpio'], summary: 'Rhythmic ambition, resource abundance, group orchestration, and bold timing.', careerThemes: 'Music, asset management, real estate, engineering teams, philanthropy.', relationshipThemes: 'Energetic and proud; thrives when both partners share ambitions and space.' },
  { slug: 'shatabhisha', name: 'Shatabhisha', primarySignIdx: 10, rashiSpan: '6°40′–20°00′ Aquarius', lord: 'Rahu', deity: 'Varuna', symbol: 'Empty Circle / 100 Physicians', padas: ['Go', 'Sa', 'Si', 'Su'], navamshaPadas: ['Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'], summary: 'Systems healing, scientific abstraction, independent privacy, and cosmic pattern recognition.', careerThemes: 'Biotech, cryptography, astronomy, epidemiology, AI engineering.', relationshipThemes: 'Needs thoughtful solitude alongside loyal, intellectually open bonds.' },
  { slug: 'purva-bhadrapada', name: 'Purva Bhadrapada', primarySignIdx: 11, rashiSpan: '20°00′ Aquarius–3°20′ Pisces', lord: 'Jupiter', deity: 'Aja Ekapada', symbol: 'Two-Faced Sword', padas: ['Se', 'So', 'Da', 'Di'], navamshaPadas: ['Aries', 'Taurus', 'Gemini', 'Cancer'], summary: 'Fierce idealism, transformative teaching, ascetic intensity, and visionary drive.', careerThemes: 'Research ethics, reform, philosophy, deep technical specialization.', relationshipThemes: 'Deeply earnest; learns to pair high ideals with everyday tenderness.' },
  { slug: 'uttara-bhadrapada', name: 'Uttara Bhadrapada', primarySignIdx: 11, rashiSpan: '3°20′–16°40′ Pisces', lord: 'Saturn', deity: 'Ahir Budhnya', symbol: 'Twins / Back of Cot', padas: ['Du', 'Tha', 'Jha', 'Na'], navamshaPadas: ['Leo', 'Virgo', 'Libra', 'Scorpio'], summary: 'Calm spiritual depths, compassionate discipline, enduring patience, and wise counsel.', careerThemes: 'Advisory, psychology, non-profit leadership, esoteric studies, healthcare.', relationshipThemes: 'Anchored, forgiving, seeks gentle spiritual and emotional serenity.' },
  { slug: 'revati', name: 'Revati', primarySignIdx: 11, rashiSpan: '16°40′–30°00′ Pisces', lord: 'Mercury', deity: 'Pushan', symbol: 'Fish / Drum', padas: ['De', 'Do', 'Cha', 'Chi'], navamshaPadas: ['Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'], summary: 'Safe passage, gentle completion, creative empathy, and generous care for travelers.', careerThemes: 'Creative arts, veterinary/care work, diplomacy, international logistics, publishing.', relationshipThemes: 'Warm, empathetic, dedicated to nurturing safe and harmonious bonds.' },
];

const NAKSHATRA_ESSENCE: Record<string, string> = {
  ashwini: 'In Vedic myth, the twin Ashwini Kumaras are celestial physicians who arrive at the first crack of dawn. Natives with prominent Ashwini planets dislike waiting through red tape—you heal, fix, or initiate things at full speed, though your growth lesson is finishing the middle stretch with the same joy as the start.',
  bharani: 'Yama, the impartial judge of natural law, oversees Bharani. Rather than grimness, Yama symbolizes carrying promises cleanly from conception to birth. Bharani people are tested around responsibility, self-restraint, and letting go when one chapter has genuinely matured.',
  krittika: 'Guided by Agni (sacred fire) and visualized as a flame or blade, Krittika burns away confusion cleanly. Spanning Aries and Taurus, it blends sharp protective candor with tangible craftsmanship—especially in kitchens, clinics, workshops, and boardrooms.',
  rohini: 'Ruled by Moon and presided over by Creator Brahma, Rohini is lush soil after rain. People born with strong Rohini placements naturally magnetize resources, audiences, and sensory beauty, provided they stay curious rather than overly possessive of comfort.',
  mrigashira: 'Led by Soma—the nectar of quiet curiosity—Mrigashira moves like a nimble deer sampling every trail in the forest. Your strength lies in gentle questioning, comparative research, and uniting two halves of Gemini/Taurus nuance.',
  ardra: 'Presided over by Rudra, the storm deity who clears stagnant humid air, Ardra thrives after emotional or intellectual breakthroughs. Rather than clinging to comfortable myths, you dissect messy data until only verifiable truth stands.',
  punarvasu: 'Ruled by Aditi, the boundless Mother of the Gods, Punarvasu carries an unmistakable rebound quality—like an arrow returning cleanly to its quiver. Setbacks rarely keep Punarvasu natives down for long; teaching, nurturing, and ethical framing bring calm success.',
  pushya: 'Considered the premier nourishing star overseen by Brihaspati (wisdom priest) yet governed in Vimshottari by Saturn, Pushya pairs generous care with quiet duty. You build institutions that last decades when your own needs are spoken openly.',
  ashlesha: 'Guarded by the Nagas—serpent guardians of deep subterranean wisdom—Ashlesha notices subtext before anyone else speaks. Focused ethically, this perceptive vigilance excels in therapy, pharmacology, defensive law, and complex negotiation.',
  magha: 'Honored by the Pitris (ancestors), Magha stands squarely on royal heritage. You feel happiest when honoring lineage while stepping into authentic personal dignity rather than resting passively on family laurels.',
  'purva-phalguni': 'Presided over by Bhaga, lord of marital delight and rightful enjoyment, Purva Phalguni reminds us that rest, artistry, and celebration belong inside dharma—as long as creative warmth does not slide into coasting.',
  'uttara-phalguni': 'Ruled by Aryaman, deity of noble contracts and social hospitality, Uttara Phalguni excels at building reliable bridges between fiery individuality in Leo and structured service in Virgo.',
  hasta: 'Guided by Savitar, the skilful golden-handed solar craftsperson, Hasta brings abstract concepts straight into fingertips—chirurgical steadiness, sharp writing, crafts, humor, and practical household skill.',
  chitra: 'Vishwakarma—the cosmic architect—fashions Chitra like a cut gemstone reflecting light from all facets. You instinctively notice proportion, visual design, and structural harmony across both spaces and relationships.',
  swati: 'Carried by Vayu, the wind moving freely across open fields, Swati bends with grace rather than breaking under rigidity. Commerce, independent consulting, and cross-border flexibility come naturally.',
  vishakha: 'Guided by Indragni (dual power of executive ambition and sacred fire), Vishakha fixes its eyes on a distant archway and works tirelessly until crossing it—rewarded especially after learning collaborative patience.',
  anuradha: 'Overseen by Mitra, patron of enduring friendship and loyal pacts, Anuradha opens like a lotus rising cleanly through Scorpio’s deep water. Your gift is steady loyalty across distance and cultural lines.',
  jyeshtha: 'Presided over by Indra, king of storms and senior vigilance, Jyeshtha steps forward instinctively in crises. True fulfillment arrives when sharp protective instinct pairs with delegating trust.',
  mula: 'Ruled by Nirriti and symbolized by bound tree roots, Mula keeps pulling at symptoms until hitting bedrock cause. Though uncomfortable for superficial small talk, few peers match your transformative honesty.',
  'purva-ashadha': 'Guided by Apas, the primordial cosmic waters, Purva Ashadha speaks with uplifting persuasion. Once you channel enthusiasm into concrete research and follow-through, opponents struggle to match your conviction.',
  'uttara-ashadha': 'Backed by the ten Vishwadevas—universal principles of ethical persistence—Uttara Ashadha often wins the slow marathon rather than the noisy sprint, building reputation that outlives hype.',
  shravana: 'Presided over by Lord Vishnu and marked by the Ear, Shravana listens carefully before acting. In a distracted world, deep listening turns you into the indispensable counsel people trust.',
  dhanishta: 'Ruled by the Ashta Vasus (eight spirits of terrestrial abundance), Dhanishta naturally resonates with rhythm, music, property, and synchronized teamwork once ego competition softens into coordination.',
  shatabhisha: 'Watched by Varuna, guardian of cosmic order and "a hundred healers," Shatabhisha probes hidden systems—diagnostics, code, stars, and chronic conditions—with serene impartiality.',
  'purva-bhadrapada': 'Presided over by Aja Ekapada (the mystic one-footed pillar), Purva Bhadrapada looks past comfortable consensus toward principled transformation and focused scholarship.',
  'uttara-bhadrapada': 'Governed by Ahir Budhnya, the quiet serpent of the cosmic deep, Uttara Bhadrapada blends Saturnian composure with Piscean compassion—anchor energy for friends during storms.',
  revati: 'Watched over by Pushan, shepherd of travelers and safe homecomings, Revati finishes the zodiac wheel with gentle closure, literary empathy, and generous care for every creature on the road.',
};

export const NAKSHATRA_GUIDES: NakshatraGuideEntry[] = RAW_NAKSHATRA_DATA.map((item, idx) => {
  const av = computeAvakahada(idx, item.primarySignIdx);
  const mythologyStory = NAKSHATRA_ESSENCE[item.slug] || item.summary;
  const practicalAdvice = `Balance ${item.lord}'s natural cadence (${av.gana} Gana, ${av.nadi} Nadi) with clear boundaries around ${item.deity}'s core lesson: channel intensity into ${item.careerThemes.toLowerCase()} while keeping relationship communication clear.`;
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
    mythologyStory,
    practicalAdvice,
    faqs: [
      {
        question: `What are the 4 naming syllables (Aksharas) for ${item.name} Nakshatra?`,
        answer: `${item.name} spans ${item.rashiSpan} with Padas 1 to 4 corresponding to the sounds ${item.padas[0]}, ${item.padas[1]}, ${item.padas[2]}, and ${item.padas[3]} (falling in Navamsha signs ${item.navamshaPadas.join(', ')}).`,
      },
      {
        question: `Which Nakshatras match best with ${item.name} in Kundli Milan?`,
        answer: `${item.name} belongs to ${av.gana} Gana, ${av.nadi} Nadi, and ${av.yoni} Yoni. Highest Ashtakoota harmony typically comes with partners carrying compatible Yoni (avoiding sworn Maha-Vaira opposition), complementary Nadi (or valid Nadi Bhanga), and supportive Tara Bala.`,
      },
      {
        question: `Which Mahadasha starts at birth for ${item.name} Janma Nakshatra?`,
        answer: `Anyone born with natal Moon in ${item.name} begins life in ${item.lord} Mahadasha under the 120-year Vimshottari system, with exact balance years determined by how many degrees of ${item.name} the Moon has elapsed.`,
      },
    ],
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
  howItManifests: string;
  toolHref: string;
  aiPrompt: string;
  faqs: Array<{ question: string; answer: string }>;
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
    howItManifests: 'While nearly one-third of charts carry Moon-Jupiter in Kendra from each other mathematically, elite Gaja-Kesari manifests when Jupiter is unafflicted by Rahu/Saturn, holds good D9 Navamsha dignity, and sits in the 1st, 4th, 9th, or 10th from Lagna. In practice, people notice fair judgement, steady reputation recovery after storms, and calm presence in advisory rooms.',
    toolHref: '/tools/yoga-calculator/',
    aiPrompt: 'Do I have Gaja-Kesari Yoga in my chart, how strong is Jupiter by Shadbala and D9, and when does its Dasha activate?',
    faqs: [
      { question: 'Why does Gaja-Kesari Yoga feel stronger in some charts than others?', answer: 'When Jupiter and Moon occupy Kendras yet sit in adverse house lordships (such as 6th/8th/12th from Lagna) or suffer heavy combustion/malefic aspect, results are milder until Jupiter or Moon Antardasha arrives.' },
      { question: 'Does Jupiter in 10th from Moon work even without conjunction?', answer: 'Yes. Jupiter in the 1st, 4th, 7th, or 10th house from the Moon forms Gaja-Kesari Yoga; the 4th, 7th, and 10th distances are especially clean when Moon is bright (Shukla Paksha).' },
    ],
  },
  {
    slug: 'budha-aditya-yoga',
    name: 'Budha-Aditya Yoga',
    category: 'Dhana / Auspicious',
    planets: 'Sun + Mercury',
    rule: 'Sun and Mercury occupy the same Rashi (conjunction), strongest in Kendras or Trikonas with >3° solar separation.',
    cancellation: 'Very tight combustion (within ~3° of Sun) can turn sharp intellect inward or make speech overly intense.',
    interpretation: 'Amplifies analytical intelligence, articulation, commercial acumen, and administrative leadership.',
    howItManifests: 'Because Mercury never strays more than 28° from the Sun, Budha-Aditya is common in broad charts—so seasoned astrologers check separation degree, house placement (especially 1st, 2nd, 5th, 10th, 11th), and functional lordship. Clean separation (>10° from Sun) produces unmistakable clarity in writing, financial analysis, and executive communication.',
    toolHref: '/tools/yoga-calculator/',
    aiPrompt: 'Evaluate Sun and Mercury in my chart for Budha-Aditya Yoga, combustion orb, and house lordship effects.',
    faqs: [
      { question: 'Does combustion cancel Budha-Aditya Yoga?', answer: 'Mercury is accustomed to closeness with the Sun. Mild combustion leaves intelligence sharp; only ultra-tight (<2°–3°) conjunctions without benefic support make natives blunt or defensive in argument.' },
      { question: 'Which signs produce the strongest Budha-Aditya Yoga?', answer: 'Gemini, Virgo, Leo, and Aries tend to express it vividly because either Sun or Mercury gains own-sign or exaltation dignity there.' },
    ],
  },
  {
    slug: 'pancha-mahapurusha-yoga',
    name: 'Pancha Mahapurusha Yogas (Hamsa, Malavya, Ruchaka, Bhadra, Shasha)',
    category: 'Mahapurusha',
    planets: 'Mars, Mercury, Jupiter, Venus, or Saturn',
    rule: 'Any of the five non-luminary Tara Grahas occupies its own, Moolatrikona, or exalted sign inside a Kendra (1, 4, 7, 10) from Lagna.',
    cancellation: 'Affliction by nodes or weak D9 dignity scales down results from extraordinary prominence to steady capability.',
    interpretation: 'Builds signature life stature: Hamsa (wisdom), Malavya (aesthetics & diplomacy), Ruchaka (courage), Bhadra (intellect), Shasha (enduring authority).',
    howItManifests: 'Pancha Mahapurusha Yogas stamp an unmistakable personality signature across a lifetime. Ruchaka Mars builds fearless builders and commanders; Bhadra Mercury yields fluent strategists; Hamsa Jupiter cultivates ethical teachers; Malavya Venus blesses harmony and refinement; Shasha Saturn creates durable administrators who rise reliably with age.',
    toolHref: '/tools/yoga-calculator/',
    aiPrompt: 'Check if any planet forms Pancha Mahapurusha Yoga in my chart and verify its D9 Navamsha and Shadbala.',
    faqs: [
      { question: 'Do Pancha Mahapurusha Yogas work if measured from the Moon instead of Lagna?', answer: 'Strict BPHS requires the planet to occupy a Kendra from the Lagna. From the Moon it offers notable psychological strength, though classical Mahapurusha stature checks Lagna Kendras first.' },
      { question: 'Why doesn’t every Mahapurusha Yoga deliver fame?', answer: 'The timing hinges on running an adult Mahadasha or Antardasha of that Yoga-forming planet, plus confirmation that the planet is not spoiled by tight combustion or debilitated D9 placement.' },
    ],
  },
  {
    slug: 'vipareeta-raja-yoga',
    name: 'Vipareeta Raja Yoga (Harsha, Sarala, Vimala)',
    category: 'Raja Yoga',
    planets: '6th, 8th, or 12th Lords',
    rule: 'Lord of a Dusthana (6th, 8th, or 12th) sits in another Dusthana without confounding weak Lagna lordship.',
    cancellation: 'Best realized when the Lagna lord retains independent strength so challenges turn into breakthroughs rather than exhaustion.',
    interpretation: 'Converts competition, sudden upheaval, or losses into unexpected rise, independence, and resilience.',
    howItManifests: 'Think of Vipareeta Raja Yoga as turning adversity into leverage: winning roles vacated by competitors, pivoting mid-crisis into stronger ventures, or succeeding in complex recovery/audit/foreign domains. When the Lagna lord stands firm in a Kendra or Trikona, the native rarely breaks under the obstacle that precedes the rise.',
    toolHref: '/tools/yoga-calculator/',
    aiPrompt: 'Check my 6th, 8th, and 12th house lords for Vipareeta Raja Yoga and how my Lagna lord supports it.',
    faqs: [
      { question: 'What is the difference between Harsha, Sarala, and Vimala Yoga?', answer: 'Harsha involves the 6th lord in 6/8/12 (resilience over rivals), Sarala involves the 8th lord (thriving through crises/research), and Vimala involves the 12th lord (independence, frugality, and peace through foreign or behind-the-scenes work).' },
      { question: 'Does a benefic planet joining ruin Vipareeta Raja Yoga?', answer: 'Overly intricate classical texts note that mixing unrelated Kendra/Trikona lordships alters pure Vipareeta timing into ordinary mixed results, yet high Lagna strength remains helpful.' },
    ],
  },
  {
    slug: 'neecha-bhanga-raja-yoga',
    name: 'Neecha Bhanga Raja Yoga',
    category: 'Raja Yoga',
    planets: 'Debilitated Planet + Dispositor / Exaltation Lord',
    rule: 'Debilitation cancels when the dispositor or exaltation lord occupies a Kendra from Lagna/Moon, or the planet gains exalted D9 dignity.',
    cancellation: 'Still demands early persistence; full Raja results typically emerge after initial testing or in the second half of its Dasha.',
    interpretation: 'Turns early insecurity or struggle in a life area into seasoned mastery and enduring respect.',
    howItManifests: 'People with genuine Neecha Bhanga rarely skip mistakes early in life—in fact, they often wrestle consciously with that planet’s domain before achieving uncommon mastery later. Because they had to earn what others took for granted, their maturity stays grounded under pressure.',
    toolHref: '/tools/yoga-calculator/',
    aiPrompt: 'Are any debilitated planets in my chart receiving Neecha Bhanga cancellation in D1 or D9?',
    faqs: [
      { question: 'What are the most reliable conditions for Neecha Bhanga?', answer: 'The sign dispositor of the debilitated planet sitting in a Kendra from Lagna or Moon, the planet exalted in that sign sitting in a Kendra, retrograde motion, or rising to exaltation/own sign in D9 Navamsha.' },
      { question: 'Does K.N. Rao also highlight debilitation in 3rd, 6th, or 8th houses?', answer: 'Yes—when a chart carries other Raja strength, debilitated planets placed in upachaya/dusthana (3, 6, 8) frequently show empirical rebound rather than collapse.' },
    ],
  },
  {
    slug: 'kuja-dosha-mangal-dosha',
    name: 'Mangal Dosha (Kuja Dosha & Bhanga Rules)',
    category: 'Dosha',
    planets: 'Mars (Lagna & Moon Charts)',
    rule: 'Mars placed in houses 1, 2, 4, 7, 8, or 12 from Lagna (or Moon/Venus in stricter checks).',
    cancellation: 'Neutralized classically in Leo/Aquarius, under Jupiter aspect/conjunction, or house-specific sign exemptions (BPHS / Muhurta Chintamani).',
    interpretation: 'Indicates direct drive and high relational intensity rather than doom; checking Bhanga and D9 avoids unnecessary fear.',
    howItManifests: 'Far more charts trigger raw Mangal Dosha flags than carry active relational disruption, because classical astrology checks over a dozen cancellation rules first. High Mars drive often shows an ambitious, outspoken partner who thrives best with direct, respectful communication.',
    toolHref: '/tools/mangal-dosha/',
    aiPrompt: 'Check Mangal Dosha in my chart from Lagna and Moon, verify all Bhanga cancellations, and inspect my 7th house.',
    faqs: [
      { question: 'Does Mangal Dosha automatically mean a bad marriage?', answer: 'No. When Leo/Aquarius exemptions, Jupiter’s drishti, own/exalted sign rules, or double-chart balance apply, Mangal Dosha is classically neutralized.' },
      { question: 'Does Astoraya automatically evaluate Bhanga exemptions?', answer: 'Yes—our free Mangal Dosha calculator checks Mars from Lagna and Moon alongside Jupiter aspect and sign-specific Bhanga rules cleanly.' },
    ],
  },
  {
    slug: 'kaal-sarp-yoga',
    name: 'Kaal Sarp & Kaal Amrit Axis (12 Varieties)',
    category: 'Dosha',
    planets: 'Rahu & Ketu + 7 Classical Grahas',
    rule: 'All seven classical planets fall strictly inside one 180° hemisphere between Rahu and Ketu (or Ketu to Rahu for Kaal Amrit).',
    cancellation: 'Mitigated when Jupiter or Venus holds a Kendra, the Ascendant degree stands outside the nodal arc, or Rahu sits in Taurus/Gemini.',
    interpretation: 'Marks concentrated karmic drive that rewards disciplined routines and avoids all-or-nothing extremes.',
    howItManifests: 'Modern practitioners view a Nodal hemisphere not as a curse—BPHS never even names "Kaal Sarp Dosha"—but as laser focus on the two houses holding Rahu and Ketu. Many celebrated founders, athletes, and pioneers carry full or partial Kaal Amrit alignments because their energy stays singularly concentrated.',
    toolHref: '/tools/kaal-sarp-dosha/',
    aiPrompt: 'Does my chart have full or partial Kaal Sarp / Kaal Amrit alignment, and what classical mitigations apply?',
    faqs: [
      { question: 'Is Kaal Sarp Dosha mentioned in Brihat Parashara Hora Shastra (BPHS)?', answer: 'No, the popular 12-name Kaal Sarp taxonomy is a later medieval/modern grouping; classical Jyotish judges the chart primarily by Kendra/Trikona strength and nodal dispositors.' },
      { question: 'What breaks a Kaal Sarp axis?', answer: 'Even a single classical graha (Sun through Saturn) placed outside the Rahu–Ketu arc breaks a strict Kaal Sarp alignment.' },
    ],
  },
  {
    slug: 'kemadruma-yoga',
    name: 'Kemadruma Yoga & Cancellations',
    category: 'Dosha',
    planets: 'Moon',
    rule: 'No classical planet (other than Sun, Rahu, Ketu) occupies the 2nd or 12th house from the natal Moon.',
    cancellation: 'Classically cancelled when planets occupy Kendras from Lagna or Moon, or Jupiter aspects the Moon.',
    interpretation: 'Highlights bouts of emotional self-reliance that mature into independent leadership once grounded.',
    howItManifests: 'Raw Kemadruma describes an unsupported Moon experiencing moments of existential solitude or self-built determination. Yet whenever even one planet sits in a Kendra from the Lagna or Moon—a frequent Bhanga—it flips into Kemadruma Bhanga Yoga, lending tough self-made resilience.',
    toolHref: '/tools/kaal-sarp-dosha/',
    aiPrompt: 'Check whether Kemadruma Yoga forms around my Moon and if Kendra or Jupiter cancellations neutralize it.',
    faqs: [
      { question: 'What is the most common cancellation of Kemadruma Yoga?', answer: 'Planets occupying Kendras (1, 4, 7, 10) counted from either the Lagna or the Moon classically cancel Kemadruma Dosha.' },
    ],
  },
];
