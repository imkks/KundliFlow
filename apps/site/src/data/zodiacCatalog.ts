import { computeFavourableAndGhatak, SIGN_LORDS } from '@astro/engine';
import { NAKSHATRA_GUIDES } from './jyotishCatalog.ts';

export interface ZodiacSignGuide {
  index: number;
  slug: string;
  englishName: string;
  sanskritName: string;
  symbol: string;
  element: 'Fire' | 'Earth' | 'Air' | 'Water';
  modality: 'Movable (Chara)' | 'Fixed (Sthira)' | 'Dual (Dwiswabhava)';
  ruler: string;
  rulerDashaSlug: string;
  kalapurushaHouse: number;
  siderealSunDates: string;
  tropicalDates: string;
  exaltationPlanet: string;
  debilitationPlanet: string;
  moolatrikonaNote: string;
  constituentNakshatras: Array<{ slug: string; name: string; spanInSign: string; lord: string }>;
  yogakarakaOrKeyBenefics: string;
  lagnaProfile: string;
  moonSignProfile: string;
  careerAndWealth: string;
  loveAndMarriage: string;
  transit2027Outlook: string;
  luckyProfile: {
    days: string;
    planets: string;
    compatibleSigns: string;
    numbers: string;
    metal: string;
    ghatakDay: string;
    ghatakNakshatra: string;
  };
  faqs: Array<{ question: string; answer: string }>;
}

interface RawZodiacSpec {
  slug: string;
  englishName: string;
  sanskritName: string;
  symbol: string;
  element: ZodiacSignGuide['element'];
  modality: ZodiacSignGuide['modality'];
  siderealSunDates: string;
  tropicalDates: string;
  exaltationPlanet: string;
  debilitationPlanet: string;
  moolatrikonaNote: string;
  nakshatraSpans: Array<{ slug: string; spanInSign: string }>;
  yogakarakaOrKeyBenefics: string;
  lagnaProfile: string;
  moonSignProfile: string;
  careerAndWealth: string;
  loveAndMarriage: string;
  transit2027Outlook: string;
}

