import React, { useState } from 'react';
import { Sparkles, ArrowRight, Moon, Compass, AlertCircle, BookOpen } from 'lucide-react';
import { buildAppHref, getApiBaseUrl, savePendingHandoff, type PendingBirthProfile } from '../../config.ts';
import { NAKSHATRA_GUIDES } from '../../data/jyotishCatalog.ts';
import { BirthInputForm } from './BirthInputForm.tsx';

function cap(s?: string | null): string {
  if (!s) return '—';
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function fmtDeg(v?: number | null): string {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '—';
  const d = Math.floor(v);
  const m = Math.floor((v - d) * 60);
  return `${d}°${String(m).padStart(2, '0')}′`;
}

export const MoonSignTool: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastProfile, setLastProfile] = useState<PendingBirthProfile | null>(null);
  const [result, setResult] = useState<any>(null);

  const handleCalculate = async (profile: PendingBirthProfile) => {
    setLoading(true);
    setError(null);
    savePendingHandoff(profile);
    setLastProfile(profile);
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/public/kundli`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...profile, mode: 'full' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      setResult(data);
    } catch (err: any) {
      setError(err?.message || 'Unable to compute Moon Sign and Lagna right now.');
    } finally {
      setLoading(false);
    }
  };

  const level1 = result?.level1Static;
  const natal = level1?.natal;
  const moon = natal?.grahas?.moon;
  const sun = natal?.grahas?.sun;
  const lagna = natal?.lagna;
  const nak = typeof moon?.nakshatraIndex === 'number' ? NAKSHATRA_GUIDES[moon.nakshatraIndex] : null;
  const fav = level1?.ghatak?.favourable;
  const ghatak = level1?.ghatak?.ghatak;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <BirthInputForm submitLabel="Calculate My Vedic Moon Sign (Rashi) & Lagna" loading={loading} onSubmit={handleCalculate} />

      {error && (
        <div
          className="card"
          style={{
            borderColor: 'var(--amber)',
            background: 'var(--amber-soft)',
            color: 'var(--amber)',
            display: 'flex',
            gap: 10,
            alignItems: 'center',
          }}
        >
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {natal && moon && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card card-gold" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div className="eyebrow">Sidereal Lahiri Big Three · {cap(natal.ayanamsa?.id)}</div>
                <h2 className="serif-title" style={{ fontSize: 28, color: 'var(--text-main)', marginTop: 4 }}>
                  <Moon size={22} style={{ display: 'inline', verticalAlign: '-3px', color: 'var(--gold)', marginRight: 8 }} />
                  {cap(moon.sign)} Moon Rashi · {lagna ? `${cap(lagna.sign)} Lagna` : 'Chandra Kundli'}
                </h2>
                <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 0 }}>
                  Sun Sign (Sidereal Surya): <strong>{cap(sun?.sign)}</strong> · Janma Nakshatra:{' '}
                  <strong>{cap(moon.nakshatra)} (Pada {moon.pada})</strong>
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <a href="/blog/2027-yearly-rashifal-saturn-jupiter-transit-by-moon-sign/" className="btn btn-outline">
                  <BookOpen size={14} /> Read {cap(moon.sign)} 2027 Transit
                </a>
                <a
                  href={buildAppHref({
                    tab: 'ask',
                    handoff: true,
                    prompt: `Interpret my ${cap(moon.sign)} Moon sign in ${cap(moon.nakshatra)} (Pada ${moon.pada}) with my ${lagna ? cap(lagna.sign) : ''} Ascendant.`,
                  })}
                  onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                  className="btn btn-primary"
                >
                  <Sparkles size={14} /> Ask AI Kundli <ArrowRight size={14} />
                </a>
              </div>
            </div>

            <div className="grid-3" style={{ gap: 12 }}>
              <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--gold-border)' }}>
                <div className="eyebrow">Chandra Rashi (Mind &amp; Rashifal)</div>
                <div className="serif-title" style={{ fontSize: 23, color: 'var(--gold)', marginTop: 4 }}>{cap(moon.sign)}</div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  {fmtDeg(moon.degInSign)} · House {moon.houses?.houseFromLagna} from Lagna
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--teal-border)' }}>
                <div className="eyebrow">Lagna (Rising Sign &amp; Houses)</div>
                <div className="serif-title" style={{ fontSize: 23, color: 'var(--teal)', marginTop: 4 }}>
                  {lagna ? cap(lagna.sign) : 'Unknown Time'}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  {lagna ? `${fmtDeg(lagna.degInSign)} · ${cap(lagna.nakshatra)} P${lagna.pada}` : 'Moon anchored mode'}
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
                <div className="eyebrow">Surya Rashi (Sidereal Sun)</div>
                <div className="serif-title" style={{ fontSize: 23, color: 'var(--text-main)', marginTop: 4 }}>{cap(sun?.sign)}</div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  {fmtDeg(sun?.degInSign)} · {cap(sun?.nakshatra)} P{sun?.pada}
                </div>
              </div>
            </div>
          </div>

          {fav && ghatak && (
            <div className="grid-2" style={{ gap: 18 }}>
              <div className="card">
                <h3 className="serif-title" style={{ fontSize: 20, color: 'var(--teal)', marginBottom: 10 }}>
                  Classical Favourable Points (BPHS Tradition)
                </h3>
                <table className="data-table" style={{ margin: 0 }}>
                  <tbody>
                    <tr><th>Auspicious Days (Vara)</th><td>{fav.luckyDays?.join(', ')}</td></tr>
                    <tr><th>Supportive Signs / Lagnas</th><td>{fav.friendlySigns?.join(', ')}</td></tr>
                    <tr><th>Supportive Grahas</th><td>{fav.goodPlanets?.join(', ')}</td></tr>
                    <tr><th>Traditional Numbers</th><td>{fav.goodNumbers?.join(', ')} (Key: {fav.luckyNumber})</td></tr>
                  </tbody>
                </table>
              </div>

              <div className="card">
                <h3 className="serif-title" style={{ fontSize: 20, color: 'var(--amber)', marginBottom: 10 }}>
                  Classical Ghatak (Electional Caution) Reference
                </h3>
                <table className="data-table" style={{ margin: 0 }}>
                  <tbody>
                    <tr><th>Ghatak Weekday / Tithi</th><td>{ghatak.badDay} · Tithi {ghatak.badTithi}</td></tr>
                    <tr><th>Ghatak Nakshatra / Rashi</th><td>{ghatak.badNakshatra} · {ghatak.badRasi}</td></tr>
                    <tr><th>Ghatak Lagna / Karana</th><td>{ghatak.badLagna} · {ghatak.badKaran}</td></tr>
                  </tbody>
                </table>
                <div style={{ marginTop: 12, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {nak && (
                    <a href={`/nakshatras/${nak.slug}/`} className="badge badge-gold">
                      Read {nak.name} Nakshatra Guide
                    </a>
                  )}
                  <a
                    href={buildAppHref({ tab: 'kundli', handoff: true })}
                    onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                    className="badge badge-teal"
                  >
                    <Compass size={12} /> Full Observatory
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
