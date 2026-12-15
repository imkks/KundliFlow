import React from 'react';
import { Sparkles, ArrowRight, Compass, Clock, Award } from 'lucide-react';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { buildPlacementsFromNatal, KundliSvg } from '../components/KundliSvg.tsx';
import { buildAppHref } from '../config.ts';
import type { CaseStudyEntry } from '../data/caseStudies.ts';

function cap(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDeg(degInSign: number): string {
  const d = Math.floor(degInSign);
  const m = Math.floor((degInSign - d) * 60);
  return `${d}°${String(m).padStart(2, '0')}′`;
}

export const CaseStudiesHubPage: React.FC<{ studies: CaseStudyEntry[] }> = ({ studies }) => {
  return (
    <SiteLayout activePath="/case-studies/">
      <div className="site-container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Vedic Chart Case Studies</span>
        </nav>

        <header style={{ marginBottom: 28 }}>
          <div className="eyebrow">Ephemeris-Verified Historical Research · Lahiri Ayanamsha</div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--gold)', marginTop: 6 }}>
            Celebrity &amp; Historical Vedic Kundli Case Studies
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 740 }}>
            Every chart below is computed live during build from documented birth data through Astoraya’s deterministic engine—mapping North/South D1 &amp; D9 charts, Yogas, and Vimshottari Dashas against real historical milestones.
          </p>
        </header>

        <div className="grid-2">
          {studies.map((c) => (
            <a key={c.slug} href={`/case-studies/${c.slug}/`} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="badge badge-gold">{c.roleTag}</span>
                <span className="badge badge-teal">{c.lagnaSign} Lagna</span>
              </div>
              <h2 className="serif-title" style={{ fontSize: 25, color: 'var(--text-main)' }}>
                {c.name}
              </h2>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: 0 }}>{c.subtitle}</p>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                Moon: {c.moonSign} · {c.moonNakshatra} (Pada {c.moonPada})
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: 0, flex: 1 }}>
                {c.keyTakeaways[0]}
              </p>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--gold)' }}>
                Inspect D1/D9 Charts &amp; Dasha Milestones →
              </span>
            </a>
          ))}
        </div>
      </div>
    </SiteLayout>
  );
};

