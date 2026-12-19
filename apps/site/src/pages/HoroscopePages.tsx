import React from 'react';
import { Sun, Sparkles, ArrowRight, ArrowLeft, HeartHandshake, Orbit, Star } from 'lucide-react';
import type { EngineDailyHoroscopeReport, EngineDailyHoroscopeSignEntry } from '@astro/engine';
import { SiteLayout } from '../components/SiteLayout.tsx';
import { buildAppHref } from '../config.ts';
import type { DailyHoroscopeReport, DailyHoroscopeSignEntry } from '../data/horoscopeCatalog.ts';
import {
  HoroscopeHubLive,
  HoroscopeSignLive,
  type HoroscopeSignSeedPayload,
} from '../components/tools/HoroscopeLiveView.tsx';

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

function stripSignGuide(entry: DailyHoroscopeSignEntry): EngineDailyHoroscopeSignEntry {
  const { sign: _sign, ...rest } = entry;
  return rest;
}

function toEngineReport(report: DailyHoroscopeReport): EngineDailyHoroscopeReport {
  return {
    dateStr: report.dateStr,
    displayDate: report.displayDate,
    vara: report.vara,
    tithi: report.tithi,
    moonSignToday: report.moonSignToday,
    nakshatraToday: report.nakshatraToday,
    sunSignToday: report.sunSignToday,
    jupiterSignToday: report.jupiterSignToday,
    saturnSignToday: report.saturnSignToday,
    signs: report.signs.map(stripSignGuide),
  };
}

function toSignSeedPayload(report: DailyHoroscopeReport, entry: DailyHoroscopeSignEntry): HoroscopeSignSeedPayload {
  return {
    dateStr: report.dateStr,
    displayDate: report.displayDate,
    vara: report.vara,
    tithi: report.tithi,
    moonSignToday: report.moonSignToday,
    nakshatraToday: report.nakshatraToday,
    sunSignToday: report.sunSignToday,
    jupiterSignToday: report.jupiterSignToday,
    saturnSignToday: report.saturnSignToday,
    entry: stripSignGuide(entry),
  };
}

function safeJsonScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

export const HoroscopeHubPage: React.FC<{ report: DailyHoroscopeReport }> = ({ report }) => {
  const engineReport = toEngineReport(report);

  return (
    <SiteLayout activePath="/horoscope/">
      <div className="site-container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>Daily Horoscope 2026 (Aaj Ka Rashifal)</span>
        </nav>

        <div data-widget="horoscope-hub">
          <HoroscopeHubLive initialReport={engineReport} />
        </div>
        <script
          type="application/json"
          data-horoscope-seed="horoscope-hub"
          dangerouslySetInnerHTML={{ __html: safeJsonScript({ initialReport: engineReport }) }}
        />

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
  const signSeed = toSignSeedPayload(report, entry);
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

        <div data-widget="horoscope-sign">
          <HoroscopeSignLive initialData={signSeed} transit2027Outlook={sign.transit2027Outlook} />
        </div>
        <script
          type="application/json"
          data-horoscope-seed="horoscope-sign"
          dangerouslySetInnerHTML={{
            __html: safeJsonScript({
              initialData: signSeed,
              transit2027Outlook: sign.transit2027Outlook,
            }),
          }}
        />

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
