import React from 'react';
import { Sparkles, ArrowRight, HeartHandshake, BookOpen, ShieldCheck, ArrowLeftRight } from 'lucide-react';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { buildAppHref } from '../config.ts';
import { NAKSHATRA_GUIDES } from '../data/jyotishCatalog.ts';
import type { NakshatraCompatibilityGuide } from '../data/compatibilityCatalog.ts';

function verdictBadgeClass(verdict: string): string {
  if (verdict === 'Excellent' || verdict === 'Good') return 'badge-teal';
  if (verdict === 'Average') return 'badge-gold';
  return 'badge-amber';
}

export const CompatibilityHubPage: React.FC<{ guides: NakshatraCompatibilityGuide[] }> = ({ guides }) => {
  return (
    <SiteLayout activePath="/kundli-matching/">
      <div className="site-container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Nakshatra Marriage Compatibility ({guides.length} Canonical Pairs)</span>
        </nav>

        <header style={{ marginBottom: 28 }}>
          <div className="eyebrow">36-Point Ashtakoota Matrix · Forward &amp; Reverse Roles Evaluated</div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--gold)', marginTop: 6 }}>
            Nakshatra Compatibility &amp; Gun Milan Directory ({guides.length} Canonical Pairs)
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 760 }}>
            Every canonical pair below evaluates BOTH partner orders side-by-side (`A → B` and `B → A`), exact 1–9 Tara Bala quality, 14×14 Yoni compatibility, Bhakoot Rashi distances, and Chatur/Pancha-Naadi cancellations—with zero signup required.
          </p>
          <div style={{ marginTop: 16, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/tools/kundli-milan/" className="btn btn-primary">
              <HeartHandshake size={14} /> Run Exact Birth-Chart Kundli Milan
            </a>
            <a href="/blog/kundli-milan-36-guna-ashtakoota-and-nadi-exceptions/" className="btn btn-outline">
              <BookOpen size={14} /> Read Nadi &amp; Bhakoot Exceptions
            </a>
          </div>
        </header>

        <section className="card" style={{ marginBottom: 26 }}>
          <h2 className="serif-title" style={{ fontSize: 21, color: 'var(--gold)', marginBottom: 10 }}>
            Jump to Starting Nakshatra Group
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {NAKSHATRA_GUIDES.map((n) => (
              <a key={n.slug} href={`#nak-${n.slug}`} className="badge">
                {n.index + 1}. {n.name}
              </a>
            ))}
          </div>
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {NAKSHATRA_GUIDES.map((nakA) => {
            const pairs = guides.filter((g) => g.nakA.index === nakA.index || g.nakB.index === nakA.index);
            const topPairs = [...pairs]
              .sort((a, b) => b.primaryResult.totalPoints - a.primaryResult.totalPoints)
              .slice(0, 5);
            const directCanonicalPairs = guides.filter((g) => g.nakA.index === nakA.index);
            return (
              <section key={nakA.slug} id={`nak-${nakA.slug}`} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                  <div>
                    <h2 className="serif-title" style={{ fontSize: 24, color: 'var(--gold)' }}>
                      #{nakA.index + 1} {nakA.name} Nakshatra Compatibility
                    </h2>
                    <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {nakA.gana} Gana · {nakA.nadi} Nadi · {nakA.yoni} Yoni · Lord: {nakA.lord}
                    </p>
                  </div>
                  <a href={`/nakshatras/${nakA.slug}/`} className="btn btn-outline" style={{ fontSize: 12.5 }}>
                    Full {nakA.name} Guide &amp; 27 Matches
                  </a>
                </div>

                <div style={{ marginBottom: 12 }}>
                  <div className="eyebrow" style={{ marginBottom: 8 }}>Top Ashtakoota Matches for {nakA.name}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {topPairs.map((p) => (
                      <a key={p.slug} href={`/kundli-matching/${p.slug}/`} className={`badge ${verdictBadgeClass(p.primaryResult.verdict)}`}>
                        {p.nakA.name} + {p.nakB.name} ({p.primaryResult.totalPoints}/36)
                      </a>
                    ))}
                  </div>
                </div>

                {directCanonicalPairs.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: 8 }}>
                    {directCanonicalPairs.map((p) => (
                      <a
                        key={p.slug}
                        href={`/kundli-matching/${p.slug}/`}
                        style={{
                          padding: '8px 11px',
                          borderRadius: 9,
                          background: 'var(--bg-well)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: 13,
                        }}
                      >
                        <span style={{ color: 'var(--text-main)', fontWeight: 500 }}>
                          {p.nakA.name} + {p.nakB.name}
                        </span>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--teal)' }}>
                          {p.primaryResult.totalPoints}/36
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </SiteLayout>
  );
};

export const CompatibilityDetailPage: React.FC<{ guide: NakshatraCompatibilityGuide }> = ({ guide }) => {
  const { nakA, nakB, primaryResult, reverseResult } = guide;
  const aiPrompt = `Compare full birth charts beyond Ashtakoota (${primaryResult.totalPoints}/36) for ${nakA.name} and ${nakB.name}: inspect 7th house strength, D9 Navamsha synastry, Mangal Dosha parity, and active Dashas.`;

  return (
    <SiteLayout activePath={`/kundli-matching/${guide.slug}/`}>
      <div className="site-container" style={{ maxWidth: 960 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <a href="/kundli-matching/">Kundli Matching</a>
          <span>/</span>
          <span>
            {nakA.name} &amp; {nakB.name}
          </span>
        </nav>

        <header style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <span className={`badge ${verdictBadgeClass(primaryResult.verdict)}`}>
              Score: {primaryResult.totalPoints} / 36 ({primaryResult.verdict})
            </span>
            <span className="badge badge-gold">
              {guide.primarySignALabel} + {guide.primarySignBLabel}
            </span>
            <span className="badge">
              {nakA.gana} × {nakB.gana} Gana
            </span>
            <span className="badge badge-teal">
              Tara: {guide.taraAtoB.name.split(' ')[0]} / {guide.taraBtoA.name.split(' ')[0]}
            </span>
          </div>
          <h1 className="serif-title" style={{ fontSize: 36, color: 'var(--text-main)' }}>
            {nakA.name} &amp; {nakB.name} Nakshatra Compatibility — {primaryResult.totalPoints}/36 Gun Milan
          </h1>
          <p style={{ fontSize: 15, color: 'var(--text-secondary)', marginTop: 6 }}>
            {nakA.name} ({nakA.lord}, {nakA.nadi} Nadi, {nakA.yoni}) paired with {nakB.name} ({nakB.lord}, {nakB.nadi} Nadi, {nakB.yoni})
          </p>
        </header>

        <aside className="quick-answer-box">
          <div className="eyebrow" style={{ marginBottom: 5 }}>Ashtakoota Summary</div>
          <p style={{ margin: 0, fontSize: 15.5, color: 'var(--text-main)' }}>{guide.quickAnswer}</p>
        </aside>

        {/* Bidirectional Comparison Matrix */}
        <section className="card" style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <h2 className="serif-title" style={{ fontSize: 23, color: 'var(--gold)' }}>
              8-Fold Ashtakoota Breakdown (Both Partner Orders)
            </h2>
            {nakA.index !== nakB.index && (
              <span className="badge badge-gold">
                <ArrowLeftRight size={12} /> {nakA.name}→{nakB.name}: {primaryResult.totalPoints}/36 vs {nakB.name}→{nakA.name}: {reverseResult.totalPoints}/36
              </span>
            )}
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 12 }}>
            {guide.orderDifferenceNote}
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>Koota Factor</th>
                  <th>{nakA.name} → {nakB.name}</th>
                  {nakA.index !== nakB.index && <th>{nakB.name} → {nakA.name}</th>}
                  <th>Analytical Basis</th>
                </tr>
              </thead>
              <tbody>
                {primaryResult.kootas.map((k, idx) => {
                  const rk = reverseResult.kootas[idx];
                  return (
                    <tr key={k.name}>
                      <td><strong>{k.name}</strong></td>
                      <td style={{ fontFamily: 'var(--font-mono)', color: k.points === 0 ? 'var(--amber)' : 'var(--teal)' }}>
                        {k.points} / {k.maxPoints}
                      </td>
                      {nakA.index !== nakB.index && (
                        <td style={{ fontFamily: 'var(--font-mono)', color: rk?.points === 0 ? 'var(--amber)' : 'var(--teal)' }}>
                          {rk?.points} / {rk?.maxPoints}
                        </td>
                      )}
                      <td>{k.note}</td>
                    </tr>
                  );
                })}
                <tr>
                  <td><strong>Total Ashtakoota Score</strong></td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--gold)' }}>
                    {primaryResult.totalPoints} / 36 ({primaryResult.verdict})
                  </td>
                  {nakA.index !== nakB.index && (
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--gold)' }}>
                      {reverseResult.totalPoints} / 36 ({reverseResult.verdict})
                    </td>
                  )}
                  <td>Combined 8-factor Gun Milan score</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Bidirectional Tara Bala Section */}
        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 12 }}>
            Bidirectional Tara Bala &amp; Planetary Ruling Pair
          </h2>
          <div className="grid-2" style={{ gap: 14, marginBottom: 14 }}>
            <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
              <div className="eyebrow">{nakA.name} → {nakB.name}: {guide.taraAtoB.name}</div>
              <div style={{ fontWeight: 600, color: 'var(--teal)', marginTop: 4 }}>{guide.taraAtoB.quality}</div>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: '4px 0 0' }}>{guide.taraAtoB.meaning}</p>
            </div>
            <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
              <div className="eyebrow">{nakB.name} → {nakA.name}: {guide.taraBtoA.name}</div>
              <div style={{ fontWeight: 600, color: 'var(--gold)', marginTop: 4 }}>{guide.taraBtoA.quality}</div>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: '4px 0 0' }}>{guide.taraBtoA.meaning}</p>
            </div>
          </div>
          <p style={{ fontSize: 14.5, color: 'var(--text-main)', margin: 0 }}>
            <strong>Dasha Lord Synergy ({nakA.lord} + {nakB.lord}):</strong> {guide.lordPairInsight}
          </p>
        </section>

        {guide.alternateVariants.length > 0 && (
          <section className="card" style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <ShieldCheck size={16} style={{ color: 'var(--teal)' }} />
              <h2 className="serif-title" style={{ fontSize: 21, color: 'var(--teal)' }}>
                Rashi-Boundary Variations (For Cusp Padas)
              </h2>
            </div>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 12 }}>
              Because {nakA.name} or {nakB.name} spans two zodiac signs, shifting between Pada signs alters Graha Maitri and Bhakoot points as shown below:
            </p>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th>{nakA.name} Moon Sign</th>
                    <th>{nakB.name} Moon Sign</th>
                    <th>Total Gunas</th>
                    <th>Bhakoot</th>
                    <th>Nadi</th>
                  </tr>
                </thead>
                <tbody>
                  {guide.alternateVariants.map((v) => (
                    <tr key={`${v.signALabel}-${v.signBLabel}`}>
                      <td>{v.signALabel}</td>
                      <td>{v.signBLabel}</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>
                        <strong>{v.totalPoints}/36</strong> ({v.verdict})
                      </td>
                      <td>{v.bhakootPoints}/7</td>
                      <td>{v.nadiPoints}/8 ({v.nadiNote})</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="prose" style={{ marginBottom: 24 }}>
          <h2>Deity Archetypes &amp; Relationship Chemistry</h2>
          <p>{guide.deityDynamic}</p>

          <h2>How {nakA.name} and {nakB.name} Relate Day to Day</h2>
          <p>{guide.relationshipNarrative}</p>

          <h2>Household Communication, Finance &amp; Pada Depth</h2>
          <p>{guide.communicationAndHome}</p>
          <p>{guide.padaGuidance}</p>

          <div className="grid-2" style={{ marginTop: 14 }}>
            <div className="card">
              <div className="eyebrow" style={{ color: 'var(--teal)', marginBottom: 8 }}>Key Relationship Strengths</div>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {guide.strengthHighlights.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="card">
              <div className="eyebrow" style={{ color: 'var(--amber)', marginBottom: 8 }}>Classical Verification Checklist</div>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {guide.watchoutGuidance.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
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

        {guide.topRelatedLinks.length > 0 && (
          <section className="card" style={{ marginBottom: 22 }}>
            <h2 className="serif-title" style={{ fontSize: 19, color: 'var(--gold)', marginBottom: 10 }}>
              Top Compatible Matches for {nakA.name} &amp; {nakB.name}
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {guide.topRelatedLinks.map((lnk) => (
                <a key={lnk.slug} href={`/kundli-matching/${lnk.slug}/`} className="badge badge-teal">
                  {lnk.label} ({lnk.score}/36)
                </a>
              ))}
            </div>
          </section>
        )}

        <section className="card" style={{ marginBottom: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a href={`/nakshatras/${nakA.slug}/`} className="badge badge-gold">{nakA.name} Traits</a>
            {nakA.slug !== nakB.slug && (
              <a href={`/nakshatras/${nakB.slug}/`} className="badge badge-gold">{nakB.name} Traits</a>
            )}
            <a href="/tools/mangal-dosha/" className="badge">Mangal Dosha Checker</a>
          </div>
          <a href="/blog/kundli-milan-36-guna-ashtakoota-and-nadi-exceptions/" className="badge badge-teal">
            Nadi &amp; Bhakoot Exceptions
          </a>
        </section>

        <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Check Both Birth Charts Together</div>
            <div className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)', marginTop: 4 }}>
              Run full birth-time Kundli Milan + Mangal Dosha audit
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/tools/kundli-milan/" className="btn btn-outline">
              <HeartHandshake size={14} /> Free Kundli Milan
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
