import React from 'react';
import { Sparkles, ArrowRight, ArrowLeft, Moon, Compass, BookOpen } from 'lucide-react';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { buildAppHref } from '../config.ts';
import { ZODIAC_SIGN_GUIDES, type ZodiacSignGuide } from '../data/zodiacCatalog.ts';

export const ZodiacHubPage: React.FC = () => {
  return (
    <SiteLayout activePath="/zodiac-signs/">
      <div className="site-container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>12 Vedic Zodiac Signs (Rashis)</span>
        </nav>

        <header style={{ marginBottom: 28 }}>
          <div className="eyebrow">Sidereal Lahiri Zodiac · 12 Rashis (Mesha to Meena)</div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--gold)', marginTop: 6 }}>
            Vedic Zodiac Signs (12 Rashis): Dates, Traits, Lagna &amp; Moon Sign Guide
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 760 }}>
            Discover how Vedic astrology (Jyotish) interprets all 12 zodiac signs using sidereal Lahiri coordinates—covering Ascendant (Lagna), Moon Rashi psychology, Yogakaraka lords, constituent Nakshatras, and 2027 transits.
          </p>
          <div style={{ marginTop: 16, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/tools/moon-sign-calculator/" className="btn btn-primary">
              <Moon size={14} /> Check Your Vedic Moon Sign &amp; Lagna Free
            </a>
            <a href="/tools/free-kundli/" className="btn btn-outline">
              <Compass size={14} /> Full Birth Chart Calculator
            </a>
          </div>
        </header>

        <aside className="quick-answer-box">
          <div className="eyebrow" style={{ marginBottom: 4 }}>Vedic Sidereal vs. Western Tropical Zodiac</div>
          <p style={{ margin: 0, fontSize: 15, color: 'var(--text-main)' }}>
            Western astrology tracks seasonal equinoxes, whereas Vedic Jyotish anchors signs to fixed star constellations (~24° Ayanamsha difference). As a result, roughly 80% of people find their sidereal Moon, Sun, or Rising sign shifts one sign earlier—plus Vedic charts prioritize your <strong>Moon Rashi</strong> and exact <strong>birth Lagna</strong> over Sun-sign dates alone.
          </p>
        </aside>

        <div className="grid-3">
          {ZODIAC_SIGN_GUIDES.map((z) => (
            <a
              key={z.slug}
              href={`/zodiac-signs/${z.slug}/`}
              className="card"
              style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span className="badge badge-gold">
                  #{z.index + 1} · {z.sanskritName}
                </span>
                <span className="badge badge-teal">{z.element}</span>
              </div>
              <h2 className="serif-title" style={{ fontSize: 24, color: 'var(--text-main)' }}>
                {z.englishName} ({z.symbol})
              </h2>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                Vedic Sun: {z.siderealSunDates} · Ruler: {z.ruler}
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: 0, flex: 1 }}>
                Nakshatras: {z.constituentNakshatras.map((n) => n.name).join(', ')}
              </p>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--gold)' }}>
                Explore {z.englishName} Lagna &amp; Moon traits →
              </span>
            </a>
          ))}
        </div>
      </div>
    </SiteLayout>
  );
};

