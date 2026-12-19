import React from 'react';
import { Sparkles, Compass, HeartHandshake, Sun, ShieldCheck, Orbit, BookOpen, ArrowRight, Clock, Star, Baby, Layers, CheckCircle2 } from 'lucide-react';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { KundliSvg, buildPlacementsFromNatal } from '../components/KundliSvg.tsx';
import { buildAppHref } from '../config.ts';
import { ZODIAC_SIGN_GUIDES } from '../data/zodiacCatalog.ts';
import type { DailyHoroscopeReport } from '../data/horoscopeCatalog.ts';
import type { ParsedBlogPost } from '../lib/markdown.ts';

export const HOME_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: 'What is a Janam Kundli in Vedic Astrology?',
    answer: 'A Janam Kundli (Vedic birth chart) maps the exact sidereal zodiac positions of the Sun, Moon, five visible planets, Rahu, and Ketu across 12 houses for your exact birth date, time, and city using Lahiri Chitra Paksha ayanamsha.',
  },
  {
    question: 'How is Astoraya AI Kundli different from ChatGPT or other astrology apps?',
    answer: 'Generic chatbots guess zodiac degrees from memory and frequently confuse Western tropical dates with Indian sidereal charts. Astoraya computes Swiss Ephemeris longitudes, Shadbala, 337-point Ashtakavarga, and D1–D60 Vargas on our server first, then verifies AI answers against observed chart data.',
  },
  {
    question: 'Do I have to sign in or pay to use Kundli, Gun Milan, or Zodiac calculators?',
    answer: 'No. All 18 interactive Vedic astrology calculators (Free Kundli, 36-point Gun Milan, Numerology Calculator, Choghadiya, Rahu Kaal, Kaal Sarp, Mangal Dosha, Sade-Sati, Dasha, Moon Sign, Navamsha, Ashtakavarga, Jaimini, and KP Sub-Lords) plus all 945+ canonical guides are free with zero sign-in required. Google Sign-In is only needed if you click AI Kundli.',
  },
  {
    question: 'Why does Vedic Astrology give a different Zodiac sign than Western Astrology?',
    answer: 'Western horoscopes align to seasonal equinoxes (tropical zodiac), whereas Vedic Jyotish aligns to fixed star constellations (~24° offset via Lahiri ayanamsha) and prioritizes your birth Ascendant (Lagna), Moon Rashi, and 27 Nakshatras.',
  },
];

const DEMO_PLACEMENTS = buildPlacementsFromNatal(3, {
  sun: { signIndex: 4 },
  moon: { signIndex: 11 },
  mars: { signIndex: 3 },
  mercury: { signIndex: 4 },
  jupiter: { signIndex: 11, retrograde: true },
  venus: { signIndex: 4 },
  saturn: { signIndex: 0, retrograde: true },
  rahu: { signIndex: 4, retrograde: true },
  ketu: { signIndex: 10, retrograde: true },
});

