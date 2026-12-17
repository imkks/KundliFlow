import React, { useState } from 'react';
import { Sparkles, ArrowRight, BarChart3, Compass, AlertCircle } from 'lucide-react';
import { buildAppHref, getApiBaseUrl, savePendingHandoff, type PendingBirthProfile } from '../../config.ts';
import { BirthInputForm } from './BirthInputForm.tsx';

const SIGNS = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];

const BAV_GRAHAS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'] as const;

const KARAKA_MEANINGS: Record<string, { full: string; role: string }> = {
  AK: { full: 'Atmakaraka (AK)', role: 'Soul desire, highest degree planet & central life theme' },
  AmK: { full: 'Amatyakaraka (AmK)', role: 'Career advisors, minister-planet & professional growth' },
  BK: { full: 'Bhratrukaraka (BK)', role: 'Courage, mentors, siblings & guiding dharma' },
  MK: { full: 'Matrukaraka (MK)', role: 'Home roots, mother, emotional grounding & comfort' },
  PK: { full: 'Putrakaraka (PK)', role: 'Intellect, followers, creative products & children' },
  GK: { full: 'Gnatikaraka (GK)', role: 'Competition, obstacles, debt recovery & stress tolerance' },
  DK: { full: 'Darakaraka (DK)', role: 'Spouse temperament, business partner & commitment' },
};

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

