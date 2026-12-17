import React from 'react';
import { Sparkles, ArrowRight, ArrowLeft, ShieldCheck, HeartHandshake } from 'lucide-react';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { buildAppHref } from '../config.ts';
import {
  NAKSHATRA_GUIDES,
  YOGA_GUIDES,
  type NakshatraGuideEntry,
  type YogaGuideEntry,
} from '../data/jyotishCatalog.ts';
import { NAKSHATRA_MATCH_MATRIX } from '../data/compatibilityCatalog.ts';

export const NakshatraIndexPage: React.FC = () => {
  return (
    <SiteLayout activePath="/nakshatras/">
      <div className="site-container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Nakshatras</span>
        </nav>

        <header style={{ marginBottom: 28 }}>
          <div className="eyebrow">27 Vedic Lunar Mansions</div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--gold)', marginTop: 6 }}>
            Nakshatra &amp; Pada Reference Guide
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 700 }}>
            Explore zodiacal spans, planetary rulers, deities, Avakahada classifications, Navamsha Padas, and traditional naming syllables across all 27 Nakshatras.
          </p>
        </header>

        <div className="grid-3">
          {NAKSHATRA_GUIDES.map((n) => (
            <a key={n.slug} href={`/nakshatras/${n.slug}/`} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <span className="badge badge-teal">#{n.index + 1} · {n.lord}</span>
                <span style={{ color: 'var(--text-muted)' }}>{n.gana} · {n.nadi}</span>
              </div>
              <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--text-main)', marginTop: 4 }}>{n.name}</h2>
              <div style={{ fontSize: 12.5, color: 'var(--gold)' }}>{n.rashiSpan}</div>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', flex: 1 }}>{n.summary}</p>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Padas: {n.padas.join(' · ')}
              </div>
            </a>
          ))}
        </div>
      </div>
    </SiteLayout>
  );
};