const FEATURED_TOOLS = [
  {
    href: '/tools/free-kundli/',
    title: 'Free Janam Kundli',
    desc: 'Instant D1 & D9 Navamsha charts, Nakshatra Pada, Vimshottari Mahadasha, and Yoga audit without signing in.',
    Icon: Compass,
  },
  {
    href: '/tools/kundli-milan/',
    title: 'Kundli Milan (36-Pt)',
    desc: 'Ashtakoota Gun Milan with Chatur-Naadi & Pancha-Naadi cancellations plus Mangal Dosha cross-check.',
    Icon: HeartHandshake,
  },
  {
    href: '/tools/panchang/',
    title: 'Daily Panchang & Rahu Kaal',
    desc: 'Live sunrise Tithi, Nakshatra, Yoga, Karana, Abhijit Muhurta, Rahu Kaal, and 12 daytime Horas by city.',
    Icon: Sun,
  },
  {
    href: '/tools/vimshottari-dasha/',
    title: 'Vimshottari Dasha Timeline',
    desc: 'Inspect your full 120-year Mahadasha, Antardasha & Pratyantar sequence straight from your birth Moon.',
    Icon: Clock,
  },
  {
    href: '/tools/nakshatra-finder/',
    title: 'Janma Nakshatra & Rashi',
    desc: 'Discover exact Moon Nakshatra, Pada 1–4, Navamsha sign, and Avakahada attributes with zero account.',
    Icon: Star,
  },
  {
    href: '/tools/baby-names/',
    title: 'Baby Name by Nakshatra',
    desc: 'Find traditional Sanskrit naming syllables (108 Aksharas) aligned with your newborn’s exact Pada.',
    Icon: Baby,
  },
  {
    href: '/tools/mangal-dosha/',
    title: 'Mangal Dosha & Bhanga Checker',
    desc: 'Verify Lagna & Moon Kuja placement alongside classical BPHS & Muhurta Chintamani cancellation rules.',
    Icon: ShieldCheck,
  },
  {
    href: '/tools/sade-sati/',
    title: 'Sade-Sati & Saturn Transit',
    desc: 'Track Rising, Peak, or Setting Sade-Sati phases with Ashtakavarga BAV bindus for your Moon sign.',
    Icon: Orbit,
  },
  {
    href: '/tools/choghadiya/',
    title: 'Today Choghadiya & Rahu Kaal',
    desc: 'Instant Amrit, Shubh, Labh Day & Night Choghadiya plus local sunrise Rahu Kaal windows.',
    Icon: Layers,
  },
];

const MORE_TOOL_LINKS = [
  { href: '/tools/rahu-kaal/', label: 'Rahu Kaal Today' },
  { href: '/tools/kaal-sarp-dosha/', label: 'Kaal Sarp Dosha Checker' },
  { href: '/tools/moon-sign-calculator/', label: 'Moon Sign (Rashi) Finder' },
  { href: '/tools/navamsha-chart/', label: 'D9 Navamsha & Varga Charts' },
  { href: '/tools/yoga-calculator/', label: 'Raj Yoga & Dhana Calculator' },
  { href: '/tools/ashtakavarga-calculator/', label: 'Ashtakavarga & Shadbala' },
  { href: '/tools/jaimini-karakas/', label: 'Atmakaraka & Jaimini' },
  { href: '/tools/kp-astrology-calculator/', label: 'KP Sub-Lord Calculator' },
  { href: '/tools/numerology-calculator/', label: 'Moolank & Bhagyank Numerology' },
];

