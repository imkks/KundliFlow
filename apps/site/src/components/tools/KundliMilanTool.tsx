import React, { useState } from 'react';
import { HeartHandshake, Sparkles, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { SIGNS, NAKSHATRAS } from '@astro/engine';
import { buildAppHref, getApiBaseUrl } from '../../config.ts';
import { CitySelect, type CityChoice } from '../CitySelect.tsx';

function cap(s?: string | null): string {
  if (!s) return '—';
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const KundliMilanTool: React.FC = () => {
  const [mode, setMode] = useState<'birth' | 'nakshatra'>('birth');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);

  const [nameA, setNameA] = useState('Partner A');
  const [dateA, setDateA] = useState('1995-08-15');
  const [timeA, setTimeA] = useState('09:30');
  const [cityA, setCityA] = useState<CityChoice>({ cityName: 'New Delhi, Delhi, IN', lat: 28.6139, lon: 77.209, tzId: 'Asia/Kolkata' });

  const [nameB, setNameB] = useState('Partner B');
  const [dateB, setDateB] = useState('1996-11-22');
  const [timeB, setTimeB] = useState('18:15');
  const [cityB, setCityB] = useState<CityChoice>({ cityName: 'Mumbai, Maharashtra, IN', lat: 19.076, lon: 72.8777, tzId: 'Asia/Kolkata' });

  const [moonSignA, setMoonSignA] = useState(0);
  const [nakA, setNakA] = useState(0);
  const [moonSignB, setMoonSignB] = useState(1);
  const [nakB, setNakB] = useState(3);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const body =
        mode === 'birth'
          ? {
              personA: { name: nameA, birthDate: dateA, birthTime: `${timeA}:00`, ...cityA },
              personB: { name: nameB, birthDate: dateB, birthTime: `${timeB}:00`, ...cityB },
            }
          : {
              moonSignIndexA: moonSignA,
              moonNakshatraIndexA: nakA,
              moonSignIndexB: moonSignB,
              moonNakshatraIndexB: nakB,
            };

      const res = await fetch(`${getApiBaseUrl()}/api/public/kundli-milan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      setResult(data);
    } catch (err: any) {
      setError(err?.message || 'Could not compute Ashtakoota score.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <form onSubmit={handleSubmit} className="card card-gold" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setMode('birth')}
            className={mode === 'birth' ? 'btn btn-primary' : 'btn btn-outline'}
            style={{ fontSize: 12.5, padding: '6px 14px' }}
          >
            Match by Birth Date, Time &amp; Place (Includes Mangal Check)
          </button>
          <button
            type="button"
            onClick={() => setMode('nakshatra')}
            className={mode === 'nakshatra' ? 'btn btn-primary' : 'btn btn-outline'}
            style={{ fontSize: 12.5, padding: '6px 14px' }}
          >
            Quick Match by Moon Rashi &amp; Nakshatra
          </button>
        </div>

        {mode === 'birth' ? (
          <div className="grid-2" style={{ gap: 18 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: 12, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
              <div className="eyebrow">Partner A</div>
              <input className="form-input" value={nameA} onChange={(e) => setNameA(e.target.value)} placeholder="Name" />
              <div className="grid-2" style={{ gap: 8 }}>
                <input className="form-input" type="date" value={dateA} onChange={(e) => setDateA(e.target.value)} required />
                <input className="form-input" type="time" value={timeA} onChange={(e) => setTimeA(e.target.value)} required />
              </div>
              <CitySelect value={cityA.cityName} onSelect={setCityA} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: 12, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
              <div className="eyebrow">Partner B</div>
              <input className="form-input" value={nameB} onChange={(e) => setNameB(e.target.value)} placeholder="Name" />
              <div className="grid-2" style={{ gap: 8 }}>
                <input className="form-input" type="date" value={dateB} onChange={(e) => setDateB(e.target.value)} required />
                <input className="form-input" type="time" value={timeB} onChange={(e) => setTimeB(e.target.value)} required />
              </div>
              <CitySelect value={cityB.cityName} onSelect={setCityB} />
            </div>
          </div>
        ) : (
          <div className="grid-2" style={{ gap: 18 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="eyebrow">Partner A Moon Sign &amp; Nakshatra</div>
              <select className="form-select" value={moonSignA} onChange={(e) => setMoonSignA(Number(e.target.value))}>
                {SIGNS.map((s, idx) => <option key={s} value={idx}>{cap(s)}</option>)}
              </select>
              <select className="form-select" value={nakA} onChange={(e) => setNakA(Number(e.target.value))}>
                {NAKSHATRAS.map((n, idx) => <option key={n} value={idx}>{cap(n)}</option>)}
              </select>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="eyebrow">Partner B Moon Sign &amp; Nakshatra</div>
              <select className="form-select" value={moonSignB} onChange={(e) => setMoonSignB(Number(e.target.value))}>
                {SIGNS.map((s, idx) => <option key={s} value={idx}>{cap(s)}</option>)}
              </select>
              <select className="form-select" value={nakB} onChange={(e) => setNakB(Number(e.target.value))}>
                {NAKSHATRAS.map((n, idx) => <option key={n} value={idx}>{cap(n)}</option>)}
              </select>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" disabled={loading} className="btn btn-primary" style={{ padding: '10px 22px' }}>
            <HeartHandshake size={16} /> {loading ? 'Computing 36-Point Ashtakoota…' : 'Check 36-Guna Match'}
          </button>
        </div>
      </form>

      {error && (
        <div className="card" style={{ borderColor: 'var(--amber)', background: 'var(--amber-soft)', color: 'var(--amber)', display: 'flex', gap: 10 }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {result?.ashtakoota && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <div className="eyebrow">36-Point Ashtakoota Compatibility</div>
              <h2 className="serif-title" style={{ fontSize: 28, color: 'var(--gold)', marginTop: 4 }}>
                {result.ashtakoota.totalPoints} / 36 Gunas — {result.ashtakoota.verdict}
              </h2>
              {result.partnerA && result.partnerB && (
                <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 6 }}>
                  {result.partnerA.name}: {cap(result.partnerA.moonSign)} ({cap(result.partnerA.moonNakshatra)} P{result.partnerA.moonPada}) ·{' '}
                  {result.partnerB.name}: {cap(result.partnerB.moonSign)} ({cap(result.partnerB.moonNakshatra)} P{result.partnerB.moonPada})
                </p>
              )}
            </div>

            <a
              href={buildAppHref({
                tab: 'ask',
                prompt: 'Explain how my 7th house, 7th lord, Venus/Jupiter, and D9 Navamsha affect long-term marriage compatibility beyond Ashtakoota points.',
              })}
              className="btn btn-primary"
            >
              <Sparkles size={15} /> Deep Relationship Reading in AI Kundli <ArrowRight size={14} />
            </a>
          </div>

          {result.mangalCompatibility && (
            <div className="card" style={{ borderColor: result.mangalCompatibility.balanced ? 'var(--teal-border)' : 'var(--amber)', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <CheckCircle2 size={18} style={{ color: result.mangalCompatibility.balanced ? 'var(--teal)' : 'var(--amber)', marginTop: 2, flexShrink: 0 }} />
              <div>
                <strong style={{ color: 'var(--text-main)' }}>Mangal Dosha (Kuja Dosha) Cross-Check</strong>
                <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, marginTop: 3 }}>
                  {result.mangalCompatibility.note}
                </p>
              </div>
            </div>
          )}

          <div className="card">
            <h3 className="serif-title" style={{ fontSize: 20, color: 'var(--gold)', marginBottom: 12 }}>
              Ashtakoota Breakdown (Including Nadi Exceptions)
            </h3>
            <table className="data-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>Koota</th>
                  <th>Score</th>
                  <th>Details &amp; Classical Bhanga Check</th>
                </tr>
              </thead>
              <tbody>
                {result.ashtakoota.kootas.map((k: any) => (
                  <tr key={k.name}>
                    <td><strong>{k.name}</strong></td>
                    <td style={{ fontFamily: 'var(--font-mono)', color: k.points > 0 ? 'var(--teal)' : 'var(--amber)' }}>
                      {k.points} / {k.maxPoints}
                    </td>
                    <td>{k.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
