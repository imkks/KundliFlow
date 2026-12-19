import React, { useEffect, useState } from 'react';
import { Moon, Compass, Sparkles } from 'lucide-react';
import type { EngineDailyHoroscopeReport, EngineDailyHoroscopeSignEntry } from '@astro/engine';
import { getApiBaseUrl } from '../../config.ts';

function renderStars(count: number): string {
  return '★'.repeat(count) + '☆'.repeat(Math.max(0, 5 - count));
}

function getBrowserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

export interface HoroscopeSignSeedPayload {
  dateStr: string;
  displayDate: string;
  vara: string;
  tithi: string;
  moonSignToday: string;
  nakshatraToday: string;
  sunSignToday: string;
  jupiterSignToday: string;
  saturnSignToday: string;
  entry: EngineDailyHoroscopeSignEntry;
}

export const HoroscopeHubLive: React.FC<{
  initialReport: EngineDailyHoroscopeReport;
}> = ({ initialReport }) => {
  const [report, setReport] = useState<EngineDailyHoroscopeReport>(initialReport);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    let active = true;
    const tzId = getBrowserTimeZone();
    const params = new URLSearchParams({ tzId });
    fetch(`${getApiBaseUrl()}/api/public/horoscope?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as EngineDailyHoroscopeReport;
      })
      .then((live) => {
        if (!active || !live || !Array.isArray(live.signs) || live.signs.length !== 12) return;
        setReport(live);
        setIsLive(true);
      })
      .catch(() => {
        // Keep build-time SSR snapshot seamlessly on offline/rate-limit fallback.
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <header style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          <span className="badge badge-gold">{report.displayDate}</span>
          <span className="badge badge-teal">Moon in {report.moonSignToday} · {report.nakshatraToday}</span>
          <span className="badge">{report.tithi} · {report.vara}</span>
          {isLive && <span className="badge badge-teal">Live Ephemeris Synced</span>}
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
            key={entry.slug}
            href={`/horoscope/${entry.slug}/`}
            className="card"
            style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <span className="badge badge-gold">
                {entry.englishName} · {entry.hinglishName}
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, fontWeight: 700, color: 'var(--teal)' }}>
                {entry.scores.overall}%
              </span>
            </div>
            <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--text-main)' }}>
              {entry.englishName} Horoscope Today ({entry.hindiDevanagari})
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
              Read full {entry.englishName} Rashifal →
            </span>
          </a>
        ))}
      </div>
    </>
  );
};

export const HoroscopeSignLive: React.FC<{
  initialData: HoroscopeSignSeedPayload;
  transit2027Outlook: string;
}> = ({ initialData, transit2027Outlook }) => {
  const [data, setData] = useState<HoroscopeSignSeedPayload>(initialData);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    let active = true;
    const tzId = getBrowserTimeZone();
    const params = new URLSearchParams({
      sign: initialData.entry.slug,
      tzId,
    });
    fetch(`${getApiBaseUrl()}/api/public/horoscope?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as HoroscopeSignSeedPayload;
      })
      .then((live) => {
        if (!active || !live?.entry || live.entry.slug !== initialData.entry.slug) return;
        setData(live);
        setIsLive(true);
      })
      .catch(() => {
        // Keep build-time SSR snapshot gracefully if offline or rate-limited.
      });
    return () => {
      active = false;
    };
  }, [initialData.entry.slug]);

  const { entry } = data;

  return (
    <>
      <header style={{ marginBottom: 22 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          <span className="badge badge-gold">{entry.displayDate}</span>
          <span className="badge badge-teal">{entry.hindiDevanagari} · {entry.hinglishName}</span>
          <span className="badge">{entry.moonGocharTone} (House {entry.moonTransitHouse} Moon)</span>
          {isLive && <span className="badge badge-teal">Live Sky Update</span>}
        </div>
        <h1 className="serif-title" style={{ fontSize: 38, color: 'var(--text-main)' }}>
          {entry.englishName} Daily Horoscope Today ({entry.hinglishName} Rashifal)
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
          Today’s Gochar (Transit) Positions From {entry.englishName} Moon
        </h2>
        <div className="grid-3" style={{ gap: 10, fontSize: 13.5 }}>
          <div><strong>Moon (Chandra):</strong> House {entry.moonTransitHouse} ({data.moonSignToday})</div>
          <div><strong>Sun (Surya):</strong> House {entry.sunTransitHouse} ({data.sunSignToday})</div>
          <div><strong>Jupiter (Guru):</strong> House {entry.jupiterTransitHouse} ({data.jupiterSignToday})</div>
          <div><strong>Saturn (Shani):</strong> House {entry.saturnTransitHouse} ({data.saturnSignToday})</div>
          <div><strong>Mercury (Budha):</strong> House {entry.mercuryTransitHouse}</div>
          <div><strong>Venus (Shukra) &amp; Mars:</strong> Houses {entry.venusTransitHouse} &amp; {entry.marsTransitHouse}</div>
        </div>
      </section>

      <section className="prose" style={{ marginBottom: 24 }}>
        <h2>Health, Grounding Habits &amp; Remedy (Upay)</h2>
        <p>{entry.wellnessAndRemedy}</p>

        <h2>2027 Outlook &amp; Deeper Sign Study</h2>
        <p>{transit2027Outlook}</p>
      </section>
    </>
  );
};
