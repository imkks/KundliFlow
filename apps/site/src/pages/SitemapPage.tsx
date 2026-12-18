import React from 'react';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { TOOL_PAGES } from './ToolPage.tsx';
import { NAKSHATRA_GUIDES, YOGA_GUIDES } from '../data/jyotishCatalog.ts';
import { ZODIAC_SIGN_GUIDES } from '../data/zodiacCatalog.ts';
import type { ParsedBlogPost } from '../lib/markdown.ts';
import type { CityPanchangSnapshot } from '../data/programmaticCatalog.ts';
import type { CaseStudyEntry } from '../data/caseStudies.ts';
import { SITEMAP_CLUSTERS } from '../ssg/sitemap.ts';

interface SitemapPageProps {
  posts: ParsedBlogPost[];
  cityPanchangs: CityPanchangSnapshot[];
  caseStudies: CaseStudyEntry[];
  totalPagesCount: number;
}

export const SitemapPage: React.FC<SitemapPageProps> = ({
  posts,
  cityPanchangs,
  caseStudies,
  totalPagesCount,
}) => {
  return (
    <SiteLayout activePath="/sitemap/">
      <div className="site-container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>HTML Sitemap</span>
        </nav>

        <header style={{ marginBottom: 28 }}>
          <div className="eyebrow">Site Directory · {totalPagesCount} Indexable Pages</div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--gold)', marginTop: 6 }}>
            Astoraya Complete Sitemap &amp; Guide Index
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 760 }}>
            Navigate all {TOOL_PAGES.length} free Vedic calculators, classical research articles, historical chart case studies, Nakshatra references, and city Panchangs—or inspect our modular{' '}
            <a href="/sitemap.xml" style={{ color: 'var(--teal)', fontWeight: 600 }}>XML Sitemap Index</a> and{' '}
            <a href="/llms.txt" style={{ color: 'var(--teal)', fontWeight: 600 }}>llms.txt</a>.
          </p>
        </header>

        <div className="grid-2" style={{ gap: 22, marginBottom: 24 }}>
          <section className="card">
            <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 12 }}>
              1. Free Calculators ({TOOL_PAGES.length}) &amp; AI Astrology
            </h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14 }}>
              <li><a href="/ai-astrology/"><strong>AI Astrologer Online (Ask Questions)</strong></a></li>
              <li><a href="/horoscope/"><strong>Daily Horoscope 2026 (All 12 Zodiac Signs)</strong></a></li>
              <li><a href="/tools/"><strong>All {TOOL_PAGES.length} Calculators Hub</strong></a></li>
              {TOOL_PAGES.map((t) => (
                <li key={t.slug}>
                  <a href={`/tools/${t.slug}/`}>{t.headline}</a>
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 12 }}>
              2. Articles &amp; Historical Case Studies ({posts.length + caseStudies.length})
            </h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14 }}>
              <li><a href="/blog/"><strong>Vedic Astrology Blog Index</strong></a></li>
              {posts.map((p) => (
                <li key={p.frontmatter.slug}>
                  <a href={`/blog/${p.frontmatter.slug}/`}>{p.frontmatter.title}</a>
                </li>
              ))}
              <li style={{ marginTop: 6 }}><a href="/case-studies/"><strong>Historical Chart Case Studies Hub</strong></a></li>
              {caseStudies.map((c) => (
                <li key={c.slug}>
                  <a href={`/case-studies/${c.slug}/`}>{c.name} ({c.lagnaSign} Lagna)</a>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="grid-2" style={{ gap: 22, marginBottom: 24 }}>
          <section className="card">
            <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 12 }}>
              3. Programmatic Encyclopedia Hubs
            </h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 7, fontSize: 14 }}>
              <li><a href="/zodiac-signs/"><strong>12 Vedic Zodiac Signs (Sidereal Rashis)</strong></a></li>
              <li style={{ listStyle: 'none', marginLeft: -18, marginBottom: 4 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {ZODIAC_SIGN_GUIDES.map((z) => (
                    <a key={z.slug} href={`/zodiac-signs/${z.slug}/`} className="badge" style={{ fontSize: 12 }}>
                      {z.englishName} ({z.sanskritName})
                    </a>
                  ))}
                </div>
              </li>
              <li><a href="/vedic-astrology/planets/"><strong>108 Planet-in-House Guides</strong> (12-Lagna Matrix)</a></li>
              <li><a href="/vedic-astrology/house-lords/"><strong>144 House-Lord-in-House Guides</strong> (Bhavesha Phala)</a></li>
              <li><a href="/dasha/"><strong>9 Mahadasha Pillars &amp; 81 Antardasha Guides</strong></a></li>
              <li><a href="/zodiac-compatibility/"><strong>78 Canonical Zodiac Love Compatibility Pairs</strong> (12×12 Bhakoot)</a></li>
              <li><a href="/kundli-matching/"><strong>378 Canonical Nakshatra Matching Pairs</strong> (Bidirectional 36-Pt)</a></li>
              <li><a href="/yogas/"><strong>Classical Yogas &amp; Dosha Cancellations</strong></a></li>
              {YOGA_GUIDES.map((y) => (
                <li key={y.slug} style={{ fontSize: 13.5 }}>
                  <a href={`/yogas/${y.slug}/`}>{y.name}</a>
                </li>
              ))}
              <li><a href="/about/"><strong>About Astoraya &amp; Editorial Ethics</strong></a></li>
              <li><a href="/compare/"><strong>Astoraya vs Chatbots &amp; Portals Comparison</strong></a></li>
              <li><a href="/embed/"><strong>Free Astrology Widgets &amp; Embeds</strong></a></li>
              <li><a href="/methodology/"><strong>Calculation Methodology &amp; Ephemeris Standards</strong></a></li>
            </ul>
          </section>

          <section className="card">
            <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 12 }}>
              4. City Panchangs ({cityPanchangs.length}) &amp; Crawlers
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 16 }}>
              <a href="/panchang/" className="badge badge-gold">All Cities</a>
              {cityPanchangs.map((c) => (
                <a key={c.city.id} href={`/panchang/${c.city.id}/`} className="badge">
                  {c.city.name}
                </a>
              ))}
            </div>
            <div className="eyebrow" style={{ marginBottom: 8 }}>Modular XML Sitemaps</div>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
              <li><a href="/sitemap.xml">Root Sitemap Index (`sitemap.xml`)</a></li>
              {SITEMAP_CLUSTERS.map((cl) => (
                <li key={cl.filename}>
                  <a href={`/${cl.filename}`}>{cl.filename}</a> — {cl.label}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)' }}>
              5. All 27 Nakshatra &amp; Matching Guides
            </h2>
            <div style={{ display: 'flex', gap: 10 }}>
              <a href="/nakshatras/" style={{ fontSize: 13, color: 'var(--teal)' }}>Nakshatra Hub →</a>
              <a href="/kundli-matching/" style={{ fontSize: 13, color: 'var(--gold)' }}>729 Compatibility Hub →</a>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 8 }}>
            {NAKSHATRA_GUIDES.map((n) => (
              <div key={n.slug} style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)', fontSize: 13 }}>
                <div>
                  <a href={`/nakshatras/${n.slug}/`} style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                    {n.index + 1}. {n.name}
                  </a>
                </div>
                <div style={{ fontSize: 11.5, marginTop: 2 }}>
                  <a href={`/kundli-matching/#nak-${n.slug}`} style={{ color: 'var(--teal)' }}>
                    27 Marriage Matches →
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </SiteLayout>
  );
};
