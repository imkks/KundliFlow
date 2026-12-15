import React from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { buildAppHref } from '../config.ts';

export interface ToolPageSpec {
  slug: string;
  toolKey: 'free-kundli' | 'kundli-milan' | 'panchang' | 'mangal-dosha' | 'sade-sati';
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
    toolKey: 'free-kundli',
    title: 'Free Janam Kundli Online (Vedic Birth Chart) | Astoraya',
    headline: 'Free Janam Kundli & D9 Navamsha Calculator',
    description: 'Generate your exact Vedic Janam Kundli online using Swiss Ephemeris and Lahiri Ayanamsha. Includes D1 Rashi, D9 Navamsha, Nakshatra Pada, Vimshottari Dasha, and Yoga checks.',
    quickAnswer: 'Enter your birth date, time, and birth city below to compute your Lagna (Ascendant), Moon Rashi, Janma Nakshatra Pada, D1/D9 Vedic charts, and running Vimshottari Mahadasha immediately—no sign-up required.',
    aiPrompt: 'Interpret my Lagna, Moon Nakshatra, active Vimshottari Mahadasha/Antardasha, and strongest Raja or Dhana Yogas.',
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
    ],
  },
  {
    slug: 'kundli-milan',
    toolKey: 'kundli-milan',
    title: 'Free Kundli Milan & 36-Point Gun Milan Calculator | Astoraya',
    headline: 'Kundli Milan (Ashtakoota Gun Milan) & Mangal Cross-Check',
    description: 'Match horoscopes for marriage using exact 36-point Ashtakoota rules, 14x14 Yoni matrix, Chatur-Naadi and Pancha-Naadi cancellations, and Kuja Dosha comparison.',
    quickAnswer: 'Ashtakoota Gun Milan evaluates marital harmony across 8 factors totaling 36 points, where 18+ is traditionally acceptable and classical Nadi Bhanga rules (such as Chatur-Naadi, Pancha-Naadi, or same-Rashi exemptions) often cancel apparent Nadi Dosha.',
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
];

export const ToolPage: React.FC<{ spec: ToolPageSpec }> = ({ spec }) => {
  return (
    <SiteLayout activePath={`/tools/${spec.slug}/`}>
      <div className="site-container" style={{ maxWidth: 980 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Tools</span>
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
