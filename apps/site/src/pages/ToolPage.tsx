import React from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { buildAppHref } from '../config.ts';

export interface ToolPageSpec {
  slug: string;
  category: 'Core Charts' | 'Muhurta & Daily Timings' | 'Doshas & Yogas' | 'Advanced Calculators';
  toolKey:
    | 'free-kundli'
    | 'kundli-milan'
    | 'panchang'
    | 'rahu-kaal'
    | 'choghadiya'
    | 'mangal-dosha'
    | 'kaal-sarp-dosha'
    | 'sade-sati'
    | 'vimshottari-dasha'
    | 'nakshatra-finder'
    | 'baby-names'
    | 'moon-sign-calculator'
    | 'navamsha-chart'
    | 'yoga-calculator'
    | 'ashtakavarga-calculator'
    | 'jaimini-karakas'
    | 'kp-astrology-calculator'
    | 'numerology-calculator';
  title: string;
  headline: string;
  description: string;
  quickAnswer: string;
  sections: Array<{ heading: string; body: string }>;
  faqs: Array<{ question: string; answer: string }>;
  aiPrompt: string;
}

export const TOOL_PAGES: ToolPageSpec[] = [
  {
    slug: 'free-kundli',
    category: 'Core Charts',
    toolKey: 'free-kundli',
    title: 'Free Kundli Online – Generate Your Janam Kundli | Astoraya',
    headline: 'Free Kundli Online — Janam Kundli & D9 Navamsha Calculator',
    description: 'Generate your Free Kundli Online (Janam Kundli / जन्म कुंडली) by date of birth, time & city using Swiss Ephemeris Lahiri math. Get Lagna, Rashi, Nakshatra, Dasha & Manglik report free.',
    quickAnswer: 'Enter your birth date, time, and birth city below to compute your Free Janam Kundli Online—Lagna (Ascendant), Moon Rashi, Janma Nakshatra Pada, D1/D9 Vedic charts, and Vimshottari Mahadasha immediately with zero sign-up.',
    aiPrompt: 'Read my Janam Kundli (Lagna, Moon Rashi, Nakshatra, active Vimshottari Mahadasha/Antardasha) and highlight my strongest career, marriage, and wealth yogas.',
    sections: [
      {
        heading: 'What Makes Astoraya’s Kundli Calculation Accurate',
        body: 'All planetary longitudes run on server-side Swiss Ephemeris with Chitra Paksha (Lahiri) ayanamsha by default, alongside KP, Raman, and Yukteshwar options. House positions use whole-sign Parashari Bhavas alongside D9 Navamsha dignity checks.',
      },
      {
        heading: 'When to Step Into AI Kundli',
        body: 'Once your free chart loads, you can inspect the full Observatory tables freely or sign in with Google to launch AI Kundli—our tool-grounded Jyotish agent that reads your Shadbala, Ashtakavarga BAV/SAV, D10/D9 vargas, and Dashas before answering.',
      },
    ],
    faqs: [
      {
        question: 'Do I need to create an account to generate a Janam Kundli?',
        answer: 'No. Generating D1/D9 charts, Nakshatras, Dashas, and Yoga/Dosha audits on this page is completely free without login. Sign-in is requested only if you click AI Kundli or save charts to cloud sync.',
      },
      {
        question: 'What if I do not know my exact birth time?',
        answer: 'Select "Unknown (Moon Chart)" in Time Certainty. Astoraya switches cleanly to Moon-anchored Chandra Kundli, Nakshatra, and Vimshottari Dasha analysis.',
      },
      {
        question: 'Can I read my Janam Kundli terms in Hinglish & English without creating an account?',
        answer: 'Yes. Every Free Kundli Online chart displays classic Jyotish labels (Lagna, Rashi, Nakshatra, Mahadasha, Kuja/Manglik check, Shadbala) instantly with zero signup—sign in only when asking AI Astrologer Online.',
      },
    ],
  },
  {
    slug: 'kundli-milan',
    category: 'Core Charts',
    toolKey: 'kundli-milan',
    title: 'Free Kundli Matching Online – Marriage Compatibility',
    headline: 'Free Kundli Matching Online (36-Point Gun Milan & Vivah Match)',
    description: 'Free Kundli Matching Online (कुंडली मिलान / Gun Milan) by Date of Birth & Name. Check 36-point Ashtakoota score, Nadi Dosha Bhanga cancellations & Manglik compatibility free.',
    quickAnswer: 'Kundli Matching (Ashtakoota Gun Milan / कुंडली मिलान) evaluates marriage compatibility across 8 factors totaling 36 points, automatically testing classical Nadi Dosha Bhanga, Bhakoot cancellations, and Manglik parity.',
    aiPrompt: 'Compare D9 Navamsha, 7th house strength, Venus/Jupiter dignity, and Dashas for marriage timing alongside Gun Milan.',
    sections: [
      {
        heading: 'Why Raw 36-Point Scores Are Never Enough Alone',
        body: 'Classical practitioners examine Nadi Dosha cancellations (same Rashi different Nakshatras, different Padas, Chatur-Naadi & Pancha-Naadi exemptions), Bhakoot sign-lord friendship exceptions, and balanced Kuja Dosha alongside 7th-lord and D9 Navamsha support.',
      },
    ],
    faqs: [
      {
        question: 'Does a score below 18 mean marriage is impossible?',
        answer: 'No. Gun Milan inspects Moon-to-Moon emotional alignment. Classical Jyotish always checks Bhakoot/Nadi cancellations, D9 Navamsha, and 7th-house strength before reaching conclusions.',
      },
      {
        question: 'Does this calculator check Nadi Dosha cancellation rules?',
        answer: 'Yes. Astoraya evaluates same-Rashi different-Nakshatra, different-Pada, Chatur-Naadi, and Pancha-Naadi exemptions automatically.',
      },
    ],
  },
  {
    slug: 'panchang',
    category: 'Muhurta & Daily Timings',
    toolKey: 'panchang',
    title: 'Today Panchang, Rahu Kaal & Abhijit Muhurta by City | Astoraya',
    headline: 'Daily Panchang, Rahu Kaal & Hora Windows',
    description: 'Check today’s Hindu Panchang with sunrise Tithi, Nakshatra, Yoga, Karana, Rahu Kaal, Yamaganda, Gulika, Abhijit Muhurta, and planetary Horas for 115+ cities worldwide.',
    quickAnswer: 'Select your city and date to view sunrise-anchored Tithi, Moon Nakshatra & Pada, Yoga, Karana, auspicious Abhijit Muhurta, Rahu Kaal caution window, Panchaka Rahita, and all 12 daytime planetary Horas.',
    aiPrompt: 'How does today’s Moon Nakshatra (Tara Bala) and Chandra Bala interact with my birth chart?',
    sections: [
      {
        heading: 'Sunrise-Anchored Astronomical Timings',
        body: 'Inauspicious segments (Rahu Kaal, Yamaganda, Gulika) divide your location’s exact sunrise-to-sunset interval into eight equal parts, while Abhijit Muhurta spans the central eighth of fifteen daytime muhurtas.',
      },
    ],
    faqs: [
      {
        question: 'Why does Rahu Kaal vary between cities?',
        answer: 'Rahu Kaal is calculated as one-eighth of the exact local daylight length between your city’s sunrise and sunset, so shifting latitude or longitude shifts the start and end minutes.',
      },
    ],
  },
  {
    slug: 'mangal-dosha',
    category: 'Doshas & Yogas',
    toolKey: 'mangal-dosha',
    title: 'Mangal Dosha (Kuja Dosha) & Cancellation Calculator | Astoraya',
    headline: 'Mangal Dosha & Classical Bhanga Checker',
    description: 'Check whether you have Mangal Dosha from Lagna or Moon and automatically audit BPHS & Muhurta Chintamani cancellation (Bhanga) exceptions without fearmongering.',
    quickAnswer: 'Mangal Dosha occurs when Mars sits in houses 1, 2, 4, 7, 8, or 12 from Lagna or Moon, yet classical texts frequently cancel it via Jupiter’s aspect, Mars in Leo/Aquarius, or house-specific sign exemptions.',
    aiPrompt: 'Inspect Mars in my Lagna and D9 charts, all Kuja Dosha Bhanga checks, and relationship dynamics.',
    sections: [
      {
        heading: 'Classical Cancellations (Bhanga) We Audit Automatically',
        body: 'Astoraya checks Jupiter’s 1st/5th/7th/9th drishti on Mars, Mars occupying Leo or Aquarius, and classical BPHS/Muhurta Chintamani house-sign rules (such as Mars in Gemini/Virgo H2, Aries/Scorpio H4, Cancer/Capricorn H7, Sagittarius/Pisces H8, or Taurus/Libra H12).',
      },
    ],
    faqs: [
      {
        question: 'If my Kuja Dosha is marked "Neutralized by Bhanga", should I worry?',
        answer: 'No. When classical cancellation rules apply, Mars expresses as energetic drive and protective independence rather than marital disruption.',
      },
    ],
  },
  {
    slug: 'sade-sati',
    category: 'Doshas & Yogas',
    toolKey: 'sade-sati',
    title: 'Shani Sade-Sati & Saturn Transit Calculator | Astoraya',
    headline: 'Shani Sade-Sati & Gochar Transit Checker',
    description: 'Check if Saturn is currently transiting the 12th, 1st, or 2nd house from your natal Moon (Rising, Peak, or Setting Sade Sati) alongside Ashtakavarga bindu support.',
    quickAnswer: 'Shani Sade-Sati covers Saturn’s roughly 7.5-year transit across the 12th (Rising), 1st (Peak), and 2nd (Setting) houses from your natal Moon sign—with practical impact heavily buffered by Natal Ashtakavarga BAV bindus and active Mahadasha.',
    aiPrompt: 'Analyze how Saturn’s current house transit from my Moon and Ashtakavarga bindus interact with my running Dasha.',
    sections: [
      {
        heading: 'Why Ashtakavarga Bindus Change Sade-Sati Outcomes',
        body: 'A Saturn transit across a sign carrying 4 to 8 Bhinna Ashtakavarga bindus often delivers disciplined career consolidation and structural rewards, whereas lean bindus (0–3) ask for steadier pacing and patience.',
      },
    ],
    faqs: [
      {
        question: 'Is Sade-Sati always difficult?',
        answer: 'No. When Saturn is a functional benefic (such as for Taurus or Libra Lagna), holds high Ashtakavarga bindus, or coincides with supportive Mahadashas, Sade-Sati frequently marks major career maturity and lasting achievements.',
      },
    ],
  },
  {
    slug: 'vimshottari-dasha',
    category: 'Core Charts',
    toolKey: 'vimshottari-dasha',
    title: 'Free Vimshottari Dasha Calculator (Mahadasha, Antardasha & Pratyantar) | Astoraya',
    headline: 'Vimshottari Dasha Calculator (3-Level Timeline)',
    description: 'Calculate your exact 120-year Vimshottari Mahadasha, Antardasha, and Pratyantardasha timeline from your birth Moon Nakshatra degree with zero login.',
    quickAnswer: 'Vimshottari Dasha divides a 120-year cycle across 9 planetary periods starting from the exact degree of your natal Moon in its Janma Nakshatra. Enter your birth details above to see your active Mahadasha, Antardasha, and Pratyantar dates immediately.',
    aiPrompt: 'Analyze my active Mahadasha and Antardasha lords, their Lagna functional nature, Shadbala, D9 Navamsha dignity, and Double Transit activation.',
    sections: [
      {
        heading: 'How Astrologers Judge Any Mahadasha–Antardasha Pair',
        body: 'Raw stereotypes (“Jupiter is good, Saturn is harsh”) fail quickly in real Jyotish. An accurate reading always inspects functional Lagna lordship (such as Yogakaraka vs. Dusthana), the angular distance between the Mahadasha and Antardasha lords (6/8 and 2/12 friction vs. 5/9/4/10 mutual support), and D9 Navamsha confirmation.',
      },
      {
        heading: 'Dasha Timing + Double Transit Cross-Check',
        body: 'Once your timeline calculates, explore all 81 classical Mahadasha–Antardasha pair guides on Astoraya or inspect which house both Saturn and Jupiter simultaneously aspect in the AI Observatory.',
      },
    ],
    faqs: [
      {
        question: 'Do minor changes in birth time alter my Vimshottari Dasha dates?',
        answer: 'A 10-minute shift barely moves the Moon (~5 arcminutes), shifting Mahadasha transition dates by only a few days or weeks—except near the very end of a Nakshatra, where accurate birth time ensures the right starting lord.',
      },
      {
        question: 'Does Astoraya compute Pratyantardasha dates too?',
        answer: 'Yes. Selecting any Mahadasha and clicking an Antardasha row expands all 9 sub-sub Pratyantardasha windows immediately.',
      },
    ],
  },
  {
    slug: 'nakshatra-finder',
    category: 'Core Charts',
    toolKey: 'nakshatra-finder',
    title: 'Free Janma Nakshatra, Pada & Moon Rashi Finder | Astoraya',
    headline: 'Janma Nakshatra, Pada & Moon Sign (Rashi) Calculator',
    description: 'Find your exact Janma Nakshatra, Pada quarter (1–4), Moon Rashi, Lagna, and Avakahada Chakra classifications (Gana, Nadi, Yoni) from exact Swiss Ephemeris longitudes.',
    quickAnswer: 'Your Janma Nakshatra is the 13°20′ lunar mansion occupied by your sidereal Moon at birth. Enter birth date, time, and city above to reveal your exact Nakshatra, Pada 1–4, Navamsha sign, and Avakahada traits without login.',
    aiPrompt: 'Interpret my Janma Nakshatra and Pada placement alongside its ruling planet and my Moon house in my chart.',
    sections: [
      {
        heading: 'Why Accurate Birth Time Matters for Nakshatra Padas',
        body: 'While the Moon stays in a full Nakshatra for roughly 24 hours, each of its 4 Padas spans just 3°20′ (~6 hours). Entering your city and birth time locks in the exact Pada, Navamsha D9 sign, and naming syllable.',
      },
    ],
    faqs: [
      {
        question: 'What is the difference between Moon Rashi and Janma Nakshatra?',
        answer: 'Moon Rashi is the 30° zodiac sign housing your Moon (used for Gochar transits and Rashifal), while Janma Nakshatra is the finer 13°20′ star constellation inside that sign governing your starting Vimshottari Dasha and Ashtakoota matching.',
      },
    ],
  },
  {
    slug: 'baby-names',
    category: 'Core Charts',
    toolKey: 'baby-names',
    title: 'Baby Name Calculator by Birth Nakshatra & Pada (108 Aksharas) | Astoraya',
    headline: 'Baby Name by Nakshatra & Pada Calculator (108 Syllables)',
    description: 'Find your newborn baby’s exact Vedic Janma Nakshatra, Pada (1–4), and auspicious starting naming syllables (Akshara) with our live filterable 108-syllable reference.',
    quickAnswer: 'Calculate your baby’s exact Moon Nakshatra and Pada above to spotlight the traditional starting letter (Akshara) anchored by their Navamsha quarter, or search all 108 traditional Vedic naming syllables below.',
    aiPrompt: 'Give an auspicious overview of our newborn baby’s Janma Nakshatra, Pada temperament, and starting Mahadasha balance.',
    sections: [
      {
        heading: 'How Classical Vedic Baby Naming Syllables Work',
        body: 'In Jyotish tradition, each of the 27 Nakshatras divides into four 3°20′ quarters (Padas) totaling 108 sounds across the Sanskrit varnamala. Picking a joyful, easy-to-pronounce name honoring the active Pada Akshara harmonizes sound resonance with the birth Moon.',
      },
    ],
    faqs: [
      {
        question: 'What if the parents prefer a different starting letter legally?',
        answer: 'Many families keep their favorite legal name while giving the baby an affectionate household or ceremony name (Namakarana Rashi-naama) matching the calculated Pada syllable.',
      },
    ],
  },
  {
    slug: 'choghadiya',
    category: 'Muhurta & Daily Timings',
    toolKey: 'choghadiya',
    title: 'Today Choghadiya Muhurat (Day & Night Shubh Timings by City) | Astoraya',
    headline: 'Today’s Choghadiya Calculator (Day & Night Muhurta)',
    description: 'Check today’s Amrit, Shubh, Labh, Chal, Udveg, Rog, and Kaal Choghadiya timings computed from your city’s exact local sunrise and sunset.',
    quickAnswer: 'Choghadiya divides local daylight (Sunrise to Sunset) and nighttime (Sunset to next Sunrise) into eight equal Muhurta segments—marking Amrit, Shubh, and Labh as the premier windows for starting business, travel, or ceremonies.',
    aiPrompt: 'Check which auspicious Choghadiya or Abhijit Muhurta window today aligns best with my natal Moon Nakshatra Tara Bala.',
    sections: [
      {
        heading: 'How to Choose the Right Choghadiya Window',
        body: 'In traditional Muhurta practice, Amrit (Moon), Shubh (Jupiter), and Labh (Mercury) support auspicious commencements, commercial agreements, and study; Chal (Venus) works smoothly for routine travel; while Udveg, Rog, and Kaal are reserved for administrative cleanup or postponed.',
      },
      {
        heading: 'Why Sunrise Anchoring Beats Static Clock Charts',
        body: 'Printed tables assuming 06:00 AM sunrise can drift by 35–55 minutes across Indian and diaspora longitudes. Astoraya anchors every Choghadiya block directly to your chosen city’s astronomical sunrise and sunset.',
      },
    ],
    faqs: [
      {
        question: 'Can I start a business or journey during Labh or Amrit Choghadiya?',
        answer: 'Yes—Amrit, Shubh, and Labh are traditionally preferred for positive launches, provided the chosen block does not overlap Rahu Kaal on that weekday.',
      },
      {
        question: 'Does Choghadiya apply at night too?',
        answer: 'Yes. Astoraya displays both all 8 Daytime Choghadiyas (Sunrise to Sunset) and all 8 Nighttime Choghadiyas (Sunset to next Sunrise).',
      },
    ],
  },
  {
    slug: 'rahu-kaal',
    category: 'Muhurta & Daily Timings',
    toolKey: 'rahu-kaal',
    title: 'Rahu Kaal Today, Yamaganda & Abhijit Muhurta by City | Astoraya',
    headline: 'Today’s Rahu Kaal & Abhijit Muhurta Calculator',
    description: 'Check today’s exact local Rahu Kaal, Yamaganda, Gulika Kaal, and auspicious Abhijit Muhurta calculated from your city’s sunrise and sunset.',
    quickAnswer: 'Rahu Kaal occupies one-eighth of the exact local daylight interval between Sunrise and Sunset (varying by weekday and city longitude), while Abhijit Muhurta highlights the central midday zenith window.',
    aiPrompt: 'Tell me how today’s local weekday Hora, Rahu Kaal caution window, and my natal Moon Tara Bala interact for important meetings.',
    sections: [
      {
        heading: 'Exact Weekday Rahu Kaal Order (Sunrise to Sunset Divided by 8)',
        body: 'Standard fixed tables miss seasonal daylight contraction and westward city shifts. Computing one-eighth segments directly from local sunrise and sunset ensures Mumbai, New Delhi, Bengaluru, London, and New York each receive minute-accurate caution windows.',
      },
    ],
    faqs: [
      {
        question: 'What activities should wait until Rahu Kaal ends?',
        answer: 'Muhurta tradition advises postponing brand-new ventures, auspicious ceremonies, and contract signings during Rahu Kaal, while continuing ongoing routine work undisturbed.',
      },
      {
        question: 'Which daily window is most reliable when urgent scheduling is needed?',
        answer: 'Abhijit Muhurta (the middle ~48-minute midday span, except on Wednesdays when deeper checks apply) alongside Amrit/Shubh Choghadiya is widely honored.',
      },
    ],
  },
  {
    slug: 'kaal-sarp-dosha',
    category: 'Doshas & Yogas',
    toolKey: 'kaal-sarp-dosha',
    title: 'Free Kaal Sarp Dosha & Pitra Dosha Calculator (With Bhanga Check) | Astoraya',
    headline: 'Kaal Sarp Dosha, 12 Types & Mitigation Checker',
    description: 'Check free whether your Janam Kundli forms full or partial Kaal Sarp / Kaal Amrit Yoga, identify which of the 12 types applies, and audit automatic Bhanga cancellations.',
    quickAnswer: 'Kaal Sarp (or Kaal Amrit) occurs when all seven classical planets fall within one 180° hemisphere between Rahu and Ketu—yet Jupiter or Venus in a Kendra, Ascendant degree outside the arc, or partial spacing often creates strong mitigation (Bhanga).',
    aiPrompt: 'Audit my Rahu-Ketu axis, check if partial or full Kaal Sarp / Pitra Dosha forms, verify every classical cancellation, and interpret my Nodal Mahadasha.',
    sections: [
      {
        heading: 'Full vs. Partial (Anshik) & 12 Classical Types',
        body: 'Astoraya inspects exact arc ordering from Rahu to Ketu (Savya / Kaal Sarp) and Ketu to Rahu (Apasavya / Kaal Amrit), names the exact Rahu house archetype (from Anant in H1 to Sheshnag in H12), and audits Pitra, Guru-Chandal, Angarak, and Kemadruma simultaneously.',
      },
      {
        heading: 'Zero Fearmongering or Paid Ritual Upsells',
        body: 'Unlike sites that exaggerate nodal charts to sell expensive remedies, BPHS never lists Kaal Sarp Dosha as an incurable curse—Kendra benefics, outside Lagna degrees, and strong Rahu dignity convert intensity into extraordinary focus.',
      },
    ],
    faqs: [
      {
        question: 'What is the difference between Kaal Sarp and Kaal Amrit Yoga?',
        answer: 'When all 7 classical planets sit moving from Rahu toward Ketu, tradition calls it Kaal Sarp (material drive); when they sit moving from Ketu toward Rahu, it is termed Kaal Amrit (inward/philosophical focus).',
      },
      {
        question: 'If one planet sits outside Rahu–Ketu, is it still full Kaal Sarp?',
        answer: 'No. Even one classical graha (Sun through Saturn) positioned outside the 180° nodal arc breaks strict full Kaal Sarp into partial (Anshik) balance or complete absence.',
      },
    ],
  },
  {
    slug: 'moon-sign-calculator',
    category: 'Core Charts',
    toolKey: 'moon-sign-calculator',
    title: 'Free Moon Sign (Rashi) & Lagna Rising Sign Calculator | Astoraya',
    headline: 'Vedic Moon Sign (Chandra Rashi), Lagna & Ghatak Calculator',
    description: 'Find your true sidereal Vedic Moon Sign (Rashi), Rising Sign (Lagna), Sun Sign, and classical Favourable / Ghatak Chakra profile under Lahiri Ayanamsha.',
    quickAnswer: 'Your Vedic Moon Sign (Chandra Rashi) is the sidereal Lahiri constellation housing the Moon at birth—usually one sign earlier than Western tropical calendars—and governs Rashifal transits, Sade-Sati, and emotional temperament.',
    aiPrompt: 'Compare my Chandra Rashi (Moon Sign) and Lagna (Rising Sign), and explain how current Saturn and Jupiter transits play out across both.',
    sections: [
      {
        heading: 'Why Vedic Moon Rashi Differs From Western Sun Signs',
        body: 'Western apps use the tropical Zodiac anchored to equinox seasons and spotlight your Sun Sign. Indian Jyotish uses the Chitra Paksha (Lahiri) sidereal star background (~24° offset) and anchors daily psychology and Gochar transits primarily to your fast-moving Moon.',
      },
    ],
    faqs: [
      {
        question: 'Which sign should I follow for weekly or yearly Rashifal—Moon Sign or Ascendant?',
        answer: 'Read Rashifal from your sidereal Moon Rashi for emotional climate and Sade-Sati/Dhaiya transits, and cross-check your Lagna for concrete house-by-house events.',
      },
    ],
  },
  {
    slug: 'navamsha-chart',
    category: 'Core Charts',
    toolKey: 'navamsha-chart',
    title: 'Free D9 Navamsha & Divisional Charts Calculator (D1–D60) | Astoraya',
    headline: 'Navamsha (D9) & Divisional Charts Calculator (D1–D60)',
    description: 'Compute free D9 Navamsha, D10 Dashamsha, D7 Saptamsha, and D4 Chaturthamsha charts alongside North/South diagrams and automatic Vargottama detection.',
    quickAnswer: 'The Navamsha (D9) divides each 30° zodiac sign into nine 3°20′ harmonic parts to verify a planet’s true inner vitality, marriage dharma, and second-half life maturation—while Vargottama planets occupying the same sign in D1 and D9 gain standout resilience.',
    aiPrompt: 'Inspect my D1–D9 planetary crossovers, Vargottama dignity, 7th-lord Navamsha condition, and D10 Dashamsha career alignment.',
    sections: [
      {
        heading: 'Why Every Serious Astrologer Checks D9 & D10',
        body: 'In Parashari tradition, a planet exalted in the Rashi (D1) chart yet debilitated in D9 often disappoints during its Mahadasha, whereas a humble D1 placement elevated or Vargottama in D9 ripens steadily into enduring achievement.',
      },
    ],
    faqs: [
      {
        question: 'What does a Vargottama planet mean in D9 Navamsha?',
        answer: 'Any graha occupying the exact same zodiac sign in both D1 Rashi and D9 Navamsha gains special dignity—functioning almost as strongly as an own-sign placement during its Dasha.',
      },
    ],
  },
  {
    slug: 'yoga-calculator',
    category: 'Doshas & Yogas',
    toolKey: 'yoga-calculator',
    title: 'Free Raj Yoga, Dhana Yoga & Gaja-Kesari Yoga Calculator | Astoraya',
    headline: 'Raj Yoga, Dhana Yoga & Mahapurusha Yoga Calculator',
    description: 'Check free if your birth chart holds Raja Yoga, Dhana Yoga, Pancha Mahapurusha (Hamsa, Malavya, Ruchaka, Bhadra, Shasha), Gaja-Kesari, Vipareeta Raja, or Neecha Bhanga Yoga.',
    quickAnswer: 'Enter your birth details above to audit dozens of classical Parashari Raja, Wealth (Dhana), Mahapurusha, Lunar, Solar, and Neecha Bhanga Yogas with automatic combustion and cancellation checks.',
    aiPrompt: 'Rank my strongest Raja and Dhana Yogas by Shadbala and D9 dignity, and tell me which Dasha periods activate them.',
    sections: [
      {
        heading: 'Not Every Textbook Yoga Triggers Equally',
        body: 'Seeing Gaja-Kesari or Budha-Aditya in software is only step one. Real Jyotish measures solar combustion orb, Kendra/Trikona lordship, and running Vimshottari Mahadasha timing to separate gentle background traits from life-defining Raja Yogas.',
      },
    ],
    faqs: [
      {
        question: 'When do Raja Yogas actually give results?',
        answer: 'A natal Raja Yoga remains latent until an adult Mahadasha or Antardasha of one of the Yoga-forming planets arrives and transiting Saturn/Jupiter cross its houses.',
      },
    ],
  },
  {
    slug: 'ashtakavarga-calculator',
    category: 'Advanced Calculators',
    toolKey: 'ashtakavarga-calculator',
    title: 'Free Ashtakavarga Calculator (SAV & BAV Bindus) & Shadbala | Astoraya',
    headline: 'Ashtakavarga (SAV & BAV) & Shadbala Strength Calculator',
    description: 'Calculate exact 12-house Sarva Ashtakavarga (SAV) points, per-planet Bhinna Ashtakavarga (BAV) bindus, and 6-fold Shadbala Rupas free without sign-up.',
    quickAnswer: 'Ashtakavarga scores every house numerically out of 337 total SAV points (where 28+ bindus signify resilient houses and supportive transits), paired alongside 6-fold Shadbala Rupas revealing each planet’s quantitative stamina.',
    aiPrompt: 'Use my Sarva Ashtakavarga bindus and Shadbala ranking to forecast which life houses thrive during upcoming Saturn and Jupiter transits.',
    sections: [
      {
        heading: 'Using SAV & BAV Points for Objective Transit Forecasting',
        body: 'In BPHS and K.N. Rao practice, checking whether Saturn or Jupiter transits a sign carrying 5+ BAV bindus and 30+ SAV points prevents unnecessary panic during Sade-Sati or difficult Dashas.',
      },
    ],
    faqs: [
      {
        question: 'What is a good Sarva Ashtakavarga (SAV) score for a house?',
        answer: 'Across the 337-point baseline, the average per house is ~28. Houses holding 29 to 38 SAV bindus comfortably support events and buffer transits, whereas <25 requires disciplined pacing.',
      },
    ],
  },
  {
    slug: 'jaimini-karakas',
    category: 'Advanced Calculators',
    toolKey: 'jaimini-karakas',
    title: 'Free Atmakaraka, Darakaraka, Arudha Lagna & Chara Dasha Calculator | Astoraya',
    headline: 'Jaimini Atmakaraka, Darakaraka, Arudha Lagna (AL) & UL Calculator',
    description: 'Compute all 7 Jaimini Chara Karakas (AK to DK by degree), Arudha Lagna (AL), Upapada Lagna (UL), and Jaimini Chara Dasha sign periods free.',
    quickAnswer: 'Jaimini Sutras sort the 7 visible planets by sign degree regardless of sign boundary—naming your highest-degree planet Atmakaraka (AK) and lowest-degree planet Darakaraka (DK)—while computing public-image Arudha Lagna (AL) and marriage Upapada (UL).',
    aiPrompt: 'Analyze my Jaimini Atmakaraka (AK), Amatyakaraka (AmK), Darakaraka (DK), Arudha Lagna (AL), and Upapada Lagna (UL) together with my Parashari chart.',
    sections: [
      {
        heading: 'How Parashari + Jaimini Confirm Each Other',
        body: 'Cross-verifying Parashari Vimshottari Dashas with Jaimini Chara Dasha, AK–AmK Raja Yogas, and the Upapada Lagna (UL) adds high-confidence confirmation to career, fame, and marriage timing.',
      },
    ],
    faqs: [
      {
        question: 'Can Rahu or Ketu be counted in the 7 Chara Karaka calculator?',
        answer: 'Classical Jaimini practitioners widely apply the 7-Karaka scheme (Sun through Saturn by highest to lowest degree in sign); Astoraya also calculates dual-lordship strengths for Scorpio and Aquarius in Chara Dasha and Arudha Padas.',
      },
    ],
  },
  {
    slug: 'kp-astrology-calculator',
    category: 'Advanced Calculators',
    toolKey: 'kp-astrology-calculator',
    title: 'Free KP Astrology Calculator (Placidus Cusps, Star Lord & Sub-Lord) | Astoraya',
    headline: 'KP System Calculator — Placidus Cusps, Sub-Lords & ABCD Significators',
    description: 'Generate Krishnamurti Paddhati (KP) Placidus house cusps, Star Lords, Sub-Lords, Sub-Sub Lords, Untenanted planets, and 4-tier ABCD house significators free.',
    quickAnswer: 'Krishnamurti Paddhati (KP) pairs Placidus house cusps with Vimshottari Star Lord and Sub-Lord subdivisions inside each Nakshatra—revealing whether a cusp’s Sub-Lord affirms, delays, or denies an event across career, wealth, and marriage.',
    aiPrompt: 'Evaluate my 7th, 10th, and 2nd/11th KP Cuspal Sub-Lords alongside ABCD house significators and running Dashas.',
    sections: [
      {
        heading: 'Planet Gives Results of Its Star Lord; Quality Rests With Sub-Lord',
        body: 'In KP methodology, a planet’s Nakshatra lord (Star Lord) defines WHICH houses the planet delivers, while its Sub-Lord determines WHETHER outcomes feel harmonious or blocked. Notice also which planets sit untenanted.',
      },
    ],
    faqs: [
      {
        question: 'Does Astoraya use KP Ayanamsha automatically?',
        answer: 'Yes—this KP calculator defaults to KP New ayanamsha and lets you test Lahiri or KP Old transparently anytime inside the chart form.',
      },
    ],
  },
  {
    slug: 'numerology-calculator',
    category: 'Core Charts',
    toolKey: 'numerology-calculator',
    title: 'Free Vedic Numerology Calculator (Moolank, Bhagyank & 2027 Personal Year) | Astoraya',
    headline: 'Vedic Numerology Calculator — Moolank, Bhagyank & Chaldean Name',
    description: 'Compute your Vedic Moolank (Root Number), Bhagyank (Destiny Number), 2027 Personal Year (Universal Year 11/2), and Chaldean Name Number instantly with zero sign-up.',
    quickAnswer: 'Enter your birth date (and optional name) above to calculate your Moolank (birth day planet), Bhagyank (full birth date life path), 2027 Personal Year cycle, and Chaldean name compatibility immediately.',
    aiPrompt: 'Cross-check my Vedic Moolank and Bhagyank planetary rulers against my birth chart’s Ascendant lord, Moon Nakshatra, and running Mahadasha.',
    sections: [
      {
        heading: 'How Moolank, Bhagyank & 2027 Personal Year Work Together',
        body: 'In Indian Anka Jyotish (Vedic Numerology), your Moolank (1–9) reduces your day of birth and reflects your everyday planetary temperament, whereas your Bhagyank sums your complete date of birth (DD+MM+YYYY) to describe your long-term life trajectory. Pairing both with your 2027 Personal Year (computed against Universal Year 11/2 governed by the Moon) clarifies whether to pioneer solo, build partnerships, or consolidate.',
      },
      {
        heading: 'Vedic Planetary Rulerships Behind Numbers 1–9',
        body: 'Each root number corresponds directly to a classical Navagraha: 1 (Sun), 2 (Moon), 3 (Jupiter), 4 (Rahu), 5 (Mercury), 6 (Venus), 7 (Ketu), 8 (Saturn), and 9 (Mars). Checking whether your Chaldean name aligns harmoniously with your Moolank avoids subtle friction before changing spelling.',
      },
    ],
    faqs: [
      {
        question: 'What is the difference between Moolank and Bhagyank?',
        answer: 'Moolank (Psychic/Root number) reduces only your calendar day of birth (1–31), shaping daily instincts and habits. Bhagyank (Destiny/Life Path number) sums every digit of your full birth date (day, month, and year), guiding career opportunities and longer-term life chapters.',
      },
      {
        question: 'Why does Astoraya use Chaldean numerology instead of Pythagorean for Indian names?',
        answer: 'Chaldean numerology maps alphabet vibrations 1 through 8 strictly by sound resonance rather than alphabetical order (omitting 9 from letters because 9 is sacred), making it the gold standard for Vedic name spelling audits alongside your birth chart.',
      },
    ],
  },
];