export const StrengthAndJaiminiTool: React.FC<{ focusMode?: 'ashtakavarga' | 'jaimini' }> = ({
  focusMode = 'ashtakavarga',
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedBav, setSelectedBav] = useState<string>('saturn');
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
      setError(err?.message || 'Unable to compute quantitative strengths right now.');
    } finally {
      setLoading(false);
    }
  };

  const level1 = result?.level1Static;
  const natal = level1?.natal;
  const lagnaSignIdx = natal?.lagna?.signIndex ?? natal?.grahas?.moon?.signIndex ?? 0;

  const sav: number[] = level1?.ashtakvarga?.sarva ?? [];
  const bavMap: Record<string, number[]> = level1?.ashtakvarga?.bhinna ?? {};
  const shadbalaPlanets: Record<string, any> = level1?.shadbala?.planets ?? {};

  const karakaMap: Record<string, string> = level1?.karakas ?? {};
  const sortedKarakas = Object.entries(karakaMap).sort((a, b) => {
    const order = ['AK', 'AmK', 'BK', 'MK', 'PK', 'GK', 'DK'];
    return order.indexOf(a[1]) - order.indexOf(b[1]);
  });
  const arudhas: any[] = level1?.arudhas ?? [];
  const charaPeriods: any[] = level1?.chara?.periods ?? [];
  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <BirthInputForm
        submitLabel={
          focusMode === 'ashtakavarga'
            ? 'Calculate Ashtakavarga (SAV & BAV) + Shadbala'
            : 'Calculate Atmakaraka, Arudha Lagna & Chara Dasha'
        }
        loading={loading}
        onSubmit={handleCalculate}
      />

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

      {natal && focusMode === 'ashtakavarga' && sav.length === 12 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <div>
              <div className="eyebrow">337 Total SAV Bindus · {SIGNS[lagnaSignIdx]} Lagna</div>
              <h2 className="serif-title" style={{ fontSize: 25, color: 'var(--text-main)', marginTop: 4 }}>
                Sarva Ashtakavarga (SAV) &amp; 6-Fold Shadbala Strength
              </h2>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 0 }}>
                Houses carrying <strong>28+ SAV bindus</strong> buffer transits smoothly; signs below 25 ask for patient pacing.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <a
                href={buildAppHref({ tab: 'kundli', handoff: true })}
                onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                className="btn btn-outline"
              >
                <Compass size={14} /> Full Observatory
              </a>
              <a
                href={buildAppHref({
                  tab: 'ask',
                  handoff: true,
                  prompt: 'Interpret my highest Sarva Ashtakavarga houses, Saturn/Jupiter transit BAV bindus, and top Shadbala planets for career and finances.',
                })}
                onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                className="btn btn-primary"
              >
                <Sparkles size={14} /> Ask AI Kundli <ArrowRight size={14} />
              </a>
            </div>
          </div>

          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <BarChart3 size={18} style={{ color: 'var(--gold)' }} />
                <h3 className="serif-title" style={{ fontSize: 21, color: 'var(--gold)' }}>
                  12-House Sarva (SAV) &amp; {cap(selectedBav)} Bhinna Ashtakavarga (BAV)
                </h3>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {BAV_GRAHAS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setSelectedBav(g)}
                    className={selectedBav === g ? 'btn btn-primary' : 'btn btn-outline'}
                    style={{ padding: '5px 10px', fontSize: 12 }}
                  >
                    {cap(g)}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="data-table" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th>House (From Lagna)</th>
                    <th>Zodiac Sign</th>
                    <th>SAV Bindus (Out of ~56)</th>
                    <th>{cap(selectedBav)} BAV (0–8)</th>
                    <th>Transit Capacity</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 12 }, (_, hOffset) => {
                    const signIdx = (lagnaSignIdx + hOffset) % 12;
                    const savPts = sav[signIdx] ?? 0;
                    const bavPts = bavMap[selectedBav]?.[signIdx] ?? 0;
                    const badgeClass = savPts >= 30 ? 'badge-teal' : savPts >= 25 ? 'badge-gold' : 'badge-amber';
                    const tier = savPts >= 30 ? 'High Support (30+)' : savPts >= 25 ? 'Balanced (25–29)' : 'Lean (<25)';
                    return (
                      <tr key={hOffset}>
                        <td><strong>House {hOffset + 1}</strong></td>
                        <td>{SIGNS[signIdx]}</td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--text-main)' }}>{savPts}</td>
                        <td style={{ fontFamily: 'var(--font-mono)', color: bavPts >= 5 ? 'var(--teal)' : 'var(--text-secondary)' }}>
                          {bavPts} / 8
                        </td>
                        <td><span className={`badge ${badgeClass}`}>{tier}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {Object.keys(shadbalaPlanets).length > 0 && (
            <div className="card">
              <h3 className="serif-title" style={{ fontSize: 21, color: 'var(--gold)', marginBottom: 12 }}>
                Shadbala Planetary Strength Ranking (Rupas)
              </h3>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table" style={{ margin: 0 }}>
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Graha</th>
                      <th>Total (Rupas)</th>
                      <th>Min Required</th>
                      <th>Ratio</th>
                      <th>Dig / Sthana / Kala</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(shadbalaPlanets)
                      .sort((a: any, b: any) => (a[1].rank ?? 9) - (b[1].rank ?? 9))
                      .map(([id, sb]: [string, any]) => (
                        <tr key={id}>
                          <td><strong>#{sb.rank}</strong></td>
                          <td><strong>{cap(id)}</strong></td>
                          <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--gold)' }}>
                            {Number(sb.shadbalaInRupas).toFixed(2)}
                          </td>
                          <td style={{ fontFamily: 'var(--font-mono)' }}>{Number(sb.minimumRequirement).toFixed(1)}</td>
                          <td>
                            <span className={`badge ${sb.strengthRatio >= 1 ? 'badge-teal' : 'badge-amber'}`}>
                              {Math.round(sb.strengthRatio * 100)}%
                            </span>
                          </td>
                          <td style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                            {Math.round(sb.digBala)} / {Math.round(sb.sthanaBala)} / {Math.round(sb.kalaBala)} v
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {natal && focusMode === 'jaimini' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <div>
              <div className="eyebrow">Jaimini Sutras &amp; K.N. Rao Chara System</div>
              <h2 className="serif-title" style={{ fontSize: 25, color: 'var(--text-main)', marginTop: 4 }}>
                Atmakaraka: {cap(sortedKarakas[0]?.[0])} · Darakaraka: {cap(sortedKarakas[sortedKarakas.length - 1]?.[0])}
              </h2>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 0 }}>
                {arudhas.find((a) => a.code === 'AL')
                  ? `Arudha Lagna (AL): ${cap(arudhas.find((a) => a.code === 'AL')?.sign)} · Upapada Lagna (UL): ${cap(arudhas.find((a) => a.code === 'UL')?.sign)}`
                  : 'Complete 7 Chara Karakas & Arudha Padas computed deterministically.'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <a
                href={buildAppHref({ tab: 'kundli', handoff: true })}
                onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                className="btn btn-outline"
              >
                <Compass size={14} /> Open Full Chart
              </a>
              <a
                href={buildAppHref({
                  tab: 'ask',
                  handoff: true,
                  prompt: `Analyze my Jaimini Atmakaraka (${cap(sortedKarakas[0]?.[0])}), Darakaraka (${cap(sortedKarakas[sortedKarakas.length - 1]?.[0])}), Arudha Lagna (AL), Upapada Lagna (UL), and active Chara Dasha sign.`,
                })}
                onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                className="btn btn-primary"
              >
                <Sparkles size={14} /> Ask AI Kundli <ArrowRight size={14} />
              </a>
            </div>
          </div>

          <div className="grid-2" style={{ gap: 18 }}>
            <div className="card">
              <h3 className="serif-title" style={{ fontSize: 20, color: 'var(--gold)', marginBottom: 10 }}>
                7 Chara Karakas (By Sidereal Sign Degree)
              </h3>
              <table className="data-table" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th>Karaka</th>
                    <th>Graha</th>
                    <th>Deg in Sign</th>
                    <th>Sign</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedKarakas.map(([planetId, code]) => {
                    const g = natal.grahas[planetId];
                    const info = KARAKA_MEANINGS[code];
                    return (
                      <tr key={code}>
                        <td>
                          <strong>{info?.full ?? code}</strong>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{info?.role}</div>
                        </td>
                        <td style={{ color: code === 'AK' ? 'var(--gold)' : code === 'DK' ? 'var(--teal)' : 'var(--text-main)' }}>
                          <strong>{cap(planetId)}</strong>
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>{fmtDeg(g?.degInSign)}</td>
                        <td>{cap(g?.sign)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="card">
              <h3 className="serif-title" style={{ fontSize: 20, color: 'var(--teal)', marginBottom: 10 }}>
                Key Arudha Padas (AL, UL &amp; A2–A11)
              </h3>
              <table className="data-table" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th>Pada</th>
                    <th>Sign (House)</th>
                  </tr>
                </thead>
                <tbody>
                  {arudhas.slice(0, 12).map((a) => (
                    <tr key={a.code}>
                      <td>
                        <strong style={{ color: a.code === 'AL' || a.code === 'UL' ? 'var(--gold)' : 'var(--text-main)' }}>
                          {a.name}
                        </strong>
                      </td>
                      <td>
                        {cap(a.sign)} (H{a.houseFromLagna})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {charaPeriods.length > 0 && (
            <div className="card">
              <h3 className="serif-title" style={{ fontSize: 20, color: 'var(--gold)', marginBottom: 10 }}>
                Jaimini Chara Dasha Rashi Timeline
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 8 }}>
                {charaPeriods.slice(0, 12).map((p: any, idx: number) => {
                  const isNow = todayIso >= p.startDateIso.slice(0, 10) && todayIso < p.endDateIso.slice(0, 10);
                  return (
                    <div
                      key={`${p.sign}-${idx}`}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 9,
                        border: `1px solid ${isNow ? 'var(--teal)' : 'var(--border-subtle)'}`,
                        background: isNow ? 'rgba(62,207,180,0.09)' : 'var(--bg-well)',
                        fontSize: 12.5,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ color: 'var(--gold)' }}>
                          {SIGNS[p.signIndex]} ({p.years}y)
                        </strong>
                        {isNow && <span className="badge badge-teal" style={{ fontSize: 10 }}>Now</span>}
                      </div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
                        {p.startDateIso.slice(0, 10)} → {p.endDateIso.slice(0, 10)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