export const NakshatraDetailPage: React.FC<{ nak: NakshatraGuideEntry }> = ({ nak }) => {
  const aiPrompt = `Explain ${nak.name} Nakshatra traits, Pada ${nak.padas.join('/')} nuances, and how planets in ${nak.name} behave in my birth chart.`;
  const prevNak = NAKSHATRA_GUIDES[(nak.index + 26) % 27]!;
  const nextNak = NAKSHATRA_GUIDES[(nak.index + 1) % 27]!;
  const partnerScores = NAKSHATRA_GUIDES.map((other) => {
    const m = NAKSHATRA_MATCH_MATRIX.get(`${nak.slug}:${other.slug}`);
    return {
      other,
      canonicalSlug: m?.slug ?? `${nak.slug}-and-${other.slug}`,
      score: m?.score ?? 18,
      verdict: m?.verdict ?? 'Average',
    };
  }).sort((a, b) => b.score - a.score);
  return (
    <SiteLayout activePath={`/nakshatras/${nak.slug}/`}>
      <div className="site-container" style={{ maxWidth: 860 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <a href="/nakshatras/">Nakshatras</a>
          <span>/</span>
          <span>{nak.name}</span>
        </nav>

        <header style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <span className="badge badge-teal">Nakshatra #{nak.index + 1}</span>
            <span className="badge badge-gold">Lord: {nak.lord}</span>
            <span className="badge">Deity: {nak.deity}</span>
          </div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--text-main)' }}>
            {nak.name} Nakshatra — Meaning, 4 Padas &amp; Compatibility
          </h1>
          <p style={{ fontSize: 15, color: 'var(--gold)', marginTop: 6 }}>
            {nak.rashiSpan} · Symbol: {nak.symbol}
          </p>
        </header>

        <aside className="quick-answer-box">
          <div className="eyebrow" style={{ marginBottom: 4 }}>Quick Reference</div>
          <p style={{ margin: 0, fontSize: 15, color: 'var(--text-main)' }}>{nak.summary}</p>
        </aside>

        <div className="card" style={{ marginBottom: 22 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 10 }}>
            Avakahada Attributes &amp; Classification
          </h2>
          <table className="data-table" style={{ margin: 0 }}>
            <tbody>
              <tr><th>Planetary Ruler (Vimshottari)</th><td>{nak.lord}</td></tr>
              <tr><th>Presiding Deity</th><td>{nak.deity}</td></tr>
              <tr><th>Gana (Temperament)</th><td>{nak.gana}</td></tr>
              <tr><th>Nadi (Constitution)</th><td>{nak.nadi}</td></tr>
              <tr><th>Yoni Animal</th><td>{nak.yoni}</td></tr>
            </tbody>
          </table>
        </div>

        <div className="card" style={{ marginBottom: 22 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 10 }}>
            All 4 Padas (Navamsha &amp; Baby Naming Aksharas)
          </h2>
          <table className="data-table" style={{ margin: 0 }}>
            <thead>
              <tr>
                <th>Pada (Quarter)</th>
                <th>Navamsha Sign (D9)</th>
                <th>Naming Syllable (Akshara)</th>
              </tr>
            </thead>
            <tbody>
              {[0, 1, 2, 3].map((idx) => (
                <tr key={idx}>
                  <td><strong>Pada {idx + 1}</strong></td>
                  <td>{nak.navamshaPadas[idx]}</td>
                  <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--teal)' }}>{nak.padas[idx]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="prose" style={{ marginBottom: 24 }}>
          <h2>Deity Lore &amp; Inner Psychology</h2>
          <p>{nak.mythologyStory}</p>
          <h2>Starting Vimshottari Mahadasha &amp; Growth Rhythm</h2>
          <p>
            Whenever your natal Moon occupies {nak.name} ({nak.rashiSpan}), life opens under the{' '}
            <a href={`/dasha/${nak.lord.toLowerCase()}-mahadasha/`}>{nak.lord} Mahadasha</a> cycle. Rather than treating every star sign trait as permanent, watch how your Moon&apos;s exact Pada (1 through 4) shifts Navamsha expression across {nak.navamshaPadas.join(', ')}.
          </p>
          <h2>Practical Life Guidance</h2>
          <p>{nak.practicalAdvice}</p>
        </div>

        <div className="grid-2" style={{ marginBottom: 24 }}>
          <div className="card">
            <h3 className="serif-title" style={{ fontSize: 19, color: 'var(--gold)', marginBottom: 6 }}>Career &amp; Skills</h3>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{nak.careerThemes}</p>
          </div>
          <div className="card">
            <h3 className="serif-title" style={{ fontSize: 19, color: 'var(--teal)', marginBottom: 6 }}>Relationships &amp; Compatibility</h3>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{nak.relationshipThemes}</p>
            <p style={{ fontSize: 13, marginTop: 8, marginBottom: 0 }}>
              <a href={`/kundli-matching/#nak-${nak.slug}`} style={{ color: 'var(--gold)', fontWeight: 600 }}>
                See full {nak.name} Ashtakoota matching index →
              </a>
            </p>
          </div>
        </div>

        <section className="card" style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)' }}>
              <HeartHandshake size={18} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 7 }} />
              {nak.name} Marriage Compatibility Across All 27 Nakshatras
            </h2>
            <a href="/tools/kundli-milan/" className="badge badge-gold">Check Exact Birth Kundli Milan →</a>
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 12 }}>
            Sorted highest to lowest by classical 36-point Ashtakoota Gun Milan score. Click any pair to inspect bidirectional order sensitivity, Tara Bala, and Nadi Bhanga rules:
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 8 }}>
            {partnerScores.map(({ other, canonicalSlug, score }) => (
              <a
                key={other.slug}
                href={`/kundli-matching/${canonicalSlug}/`}
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'var(--bg-well)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 13,
                }}
              >
                <span style={{ color: 'var(--text-main)' }}>{other.name}</span>
                <span style={{ fontFamily: 'var(--font-mono)', color: score >= 24 ? 'var(--teal)' : score >= 18 ? 'var(--gold)' : 'var(--amber)' }}>
                  {score}/36
                </span>
              </a>
            ))}
          </div>
        </section>

        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 8 }}>
            Frequently Asked Questions
          </h2>
          {nak.faqs.map((faq) => (
            <div key={faq.question} className="faq-item">
              <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-main)', marginBottom: 4 }}>{faq.question}</h3>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{faq.answer}</p>
            </div>
          ))}
        </section>

        <section className="card" style={{ marginBottom: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <a href={`/nakshatras/${prevNak.slug}/`} className="badge">
            <ArrowLeft size={12} /> #{prevNak.index + 1} {prevNak.name}
          </a>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a href="/tools/nakshatra-finder/" className="badge badge-teal">Nakshatra Finder</a>
            <a href="/tools/baby-names/" className="badge badge-gold">Baby Name Syllables</a>
          </div>
          <a href={`/nakshatras/${nextNak.slug}/`} className="badge">
            #{nextNak.index + 1} {nextNak.name} <ArrowRight size={12} />
          </a>
        </section>

        <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Check Your Birth Nakshatra</div>
            <div className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)', marginTop: 4 }}>
              Find your exact Janma Nakshatra &amp; Pada or ask AI Kundli
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/tools/nakshatra-finder/" className="btn btn-outline">Nakshatra Calculator</a>
            <a href={buildAppHref({ tab: 'ask', prompt: aiPrompt })} className="btn btn-primary">
              <Sparkles size={14} /> Ask AI Kundli <ArrowRight size={14} />
            </a>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
};