export const ToolsHubPage: React.FC = () => {
  const categories: Array<ToolPageSpec['category']> = [
    'Core Charts',
    'Muhurta & Daily Timings',
    'Doshas & Yogas',
    'Advanced Calculators',
  ];

  return (
    <SiteLayout activePath="/tools/">
      <div className="site-container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Free Vedic Calculators</span>
        </nav>

        <header style={{ marginBottom: 28 }}>
          <div className="eyebrow">Zero Sign-In Required · Server Swiss Ephemeris Precision</div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--gold)', marginTop: 6 }}>
            All {TOOL_PAGES.length} Free Vedic Astrology Calculators
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 760 }}>
            Every calculator below runs on deterministic astronomical geometry (Lahiri Chitra Paksha &amp; KP) with instant tables and charts—free without creating an account.
          </p>
        </header>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {categories.map((cat) => {
            const list = TOOL_PAGES.filter((t) => t.category === cat);
            return (
              <section key={cat}>
                <h2 className="serif-title" style={{ fontSize: 24, color: 'var(--gold)', marginBottom: 14 }}>
                  {cat}
                </h2>
                <div className="grid-3">
                  {list.map((spec) => (
                    <a
                      key={spec.slug}
                      href={`/tools/${spec.slug}/`}
                      className="card"
                      style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                    >
                      <span className="badge badge-teal" style={{ alignSelf: 'flex-start' }}>{spec.category}</span>
                      <h3 className="serif-title" style={{ fontSize: 20, color: 'var(--text-main)' }}>
                        {spec.headline}
                      </h3>
                      <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', flex: 1, margin: 0 }}>
                        {spec.description}
                      </p>
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--gold)', marginTop: 4 }}>
                        Launch Calculator →
                      </span>
                    </a>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </SiteLayout>
  );
};

export const ToolPage: React.FC<{ spec: ToolPageSpec }> = ({ spec }) => {
  const siblingTools = TOOL_PAGES.filter((t) => t.slug !== spec.slug).slice(0, 6);
  return (
    <SiteLayout activePath={`/tools/${spec.slug}/`}>
      <div className="site-container" style={{ maxWidth: 980 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <a href="/tools/">Tools</a>
          <span>/</span>
          <span>{spec.headline}</span>
        </nav>

        <header style={{ marginBottom: 22 }}>
          <div className="eyebrow">Free Interactive Vedic Calculator · No Account Needed</div>
          <h1 className="serif-title" style={{ fontSize: 36, color: 'var(--text-main)', marginTop: 6 }}>
            {spec.headline}
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 740 }}>
            {spec.description}
          </p>
        </header>

        {/* Hydrated Calculator Mount Point */}
        <section aria-label={spec.headline} style={{ marginBottom: 32 }}>
          <div data-tool={spec.toolKey}>
            <div className="card card-gold" style={{ textAlign: 'center', padding: 28 }}>
              <p style={{ color: 'var(--text-secondary)', marginBottom: 12 }}>
                Loading interactive {spec.headline}…
              </p>
              <a href={buildAppHref({ tab: 'ask', prompt: spec.aiPrompt })} className="btn btn-primary">
                <Sparkles size={14} /> Open AI Kundli
              </a>
            </div>
          </div>
        </section>

        <aside className="quick-answer-box">
          <div className="eyebrow" style={{ marginBottom: 5 }}>How It Works</div>
          <p style={{ margin: 0, fontSize: 15, color: 'var(--text-main)' }}>{spec.quickAnswer}</p>
        </aside>

        <div className="prose">
          {spec.sections.map((s) => (
            <section key={s.heading}>
              <h2>{s.heading}</h2>
              <p>{s.body}</p>
            </section>
          ))}
          <section>
            <h2>Calculation Standards &amp; How to Interpret Your Output</h2>
            <p>
              Every calculator on Astoraya runs deterministically on our Swiss Ephemeris server pipeline using standard Chitra Paksha (Lahiri) sidereal longitudes by default (with KP New, KP Old, B.V. Raman, and Yukteshwar options available). Results require zero account registration, execute cleanly on mobile and desktop browsers, and include direct links to classical cancellation (Bhanga) rules so you avoid fearmongering or generic guesswork.
            </p>
            <ul>
              <li><strong>Zero Hallucination:</strong> Planetary longitudes, house cusps, Ashtakavarga points, and Dasha transition dates come straight from astronomical computation.</li>
              <li><strong>Balanced Multi-Factor Auditing:</strong> Always read any chart signature alongside Lagna functional lordship, Navamsha (D9) confirmation, and your active Vimshottari Mahadasha–Antardasha window.</li>
              <li><strong>Privacy First:</strong> Instant public calculator lookups remain stateless—login with Google only if you choose to save profiles or consult AI Kundli.</li>
            </ul>
          </section>
        </div>

        <section className="card" style={{ marginTop: 28 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 8 }}>
            Frequently Asked Questions
          </h2>
          {spec.faqs.map((faq) => (
            <div key={faq.question} className="faq-item">
              <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-main)', marginBottom: 4 }}>{faq.question}</h3>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{faq.answer}</p>
            </div>
          ))}
        </section>

        <section className="card" style={{ marginTop: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <h2 className="serif-title" style={{ fontSize: 20, color: 'var(--gold)' }}>
              More Free Vedic Calculators
            </h2>
            <a href="/tools/" style={{ fontSize: 13, color: 'var(--teal)', fontWeight: 600 }}>
              View all {TOOL_PAGES.length} tools →
            </a>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {siblingTools.map((t) => (
              <a key={t.slug} href={`/tools/${t.slug}/`} className="badge">
                {t.headline}
              </a>
            ))}
          </div>
        </section>

        <section className="card card-gold" style={{ marginTop: 26, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Go Deeper With AI Kundli</div>
            <div className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)', marginTop: 4 }}>
              Ready for personalized synthesis across D9, D10, and Dashas?
            </div>
          </div>
          <a href={buildAppHref({ tab: 'ask', prompt: spec.aiPrompt })} className="btn btn-primary">
            <Sparkles size={14} /> Ask AI Kundli (Sign In) <ArrowRight size={14} />
          </a>
        </section>
      </div>
    </SiteLayout>
  );
};