export const HomePage: React.FC<{ posts: ParsedBlogPost[]; horoscopeReport?: DailyHoroscopeReport }> = ({
  posts,
  horoscopeReport,
}) => {
  return (
    <SiteLayout activePath="/">
      <div className="site-container" style={{ display: 'flex', flexDirection: 'column', gap: 52 }}>
        {/* Hero */}
        <section
          className="card card-gold hero-grid"
          style={{ padding: '36px 28px' }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span className="badge badge-teal">Swiss Ephemeris Precision</span>
              <span className="badge badge-gold">18 Free Zero-Login Tools</span>
              <span className="badge">Sidereal Lahiri &amp; KP</span>
            </div>
            <h1 className="serif-title" style={{ fontSize: 40, color: 'var(--text-main)' }}>
              Astoraya — Free Janam Kundli, <span style={{ color: 'var(--gold)' }}>AI Astrologer</span> &amp; Daily Horoscope 2026
            </h1>
            <p style={{ fontSize: 16, color: 'var(--text-secondary)', maxWidth: 640 }}>
              <strong>Astoraya</strong> is a precision Vedic astrology platform where you can generate your Free Kundli Online (<strong>जन्म कुंडली</strong>), check 36-point Kundli Matching (<strong>कुंडली मिलान</strong>), read today’s Aaj Ka Rashifal, and calculate Sade Sati or Moolank Numerology with zero signup—or sign in only when asking our AI Astrologer Online.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
              <a href="/tools/free-kundli/" className="btn btn-primary" style={{ padding: '11px 20px' }}>
                <Compass size={16} /> Calculate Free Kundli (No Login)
              </a>
              <a href={buildAppHref({ tab: 'ask' })} className="btn btn-outline" style={{ padding: '11px 20px' }}>
                <Sparkles size={16} /> Ask AI Kundli (Sign In) <ArrowRight size={15} />
              </a>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 4 }}>
              <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Quick AI Prompts:</span>
              {[
                { label: '2027 Career & Dasha', p: 'Analyze my 10th house, D10 Dashamsha, and 2027 transits for career.' },
                { label: 'Marriage & D9 Audit', p: 'Evaluate my 7th house, Venus dignity, D9 Navamsha, and Mangal Dosha cancellations.' },
                { label: 'Sade-Sati Check', p: 'Check my Saturn transit and Ashtakavarga SAV bindus.' },
              ].map((q) => (
                <a
                  key={q.label}
                  href={buildAppHref({ tab: 'ask', prompt: q.p })}
                  className="badge"
                  style={{ fontSize: 11.5 }}
                >
                  <Sparkles size={10} style={{ color: 'var(--gold)' }} /> {q.label}
                </a>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <KundliSvg
              lagnaSignIndex={3}
              placements={DEMO_PLACEMENTS}
              title="Sample Cancer Lagna · Swiss Ephemeris D1"
              maxWidth={300}
            />
          </div>
        </section>

        {/* Free Calculators Grid */}
        <section>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div className="eyebrow">18 Zero-Login Calculators</div>
              <h2 className="serif-title" style={{ fontSize: 28, color: 'var(--gold)', marginTop: 4 }}>
                Instant Vedic Astrology Calculators
              </h2>
            </div>
            <a href="/tools/" style={{ fontSize: 13.5, color: 'var(--teal)', fontWeight: 600 }}>
              View all 18 calculators →
            </a>
          </div>

          <div className="grid-3">
            {FEATURED_TOOLS.map(({ href, title, desc, Icon }) => (
              <a key={href} href={href} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--gold)' }}>
                  <Icon size={19} />
                  <h3 className="serif-title" style={{ fontSize: 20, color: 'var(--text-main)' }}>{title}</h3>
                </div>
                <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', flex: 1 }}>{desc}</p>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--teal)' }}>
                  Open calculator →
                </span>
              </a>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
            {MORE_TOOL_LINKS.map((t) => (
              <a key={t.href} href={t.href} className="badge badge-gold">
                {t.label} →
              </a>
            ))}
          </div>
        </section>

        {/* Daily Horoscope 2026 / Aaj Ka Rashifal & 12 Vedic Zodiac Signs */}
        <section>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div className="eyebrow">
                Daily Horoscope 2026 (Aaj Ka Rashifal){horoscopeReport ? ` · Moon in ${horoscopeReport.moonSignToday}` : ''}
              </div>
              <h2 className="serif-title" style={{ fontSize: 28, color: 'var(--gold)', marginTop: 4 }}>
                Today’s Vedic Rashifal &amp; 12 Sidereal Zodiac Signs
              </h2>
            </div>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13.5, fontWeight: 600 }}>
              <a href="/horoscope/" style={{ color: 'var(--gold)' }}>
                Read All 12 Daily Horoscopes →
              </a>
              <a href="/zodiac-signs/" style={{ color: 'var(--teal)' }}>
                Compare Sidereal vs Western Zodiac →
              </a>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 10 }}>
            {ZODIAC_SIGN_GUIDES.map((z) => (
              <div
                key={z.slug}
                style={{
                  padding: '12px 14px',
                  borderRadius: 12,
                  background: 'var(--surface-panel)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <a href={`/horoscope/${z.slug}/`} style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-main)' }}>
                    {z.englishName}
                  </a>
                  <span style={{ fontSize: 11, color: 'var(--gold)', fontWeight: 600 }}>{z.sanskritName}</span>
                </div>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                  {z.siderealSunDates}
                </span>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginTop: 2 }}>
                  <a href={`/horoscope/${z.slug}/`} style={{ color: 'var(--teal)', fontWeight: 600 }}>Today →</a>
                  <a href={`/zodiac-signs/${z.slug}/`} style={{ color: 'var(--text-secondary)' }}>Sign Guide</a>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* AI Astrology Differentiator Strip */}
        <section className="card card-gold" style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.9fr', gap: 22, alignItems: 'center' }}>
          <div>
            <div className="eyebrow">AI Kundli vs. Generic Chatbots</div>
            <h2 className="serif-title" style={{ fontSize: 27, color: 'var(--text-main)', marginTop: 4 }}>
              Why Tool-Verified <span style={{ color: 'var(--gold)' }}>AI Astrology</span> Never Guesses Your Chart
            </h2>
            <p style={{ fontSize: 14.5, color: 'var(--text-secondary)', marginTop: 8 }}>
              ChatGPT and generic bots invent planetary degrees from memory. Astoraya computes Swiss Ephemeris positions, 20 Vargas, Shadbala, Ashtakavarga bindus, and 575+ classical rules first—verifying every AI citation against your chart database.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
              <a href="/ai-astrology/" className="btn btn-primary">
                Explore AI Astrology Architecture →
              </a>
              <a href="/methodology/" className="btn btn-outline">
                Ephemeris Standards
              </a>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13.5 }}>
            {[
              'Zero degree hallucination — deterministic Swiss Ephemeris core',
              'Checks D9 Navamsha, Shadbala & 337-pt Ashtakavarga together',
              'Audits Mangal Dosha, Chatur-Naadi & Kemadruma cancellations automatically',
              'Zero login barriers on all 18 calculators & 945+ canonical guides',
            ].map((pt) => (
              <div key={pt} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '8px 11px', borderRadius: 9, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
                <CheckCircle2 size={15} style={{ color: 'var(--teal)', marginTop: 2, flexShrink: 0 }} />
                <span style={{ color: 'var(--text-secondary)' }}>{pt}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Research Blog & Guides */}
        <section>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div className="eyebrow">Jyotish Library &amp; Blog</div>
              <h2 className="serif-title" style={{ fontSize: 28, color: 'var(--gold)', marginTop: 4 }}>
                Classical Guides, Rules &amp; Timing Studies
              </h2>
            </div>
            <a href="/blog/" style={{ fontSize: 13.5, color: 'var(--teal)' }}>
              Browse all articles →
            </a>
          </div>

          <div className="grid-2">
            {[
              posts.find((p) => p.frontmatter.slug.includes('sade-sati-2026-2027')),
              posts.find((p) => p.frontmatter.slug.includes('moolank-bhagyank-numerology')),
              posts.find((p) => p.frontmatter.slug.includes('vedic-big-3')),
              posts.find((p) => p.frontmatter.slug.includes('7th-house-spouse-prediction')),
              posts.find((p) => p.frontmatter.slug.includes('sidereal-zodiac-guide')),
              posts.find((p) => p.frontmatter.slug.includes('2027-yearly-rashifal')),
            ]
              .filter((p): p is ParsedBlogPost => Boolean(p))
              .slice(0, 6)
              .map((post) => (
              <a key={post.frontmatter.slug} href={`/blog/${post.frontmatter.slug}/`} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: 'var(--teal)' }}>
                  <BookOpen size={13} />
                  <span>{post.frontmatter.category}</span>
                  <span style={{ color: 'var(--text-muted)' }}>· {post.frontmatter.readingMinutes} min read</span>
                </div>
                <h3 className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)' }}>
                  {post.frontmatter.title}
                </h3>
                <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', flex: 1 }}>
                  {post.frontmatter.description}
                </p>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--gold)' }}>Read article →</span>
              </a>
            ))}
          </div>
        </section>

        {/* Reference Hubs */}
        <section>
          <div style={{ marginBottom: 18 }}>
            <div className="eyebrow">945+ Canonical Jyotish Guides &amp; Calculators</div>
            <h2 className="serif-title" style={{ fontSize: 28, color: 'var(--gold)', marginTop: 4 }}>
              Encyclopedia by Planet, Dasha, Compatibility &amp; City
            </h2>
          </div>
          <div className="grid-3" style={{ gap: 18 }}>
            <a href="/vedic-astrology/planets/" className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="eyebrow">9 Grahas × 12 Houses (108 Guides)</div>
              <h3 className="serif-title" style={{ fontSize: 21, color: 'var(--gold)' }}>Planets in Houses + 12-Lagna Matrix</h3>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Compare how Sun through Ketu behave in every house across all 12 Ascendants with real-life expressions, myths, and K.N. Rao notes.
              </p>
            </a>
            <a href="/vedic-astrology/house-lords/" className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="eyebrow">12 Lords × 12 Houses (144 Guides)</div>
              <h3 className="serif-title" style={{ fontSize: 21, color: 'var(--gold)' }}>House Lords in Houses (Bhavesha)</h3>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Trace how 1st–12th house lords connect across Lagna charts to trigger Raja Yogas, Dhana Yogas, and Vipareeta combinations.
              </p>
            </a>
            <a href="/dasha/" className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="eyebrow">9 Mahadashas + 81 Sub-Periods</div>
              <h3 className="serif-title" style={{ fontSize: 21, color: 'var(--gold)' }}>Vimshottari Mahadasha &amp; Antardasha Matrix</h3>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Full 9 Mahadasha pillar guides, exact Pratyantardasha day lengths, and 12-Lagna functional tables across all 81 periods.
              </p>
            </a>
            <a href="/kundli-matching/" className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="eyebrow">378 Canonical Pairs (Bidirectional)</div>
              <h3 className="serif-title" style={{ fontSize: 21, color: 'var(--gold)' }}>Nakshatra Compatibility Index</h3>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                36-point Gun Milan breakdowns comparing both partner orders side-by-side with Tara Bala, Nadi Bhanga &amp; cusp-Rashi variations.
              </p>
            </a>
            <a href="/nakshatras/" className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="eyebrow">27 Lunar Mansions · 108 Padas</div>
              <h3 className="serif-title" style={{ fontSize: 21, color: 'var(--gold)' }}>Nakshatra, Deity &amp; Akshara Guide</h3>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Deity lore, Navamsha Padas, baby-naming syllables, Gana, Yoni, and Nadi traits across all 27 Nakshatras.
              </p>
            </a>
            <a href="/panchang/" className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="eyebrow">30 Indian &amp; Diaspora Cities</div>
              <h3 className="serif-title" style={{ fontSize: 21, color: 'var(--gold)' }}>City Daily Panchang &amp; Rahu Kaal</h3>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Local sunrise, sunset, Tithi, Nakshatra, Abhijit Muhurta, and Rahu Kaal calculated per city timezone.
              </p>
            </a>
          </div>
          <div style={{ marginTop: 14, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <a href="/zodiac-signs/" className="btn btn-outline">Explore 12 Vedic Zodiac Signs →</a>
            <a href="/zodiac-compatibility/" className="btn btn-outline">78 Zodiac Love Compatibility Matrix →</a>
            <a href="/case-studies/" className="btn btn-outline">Inspect Historical Chart Case Studies →</a>
            <a href="/yogas/" className="btn btn-outline">Browse Classical Yogas &amp; Dosha Rules →</a>
          </div>
        </section>

        {/* Home FAQ Section matching FAQPage Schema */}
        <section className="card">
          <h2 className="serif-title" style={{ fontSize: 24, color: 'var(--gold)', marginBottom: 10 }}>
            Vedic Astrology, Janam Kundli &amp; AI Kundli FAQs
          </h2>
          {HOME_FAQS.map((faq) => (
            <div key={faq.question} className="faq-item">
              <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-main)', marginBottom: 4 }}>{faq.question}</h3>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{faq.answer}</p>
            </div>
          ))}
        </section>
      </div>
    </SiteLayout>
  );
};
