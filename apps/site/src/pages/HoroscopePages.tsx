import React from 'react';
import { Sun, Moon, Sparkles, ArrowRight, ArrowLeft, Compass, HeartHandshake, Orbit, Star } from 'lucide-react';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { buildAppHref } from '../config.ts';
import type { DailyHoroscopeReport, DailyHoroscopeSignEntry } from '../data/horoscopeCatalog.ts';

export const HOROSCOPE_HUB_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: 'Should I check Daily Horoscope 2026 & Aaj Ka Rashifal by Moon Sign or Sun Sign?',
    answer: 'In Vedic astrology (Jyotish) and Aaj Ka Rashifal, daily horoscopes are read primarily from your Sidereal Moon Sign (Janma Rashi) and secondarily from your Ascendant (Lagna). Because Indian rashis follow Lahiri sidereal coordinates rather than Western seasonal dates, always confirm your exact Rashi free first.',
  },
  {
    question: 'How does Astoraya calculate today’s horoscope for all 12 Zodiac signs?',
    answer: 'Every sign prediction maps live Swiss Ephemeris / astronomy-engine planetary positions (Moon Gochar House, Mercury, Venus, Mars, Jupiter, and Saturn) relative to each of the 12 Moon Rashis alongside today’s sunrise Tithi and Nakshatra.',
  },
  {
    question: 'Why do two Scorpio or Aries readers have very different days?',
    answer: 'A daily horoscope tracks Moon and planet transits (Gochar) over the generic Rashi. Your personal 120-year Vimshottari Mahadasha, Bhinna Ashtakavarga bindus, and Tara Bala from your birth Nakshatra customize the real outcome—which you can test free via Janam Kundli or ask AI Astrologer Online.',
  },
];

function renderStars(count: number): string {
  return '★'.repeat(count) + '☆'.repeat(Math.max(0, 5 - count));
}

export const HoroscopeHubPage: React.FC<{ report: DailyHoroscopeReport }> = ({ report }) => {
  return (
    <SiteLayout activePath="/horoscope/">
      <div className="site-container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Daily Horoscope 2026 (Aaj Ka Rashifal)</span>
        </nav>

        <header style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <span className="badge badge-gold">{report.displayDate}</span>
            <span className="badge badge-teal">Moon in {report.moonSignToday} · {report.nakshatraToday}</span>
            <span className="badge">{report.tithi} · {report.vara}</span>
          </div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--text-main)' }}>
            Daily Horoscope 2026 &amp; <span style={{ color: 'var(--gold)' }}>Aaj Ka Rashifal</span> — All 12 Zodiac Signs
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8, maxWidth: 800 }}>
            Today’s Vedic Rashifal (<strong>आज का राशिफल</strong>) computed from real Lahiri sidereal planetary transits: Moon in{' '}
            <strong>{report.moonSignToday}</strong>, Sun in <strong>{report.sunSignToday}</strong>, Jupiter in{' '}
            <strong>{report.jupiterSignToday}</strong>, and Saturn in <strong>{report.saturnSignToday}</strong>. Read by your{' '}
            <strong>Moon Rashi</strong> or <strong>Rising Lagna</strong>.
          </p>
          <div style={{ marginTop: 14, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/tools/moon-sign-calculator/" className="btn btn-primary">
              <Moon size={14} /> Find My True Vedic Moon Rashi
            </a>
            <a href="/tools/free-kundli/" className="btn btn-outline">
              <Compass size={14} /> Free Janam Kundli
            </a>
            <a href="/ai-astrology/" className="btn btn-outline">
              <Sparkles size={14} /> Ask AI Astrologer Online
            </a>
          </div>
        </header>

        {/* Live Sky Snapshot Strip */}
        <section className="card card-gold" style={{ marginBottom: 26 }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Live Lahiri Sky Positions · Panchang Snapshot</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: 10, fontSize: 13.5 }}>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Vara / Day</span>
              <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{report.vara}</div>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Tithi</span>
              <div style={{ fontWeight: 700, color: 'var(--gold)' }}>{report.tithi}</div>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Moon Sign &amp; Star</span>
              <div style={{ fontWeight: 700, color: 'var(--teal)' }}>{report.moonSignToday} · {report.nakshatraToday}</div>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Jupiter (Guru)</span>
              <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{report.jupiterSignToday}</div>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Saturn (Shani)</span>
              <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{report.saturnSignToday}</div>
            </div>
          </div>
        </section>

        {/* All 12 Sign Daily Horoscope Grid */}
        <div className="grid-3" style={{ gap: 18, marginBottom: 30 }}>
          {report.signs.map((entry) => (
            <a
              key={entry.sign.slug}
              href={`/horoscope/${entry.sign.slug}/`}
              className="card"
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span className="badge badge-gold">
                  {entry.sign.englishName} · {entry.hinglishName}
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, fontWeight: 700, color: 'var(--teal)' }}>
                  {entry.scores.overall}%
                </span>
              </div>
              <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--text-main)' }}>
                {entry.sign.englishName} Horoscope Today ({entry.hindiDevanagari})
              </h2>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Moon House {entry.moonTransitHouse} · Lucky: {entry.luckyColor.split('&')[0]?.trim()} · #{entry.luckyNumber}
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: 0, flex: 1 }}>
                {entry.headline}
              </p>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--gold)' }}>
                <span>Career {renderStars(entry.scores.career)}</span>
                <span>Love {renderStars(entry.scores.love)}</span>
              </div>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--teal)' }}>
                Read full {entry.sign.englishName} Rashifal →
              </span>
            </a>
          ))}
        </div>

        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 8 }}>
            Daily Horoscope &amp; Aaj Ka Rashifal FAQs
          </h2>
          {HOROSCOPE_HUB_FAQS.map((faq) => (
            <div key={faq.question} className="faq-item">
              <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-main)', marginBottom: 4 }}>{faq.question}</h3>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{faq.answer}</p>
            </div>
          ))}
        </section>

        <section className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div className="eyebrow">Go Deeper Than Generic Rashifal</div>
            <div className="serif-title" style={{ fontSize: 22, color: 'var(--text-main)', marginTop: 4 }}>
              Check your exact Vimshottari Dasha &amp; Personal Transits
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href="/blog/2027-yearly-rashifal-saturn-jupiter-transit-by-moon-sign/" className="btn btn-outline">
              2027 Yearly Horoscope
            </a>
            <a href="/panchang/" className="btn btn-outline">
              <Sun size={14} /> Today Panchang &amp; Rahu Kaal
            </a>
            <a href={buildAppHref({ tab: 'ask', prompt: 'Check today’s Chandra Bala, Tara Bala, and active Dasha period on my birth chart.' })} className="btn btn-primary">
              <Sparkles size={14} /> Ask AI Astrologer
            </a>
          </div>
        </section>
      </div>
    </SiteLayout>
  );
};

