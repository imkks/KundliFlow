import React from 'react';
import { Sparkles, Compass, HeartHandshake, Sun, ShieldCheck, Orbit, BookOpen, ArrowRight, Clock, Star, Baby } from 'lucide-react';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { KundliSvg, buildPlacementsFromNatal } from '../components/KundliSvg.tsx';
import { buildAppHref } from '../config.ts';
import type { ParsedBlogPost } from '../lib/markdown.ts';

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
];

export const HomePage: React.FC<{ posts: ParsedBlogPost[] }> = ({ posts }) => {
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
              <span className="badge badge-gold">Lahiri Chitra Paksha</span>
            </div>
            <h1 className="serif-title" style={{ fontSize: 40, color: 'var(--text-main)' }}>
              Classical Vedic Astrology Meets <span style={{ color: 'var(--gold)' }}>Verified AI Kundli</span>
            </h1>
            <p style={{ fontSize: 16, color: 'var(--text-secondary)', maxWidth: 620 }}>
              Generate accurate Janam Kundli, 36-point Gun Milan, Daily Panchang, and Nakshatra guides freely without an account. Sign in only when you are ready to ask Astoraya AI about your chart.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
              <a href={buildAppHref({ tab: 'ask' })} className="btn btn-primary" style={{ padding: '11px 20px' }}>
                <Sparkles size={16} /> Open AI Kundli (Sign In) <ArrowRight size={15} />
              </a>
              <a href="/tools/free-kundli/" className="btn btn-outline" style={{ padding: '11px 20px' }}>
                <Compass size={16} /> Calculate Free Kundli (No Login)
              </a>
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
              <div className="eyebrow">No Sign-In Required</div>
              <h2 className="serif-title" style={{ fontSize: 28, color: 'var(--gold)', marginTop: 4 }}>
                Instant Vedic Astrology Calculators
              </h2>
            </div>
            <a href="/methodology/" style={{ fontSize: 13.5, color: 'var(--teal)' }}>
              How we calculate charts →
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
            {[posts.find((p) => p.frontmatter.slug.includes('2027')), posts[0], posts[2], posts[7]]
              .filter((p): p is ParsedBlogPost => Boolean(p))
              .slice(0, 4)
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
            <div className="eyebrow">1,150+ Deterministic Jyotish Guides &amp; Charts</div>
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
              <div className="eyebrow">9 × 9 Planetary Periods (81 Guides)</div>
              <h3 className="serif-title" style={{ fontSize: 21, color: 'var(--gold)' }}>Mahadasha–Antardasha Matrix</h3>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Exact Antardasha durations, Swabhukti dynamics, and 12-Lagna functional tables across all 81 Vimshottari pairs.
              </p>
            </a>
            <a href="/kundli-matching/" className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="eyebrow">27 × 27 Ashtakoota (729 Pairs)</div>
              <h3 className="serif-title" style={{ fontSize: 21, color: 'var(--gold)' }}>Nakshatra Compatibility Index</h3>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Pada-accurate 36-point Gun Milan breakdowns with Nadi Bhanga &amp; cusp-Rashi variations for every couple match.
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
            <a href="/case-studies/" className="btn btn-outline">Inspect Verified Historical Chart Case Studies →</a>
            <a href="/yogas/" className="btn btn-outline">Browse Classical Yogas &amp; Dosha Bhanga Rules →</a>
            <a href="/methodology/" className="btn btn-outline">Why Tool-Grounded AI Kundli Beats Generic Chatbots →</a>
          </div>
        </section>
      </div>
    </SiteLayout>
  );
};
