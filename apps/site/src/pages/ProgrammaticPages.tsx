import React from 'react';
import { Sparkles, ArrowRight, ArrowLeft, Sun, Compass, Layers, BookOpen } from 'lucide-react';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { buildAppHref } from '../config.ts';
import {
  HOUSE_DOMAINS,
  ORDINAL_HOUSES,
  type PlanetInHouseGuide,
  type LordInHouseGuide,
  type CityPanchangSnapshot,
} from '../data/programmaticCatalog.ts';

function cap(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const PlanetsHubPage: React.FC<{ guides: PlanetInHouseGuide[] }> = ({ guides }) => {
  const planetsOrder = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'] as const;

  return (
    <SiteLayout activePath="/vedic-astrology/planets/">
      <div className="site-container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Planets in Houses (108 Placements)</span>
        </nav>

        <header style={{ marginBottom: 28 }}>
          <div className="eyebrow">Classical BPHS Bhava Phala + 12-Lagna Matrix</div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--gold)', marginTop: 6 }}>
            9 Planets Across All 12 Houses (108 Guides)
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 740 }}>
            Every planet behaves differently depending on Ascendant lordship, sign dignity, Digbala, and Navamsha confirmation. Explore all 108 planetary placements below.
          </p>
        </header>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {planetsOrder.map((p) => {
            const items = guides.filter((g) => g.planet === p).sort((a, b) => a.house - b.house);
            const first = items[0];
            if (!first) return null;
            return (
              <section key={p} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                  <div>
                    <h2 className="serif-title" style={{ fontSize: 24, color: 'var(--gold)' }}>
                      {first.planetLabel} ({first.sanskritName}) in Houses 1–12
                    </h2>
                    <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                      Natural Karaka of {first.karakatwa}.
                    </p>
                  </div>
                  <a href="/tools/free-kundli/" className="btn btn-outline" style={{ fontSize: 12.5 }}>
                    Check {first.planetLabel} in Your Chart
                  </a>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
                  {items.map((item) => (
                    <a
                      key={item.slug}
                      href={`/vedic-astrology/planets/${item.slug}/`}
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
                        {item.planetLabel} in {item.ordinal} House
                      </strong>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {HOUSE_DOMAINS[item.house]?.name}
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

export const PlanetInHouseDetailPage: React.FC<{ guide: PlanetInHouseGuide }> = ({ guide }) => {
  const aiPrompt = `Analyze ${guide.planetLabel} in the ${guide.ordinal} house of my chart, including my Ascendant functional nature, D9 Navamsha dignity, aspects, and running Mahadasha.`;
  return (
    <SiteLayout activePath={`/vedic-astrology/planets/${guide.slug}/`}>
      <div className="site-container" style={{ maxWidth: 940 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <a href="/vedic-astrology/planets/">Planets in Houses</a>
          <span>/</span>
          <span>{guide.planetLabel} in {guide.ordinal} House</span>
        </nav>

        <header style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <span className="badge badge-teal">{guide.planetLabel} ({guide.sanskritName})</span>
            <span className="badge badge-gold">{HOUSE_DOMAINS[guide.house]?.name}</span>
            <span className="badge">{guide.digbalaNote}</span>
          </div>
          <h1 className="serif-title" style={{ fontSize: 36, color: 'var(--text-main)' }}>
            {guide.planetLabel} in {guide.ordinal} House in Vedic Astrology — All 12 Lagnas
          </h1>
          <p style={{ fontSize: 15, color: 'var(--text-secondary)', marginTop: 6 }}>
            Classical Source: {guide.source} · Governs {guide.houseDomain}
          </p>
        </header>

        <aside className="quick-answer-box">
          <div className="eyebrow" style={{ marginBottom: 5 }}>Direct Answer (Classical Bhava Phala)</div>
          <p style={{ margin: 0, fontSize: 15.5, color: 'var(--text-main)' }}>{guide.statement}</p>
        </aside>

        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 23, color: 'var(--gold)', marginBottom: 10 }}>
            How {guide.planetLabel} in {guide.ordinal} House Behaves Across All 12 Ascendants (Lagnas)
          </h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 14 }}>
            Two natives with {guide.planetLabel} in the {guide.ordinal} house experience vastly different outcomes because each Lagna changes the zodiac sign in House {guide.house} and {guide.planetLabel}&apos;s functional lordship.
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>Lagna</th>
                  <th>Sign in {guide.ordinal}</th>
                  <th>{guide.planetLabel} Dignity</th>
                  <th>Functional Role</th>
                  <th>Key Audit Notes</th>
                </tr>
              </thead>
              <tbody>
                {guide.lagnaMatrix.map((row) => (
                  <tr key={row.lagna}>
                    <td><strong>{row.lagna}</strong></td>
                    <td>{row.signInHouse}</td>
                    <td>{row.dignity}</td>
                    <td>{row.functionalRole}</td>
                    <td>{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="prose" style={{ marginBottom: 26 }}>
          <h2>How {guide.planetLabel} in the {guide.ordinal} House Shows Up in Real Life</h2>
          <div className="grid-3" style={{ margin: '14px 0 20px' }}>
            <div className="card">
              <div className="eyebrow" style={{ marginBottom: 6 }}>Career &amp; Livelihood</div>
              <p style={{ fontSize: 13.8, color: 'var(--text-secondary)', margin: 0 }}>{guide.lifeExpression.careerAndMoney}</p>
            </div>
            <div className="card">
              <div className="eyebrow" style={{ marginBottom: 6 }}>Relationships &amp; Home</div>
              <p style={{ fontSize: 13.8, color: 'var(--text-secondary)', margin: 0 }}>{guide.lifeExpression.relationshipsAndFamily}</p>
            </div>
            <div className="card">
              <div className="eyebrow" style={{ marginBottom: 6 }}>Inner Mindset</div>
              <p style={{ fontSize: 13.8, color: 'var(--text-secondary)', margin: 0 }}>{guide.lifeExpression.innerMindset}</p>
            </div>
          </div>

          <h2>PAC, Aspects &amp; D9 Verification</h2>
          <ul>
            {guide.specialNotes.map((n) => (
              <li key={n}>{n}</li>
            ))}
            <li>
              <strong>Natural Significations:</strong> {guide.planetLabel} carries {guide.karakatwa} into your {guide.houseDomain}.
            </li>
          </ul>

          <h2>Common Misconception vs. Balanced Reality</h2>
          <div className="card" style={{ marginTop: 10 }}>
            <p style={{ margin: '0 0 8px', color: 'var(--amber)' }}>
              <strong>Myth:</strong> {guide.misconception.myth}
            </p>
            <p style={{ margin: '0 0 8px', color: 'var(--text-main)' }}>
              <strong>Classical Nuance:</strong> {guide.misconception.reality}
            </p>
            <p style={{ margin: 0, color: 'var(--teal)' }}>
              <strong>Grounded Practice:</strong> {guide.groundingPractice}
            </p>
          </div>
        </section>

        <section className="card" style={{ marginBottom: 26 }}>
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

        <section className="card" style={{ marginBottom: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BookOpen size={15} style={{ color: 'var(--gold)' }} />
            <span style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
              Recommended Guide:{' '}
              <a href={`/blog/${guide.relatedBlog.slug}/`} style={{ color: 'var(--gold)', fontWeight: 600 }}>
                {guide.relatedBlog.title}
              </a>
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a href={`/vedic-astrology/planets/${guide.prevLink.slug}/`} className="badge">
              <ArrowLeft size={12} /> {guide.prevLink.label}
            </a>
            <a href={`/vedic-astrology/planets/${guide.nextLink.slug}/`} className="badge">
              {guide.nextLink.label} <ArrowRight size={12} />
            </a>
          </div>
        </section>

        <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Check Your Exact Placement</div>
            <div className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)', marginTop: 4 }}>
              See {guide.planetLabel} in your D1, D9 &amp; Shadbala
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

export const LordsHubPage: React.FC<{ guides: LordInHouseGuide[] }> = ({ guides }) => {
  return (
    <SiteLayout activePath="/vedic-astrology/house-lords/">
      <div className="site-container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>House Lords in Houses (144 Placements)</span>
        </nav>

        <header style={{ marginBottom: 28 }}>
          <div className="eyebrow">Bhavesha Phala · Parashari House Lordship Matrix</div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--gold)', marginTop: 6 }}>
            12 House Lords Across All 12 Houses (144 Guides)
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 740 }}>
            House-lord placement links the promises of one life area directly into another—forming Raja Yogas, Dhana Yogas, and Vipareeta combinations depending on Ascendant.
          </p>
        </header>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {ORDINAL_HOUSES.map((ord, idx) => {
            const ownerHouse = idx + 1;
            const items = guides.filter((g) => g.ownerHouse === ownerHouse).sort((a, b) => a.placedHouse - b.placedHouse);
            return (
              <section key={ord} className="card">
                <div style={{ marginBottom: 14 }}>
                  <h2 className="serif-title" style={{ fontSize: 23, color: 'var(--gold)' }}>
                    {ord} House Lord in Houses 1–12
                  </h2>
                  <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                    {HOUSE_DOMAINS[ownerHouse]?.name} — governs {HOUSE_DOMAINS[ownerHouse]?.domain}.
                  </p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
                  {items.map((item) => (
                    <a
                      key={item.slug}
                      href={`/vedic-astrology/house-lords/${item.slug}/`}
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
                        {item.ownerOrdinal} Lord in {item.placedOrdinal} House
                      </strong>
                      <span style={{ fontSize: 11.5, color: 'var(--teal)' }}>{item.specialTag}</span>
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

export const LordInHouseDetailPage: React.FC<{ guide: LordInHouseGuide }> = ({ guide }) => {
  const aiPrompt = `Inspect my ${guide.ownerOrdinal} lord placed in the ${guide.placedOrdinal} house, including D9 dignity, Shadbala strength, and when its Dasha activates.`;
  return (
    <SiteLayout activePath={`/vedic-astrology/house-lords/${guide.slug}/`}>
      <div className="site-container" style={{ maxWidth: 940 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <a href="/vedic-astrology/house-lords/">House Lords</a>
          <span>/</span>
          <span>{guide.ownerOrdinal} Lord in {guide.placedOrdinal} House</span>
        </nav>

        <header style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <span className="badge badge-teal">{guide.specialTag}</span>
            <span className="badge badge-gold">{cap(guide.polarity)} Tone</span>
          </div>
          <h1 className="serif-title" style={{ fontSize: 36, color: 'var(--text-main)' }}>
            {guide.ownerOrdinal} Lord in {guide.placedOrdinal} House — Effects Across All 12 Lagnas
          </h1>
          <p style={{ fontSize: 15, color: 'var(--text-secondary)', marginTop: 6 }}>
            Source: {guide.source} · Connects {guide.ownerDomain} → {guide.placedDomain}
          </p>
        </header>

        <aside className="quick-answer-box">
          <div className="eyebrow" style={{ marginBottom: 5 }}>Classical Bhavesha Phala</div>
          <p style={{ margin: 0, fontSize: 15.5, color: 'var(--text-main)' }}>{guide.statement}</p>
        </aside>

        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 23, color: 'var(--gold)', marginBottom: 10 }}>
            Which Planet Is Your {guide.ownerOrdinal} Lord? (All 12 Ascendants)
          </h2>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>Lagna</th>
                  <th>{guide.ownerOrdinal} Lord Planet</th>
                  <th>Placed Sign ({guide.placedOrdinal})</th>
                  <th>Dignity</th>
                  <th>Analytical Check</th>
                </tr>
              </thead>
              <tbody>
                {guide.lagnaMatrix.map((row) => (
                  <tr key={row.lagna}>
                    <td><strong>{row.lagna}</strong></td>
                    <td>{row.lordPlanet}</td>
                    <td>{row.placedSign}</td>
                    <td>{row.dignity}</td>
                    <td>{row.yogaNote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="prose" style={{ marginBottom: 26 }}>
          <h2>What This Lordship Link Means in Everyday Life</h2>
          <p>{guide.editorialSummary}</p>

          <h2>Dasha Timing &amp; Navamsha (D9) Cross-Check</h2>
          <p>{guide.timingAndD9Guidance}</p>

          <div className="card" style={{ marginTop: 14 }}>
            <p style={{ margin: '0 0 8px', color: 'var(--amber)' }}>
              <strong>Common Misconception:</strong> {guide.misconception.myth}
            </p>
            <p style={{ margin: 0, color: 'var(--text-main)' }}>
              <strong>Balanced Jyotish View:</strong> {guide.misconception.reality}
            </p>
          </div>
        </section>

        <section className="card" style={{ marginBottom: 26 }}>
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

        <section className="card" style={{ marginBottom: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BookOpen size={15} style={{ color: 'var(--gold)' }} />
            <span style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
              Recommended Guide:{' '}
              <a href={`/blog/${guide.relatedBlog.slug}/`} style={{ color: 'var(--gold)', fontWeight: 600 }}>
                {guide.relatedBlog.title}
              </a>
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a href={`/vedic-astrology/house-lords/${guide.prevLink.slug}/`} className="badge">
              <ArrowLeft size={12} /> {guide.prevLink.label}
            </a>
            <a href={`/vedic-astrology/house-lords/${guide.nextLink.slug}/`} className="badge">
              {guide.nextLink.label} <ArrowRight size={12} />
            </a>
          </div>
        </section>

        <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Trace Your Lordship Links</div>
            <div className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)', marginTop: 4 }}>
              Audit your {guide.ownerOrdinal} lord placement with AI Kundli
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/tools/free-kundli/" className="btn btn-outline">
              <Layers size={14} /> Free Kundli Tool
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

export const PanchangCitiesHubPage: React.FC<{ cities: CityPanchangSnapshot[] }> = ({ cities }) => {
  return (
    <SiteLayout activePath="/panchang/">
      <div className="site-container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Daily Panchang by City</span>
        </nav>

        <header style={{ marginBottom: 28 }}>
          <div className="eyebrow">Sunrise-Anchored Hindu Almanac</div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--gold)', marginTop: 6 }}>
            Today&apos;s Panchang &amp; Rahu Kaal by City
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 720 }}>
            Local Sunrise, Sunset, Tithi, Nakshatra, Yoga, Karana, Abhijit Muhurta, and Rahu Kaal calculated specifically for your city&apos;s latitude, longitude, and timezone.
          </p>
        </header>

        <div className="grid-3">
          {cities.map((c) => (
            <a key={c.city.id} href={`/panchang/${c.city.id}/`} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <span className="badge badge-teal">{c.city.country}</span>
                <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{c.dateStr}</span>
              </div>
              <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--text-main)', marginTop: 4 }}>
                {c.city.name} Panchang
              </h2>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                {c.tithi} · {c.nakshatra} (P{c.pada})
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--amber)' }}>
                Rahu Kaal: {c.rahuKaal}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--teal)' }}>
                Abhijit: {c.abhijitMuhurta}
              </div>
            </a>
          ))}
        </div>
      </div>
    </SiteLayout>
  );
};

export const CityPanchangDetailPage: React.FC<{ snap: CityPanchangSnapshot; allCities: CityPanchangSnapshot[] }> = ({
  snap,
  allCities,
}) => {
  const { city } = snap;
  const fullCityLabel = city.admin ? `${city.name}, ${city.admin}, ${city.country}` : `${city.name}, ${city.country}`;
  return (
    <SiteLayout activePath={`/panchang/${city.id}/`}>
      <div className="site-container" style={{ maxWidth: 960 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <a href="/panchang/">City Panchang</a>
          <span>/</span>
          <span>{city.name}</span>
        </nav>

        <header style={{ marginBottom: 20 }}>
          <div className="eyebrow">Local Sunrise Vedic Almanac · {city.tzId}</div>
          <h1 className="serif-title" style={{ fontSize: 36, color: 'var(--text-main)', marginTop: 6 }}>
            Today&apos;s Panchang, Rahu Kaal &amp; Choghadiya in {city.name}
          </h1>
          <p style={{ fontSize: 15, color: 'var(--text-secondary)', marginTop: 6 }}>
            Coordinates: {city.lat.toFixed(2)}° N, {city.lon.toFixed(2)}° E · Lahiri Chitra Paksha Ayanamsha
          </p>
        </header>

        <aside className="quick-answer-box">
          <div className="eyebrow" style={{ marginBottom: 4 }}>{city.name} Snapshot ({snap.dateStr})</div>
          <p style={{ margin: 0, fontSize: 15, color: 'var(--text-main)' }}>
            Sunrise in {city.name} is at <strong>{snap.sunriseTime}</strong> and Sunset at <strong>{snap.sunsetTime}</strong> ({snap.vara}). Sunrise Tithi is <strong>{snap.tithi}</strong> under <strong>{snap.nakshatra} (Pada {snap.pada})</strong>; <strong>Rahu Kaal</strong> runs <strong>{snap.rahuKaal}</strong> and <strong>Abhijit Muhurta</strong> peaks <strong>{snap.abhijitMuhurta}</strong>.
          </p>
        </aside>

        {/* Live Hydrated Panchang Widget pre-locked to this city */}
        <section style={{ marginBottom: 28 }}>
          <div
            data-tool="panchang"
            data-city-name={fullCityLabel}
            data-lat={String(city.lat)}
            data-lon={String(city.lon)}
            data-tz={city.tzId}
          >
            <div className="card">
              <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 12 }}>
                {city.name} Panchang Table ({snap.dateStr})
              </h2>
              <table className="data-table" style={{ margin: 0 }}>
                <tbody>
                  <tr><th>Sunrise / Sunset</th><td>{snap.sunriseTime} / {snap.sunsetTime} (Day length {snap.dayDurationFormatted})</td></tr>
                  <tr><th>Vara &amp; Tithi</th><td>{snap.vara} · {snap.tithi}</td></tr>
                  <tr><th>Nakshatra &amp; Moon Sign</th><td>{snap.nakshatra} Pada {snap.pada} ({snap.moonSign})</td></tr>
                  <tr><th>Yoga &amp; Karana</th><td>{snap.yoga} · {snap.karana}</td></tr>
                  <tr><th>Abhijit Muhurta (Auspicious)</th><td style={{ color: 'var(--teal)' }}>{snap.abhijitMuhurta}</td></tr>
                  <tr><th>Rahu Kaal (Caution)</th><td style={{ color: 'var(--amber)' }}>{snap.rahuKaal}</td></tr>
                  <tr><th>Yamaganda / Gulika</th><td>{snap.yamaganda} / {snap.gulika}</td></tr>
                  <tr><th>Shubh Choghadiya Windows</th><td style={{ color: 'var(--teal)' }}>{snap.bestChoghadiyaWindows}</td></tr>
                  <tr><th>Panchaka Check</th><td>{snap.panchakaVerdict} · {snap.specialMuhurta}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="card" style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <h2 className="serif-title" style={{ fontSize: 20, color: 'var(--gold)' }}>
              {city.name} Daytime Choghadiya &amp; Dedicated Timing Tools
            </h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <a href="/tools/choghadiya/" className="badge badge-teal">Full Day/Night Choghadiya →</a>
              <a href="/tools/rahu-kaal/" className="badge badge-gold">Rahu Kaal Calculator →</a>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 8 }}>
            {snap.dayChoghadiya.map((c, idx) => (
              <div
                key={idx}
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'var(--bg-well)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 12.5,
                }}
              >
                <strong style={{ color: c.quality === 'best' || c.quality === 'good' ? 'var(--teal)' : c.quality === 'avoid' ? 'var(--amber)' : 'var(--gold)' }}>
                  {c.name}
                </strong>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {c.startFormatted} – {c.endFormatted}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 20, color: 'var(--gold)', marginBottom: 10 }}>
            {city.name} Daytime Planetary Horas ({snap.vara})
          </h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 12 }}>
            Each planetary Hora divides daylight ({snap.sunriseTime} to {snap.sunsetTime}) into twelve unequal hours starting with {snap.vara}&apos;s ruling planet.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
            {snap.dayHoras.map((h) => (
              <div key={h.index} style={{ padding: '7px 10px', borderRadius: 8, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)', fontSize: 12.5 }}>
                <strong style={{ color: 'var(--gold)' }}>Hora {h.index} · {h.lord}</strong>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {h.startFormatted} – {h.endFormatted}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 21, color: 'var(--gold)', marginBottom: 8 }}>
            {city.name} Panchang Frequently Asked Questions
          </h2>
          {snap.faqs.map((faq) => (
            <div key={faq.question} className="faq-item">
              <h3 style={{ fontSize: 15.5, fontWeight: 600, color: 'var(--text-main)', marginBottom: 4 }}>{faq.question}</h3>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{faq.answer}</p>
            </div>
          ))}
        </section>

        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 20, color: 'var(--gold)', marginBottom: 12 }}>
            Other Major City Panchangs
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {allCities.filter((c) => c.city.id !== city.id).slice(0, 18).map((c) => (
              <a key={c.city.id} href={`/panchang/${c.city.id}/`} className="badge">
                <Sun size={11} style={{ color: 'var(--gold)' }} /> {c.city.name}
              </a>
            ))}
          </div>
        </section>

        <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Personalize Today&apos;s Sky</div>
            <div className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)', marginTop: 4 }}>
              Check your Tara Bala &amp; Chandra Bala in AI Kundli
            </div>
          </div>
          <a
            href={buildAppHref({
              tab: 'ask',
              prompt: `Check how today's Moon transit in ${snap.nakshatra} (${snap.moonSign}) interacts with my natal Moon Tara Bala and active Dasha.`,
            })}
            className="btn btn-primary"
          >
            <Sparkles size={14} /> Open AI Kundli <ArrowRight size={14} />
          </a>
        </div>
      </div>
    </SiteLayout>
  );
};