export const ZodiacDetailPage: React.FC<{ sign: ZodiacSignGuide }> = ({ sign }) => {
  const prevSign = ZODIAC_SIGN_GUIDES[(sign.index + 11) % 12]!;
  const nextSign = ZODIAC_SIGN_GUIDES[(sign.index + 1) % 12]!;
  const aiPrompt = `Analyze my ${sign.englishName} (${sign.sanskritName}) Lagna or Moon sign placement, functional benefic strength (${sign.ruler}), D9 Navamsha dignity, and 2027 transit outlook.`;

  return (
    <SiteLayout activePath={`/zodiac-signs/${sign.slug}/`}>
      <div className="site-container" style={{ maxWidth: 940 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <a href="/zodiac-signs/">Vedic Zodiac Signs</a>
          <span>/</span>
          <span>
            {sign.englishName} ({sign.sanskritName})
          </span>
        </nav>

        <header style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <span className="badge badge-gold">Rashi #{sign.index + 1} · {sign.sanskritName}</span>
            <span className="badge badge-teal">{sign.element} · {sign.modality}</span>
            <span className="badge">Ruler: {sign.ruler}</span>
          </div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--text-main)' }}>
            {sign.englishName} in Vedic Astrology ({sign.sanskritName} Rashi) — Lagna, Moon Sign &amp; Dates
          </h1>
          <p style={{ fontSize: 15, color: 'var(--gold)', marginTop: 6 }}>
            Sidereal Sun Dates: {sign.siderealSunDates} (Western: {sign.tropicalDates}) · Symbol: {sign.symbol}
          </p>
        </header>

        <aside className="quick-answer-box">
          <div className="eyebrow" style={{ marginBottom: 5 }}>Quick Overview</div>
          <p style={{ margin: 0, fontSize: 15.5, color: 'var(--text-main)' }}>
            <strong>{sign.englishName} ({sign.sanskritName})</strong> is zodiac sign #{sign.index + 1}, governed by <strong>{sign.ruler}</strong> in the {sign.element} element ({sign.modality}). Key functional pillar: <strong>{sign.yogakarakaOrKeyBenefics}</strong>.
          </p>
        </aside>

        {/* Classical Sign Blueprint Table */}
        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 23, color: 'var(--gold)', marginBottom: 12 }}>
            {sign.englishName} ({sign.sanskritName}) Classical Jyotish Blueprint
          </h2>
          <table className="data-table" style={{ margin: 0 }}>
            <tbody>
              <tr><th>Planetary Lord (Adhipati)</th><td><a href={`/dasha/${sign.rulerDashaSlug}/`} style={{ color: 'var(--gold)', fontWeight: 600 }}>{sign.ruler}</a></td></tr>
              <tr><th>Natural Kalapurusha House</th><td>House {sign.kalapurushaHouse}</td></tr>
              <tr><th>Exalted Graha</th><td>{sign.exaltationPlanet}</td></tr>
              <tr><th>Debilitated Graha</th><td>{sign.debilitationPlanet}</td></tr>
              <tr><th>Moolatrikona &amp; Dignity Note</th><td>{sign.moolatrikonaNote}</td></tr>
              <tr><th>Favourable Days / Partners</th><td>{sign.luckyProfile.days} · Compatible Signs: {sign.luckyProfile.compatibleSigns}</td></tr>
              <tr><th>Traditional Ghatak Warning</th><td>{sign.luckyProfile.ghatakDay} · Ghatak Star: {sign.luckyProfile.ghatakNakshatra}</td></tr>
            </tbody>
          </table>
        </section>

        {/* 3 Constituent Nakshatras */}
        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 10 }}>
            Three Nakshatras Inside {sign.englishName} (0°–30° Span)
          </h2>
          <div className="grid-3">
            {sign.constituentNakshatras.map((n) => (
              <a
                key={n.slug}
                href={`/nakshatras/${n.slug}/`}
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: 'var(--bg-well)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <strong style={{ color: 'var(--gold)', fontSize: 15 }}>{n.name} Nakshatra</strong>
                <span style={{ fontSize: 12.5, fontFamily: 'var(--font-mono)', color: 'var(--teal)' }}>{n.spanInSign}</span>
                <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Ruler: {n.lord} · Read traits →</span>
              </a>
            ))}
          </div>
        </section>

        {/* Deep Prose Sections */}
        <section className="prose" style={{ marginBottom: 24 }}>
          <h2>{sign.englishName} as Rising Sign (Lagna) vs. Moon Sign (Chandra Rashi)</h2>
          <div className="grid-2" style={{ margin: '14px 0 22px' }}>
            <div className="card">
              <div className="eyebrow" style={{ color: 'var(--gold)', marginBottom: 6 }}>{sign.englishName} Lagna (Ascendant)</div>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{sign.lagnaProfile}</p>
            </div>
            <div className="card">
              <div className="eyebrow" style={{ color: 'var(--teal)', marginBottom: 6 }}>{sign.englishName} Moon Sign (Chandra Rashi)</div>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{sign.moonSignProfile}</p>
            </div>
          </div>

          <h2>Career, Strengths &amp; Wealth Dynamics</h2>
          <p>{sign.careerAndWealth}</p>

          <h2>Relationships, Marriage &amp; Partner Compatibility</h2>
          <p>{sign.loveAndMarriage}</p>

          <h2>2027 Sidereal Transit Highlight for {sign.englishName}</h2>
          <p>
            {sign.transit2027Outlook}{' '}
            <a href="/blog/2027-yearly-rashifal-saturn-jupiter-transit-by-moon-sign/">
              Read the complete 2027 Lahiri Rashifal &amp; Sade-Sati calendar →
            </a>
          </p>
        </section>

        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 8 }}>
            Frequently Asked Questions
          </h2>
          {sign.faqs.map((faq) => (
            <div key={faq.question} className="faq-item">
              <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-main)', marginBottom: 4 }}>{faq.question}</h3>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{faq.answer}</p>
            </div>
          ))}
        </section>

        <section className="card" style={{ marginBottom: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <a href={`/zodiac-signs/${prevSign.slug}/`} className="badge">
            <ArrowLeft size={12} /> #{prevSign.index + 1} {prevSign.englishName}
          </a>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a href={`/zodiac-compatibility/#sign-${sign.slug}`} className="badge badge-gold">{sign.englishName} Love Compatibility</a>
            <a href="/tools/moon-sign-calculator/" className="badge badge-teal">Moon Sign Finder</a>
            <a href="/tools/sade-sati/" className="badge badge-gold">Sade-Sati Checker</a>
            <a href="/ai-astrology/" className="badge">
              <BookOpen size={11} /> AI Astrology Guide
            </a>
          </div>
          <a href={`/zodiac-signs/${nextSign.slug}/`} className="badge">
            #{nextSign.index + 1} {nextSign.englishName} <ArrowRight size={12} />
          </a>
        </section>

        <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Check Your Exact Chart Degrees</div>
            <div className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)', marginTop: 4 }}>
              Discover where {sign.englishName} lands in your Janam Kundli
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/tools/free-kundli/" className="btn btn-outline">
              <Compass size={14} /> Free Kundli Tool
            </a>
            <a href={buildAppHref({ tab: 'ask', prompt: aiPrompt })} className="btn btn-primary">
              <Sparkles size={14} /> Ask AI Kundli <ArrowRight size={14} />
            </a>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
};
