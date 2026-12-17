import React from 'react';
import { Sparkles, ArrowRight, ArrowLeft, Clock, BookOpen } from 'lucide-react';
import { DASHA_ORDER } from '@astro/engine';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { buildAppHref } from '../config.ts';
import type { DashaPairGuide, MahadashaPillarGuide } from '../data/dashaCatalog.ts';

export const DashaHubPage: React.FC<{ guides: DashaPairGuide[] }> = ({ guides }) => {
  return (
    <SiteLayout activePath="/dasha/">
      <div className="site-container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Vimshottari Mahadasha &amp; Antardasha (81 Guides)</span>
        </nav>

        <header style={{ marginBottom: 28 }}>
          <div className="eyebrow">120-Year Vimshottari Timing Reference · Laghu Parashari &amp; K.N. Rao</div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--gold)', marginTop: 6 }}>
            All 9 Mahadashas &amp; 81 Antardasha Combinations
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 740 }}>
            Explore all 9 planetary Mahadasha pillar guides plus all 81 Antardasha periods with exact Pratyantardasha day tables, mutual house separations, and 12-Ascendant lordship matrices.
          </p>
          <div style={{ marginTop: 16, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/tools/vimshottari-dasha/" className="btn btn-primary">
              <Clock size={14} /> Calculate Your Exact Dasha Timeline
            </a>
            <a href="/blog/vimshottari-mahadasha-antardasha-laghu-parashari-exceptions/" className="btn btn-outline">
              <BookOpen size={14} /> Read Laghu Parashari Exceptions
            </a>
          </div>
        </header>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {DASHA_ORDER.map((mdLord) => {
            const items = guides.filter((g) => g.mdLord === mdLord);
            const first = items[0];
            if (!first) return null;
            return (
              <section key={mdLord} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                  <div>
                    <h2 className="serif-title" style={{ fontSize: 24, color: 'var(--gold)' }}>
                      <a href={`/dasha/${first.mdSlug}/`} style={{ color: 'var(--gold)' }}>
                        {first.mdLabel} Mahadasha ({first.mdTotalYears} Years)
                      </a>
                    </h2>
                    <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                      All 9 Antardasha sub-periods starting with {first.mdLabel}–{first.mdLabel} Swabhukti.
                    </p>
                  </div>
                  <a href={`/dasha/${first.mdSlug}/`} className="btn btn-outline" style={{ fontSize: 12.5 }}>
                    Read {first.mdLabel} Mahadasha Pillar Guide →
                  </a>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: 10 }}>
                  {items.map((item) => (
                    <a
                      key={item.slug}
                      href={`/dasha/${item.slug}/`}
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
                      <strong style={{ fontSize: 14, color: 'var(--text-main)' }}>
                        {item.mdLabel}–{item.adLabel} Antardasha
                      </strong>
                      <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--teal)' }}>
                        {item.exactDurationText}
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

export const MahadashaPillarPage: React.FC<{ guide: MahadashaPillarGuide }> = ({ guide }) => {
  const aiPrompt = `Evaluate ${guide.label} Mahadasha in my birth chart including its Lagna lordship, D9 Navamsha dignity, Shadbala strength, and upcoming Antardasha shifts.`;
  return (
    <SiteLayout activePath={`/dasha/${guide.slug}/`}>
      <div className="site-container" style={{ maxWidth: 940 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <a href="/dasha/">Vimshottari Dasha</a>
          <span>/</span>
          <span>{guide.label} Mahadasha</span>
        </nav>

        <header style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <span className="badge badge-teal">{guide.totalYears}-Year Mahadasha</span>
            <span className="badge badge-gold">{guide.sanskrit}</span>
            <span className="badge">Birth Stars: {guide.nakshatras.join(', ')}</span>
          </div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--text-main)' }}>
            {guide.label} Mahadasha ({guide.totalYears} Years) — Effects, Phases &amp; 9 Antardashas
          </h1>
          <p style={{ fontSize: 15, color: 'var(--text-secondary)', marginTop: 6 }}>
            Complete Laghu Parashari overview and sub-period sequence for {guide.label} Mahadasha
          </p>
        </header>

        <aside className="quick-answer-box">
          <div className="eyebrow" style={{ marginBottom: 5 }}>Macro Summary</div>
          <p style={{ margin: 0, fontSize: 15.5, color: 'var(--text-main)' }}>{guide.quickAnswer}</p>
        </aside>

        <section className="prose" style={{ marginBottom: 26 }}>
          <h2>Core Curriculum of {guide.label} Mahadasha</h2>
          <p>{guide.overview}</p>

          <div className="grid-2" style={{ marginTop: 14 }}>
            <div className="card">
              <div className="eyebrow" style={{ color: 'var(--teal)', marginBottom: 6 }}>When {guide.label} Thrives</div>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{guide.whenItThrives}</p>
            </div>
            <div className="card">
              <div className="eyebrow" style={{ color: 'var(--amber)', marginBottom: 6 }}>When It Asks for Patience</div>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{guide.whenItTests}</p>
            </div>
          </div>

          <h2>Practical Grounding Guidance</h2>
          <p>{guide.groundingPractice}</p>
        </section>

        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 23, color: 'var(--gold)', marginBottom: 12 }}>
            All 9 Antardashas Inside {guide.label} Mahadasha
          </h2>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Sub-Period</th>
                  <th>Exact Duration</th>
                  <th>Classical Rule</th>
                </tr>
              </thead>
              <tbody>
                {guide.subPeriods.map((sp, idx) => (
                  <tr key={sp.slug}>
                    <td><strong>#{idx + 1}</strong></td>
                    <td>
                      <a href={`/dasha/${sp.slug}/`} style={{ color: 'var(--gold)', fontWeight: 600 }}>
                        {guide.label}–{sp.adLabel} Antardasha →
                      </a>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--teal)' }}>{sp.exactDurationText}</td>
                    <td style={{ fontSize: 13 }}>{sp.dynamicTag}</td>
                  </tr>
                ))}
              </tbody>
            </table>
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

        <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Check Your Active Sub-Period</div>
            <div className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)', marginTop: 4 }}>
              Calculate your exact {guide.label} Mahadasha dates free
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/tools/vimshottari-dasha/" className="btn btn-outline">
              <Clock size={14} /> Dasha Calculator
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

export const DashaPairDetailPage: React.FC<{ guide: DashaPairGuide }> = ({ guide }) => {
  const aiPrompt = `Analyze my ${guide.mdLabel} Mahadasha and ${guide.adLabel} Antardasha together with my Lagna lordships, house separation between ${guide.mdLabel} and ${guide.adLabel}, D9 Navamsha dignity, and live Double Transit.`;

  return (
    <SiteLayout activePath={`/dasha/${guide.slug}/`}>
      <div className="site-container" style={{ maxWidth: 940 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <a href="/dasha/">Vimshottari Dasha</a>
          <span>/</span>
          <a href={`/dasha/${guide.mdSlug}/`}>{guide.mdLabel} Mahadasha</a>
          <span>/</span>
          <span>
            {guide.mdLabel}–{guide.adLabel}
          </span>
        </nav>

        <header style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <span className="badge badge-teal">Duration: {guide.exactDurationText}</span>
            <span className="badge badge-gold">{guide.relationshipTone}</span>
            <span className="badge">Sub-Period #{guide.sequencePosition} of 9</span>
          </div>
          <h1 className="serif-title" style={{ fontSize: 36, color: 'var(--text-main)' }}>
            {guide.mdLabel} Mahadasha – {guide.adLabel} Antardasha: Meaning &amp; 12-Lagna Guide
          </h1>
          <p style={{ fontSize: 15, color: 'var(--text-secondary)', marginTop: 6 }}>
            Mahadasha Length: {guide.mdTotalYears} Years · Exact Sub-Period: {guide.exactDurationText} ({guide.durationMonthsApprox} months)
          </p>
        </header>

        <aside className="quick-answer-box">
          <div className="eyebrow" style={{ marginBottom: 5 }}>Quick Overview</div>
          <p style={{ margin: 0, fontSize: 15.5, color: 'var(--text-main)' }}>{guide.quickAnswer}</p>
        </aside>

        <section className="prose" style={{ marginBottom: 24 }}>
          <h2>Deep Reading: {guide.mdLabel} &amp; {guide.adLabel} Dynamics</h2>
          <p>{guide.pairSpecificDeepDive}</p>
          <p>{guide.editorialOverview}</p>

          <div className="card" style={{ margin: '16px 0 22px', borderColor: 'var(--border-gold)' }}>
            <div className="eyebrow" style={{ marginBottom: 4 }}>Classical Timing Rule · {guide.dynamicTag}</div>
            <p style={{ margin: 0, fontSize: 14.5, color: 'var(--text-main)' }}>{guide.classicalExceptionNote}</p>
          </div>

          <div className="grid-3" style={{ marginBottom: 24 }}>
            <div className="card">
              <div className="eyebrow" style={{ marginBottom: 6 }}>Career &amp; Finances</div>
              <p style={{ fontSize: 13.8, color: 'var(--text-secondary)', margin: 0 }}>{guide.lifeThemes.careerAndWork}</p>
            </div>
            <div className="card">
              <div className="eyebrow" style={{ marginBottom: 6 }}>Love &amp; Family</div>
              <p style={{ fontSize: 13.8, color: 'var(--text-secondary)', margin: 0 }}>{guide.lifeThemes.relationshipsAndHome}</p>
            </div>
            <div className="card">
              <div className="eyebrow" style={{ marginBottom: 6 }}>Inner Grounding</div>
              <p style={{ fontSize: 13.8, color: 'var(--text-secondary)', margin: 0 }}>{guide.lifeThemes.innerLessons}</p>
            </div>
          </div>

          <h2>4-Step Laghu Parashari Audit Before Predicting Results</h2>
          <ul>
            {guide.diagnosticChecklist.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        {/* Exact 9 Pratyantardasha Timeline */}
        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 23, color: 'var(--gold)', marginBottom: 8 }}>
            All 9 Pratyantardashas Inside {guide.mdLabel}–{guide.adLabel} ({guide.exactDurationText})
          </h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 12 }}>
            Every {guide.mdLabel}–{guide.adLabel} Antardasha unfolds sequentially through nine shorter Pratyantardasha windows:
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Pratyantardasha Wave</th>
                  <th>Exact Length</th>
                  <th>Primary Activation Theme</th>
                </tr>
              </thead>
              <tbody>
                {guide.pratyantardashas.map((pd) => (
                  <tr key={pd.pdLord}>
                    <td><strong>#{pd.order}</strong></td>
                    <td><strong>{guide.mdLabel}–{guide.adLabel}–{pd.pdLabel}</strong></td>
                    <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--teal)', fontSize: 12.5 }}>
                      {pd.durationText} ({pd.daysApprox}d)
                    </td>
                    <td style={{ fontSize: 13 }}>{pd.focusTheme}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Chart Placement Axis Guide */}
        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 10 }}>
            Does {guide.mdLabel} Agree With {guide.adLabel} in Your Birth Chart?
          </h2>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>Distance From {guide.mdLabel} to {guide.adLabel}</th>
                  <th>Practical Quality</th>
                  <th>Astrological Interpretation</th>
                </tr>
              </thead>
              <tbody>
                {guide.axisGuides.map((ax) => (
                  <tr key={ax.axis}>
                    <td><strong>{ax.axis}</strong></td>
                    <td><span className="badge badge-gold">{ax.verdict}</span></td>
                    <td style={{ fontSize: 13.5 }}>{ax.guidance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 23, color: 'var(--gold)', marginBottom: 10 }}>
            {guide.mdLabel}–{guide.adLabel} Functional Roles Across All 12 Lagnas
          </h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 14 }}>
            Find your Ascendant (Lagna) below to see which houses {guide.mdLabel} and {guide.adLabel} govern in your chart.
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>Lagna</th>
                  <th>{guide.mdLabel} (MD) Role</th>
                  <th>{guide.adLabel} (AD) Role</th>
                  <th>Combined Functional Note</th>
                </tr>
              </thead>
              <tbody>
                {guide.lagnaNotes.map((row) => (
                  <tr key={row.lagna}>
                    <td><strong>{row.lagna}</strong></td>
                    <td>{row.mdRole}</td>
                    <td>{row.adRole}</td>
                    <td>{row.combinedOutlook}</td>
                  </tr>
                ))}
              </tbody>
            </table>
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

        <section className="card" style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <h2 className="serif-title" style={{ fontSize: 19, color: 'var(--gold)' }}>
              All 9 Antardashas of {guide.mdLabel} Mahadasha
            </h2>
            <a href={`/dasha/${guide.mdSlug}/`} style={{ fontSize: 13, color: 'var(--teal)', fontWeight: 600 }}>
              Open {guide.mdLabel} Mahadasha Guide →
            </a>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {guide.siblingAntardashas.map((sib) => (
              <a
                key={sib.slug}
                href={`/dasha/${sib.slug}/`}
                className={`badge ${sib.isCurrent ? 'badge-gold' : ''}`}
              >
                {sib.label} ({sib.duration})
              </a>
            ))}
          </div>
        </section>

        <section className="card" style={{ marginBottom: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <a href={`/dasha/${guide.prevLink.slug}/`} className="badge">
            <ArrowLeft size={12} /> {guide.prevLink.label}
          </a>
          <a href="/blog/vimshottari-mahadasha-antardasha-laghu-parashari-exceptions/" className="badge badge-gold">
            Laghu Parashari Dasha Guide
          </a>
          <a href={`/dasha/${guide.nextLink.slug}/`} className="badge">
            {guide.nextLink.label} <ArrowRight size={12} />
          </a>
        </section>

        <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Check Your Exact Dates</div>
            <div className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)', marginTop: 4 }}>
              When does {guide.mdLabel}–{guide.adLabel} run in your chart?
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/tools/vimshottari-dasha/" className="btn btn-outline">
              <Clock size={14} /> Dasha Calculator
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
