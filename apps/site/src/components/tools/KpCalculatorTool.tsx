import React, { useState } from 'react';
import { Sparkles, ArrowRight, Compass, AlertCircle } from 'lucide-react';
import { buildAppHref, getApiBaseUrl, savePendingHandoff, type PendingBirthProfile } from '../../config.ts';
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

export const KpCalculatorTool: React.FC = () => {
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
        body: JSON.stringify({ ...profile, mode: 'full', ayanamsa: profile.ayanamsa || 'kp_new' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      setResult(data);
    } catch (err: any) {
      setError(err?.message || 'Unable to compute KP Sub-Lord cusps right now.');
    } finally {
      setLoading(false);
    }
  };

  const kp = result?.kp;
  const natal = result?.level1Static?.natal;
  const cusps: any[] = kp?.cusps ?? [];
  const planetsMap: Record<string, any> = kp?.planets ?? {};
  const housesMap: Record<number, any> = kp?.houses ?? {};
  const untenanted: string[] = kp?.untenantedPlanets ?? [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <BirthInputForm submitLabel="Calculate KP Cusps, Star Lords & Sub-Lords" loading={loading} onSubmit={handleCalculate} />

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

      {kp && natal && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <div>
              <div className="eyebrow">
                Krishnamurti Paddhati · House System: {cap(kp.houseSystem)} · Ayanamsha: {cap(natal.ayanamsa?.id)}
              </div>
              <h2 className="serif-title" style={{ fontSize: 25, color: 'var(--text-main)', marginTop: 4 }}>
                KP Sub-Lords &amp; 4-Tier ABCD House Significators
              </h2>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 0 }}>
                <strong>Untenanted Planets (No occupants in their Nakshatra):</strong>{' '}
                {untenanted.length > 0 ? untenanted.map(cap).join(', ') : 'None'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <a
                href={buildAppHref({ tab: 'kundli', handoff: true })}
                onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                className="btn btn-outline"
              >
                <Compass size={14} /> Open Full Workbench
              </a>
              <a
                href={buildAppHref({
                  tab: 'ask',
                  handoff: true,
                  prompt: 'Evaluate my 10th, 7th, and 2nd/11th KP Cuspal Sub-Lords alongside planet Star Lords and running Dashas for career and marriage.',
                })}
                onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                className="btn btn-primary"
              >
                <Sparkles size={14} /> Ask AI Kundli <ArrowRight size={14} />
              </a>
            </div>
          </div>

          <div className="card">
            <h3 className="serif-title" style={{ fontSize: 20, color: 'var(--gold)', marginBottom: 10 }}>
              Planetary KP Positions &amp; Significators
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th>Graha</th>
                    <th>Sign (Cusp H)</th>
                    <th>Star Lord</th>
                    <th>Sub Lord</th>
                    <th>Sub-Sub Lord</th>
                    <th>Signifies Houses</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.values(planetsMap).map((p: any) => (
                    <tr key={p.planet}>
                      <td>
                        <strong>{cap(p.planet)}</strong>
                        {p.isUntenanted ? (
                          <span className="badge badge-teal" style={{ marginLeft: 6, fontSize: 10 }}>
                            Untenanted
                          </span>
                        ) : null}
                      </td>
                      <td>
                        {cap(p.sign)} (C{p.cuspalHouse})
                      </td>
                      <td>{cap(p.starLord)}</td>
                      <td style={{ color: 'var(--gold)', fontWeight: 700 }}>{cap(p.subLord)}</td>
                      <td style={{ color: 'var(--teal)' }}>{cap(p.subSubLord)}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>
                        {Array.isArray(p.signifiesHouses) ? p.signifiesHouses.join(', ') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h3 className="serif-title" style={{ fontSize: 20, color: 'var(--gold)', marginBottom: 10 }}>
              12 Placidus House Cusps &amp; ABCD Significators
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th>Cusp</th>
                    <th>Sign &amp; Degree</th>
                    <th>Sign / Star / Sub Lord</th>
                    <th>Strong Significators (A/B)</th>
                  </tr>
                </thead>
                <tbody>
                  {cusps.map((c: any) => {
                    const hs = housesMap[c.house];
                    const strong = Array.isArray(hs?.strongSignificators) ? hs.strongSignificators : [];
                    return (
                      <tr key={c.house}>
                        <td><strong>House {c.house}</strong></td>
                        <td>
                          {cap(c.sign)} <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{fmtDeg(c.degInSign)}</span>
                        </td>
                        <td>
                          {cap(c.signLord)} / {cap(c.starLord)} /{' '}
                          <strong style={{ color: 'var(--gold)' }}>{cap(c.subLord)}</strong>
                        </td>
                        <td>{strong.length > 0 ? strong.map(cap).join(', ') : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