export const HoroscopeSignDetailPage: React.FC<{
  report: DailyHoroscopeReport;
  entry: DailyHoroscopeSignEntry;
}> = ({ report, entry }) => {
  const { sign } = entry;
  const prev = report.signs[(sign.index + 11) % 12]!;
  const next = report.signs[(sign.index + 1) % 12]!;
  const aiPrompt = `Give me a personalized ${sign.englishName} (${entry.hinglishName}) reading comparing today’s Moon in ${report.moonSignToday} (House ${entry.moonTransitHouse}), Saturn in House ${entry.saturnTransitHouse}, and my birth chart’s active Mahadasha.`;

  return (
    <SiteLayout activePath={`/horoscope/${sign.slug}/`}>
      <div className="site-container" style={{ maxWidth: 940 }}>
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <a href="/horoscope/">Daily Horoscope 2026</a>
          <span>/</span>
          <span>
            {sign.englishName} ({entry.hinglishName})
          </span>
        </nav>

        <header style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <span className="badge badge-gold">{entry.displayDate}</span>
            <span className="badge badge-teal">{entry.hindiDevanagari} · {entry.hinglishName}</span>
            <span className="badge">{entry.moonGocharTone} (House {entry.moonTransitHouse} Moon)</span>
          </div>
          <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--text-main)' }}>
            {sign.englishName} Daily Horoscope Today ({entry.hinglishName} Rashifal)
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-secondary)', marginTop: 8 }}>
            {entry.headline}
          </p>
        </header>

        <aside className="quick-answer-box">
          <div className="eyebrow" style={{ marginBottom: 4 }}>Aaj Ka Rashifal Summary (Hinglish &amp; English) · {entry.scores.overall}% Index</div>
          <p style={{ margin: 0, fontSize: 15, color: 'var(--text-main)' }}>{entry.hinglishSummary}</p>
        </aside>

        {/* Score Cards */}
        <div className="grid-3" style={{ gap: 14, margin: '20px 0 24px' }}>
          <div className="card">
            <div className="eyebrow">Career &amp; Money</div>
            <div style={{ fontSize: 20, color: 'var(--gold)', marginTop: 4 }}>{renderStars(entry.scores.career)}</div>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 6, marginBottom: 0 }}>{entry.careerAndFinance}</p>
          </div>
          <div className="card">
            <div className="eyebrow">Love &amp; Relationships</div>
            <div style={{ fontSize: 20, color: 'var(--teal)', marginTop: 4 }}>{renderStars(entry.scores.love)}</div>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 6, marginBottom: 0 }}>{entry.loveAndRelationships}</p>
          </div>
          <div className="card">
            <div className="eyebrow">Wellness, Lucky &amp; Upay</div>
            <div style={{ fontSize: 20, color: 'var(--gold)', marginTop: 4 }}>{renderStars(entry.scores.health)}</div>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 6, marginBottom: 0 }}>
              <strong>Lucky Colour:</strong> {entry.luckyColor} · <strong>Lucky Number:</strong> {entry.luckyNumber}
            </p>
          </div>
        </div>

        {/* Transit Table */}
        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 10 }}>
            Today’s Gochar (Transit) Positions From {sign.englishName} Moon
          </h2>
          <div className="grid-3" style={{ gap: 10, fontSize: 13.5 }}>
            <div><strong>Moon (Chandra):</strong> House {entry.moonTransitHouse} ({report.moonSignToday})</div>
            <div><strong>Sun (Surya):</strong> House {entry.sunTransitHouse} ({report.sunSignToday})</div>
            <div><strong>Jupiter (Guru):</strong> House {entry.jupiterTransitHouse} ({report.jupiterSignToday})</div>
            <div><strong>Saturn (Shani):</strong> House {entry.saturnTransitHouse} ({report.saturnSignToday})</div>
            <div><strong>Mercury (Budha):</strong> House {entry.mercuryTransitHouse}</div>
            <div><strong>Venus (Shukra) &amp; Mars:</strong> Houses {entry.venusTransitHouse} &amp; {entry.marsTransitHouse}</div>
          </div>
        </section>

        <section className="prose" style={{ marginBottom: 24 }}>
          <h2>Health, Grounding Habits &amp; Remedy (*Upay*)</h2>
          <p>{entry.wellnessAndRemedy}</p>

          <h2>2027 Outlook &amp; Deeper Sign Study</h2>
          <p>{sign.transit2027Outlook}</p>
        </section>

        <section className="card" style={{ marginBottom: 24 }}>
          <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', marginBottom: 8 }}>
            {sign.englishName} Horoscope FAQs
          </h2>
          {entry.faqs.map((faq) => (
            <div key={faq.question} className="faq-item">
              <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-main)', marginBottom: 4 }}>{faq.question}</h3>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>{faq.answer}</p>
            </div>
          ))}
        </section>

        <section className="card" style={{ marginBottom: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <a href={`/horoscope/${prev.sign.slug}/`} className="badge">
            <ArrowLeft size={12} /> {prev.sign.englishName} Horoscope
          </a>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a href={`/zodiac-signs/${sign.slug}/`} className="badge badge-gold">
              <Star size={11} /> {sign.englishName} Full Sign Guide
            </a>
            <a href={`/zodiac-compatibility/#sign-${sign.slug}`} className="badge badge-teal">
              <HeartHandshake size={11} /> Love Compatibility
            </a>
            <a href="/tools/sade-sati/" className="badge">
              <Orbit size={11} /> Sade Sati Check
            </a>
          </div>
          <a href={`/horoscope/${next.sign.slug}/`} className="badge">
            {next.sign.englishName} Horoscope <ArrowRight size={12} />
          </a>
        </section>

        <section className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div className="eyebrow">Personalize Beyond General Rashifal</div>
            <div className="serif-title" style={{ fontSize: 21, color: 'var(--text-main)', marginTop: 4 }}>
              Ask AI Astrologer How Today Hits Your Own Kundli
            </div>
          </div>
          <a href={buildAppHref({ tab: 'ask', prompt: aiPrompt })} className="btn btn-primary">
            <Sparkles size={14} /> Ask AI Astrologer Online <ArrowRight size={14} />
          </a>
        </section>
      </div>
    </SiteLayout>
  );
};
