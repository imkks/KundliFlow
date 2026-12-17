import React from 'react';
import { HeartHandshake, Sparkles, ArrowRight, CheckCircle2, Compass } from 'lucide-react';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { buildAppHref } from '../config.ts';
import { ZODIAC_SIGN_GUIDES } from '../data/zodiacCatalog.ts';
import {
  ZODIAC_COMPATIBILITY_LOOKUP,
  type ZodiacCompatibilityGuide,
} from '../data/zodiacCompatibilityCatalog.ts';

export const ZodiacCompatibilityHubPage: React.FC<{ guides: ZodiacCompatibilityGuide[] }> = ({
  guides,
}) => {
  return (
    <SiteLayout activePath="/zodiac-compatibility/">
      <div className="site-container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Zodiac Compatibility Matrix ({guides.length} Pairs)</span>
        </nav>

        <header style={{ marginBottom: 28 }}>
          <div className="eyebrow">Sidereal Moon Rashi &amp; Lagna Chemistry · 78 Canonical Pairings</div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--gold)', marginTop: 6 }}>
            Vedic Zodiac Love Compatibility: All 12 × 12 Sign Pairs
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 780 }}>
            Explore every sidereal Zodiac pairing through Parashari <strong>Graha Maitri</strong>,{' '}
            <strong>Bhakoot (2/12, 5/9, 6/8) cancellations</strong>, Elemental chemistry, and exact constituent{' '}
            <strong>Nakshatra Ashtakoota</strong> sub-scores—zero login required.
          </p>
          <div style={{ marginTop: 14, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/tools/kundli-milan/" className="btn btn-primary">
              <HeartHandshake size={14} /> Run Exact 36-Pt Birth Kundli Milan
            </a>
            <a href="/zodiac-signs/" className="btn btn-outline">
              <Compass size={14} /> Check Your Sidereal Zodiac Sign
            </a>
          </div>
        </header>

        {/* Clean 12-section jump matrix resolving all 144 ordered pairs onto the 78 canonical URLs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {ZODIAC_SIGN_GUIDES.map((signA) => (
            <section key={signA.slug} className="card" id={`sign-${signA.slug}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)' }}>
                  {signA.englishName} ({signA.sanskritName}) Compatibility With All 12 Signs
                </h2>
                <a href={`/zodiac-signs/${signA.slug}/`} style={{ fontSize: 13, color: 'var(--teal)', fontWeight: 600 }}>
                  {signA.englishName} Rashi guide →
                </a>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', gap: 8 }}>
                {ZODIAC_SIGN_GUIDES.map((signB) => {
                  const hit = ZODIAC_COMPATIBILITY_LOOKUP.get(`${signA.slug}::${signB.slug}`)!;
                  const g = hit.guide;
                  return (
                    <a
                      key={`${signA.slug}-${signB.slug}`}
                      href={`/zodiac-compatibility/${hit.canonicalSlug}/`}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 9,
                        background: 'var(--bg-well)',
                        border: '1px solid var(--border-subtle)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 13,
                      }}
                    >
                      <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>
                        {signA.englishName} + {signB.englishName}
                      </span>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 12,
                          fontWeight: 700,
                          color: g.loveScoreOutOf100 >= 75 ? 'var(--teal)' : 'var(--gold)',
                        }}
                      >
                        {g.loveScoreOutOf100}%
                      </span>
                    </a>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </SiteLayout>
  );
};

export const ZodiacCompatibilityDetailPage: React.FC<{ guide: ZodiacCompatibilityGuide }> = ({
  guide,
}) => {
  const { signA, signB } = guide;
  const aiPrompt = `Analyze marriage and relationship compatibility between a ${signA.englishName} (${signA.sanskritName}) placement and a ${signB.englishName} (${signB.sanskritName}) placement—including D9 Navamsha alignment, Venus/Jupiter support, and 2027 transits.`;

  return (
    <SiteLayout activePath={`/zodiac-compatibility/${guide.slug}/`}>
      <div className="site-container" style={{ maxWidth: 940 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <a href="/zodiac-compatibility/">Zodiac Compatibility</a>
          <span>/</span>
          <span>
            {signA.englishName} &amp; {signB.englishName}
          </span>
        </nav>

        <header style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <span className="badge badge-gold">{guide.axisProfile.pairLabel}</span>
            <span className="badge badge-teal">{guide.verdictLabel}</span>
            <span className="badge">Bhakoot: {guide.bhakootStatus}</span>
          </div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--text-main)' }}>
            {signA.englishName} ({signA.sanskritName}) &amp; {signB.englishName} ({signB.sanskritName}) Love Compatibility
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8 }}>
            {guide.relationshipHeadline}
          </p>
        </header>

        <aside className="quick-answer-box">
          <div className="eyebrow" style={{ marginBottom: 4 }}>Vedic Rashi Match Verdict · {guide.loveScoreOutOf100}/100</div>
          <p style={{ margin: 0, fontSize: 15, color: 'var(--text-main)' }}>
            <strong>{guide.verdictLabel}:</strong> Graha Maitri scores{' '}
            <strong>{guide.maitriPoints}/5</strong> ({signA.ruler} × {signB.ruler}) and Bhakoot evaluates as{' '}
            <strong>{guide.bhakootStatus}</strong>. {guide.axisProfile.polaritySummary}
          </p>
        </aside>

        <div className="grid-3" style={{ gap: 14, margin: '20px 0 26px' }}>
          <div className="card">
            <div className="eyebrow">Planetary Friendship</div>
            <div className="serif-title" style={{ fontSize: 28, color: 'var(--gold)', marginTop: 4 }}>
              {guide.maitriPoints} / 5 Points
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '6px 0 0' }}>
              Sign Lords: <strong>{signA.ruler}</strong> &amp; <strong>{signB.ruler}</strong>
            </p>
          </div>
          <div className="card">
            <div className="eyebrow">Bhakoot Axis Score</div>
            <div className="serif-title" style={{ fontSize: 28, color: 'var(--teal)', marginTop: 4 }}>
              {guide.bhakootPoints} / 7 Points
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '6px 0 0' }}>
              {guide.axisProfile.sanskritName} ({guide.bhakootStatus})
            </p>
          </div>
          <div className="card">
            <div className="eyebrow">Elemental Chemistry</div>
            <div className="serif-title" style={{ fontSize: 24, color: 'var(--text-main)', marginTop: 4 }}>
              {signA.element} × {signB.element}
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '6px 0 0' }}>
              {signA.modality.split(' ')[0]} + {signB.modality.split(' ')[0]} tempo
            </p>
          </div>
        </div>

        <section className="prose" style={{ marginBottom: 24 }}>
          <h2>Moon Sign Psychology &amp; Emotional Rhythm</h2>
          <p>{guide.moonVsMoonSummary}</p>

          <h2>Rising Sign (Lagna) Polarity &amp; Shared Houses</h2>
          <p>{guide.lagnaDynamicSummary}</p>

          <h2>Core Relationship Strengths</h2>
          <ul>
            {guide.topStrengths.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>

          <h2>Growth Points &amp; Practical Navigation</h2>
          <ul>
            {guide.growthWatchOuts.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
          <p>{guide.practicalAdvice}</p>
        </section>

        {/* Deep 9-cell Nakshatra Match Bridge */}
        <section className="card" style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <div>
              <div className="eyebrow">Precision 36-Point Refinement</div>
              <h2 className="serif-title" style={{ fontSize: 23, color: 'var(--gold)', marginTop: 4 }}>
                Nakshatra Pairings Inside {signA.englishName} &amp; {signB.englishName}
              </h2>
            </div>
            <a href="/tools/kundli-milan/" className="btn btn-outline" style={{ fontSize: 13 }}>
              <HeartHandshake size={14} /> Exact Birth Chart Gun Milan
            </a>
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 12 }}>
            Real Vedic compatibility depends on which of the 3 constituent Nakshatras holds each partner’s Moon. Click any pair below for bidirectional Tara Bala and Nadi Bhanga details:
          </p>
          <div className="grid-3" style={{ gap: 10 }}>
            {guide.subNakshatraSamples.map((sub) => (
              <a
                key={`${sub.nakAName}-${sub.nakBName}`}
                href={`/kundli-matching/${sub.canonicalSlug}/`}
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--bg-well)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 3,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13.5 }}>
                  <strong style={{ color: 'var(--text-main)' }}>
                    {sub.nakAName} + {sub.nakBName}
                  </strong>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--teal)' }}>
                    {sub.totalPoints}/36
                  </span>
                </div>
                <span style={{ fontSize: 12, color: 'var(--gold)' }}>{sub.verdict} →</span>
              </a>
            ))}
          </div>
        </section>

        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 8 }}>
            Frequently Asked Questions
          </h2>
          {guide.faqs.map((faq) => (
            <div key={faq.question} className="faq-item">
              <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-main)', marginBottom: 4 }}>{faq.question}</h3>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{faq.answer}</p>
            </div>
          ))}
        </section>

        <section className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Go Beyond Sign Sun/Moon Stereotypes</div>
            <div className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)', marginTop: 4 }}>
              Synthesize your D9 Navamsha &amp; 7th Lord with AI Kundli
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 8, fontSize: 13 }}>
              <a href={`/zodiac-signs/${signA.slug}/`} style={{ color: 'var(--teal)' }}>
                <CheckCircle2 size={12} style={{ verticalAlign: 'middle' }} /> {signA.englishName} Guide
              </a>
              {signA.slug !== signB.slug && (
                <a href={`/zodiac-signs/${signB.slug}/`} style={{ color: 'var(--teal)' }}>
                  <CheckCircle2 size={12} style={{ verticalAlign: 'middle' }} /> {signB.englishName} Guide
                </a>
              )}
            </div>
          </div>
          <a href={buildAppHref({ tab: 'ask', prompt: aiPrompt })} className="btn btn-primary">
            <Sparkles size={14} /> Check Compatibility in AI Kundli <ArrowRight size={14} />
          </a>
        </section>
      </div>
    </SiteLayout>
  );
};