export const CaseStudyDetailPage: React.FC<{ study: CaseStudyEntry }> = ({ study }) => {
  const d1Placements = buildPlacementsFromNatal(study.lagnaSignIndex, study.natal.grahas);
  const d9Placements = buildPlacementsFromNatal(study.d9LagnaSignIndex, study.d9Grahas);

  return (
    <SiteLayout activePath={`/case-studies/${study.slug}/`}>
      <div className="site-container" style={{ maxWidth: 960 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <a href="/case-studies/">Case Studies</a>
          <span>/</span>
          <span>{study.name}</span>
        </nav>

        <header style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <span className="badge badge-gold">{study.roleTag}</span>
            <span className="badge badge-teal">{study.lagnaSign} Lagna</span>
            <span className="badge">{study.moonSign} Moon ({study.moonNakshatra})</span>
          </div>
          <h1 className="serif-title" style={{ fontSize: 36, color: 'var(--text-main)' }}>
            {study.name} Birth Chart (Janam Kundli) &amp; Dasha Case Study
          </h1>
          <p style={{ fontSize: 14.5, color: 'var(--text-secondary)', marginTop: 6 }}>
            {study.birthDisplay} · {study.placeDisplay} · <em>{study.roddenNote}</em>
          </p>
        </header>

        <aside className="quick-answer-box">
          <div className="eyebrow" style={{ marginBottom: 5 }}>Engine-Computed Chart Summary (Lahiri Chitra Paksha)</div>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            {study.keyTakeaways.map((t) => (
              <li key={t} style={{ marginBottom: 4, fontSize: 14.5, color: 'var(--text-main)' }}>
                {t}
              </li>
            ))}
          </ul>
        </aside>

        {/* D1 North & D9 Navamsha Diagrams */}
        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 23, color: 'var(--gold)', marginBottom: 14 }}>
            Sidereal Birth Charts: Rashi (D1) &amp; Navamsha (D9)
          </h2>
          <div className="grid-2" style={{ justifyItems: 'center', gap: 20 }}>
            <KundliSvg
              styleMode="north"
              lagnaSignIndex={study.lagnaSignIndex}
              placements={d1Placements}
              title={`D1 Rashi · ${study.lagnaSign} Lagna`}
            />
            <KundliSvg
              styleMode="south"
              lagnaSignIndex={study.d9LagnaSignIndex}
              placements={d9Placements}
              title={`D9 Navamsha · ${study.d9LagnaSign} Lagna`}
            />
          </div>
        </section>

        {/* Historical Milestones vs Computed Dashas */}
        <section className="card" style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Clock size={18} style={{ color: 'var(--teal)' }} />
            <h2 className="serif-title" style={{ fontSize: 23, color: 'var(--gold)' }}>
              Verified Historical Milestones vs. Vimshottari Dasha
            </h2>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>Year</th>
                  <th>Historical Event</th>
                  <th>Running Dasha</th>
                  <th>Astrological Correlation</th>
                </tr>
              </thead>
              <tbody>
                {study.milestones.map((m) => (
                  <tr key={m.year}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--gold)' }}>{m.year}</td>
                    <td><strong>{m.event}</strong></td>
                    <td>
                      <span className="badge badge-teal">
                        {m.runningMahadasha} / {m.runningAntardasha}
                      </span>
                    </td>
                    <td>{m.astrologicalTakeaway}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Planetary Positions Table */}
        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 10 }}>
            Planetary Longitudes, Houses &amp; Nakshatras
          </h2>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>Graha</th>
                  <th>Rashi (D1)</th>
                  <th>Degree</th>
                  <th>House (Lagna)</th>
                  <th>Nakshatra (Pada)</th>
                </tr>
              </thead>
              <tbody>
                {study.natal.grahasList.map((g) => (
                  <tr key={g.name}>
                    <td>
                      <strong>{cap(g.name)}</strong>
                      {g.retrograde ? ' (R)' : ''}
                    </td>
                    <td>{cap(g.sign)}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>{formatDeg(g.degInSign)}</td>
                    <td>House {g.houses.houseFromLagna}</td>
                    <td>{cap(g.nakshatra)} ({g.pada})</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Detected Yogas */}
        {study.detectedYogas.length > 0 && (
          <section className="card" style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <Award size={18} style={{ color: 'var(--gold)' }} />
              <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)' }}>
                Detected Classical Yogas
              </h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {study.detectedYogas.map((y) => (
                <div key={y.id} style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                    <strong style={{ color: 'var(--text-main)' }}>{y.name}</strong>
                    <span className="badge badge-teal">{cap(y.strength)}</span>
                  </div>
                  <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: '4px 0 0' }}>{y.effect || y.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 8 }}>
            Frequently Asked Questions
          </h2>
          {study.faqs.map((faq) => (
            <div key={faq.question} className="faq-item">
              <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-main)', marginBottom: 4 }}>{faq.question}</h3>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{faq.answer}</p>
            </div>
          ))}
        </section>

        <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Explore Your Own Patterns</div>
            <div className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)', marginTop: 4 }}>
              Check your own Yogas, D9 chart &amp; Dashas free
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/tools/free-kundli/" className="btn btn-outline">
              <Compass size={14} /> Free Kundli Tool
            </a>
            <a
              href={buildAppHref({
                tab: 'ask',
                prompt: `Compare my chart's Raja/Dhana Yogas and Dasha potential with classical Jyotish principles shown in case studies like ${study.name}.`,
              })}
              className="btn btn-primary"
            >
              <Sparkles size={14} /> Ask AI Kundli <ArrowRight size={14} />
            </a>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
};