export const YogaIndexPage: React.FC = () => {
  return (
    <SiteLayout activePath="/yogas/">
      <div className="site-container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Yogas &amp; Doshas</span>
        </nav>

        <header style={{ marginBottom: 28 }}>
          <div className="eyebrow">Classical Parashari &amp; Bhanga Encyclopedia</div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--gold)', marginTop: 6 }}>
            Vedic Yogas &amp; Dosha Cancellations
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 700 }}>
            Understand exact house, sign, and aspect formation rules alongside classical cancellation exceptions—free from fearmongering.
          </p>
        </header>

        <div className="grid-2">
          {YOGA_GUIDES.map((y) => (
            <a key={y.slug} href={`/yogas/${y.slug}/`} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className={`badge ${y.category === 'Dosha' ? 'badge-amber' : 'badge-teal'}`}>{y.category}</span>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{y.planets}</span>
              </div>
              <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--text-main)' }}>{y.name}</h2>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', flex: 1 }}>{y.rule}</p>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--gold)' }}>Read rule &amp; Bhanga checks →</span>
            </a>
          ))}
        </div>
      </div>
    </SiteLayout>
  );
};

export const YogaDetailPage: React.FC<{ yoga: YogaGuideEntry }> = ({ yoga }) => {
  return (
    <SiteLayout activePath={`/yogas/${yoga.slug}/`}>
      <div className="site-container" style={{ maxWidth: 840 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <a href="/yogas/">Yogas &amp; Doshas</a>
          <span>/</span>
          <span>{yoga.name}</span>
        </nav>

        <header style={{ marginBottom: 22 }}>
          <span className={`badge ${yoga.category === 'Dosha' ? 'badge-amber' : 'badge-teal'}`}>{yoga.category}</span>
          <h1 className="serif-title" style={{ fontSize: 36, color: 'var(--text-main)', marginTop: 10 }}>
            {yoga.name}
          </h1>
          <p style={{ fontSize: 14, color: 'var(--gold)', marginTop: 6 }}>
            Participating Factors: {yoga.planets}
          </p>
        </header>

        <aside className="quick-answer-box">
          <div className="eyebrow" style={{ marginBottom: 5 }}>Formation Rule</div>
          <p style={{ margin: 0, fontSize: 15, color: 'var(--text-main)' }}>{yoga.rule}</p>
        </aside>

        <div className="prose">
          <h2>Classical Interpretation</h2>
          <p>{yoga.interpretation}</p>

          <h2>How Astrologers Verify It in Real Charts</h2>
          <p>{yoga.howItManifests}</p>

          <h2>Practical Diagnostic Checklist Before Drawing Conclusions</h2>
          <table>
            <thead>
              <tr>
                <th>Verification Step</th>
                <th>What Experienced Astrologers Check</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>1. Functional Lordship</strong></td>
                <td>Does a participating planet rule Kendra, Trikona, or Lagna for your exact Ascendant, or does it own 6th/8th/12th Dusthana houses?</td>
              </tr>
              <tr>
                <td><strong>2. Shadbala &amp; Combustion</strong></td>
                <td>Does the Yoga-forming planet meet minimum Shadbala Rupas and stand clear of tight solar combustion (&lt;3°) or deep planetary war?</td>
              </tr>
              <tr>
                <td><strong>3. D9 Navamsha Confirmation</strong></td>
                <td>Do the Yoga lords hold supportive, Vargottama, or own-sign dignity inside the D9 harmonic chart, confirming staying power?</td>
              </tr>
              <tr>
                <td><strong>4. Vimshottari &amp; Double Transit Timing</strong></td>
                <td>Is an adult Mahadasha or Antardasha of one of the Yoga planets active while Saturn and Jupiter jointly aspect its natal house?</td>
              </tr>
            </tbody>
          </table>

          <h2>Cancellations, Nuance &amp; Bhanga Rules</h2>
          <p>{yoga.cancellation}</p>
        </div>

        <section className="card" style={{ marginTop: 22 }}>
          <h2 className="serif-title" style={{ fontSize: 20, color: 'var(--gold)', marginBottom: 10 }}>
            Continue Exploring Related Rules &amp; Tools
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <a href="/tools/yoga-calculator/" className="badge badge-gold">Raj Yoga Calculator</a>
            <a href="/tools/navamsha-chart/" className="badge badge-teal">D9 Navamsha Checker</a>
            <a href="/tools/ashtakavarga-calculator/" className="badge">Shadbala &amp; Ashtakavarga</a>
            <a href="/dasha/" className="badge">81 Dasha Timing Guides</a>
            <a href="/vedic-astrology/planets/" className="badge">108 Planet Placements</a>
          </div>
        </section>

        <section className="card" style={{ marginTop: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 8 }}>
            Frequently Asked Questions
          </h2>
          {yoga.faqs.map((faq) => (
            <div key={faq.question} className="faq-item">
              <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-main)', marginBottom: 4 }}>{faq.question}</h3>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{faq.answer}</p>
            </div>
          ))}
        </section>

        <div className="card card-gold" style={{ marginTop: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Check Your Birth Chart</div>
            <div className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)', marginTop: 4 }}>
              Run a deterministic audit or ask AI Kundli
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href={yoga.toolHref} className="btn btn-outline">Check Free Now</a>
            <a href={buildAppHref({ tab: 'ask', prompt: yoga.aiPrompt })} className="btn btn-primary">
              <Sparkles size={14} /> Ask AI Kundli <ArrowRight size={14} />
            </a>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
};

export const MethodologyPage: React.FC = () => {
  return (
    <SiteLayout activePath="/methodology/">
      <div className="site-container" style={{ maxWidth: 860 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Methodology</span>
        </nav>

        <header style={{ marginBottom: 24 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} className="badge badge-teal">
            <ShieldCheck size={14} /> Transparent Jyotish Engineering
          </div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--gold)', marginTop: 10 }}>
            Calculation Standards, Ephemeris &amp; Ethics
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8 }}>
            Astoraya separates exact astronomical computation from classical rule evaluation and evidence-verified AI synthesis—never guessing degrees or generating fear-based upsells.
          </p>
        </header>

        <div className="prose">
          <h2>1. Astronomical &amp; Ephemeris Pipeline</h2>
          <table>
            <thead>
              <tr>
                <th>Parameter</th>
                <th>Astoraya Default Standard</th>
                <th>Supported Alternatives</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Ephemeris Core</strong></td>
                <td>Swiss Ephemeris WASM (server-computed)</td>
                <td>Astronomy Engine fallback</td>
              </tr>
              <tr>
                <td><strong>Ayanamsha</strong></td>
                <td>Chitra Paksha (Lahiri)</td>
                <td>KP New, KP Old, B.V. Raman, Yukteshwar</td>
              </tr>
              <tr>
                <td><strong>Lunar Nodes</strong></td>
                <td>Mean Node (Rahu/Ketu)</td>
                <td>Evaluated consistently across D1–D60</td>
              </tr>
              <tr>
                <td><strong>House Systems</strong></td>
                <td>Whole-Sign Parashari Bhava</td>
                <td>Sripati Bhava Chalit &amp; KP Placidus Cusps</td>
              </tr>
              <tr>
                <td><strong>Strength &amp; Timing</strong></td>
                <td>6-fold Shadbala, Bhinna/Sarva Ashtakavarga, Vimshottari (3-level)</td>
                <td>Yogini Dasha, Jaimini Chara Dasha, Tajaka Varshaphal</td>
              </tr>
            </tbody>
          </table>

          <h2>2. Classical Texts &amp; Rule Architecture</h2>
          <p>
            Our deterministic rule layer evaluates over 570 structured Parashari, Arudha/Argala, K.N. Rao, and Tajaka rules against your in-memory chart workspace before AI synthesis begins. Every AI Kundli explanation verifies citation IDs against observed tool outputs so planetary positions and house lordships remain strictly grounded.
          </p>

          <h2>3. Ethical Jyotish Standards</h2>
          <ul>
            <li>No fatalistic predictions regarding death, severe calamity, or medical diagnoses.</li>
            <li>Mandatory Bhanga (cancellation) verification alongside Dosha flags such as Mangal Dosha, Kaal Sarp, and Nadi Dosha.</li>
            <li>Zero fear-based gemstone or paid ritual upsells.</li>
          </ul>
        </div>

        <div style={{ marginTop: 28, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <a href="/tools/free-kundli/" className="btn btn-outline">Test Free Kundli Engine</a>
          <a href={buildAppHref({ tab: 'ask' })} className="btn btn-primary">
            <Sparkles size={14} /> Open AI Kundli <ArrowRight size={14} />
          </a>
        </div>
      </div>
    </SiteLayout>
  );
};