function cap(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

const RAW_ZODIAC_SPECS: RawZodiacSpec[] = [
  {
    slug: 'aries',
    englishName: 'Aries',
    sanskritName: 'Mesha',
    symbol: 'Ram',
    element: 'Fire',
    modality: 'Movable (Chara)',
    siderealSunDates: 'Apr 14 – May 14',
    tropicalDates: 'Mar 21 – Apr 19',
    exaltationPlanet: 'Sun (peak 10°)',
    debilitationPlanet: 'Saturn (peak 20°)',
    moolatrikonaNote: 'Mars holds Moolatrikona 0°–12° Aries',
    nakshatraSpans: [
      { slug: 'ashwini', spanInSign: '0°00′–13°20′ (Padas 1–4)' },
      { slug: 'bharani', spanInSign: '13°20′–26°40′ (Padas 1–4)' },
      { slug: 'krittika', spanInSign: '26°40′–30°00′ (Pada 1)' },
    ],
    yogakarakaOrKeyBenefics: 'Sun (5th lord) & Jupiter (9th lord) form prime Dharma/Trikona pillars; Mars governs Lagna drive',
    lagnaProfile: 'Mesha Lagna natives are natural first movers who learn fastest by launching directly into challenges. Because Leo (5th) and Sagittarius (9th) frame your fire trikona, mentorship, courageous ethics, and Sun/Jupiter placements turn raw impulsiveness into pioneering leadership.',
    moonSignProfile: 'With Chandra in Mesha, emotions surface fast and resolve cleanly—you despise passive resentment and value honest directness. Guard against rushing sensitive conversations when Mars runs heated transits.',
    careerAndWealth: 'Startups, defense, emergency medicine, engineering execution, athletics, and independent management roles where decisive speed wins. Wealth compounds dramatically when impulsive starts pair with Taurus 2nd-house saving patience.',
    loveAndMarriage: 'Venus governs Libra in your 7th house—drawing Aries toward gracious, aesthetically inclined, or diplomatic partners who soften blunt corners. Best natural rapport flows with Leo, Sagittarius, Gemini, and Aquarius once mutual ego space stays respected.',
    transit2027Outlook: 'Saturn tests the Pisces–Aries border mid-year (Jun 3 – Oct 20, 2027), giving Mesha Moon signs an early preview of Rising Sade-Sati, while exalted 4th-house Jupiter (Jan–Jun) and 5th-house Leo Jupiter (Jun+) protect home and creative launches.',
  },
  {
    slug: 'taurus',
    englishName: 'Taurus',
    sanskritName: 'Vrishabha',
    symbol: 'Bull',
    element: 'Earth',
    modality: 'Fixed (Sthira)',
    siderealSunDates: 'May 15 – Jun 14',
    tropicalDates: 'Apr 20 – May 20',
    exaltationPlanet: 'Moon (peak 3°) & Rahu (tradition)',
    debilitationPlanet: 'None (Lunar North/South nuance)',
    moolatrikonaNote: 'Moon holds Moolatrikona 3°–30° Taurus after peak exaltation',
    nakshatraSpans: [
      { slug: 'krittika', spanInSign: '0°00′–10°00′ (Padas 2–4)' },
      { slug: 'rohini', spanInSign: '10°00′–23°20′ (Padas 1–4)' },
      { slug: 'mrigashira', spanInSign: '23°20′–30°00′ (Padas 1–2)' },
    ],
    yogakarakaOrKeyBenefics: 'Saturn is supreme Yogakaraka (ruling both 9th Dharma & 10th Karma houses!), backed by Mercury (2nd & 5th lord)',
    lagnaProfile: 'Vrishabha Lagna builds tangible value through patience, sensory taste, and steady durability. Because Saturn uniquely rules both your 9th and 10th houses, structured effort and long-horizon integrity unlock career summits rather than overnight gambles.',
    moonSignProfile: 'Because Moon exalts in Taurus, Vrishabha Moon natives radiate grounded calm, loyal memory, appreciation for good food and harmony, and emotional steadiness that friends lean on during crises.',
    careerAndWealth: 'Banking, treasury, architecture, luxury design, hospitality, vocal arts, technology operations, and real-estate stewardship. Fixed earth endurance makes Taurus steady wealth accumulators across Saturn and Mercury Dashas.',
    loveAndMarriage: 'Mars rules Scorpio in your 7th house, attracting passionate, fiercely loyal partners who challenge Taurus out of comfort ruts. Deep companionship thrives with Virgo, Capricorn, Cancer, and Pisces when stubbornness softens into dialogue.',
    transit2027Outlook: 'Saturn steadies 11th-house gains for Vrishabha Moons while Jupiter blesses 3rd-house communications (Jan–Jun) and 4th-house property & domestic happiness (Jun 26 onward).',
  },
  {
    slug: 'gemini',
    englishName: 'Gemini',
    sanskritName: 'Mithuna',
    symbol: 'Twins',
    element: 'Air',
    modality: 'Dual (Dwiswabhava)',
    siderealSunDates: 'Jun 15 – Jul 16',
    tropicalDates: 'May 21 – Jun 20',
    exaltationPlanet: 'Rahu (strong Air dignity)',
    debilitationPlanet: 'None classically',
    moolatrikonaNote: 'Mercury governs Mithuna cleanly as articulate intellectual Air sign',
    nakshatraSpans: [
      { slug: 'mrigashira', spanInSign: '0°00′–6°40′ (Padas 3–4)' },
      { slug: 'ardra', spanInSign: '6°40′–20°00′ (Padas 1–4)' },
      { slug: 'punarvasu', spanInSign: '20°00′–30°00′ (Padas 1–3)' },
    ],
    yogakarakaOrKeyBenefics: 'Venus (5th & 12th lord) & Mercury (1st & 4th lord) form prime intellectual-creative allies; Saturn holds key 9th Dharma lordship',
    lagnaProfile: 'Mithuna Lagna processes life through curiosity, dialogue, pattern connection, and agile humor. With Libra (5th) and Aquarius (9th) anchoring your air trines, diplomacy, data fluency, and cross-disciplinary networks fuel growth.',
    moonSignProfile: 'Chandra in Gemini creates an alert, witty mind that heals stress by talking things out, researching options, or switching perspective. Consistency in sleep and single-tasked quiet blocks keep nervous energy grounded.',
    careerAndWealth: 'Software systems, journalism, product strategy, linguistics, quantitative trading, digital media, law, and consulting. Income scales when scattered side-projects consolidate into signature craft.',
    loveAndMarriage: 'Jupiter rules Sagittarius in your 7th house—drawing Gemini toward philosophical, sincere, or worldly partners. High rapport flows with Libra, Aquarius, Aries, and Leo when emotional presence matches clever banter.',
    transit2027Outlook: 'Rahu in Capricorn (8th) encourages clean financial documentation and shared-asset clarity, while Jupiter supports 2nd-house family wealth (Jan–Jun) and 3rd-house communications from June 26.',
  },
  {
    slug: 'cancer',
    englishName: 'Cancer',
    sanskritName: 'Karka',
    symbol: 'Crab',
    element: 'Water',
    modality: 'Movable (Chara)',
    siderealSunDates: 'Jul 17 – Aug 16',
    tropicalDates: 'Jun 21 – Jul 22',
    exaltationPlanet: 'Jupiter (peak 5°)',
    debilitationPlanet: 'Mars (peak 28° — Neecha Bhanga critical)',
    moolatrikonaNote: 'Moon’s Swakshetra emotional sanctuary; Mars in 4th/Cancer requires gentle grounding',
    nakshatraSpans: [
      { slug: 'punarvasu', spanInSign: '0°00′–3°20′ (Pada 4)' },
      { slug: 'pushya', spanInSign: '3°20′–16°40′ (Padas 1–4)' },
      { slug: 'ashlesha', spanInSign: '16°40′–30°00′ (Padas 1–4)' },
    ],
    yogakarakaOrKeyBenefics: 'Mars is premier Yogakaraka (5th & 10th lord!), paired with Jupiter (9th lord) & Moon (Lagna)',
    lagnaProfile: 'Karka Lagna pairs deep emotional antennae with surprising executive tenacity—remember Movable Water drives through intuitive leadership rather than noise. Because Mars rules both your 5th and 10th houses, focused courage lifts Cancer into protective builders and leaders.',
    moonSignProfile: 'In its own zodiac home, Karka Moon reads emotional rooms instantly, cherishes family roots and memories, and offers tireless loyalty once trust feels safe.',
    careerAndWealth: 'Healthcare, psychology, real estate, public leadership, hospitality, fiduciary finance, ocean/fluid engineering, and architecture. Avoid carrying colleagues’ unspoken stress as personal debt.',
    loveAndMarriage: 'Saturn rules Capricorn in your 7th house—indicating partners who value mature dependability, clear boundaries, and steady devotion over fleeting drama. Natural flow emerges with Scorpio, Pisces, Taurus, and Virgo.',
    transit2027Outlook: 'Exalted Jupiter visits Cancer directly (Jan 25 – Jun 26, 2027) alongside Ketu—bringing deep clarity, ethical grace, and domestic renewal before Jupiter moves to 2nd-house Leo wealth.',
  },
  {
    slug: 'leo',
    englishName: 'Leo',
    sanskritName: 'Simha',
    symbol: 'Lion',
    element: 'Fire',
    modality: 'Fixed (Sthira)',
    siderealSunDates: 'Aug 17 – Sep 16',
    tropicalDates: 'Jul 23 – Aug 22',
    exaltationPlanet: 'None classically (Sun shines Swakshetra)',
    debilitationPlanet: 'None classically',
    moolatrikonaNote: 'Sun holds Moolatrikona across 0°–20° Leo',
    nakshatraSpans: [
      { slug: 'magha', spanInSign: '0°00′–13°20′ (Padas 1–4)' },
      { slug: 'purva-phalguni', spanInSign: '13°20′–26°40′ (Padas 1–4)' },
      { slug: 'uttara-phalguni', spanInSign: '26°40′–30°00′ (Pada 1)' },
    ],
    yogakarakaOrKeyBenefics: 'Mars is prime Yogakaraka (4th Kendra & 9th Trikona lord!), strongly backed by Sun (Lagna) & Jupiter (5th)',
    lagnaProfile: 'Simha Lagna thrives on purposeful dignity, warm creative command, and keeping promises behind closed doors as proudly as in public. Notice Mars owns both home (4th) and fortune (9th), making principled action Leo’s fastest ascent key.',
    moonSignProfile: 'Chandra in Simha expresses big-hearted generosity, creative drama, natural pride, and fierce protectiveness toward loved ones—at its best when confidence leaves ego defensiveness behind.',
    careerAndWealth: 'Executive administration, creative direction, politics, medicine, education, entrepreneurship, entertainment, and heritage institutions.',
    loveAndMarriage: 'Saturn rules Aquarius in your 7th house, seeking equality, honest loyalty, and intellectual respect in partnerships rather than worship. Strong natural affinity spans Aries, Sagittarius, Libra, and Gemini.',
    transit2027Outlook: 'Relief lifts Ashtama Shani (8th-house Saturn) pressure mid-year while **Jupiter enters Simha directly (Jun 26 – Nov 26)**—lighting up confidence, leadership launches, and recognition.',
  },
  {
    slug: 'virgo',
    englishName: 'Virgo',
    sanskritName: 'Kanya',
    symbol: 'Maiden',
    element: 'Earth',
    modality: 'Dual (Dwiswabhava)',
    siderealSunDates: 'Sep 17 – Oct 16',
    tropicalDates: 'Aug 23 – Sep 22',
    exaltationPlanet: 'Mercury (peak 15° — both Exaltation & Moolatrikona sign)',
    debilitationPlanet: 'Venus (peak 27°)',
    moolatrikonaNote: 'Mercury rules 0°–15° Exaltation, 16°–20° Moolatrikona, 21°–30° Own Sign in Virgo',
    nakshatraSpans: [
      { slug: 'uttara-phalguni', spanInSign: '0°00′–10°00′ (Padas 2–4)' },
      { slug: 'hasta', spanInSign: '10°00′–23°20′ (Padas 1–4)' },
      { slug: 'chitra', spanInSign: '23°20′–30°00′ (Padas 1–2)' },
    ],
    yogakarakaOrKeyBenefics: 'Venus (2nd & 9th lord) & Mercury (1st & 10th Bhadra Lagna/Karma lord) form prized wealth & intellect pillars',
    lagnaProfile: 'Kanya Lagna blends surgical observation, ethical craftsmanship, practical service, and sharp wit. With Mercury reigning over both 1st self and 10th career, specialized competence earns steady respect over hype.',
    moonSignProfile: 'Chandra in Virgo analyzes emotional data continuously, notices unspoken details everyone misses, and shows deep affection through practical helpfulness—remembering not to self-criticize excessively.',
    careerAndWealth: 'Data engineering, surgery, auditing, taxation, writing, clinical analytics, design systems, diplomacy, and precision trades.',
    loveAndMarriage: 'Jupiter governs Pisces in your 7th house, seeking warm-hearted, compassionate, broad-minded partners who counterbalance Virgo’s inner perfectionist. Harmonious ties grow with Taurus, Capricorn, Cancer, and Scorpio.',
    transit2027Outlook: 'Exalted 11th-house Jupiter (Jan–Jun) boosts gains and alliances before Jupiter enters **Virgo directly on Nov 26, 2027** for a strong new multi-year personal expansion cycle.',
  },
  {
    slug: 'libra',
    englishName: 'Libra',
    sanskritName: 'Tula',
    symbol: 'Balance Scales',
    element: 'Air',
    modality: 'Movable (Chara)',
    siderealSunDates: 'Oct 17 – Nov 15',
    tropicalDates: 'Sep 23 – Oct 22',
    exaltationPlanet: 'Saturn (peak 20°)',
    debilitationPlanet: 'Sun (peak 10°)',
    moolatrikonaNote: 'Venus holds Moolatrikona across 0°–15° Libra',
    nakshatraSpans: [
      { slug: 'chitra', spanInSign: '0°00′–6°40′ (Padas 3–4)' },
      { slug: 'swati', spanInSign: '6°40′–20°00′ (Padas 1–4)' },
      { slug: 'vishakha', spanInSign: '20°00′–30°00′ (Padas 1–3)' },
    ],
    yogakarakaOrKeyBenefics: 'Saturn is supreme Yogakaraka (ruling 4th Kendra & 5th Trikona + exalted here!), alongside Mercury (9th) & Venus (Lagna)',
    lagnaProfile: 'Tula Lagna seeks proportion, fair negotiation, aesthetic culture, and partnership harmony—yet Movable Air keeps Libra quietly entrepreneurial behind charming manners. Saturn’s supreme Yogakaraka status rewards disciplined long-term strategy.',
    moonSignProfile: 'Chandra in Libra feels unsettled amid unresolved hostility and flourishes in gracious spaces, thoughtful conversation, music, and mutual fairness.',
    careerAndWealth: 'Law, diplomacy, architecture, UX design, wealth advisory, international trade, mediation, luxury brands, and strategic partnerships.',
    loveAndMarriage: 'Mars governs Aries in your 7th house, magnetizing candid, energetic partners who spark decisive action when Libra weighs options endlessly. Best resonance pairs with Gemini, Aquarius, Leo, and Sagittarius.',
    transit2027Outlook: 'A standout year professionally: exalted 10th-house Jupiter (Jan 25 – Jun 26) followed by 11th-house Leo Jupiter (Jun 26 – Nov 26) lifts career visibility and income.',
  },
  {
    slug: 'scorpio',
    englishName: 'Scorpio',
    sanskritName: 'Vrishchika',
    symbol: 'Scorpion',
    element: 'Water',
    modality: 'Fixed (Sthira)',
    siderealSunDates: 'Nov 16 – Dec 15',
    tropicalDates: 'Oct 23 – Nov 21',
    exaltationPlanet: 'Ketu (research/insight tradition)',
    debilitationPlanet: 'Moon (peak 3° — intense sensitivity)',
    moolatrikonaNote: 'Co-ruled classically by Mars & Ketu; deeply strategic Fixed Water sign',
    nakshatraSpans: [
      { slug: 'vishakha', spanInSign: '0°00′–3°20′ (Pada 4)' },
      { slug: 'anuradha', spanInSign: '3°20′–16°40′ (Padas 1–4)' },
      { slug: 'jyeshtha', spanInSign: '16°40′–30°00′ (Padas 1–4)' },
    ],
    yogakarakaOrKeyBenefics: 'Jupiter (2nd & 5th lord), Moon (9th Fortune lord), and Sun (10th Career lord) form prime Raja pillars with Mars',
    lagnaProfile: 'Vrishchika Lagna combines calm composure on the surface with fearless depth underneath—spotting hidden motives, financial leaks, and root bugs faster than anyone. Sun (10th) and Moon (9th) tie your karma directly to ethical leadership.',
    moonSignProfile: 'Because classical texts mark Scorpio as Moon’s debilitation point, Vrishchika Moons experience intense emotional loyalty and intuitive depth; turning suspicious guarding into open vulnerability brings remarkable inner strength.',
    careerAndWealth: 'Surgery, cybersecurity, investigative research, insurance/private equity, psychology, crisis operations, and authentic Vedic Jyotish.',
    loveAndMarriage: 'Venus governs Taurus in your 7th house, seeking warm, tactile stability and unshakeable faithfulness at home. Deep natural bonds form with Cancer, Pisces, Virgo, and Capricorn.',
    transit2027Outlook: 'Exalted 9th-house Jupiter (Jan 25 – Jun 26) supports study, mentors, and dharma fortune before 10th-house Leo Jupiter lifts career stature all summer and autumn.',
  },
  {
    slug: 'sagittarius',
    englishName: 'Sagittarius',
    sanskritName: 'Dhanu',
    symbol: 'Bow & Arrow (Centaur Archer)',
    element: 'Fire',
    modality: 'Dual (Dwiswabhava)',
    siderealSunDates: 'Dec 16 – Jan 13',
    tropicalDates: 'Nov 22 – Dec 21',
    exaltationPlanet: 'Ketu (dharmic intuition tradition)',
    debilitationPlanet: 'None classically',
    moolatrikonaNote: 'Jupiter holds Moolatrikona 0°–10° Sagittarius',
    nakshatraSpans: [
      { slug: 'mula', spanInSign: '0°00′–13°20′ (Padas 1–4)' },
      { slug: 'purva-ashadha', spanInSign: '13°20′–26°40′ (Padas 1–4)' },
      { slug: 'uttara-ashadha', spanInSign: '26°40′–30°00′ (Pada 1)' },
    ],
    yogakarakaOrKeyBenefics: 'Sun (9th Fortune lord) + Mars (5th Trikona & 12th) + Jupiter (1st/4th Hamsa Lagna) power auspicious Dharma-Karma Yogas',
    lagnaProfile: 'Dhanu Lagna aims an arrow at meaningful horizons—higher education, moral truth, travel, teaching, and optimistic independence. Sun ruling your 9th house makes ethical integrity and continuous learning your true magnet for luck.',
    moonSignProfile: 'Chandra in Sagittarius refuses petty cynicism—needing open sky, philosophical meaning, and humor to bounce back quickly after setbacks.',
    careerAndWealth: 'Academia, publishing, law/judiciary, international consulting, philosophy, venture leadership, aviation, and educational institutions.',
    loveAndMarriage: 'Mercury rules Gemini in your 7th house, craving a communicative, sharp-witted partner who enjoys lifelong intellectual play alongside honesty. Strong alignment spans Aries, Leo, Aquarius, and Libra.',
    transit2027Outlook: 'Saturn tests 4th-house domestic structure before easing mid-year (Jun–Oct), while Jupiter moves out of 8th Cancer (Jan–Jun) into **9th-house Leo dharma grace starting June 26**.',
  },
  {
    slug: 'capricorn',
    englishName: 'Capricorn',
    sanskritName: 'Makara',
    symbol: 'Sea-Goat (Crocodile)',
    element: 'Earth',
    modality: 'Movable (Chara)',
    siderealSunDates: 'Jan 14 – Feb 12',
    tropicalDates: 'Dec 22 – Jan 19',
    exaltationPlanet: 'Mars (peak 28°)',
    debilitationPlanet: 'Jupiter (peak 5° — check Neecha Bhanga)',
    moolatrikonaNote: 'Earth Kendra governed by Shani; Movable ambition disguised as patient structure',
    nakshatraSpans: [
      { slug: 'uttara-ashadha', spanInSign: '0°00′–10°00′ (Padas 2–4)' },
      { slug: 'shravana', spanInSign: '10°00′–23°20′ (Padas 1–4)' },
      { slug: 'dhanishta', spanInSign: '23°20′–30°00′ (Padas 1–2)' },
    ],
    yogakarakaOrKeyBenefics: 'Venus is supreme Yogakaraka (5th Trikona & 10th Karma lord!), backed by Mercury (9th Fortune) & Saturn (Lagna)',
    lagnaProfile: 'Makara Lagna is the master architect of slow compounding growth—never intimidated by steep mountains or multi-year timelines. Venus ruling both your 5th and 10th houses blends gracious design and diplomacy into Capricorn’s work ethic.',
    moonSignProfile: 'Chandra in Capricorn handles crisis calmly while bearing quiet responsibilities early in life; remember to let supportive loved ones share the load instead of carrying everything silently.',
    careerAndWealth: 'Executive leadership, institutional finance, infrastructure engineering, governance, manufacturing scale, and enterprise advisory.',
    loveAndMarriage: 'Moon rules Cancer in your 7th house—drawing Capricorn toward warm, emotionally intuitive partners who bring tenderness into ambitious daily routines. Lasting support forms with Taurus, Virgo, Scorpio, and Pisces.',
    transit2027Outlook: 'Rahu spends all of 2027 directly in Capricorn (1st) opposite Ketu in Cancer (7th)—urging authentic personal reinvention while exalted 7th-house Jupiter (Jan–Jun) protects partnerships.',
  },
  {
    slug: 'aquarius',
    englishName: 'Aquarius',
    sanskritName: 'Kumbha',
    symbol: 'Water-Bearer (Pot)',
    element: 'Air',
    modality: 'Fixed (Sthira)',
    siderealSunDates: 'Feb 13 – Mar 13',
    tropicalDates: 'Jan 20 – Feb 18',
    exaltationPlanet: 'None classically (Rahu co-rules strongly)',
    debilitationPlanet: 'None classically',
    moolatrikonaNote: 'Saturn holds Moolatrikona across 0°–20° Aquarius; co-lorded by Rahu',
    nakshatraSpans: [
      { slug: 'dhanishta', spanInSign: '0°00′–6°40′ (Padas 3–4)' },
      { slug: 'shatabhisha', spanInSign: '6°40′–20°00′ (Padas 1–4)' },
      { slug: 'purva-bhadrapada', spanInSign: '20°00′–30°00′ (Padas 1–3)' },
    ],
    yogakarakaOrKeyBenefics: 'Venus is supreme Yogakaraka (4th Kendra & 9th Trikona lord!), paired with Saturn (Lagna) & Mars (10th Career)',
    lagnaProfile: 'Kumbha Lagna blends egalitarian foresight, systems architecture, and quiet humanitarian resolve. Because Venus governs your home (4th) and fortune (9th) while Saturn anchors self-discipline, ethical systems thinking produces lasting reach.',
    moonSignProfile: 'Chandra in Aquarius steps back to view life objectively—prioritizing sincere intellectual ideals, true friendship, and unhurried personal autonomy.',
    careerAndWealth: 'AI/software architecture, scientific R&D, cryptography, biotech, climate systems, non-profit foundations, and large-scale networks.',
    loveAndMarriage: 'Sun rules Leo in your 7th house, attracting proud, expressive partners who encourage Aquarius to lead visibly rather than staying detached. Strong bonds thrive with Gemini, Libra, Aries, and Sagittarius.',
    transit2027Outlook: 'The closing Setting chapter of Sade-Sati eases noticeably mid-year (Jun 3 – Oct 20) as Saturn visits Aries, while **7th-house Leo Jupiter (Jun 26+)** blesses marriage & partnerships.',
  },
  {
    slug: 'pisces',
    englishName: 'Pisces',
    sanskritName: 'Meena',
    symbol: 'Pair of Fish',
    element: 'Water',
    modality: 'Dual (Dwiswabhava)',
    siderealSunDates: 'Mar 14 – Apr 13',
    tropicalDates: 'Feb 19 – Mar 20',
    exaltationPlanet: 'Venus (peak 27°)',
    debilitationPlanet: 'Mercury (peak 15° — intuitive poetic logic over dry pedantry)',
    moolatrikonaNote: 'Final Moksha water sign ruled by Brihaspati (Jupiter)',
    nakshatraSpans: [
      { slug: 'purva-bhadrapada', spanInSign: '0°00′–3°20′ (Pada 4)' },
      { slug: 'uttara-bhadrapada', spanInSign: '3°20′–16°40′ (Padas 1–4)' },
      { slug: 'revati', spanInSign: '16°40′–30°00′ (Padas 1–4)' },
    ],
    yogakarakaOrKeyBenefics: 'Moon (5th Intelligence lord) & Mars (2nd & 9th Fortune lord!) shine alongside Lagna/10th ruler Jupiter',
    lagnaProfile: 'Meena Lagna weaves poetic empathy, philosophical synthesis, and gentle adaptability with quiet 10th-house wisdom (Jupiter rules both 1st self and 10th career!). Mars ruling your 9th house provides unexpected courage when needed.',
    moonSignProfile: 'Chandra in Pisces feels cosmic currents vividly—gifted in music, counsel, therapy, and creative empathy once healthy personal boundaries protect quiet recovery time.',
    careerAndWealth: 'Counseling, medicine, international diplomacy, film/music arts, publishing, research institutes, maritime logistics, and humanitarian work.',
    loveAndMarriage: 'Mercury rules Virgo in your 7th house—drawing Pisces toward observant, grounded, detail-smart partners who anchor creative visions into daily reality. Deep harmony grows with Cancer, Scorpio, Taurus, and Capricorn.',
    transit2027Outlook: 'Peak Sade-Sati (Saturn in Pisces, stepping briefly out Jun–Oct) comes cushioned by **exalted 5th-house Cancer Jupiter (Jan–Jun)** and **11th-house Rahu gains** all year.',
  },
];

export const ZODIAC_SIGN_GUIDES: ZodiacSignGuide[] = RAW_ZODIAC_SPECS.map((spec, idx) => {
  const rulerId = SIGN_LORDS[idx]!;
  const fg = computeFavourableAndGhatak(idx);
  const constituentNakshatras = spec.nakshatraSpans.map((ns) => {
    const nak = NAKSHATRA_GUIDES.find((n) => n.slug === ns.slug)!;
    return {
      slug: nak.slug,
      name: nak.name,
      spanInSign: ns.spanInSign,
      lord: nak.lord,
    };
  });

  return {
    index: idx,
    slug: spec.slug,
    englishName: spec.englishName,
    sanskritName: spec.sanskritName,
    symbol: spec.symbol,
    element: spec.element,
    modality: spec.modality,
    ruler: cap(rulerId),
    rulerDashaSlug: `${rulerId}-mahadasha`,
    kalapurushaHouse: idx + 1,
    siderealSunDates: spec.siderealSunDates,
    tropicalDates: spec.tropicalDates,
    exaltationPlanet: spec.exaltationPlanet,
    debilitationPlanet: spec.debilitationPlanet,
    moolatrikonaNote: spec.moolatrikonaNote,
    constituentNakshatras,
    yogakarakaOrKeyBenefics: spec.yogakarakaOrKeyBenefics,
    lagnaProfile: spec.lagnaProfile,
    moonSignProfile: spec.moonSignProfile,
    careerAndWealth: spec.careerAndWealth,
    loveAndMarriage: spec.loveAndMarriage,
    transit2027Outlook: spec.transit2027Outlook,
    luckyProfile: {
      days: fg.favourable.luckyDays.join(', '),
      planets: fg.favourable.goodPlanets.join(', '),
      compatibleSigns: fg.favourable.friendlySigns.join(', '),
      numbers: fg.favourable.goodNumbers.join(', '),
      metal: fg.favourable.luckyMetal,
      ghatakDay: fg.ghatak.badDay,
      ghatakNakshatra: fg.ghatak.badNakshatra,
    },
    faqs: [
      {
        question: `Why does Vedic ${spec.englishName} (${spec.sanskritName} Rashi) start later than Western ${spec.englishName}?`,
        answer: `Vedic Jyotish uses the sidereal Lahiri Chitra Paksha zodiac aligned to fixed constellations (~24° offset from Western tropical seasons). The Sun enters ${spec.sanskritName} around ${spec.siderealSunDates} rather than ${spec.tropicalDates}—though your real Vedic identity emphasizes Moon Rashi and Lagna above Sun dates alone.`,
      },
      {
        question: `Which Nakshatras make up ${spec.englishName} (${spec.sanskritName}) in Vedic astrology?`,
        answer: `${spec.englishName} spans 30° across three lunar mansions: ${constituentNakshatras.map((n) => `${n.name} (${n.spanInSign})`).join(', ')}.`,
      },
      {
        question: `Which planet is the best functional benefic for ${spec.englishName} Rising (Lagna)?`,
        answer: `${spec.yogakarakaOrKeyBenefics}. Check your individual house placements and D9 Navamsha dignity via Astoraya’s free Janam Kundli calculator.`,
      },
      {
        question: `What does 2027 hold for ${spec.englishName} Moon Sign (${spec.sanskritName} Rashi)?`,
        answer: spec.transit2027Outlook,
      },
    ],
  };
});
