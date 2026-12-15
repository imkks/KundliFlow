import React, { useState } from 'react';
import { Sparkles, ArrowRight, Compass, AlertCircle } from 'lucide-react';
import { buildAppHref, getApiBaseUrl, savePendingHandoff, type PendingBirthProfile } from '../../config.ts';
import { buildPlacementsFromNatal, KundliSvg } from '../KundliSvg.tsx';
import { BirthInputForm } from './BirthInputForm.tsx';

function cap(s?: string | null): string {
  if (!s) return '—';
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const FreeKundliTool: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chartStyle, setChartStyle] = useState<'north' | 'south'>('north');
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
        body: JSON.stringify({ ...profile, mode: 'teaser' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      setResult(data);
    } catch (err: any) {
      setError(err?.message || 'Could not reach calculation engine. Please verify the API server is running.');
    } finally {
      setLoading(false);
    }
  };

  const d1Placements = result?.natal?.grahas
    ? buildPlacementsFromNatal(result.summary.lagnaSignIndex, result.natal.grahas)
    : [];

  const d9Placements = result?.d9?.grahas
    ? buildPlacementsFromNatal(
        result.d9.lagnaSignIndex,
        Object.fromEntries(
          Object.entries(result.d9.grahas).map(([k, sIdx]) => [
            k,
            { signIndex: Number(sIdx), retrograde: Boolean(result.natal?.grahas?.[k]?.retrograde) },
          ]),
        ),
      )
    : [];

  const activeYogas = Array.isArray(result?.yogas)
    ? result.yogas.filter((y: any) => y.presence === true)
    : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <BirthInputForm
        submitLabel="Generate Free Janam Kundli"
        loading={loading}
        onSubmit={handleCalculate}
      />

      {error && (
        <div className="card" style={{ borderColor: 'var(--amber)', background: 'var(--amber-soft)', color: 'var(--amber)', display: 'flex', gap: 10, alignItems: 'center' }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {/* Summary Banner + Action Bridge */}
          <div className="card card-gold" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div className="eyebrow">Janam Kundli Ready · {cap(result.summary?.ayanamsa)}</div>
                <h2 className="serif-title" style={{ fontSize: 24, color: 'var(--text-main)', marginTop: 4 }}>
                  {result.profile?.name} — {cap(result.summary?.lagnaSign)} Ascendant · {cap(result.summary?.moonSign)} Moon
                </h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, marginTop: 4 }}>
                  Janma Nakshatra: <strong>{cap(result.summary?.moonNakshatra)} (Pada {result.summary?.moonPada})</strong> ·{' '}
                  Running Dasha:{' '}
                  <strong>
                    {cap(result.activeDasha?.mahadasha?.lord)} / {cap(result.activeDasha?.antardasha?.lord)} / {cap(result.activeDasha?.pratyantardasha?.lord)}
                  </strong>
                </p>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <a
                  href={buildAppHref({ tab: 'kundli', handoff: true })}
                  onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                  className="btn btn-outline"
                >
                  <Compass size={15} /> Explore Full Workbench (No Login)
                </a>
                <a
                  href={buildAppHref({
                    tab: 'ask',
                    handoff: true,
                    prompt: `Give me a complete overview of my ${cap(result.summary?.lagnaSign)} Lagna chart, active ${cap(result.activeDasha?.mahadasha?.lord)}-${cap(result.activeDasha?.antardasha?.lord)} Dasha, and strongest yogas.`,
                  })}
                  onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                  className="btn btn-primary"
                >
                  <Sparkles size={15} /> Ask AI Kundli (Sign In) <ArrowRight size={14} />
                </a>
              </div>
            </div>

            {result.overview && (
              <div className="grid-2" style={{ gap: 12, marginTop: 4 }}>
                <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)', fontSize: 13 }}>
                  <strong style={{ color: 'var(--gold)', display: 'block', marginBottom: 4 }}>Core Natal Signature</strong>
                  <span style={{ color: 'var(--text-secondary)' }}>{result.overview.coreNature}</span>
                </div>
                <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)', fontSize: 13 }}>
                  <strong style={{ color: 'var(--teal)', display: 'block', marginBottom: 4 }}>Current Chapter &amp; Highlights</strong>
                  <span style={{ color: 'var(--text-secondary)' }}>{result.overview.topStrengthAndWatch}</span>
                </div>
              </div>
            )}
          </div>

          {/* D1 + D9 Charts */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h3 className="serif-title" style={{ fontSize: 20, color: 'var(--gold)' }}>
                Rashi (D1) &amp; Navamsha (D9) Charts
              </h3>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setChartStyle('north')}
                  className={chartStyle === 'north' ? 'btn btn-primary' : 'btn btn-outline'}
                  style={{ padding: '5px 12px', fontSize: 12 }}
                >
                  North Indian
                </button>
                <button
                  type="button"
                  onClick={() => setChartStyle('south')}
                  className={chartStyle === 'south' ? 'btn btn-primary' : 'btn btn-outline'}
                  style={{ padding: '5px 12px', fontSize: 12 }}
                >
                  South Indian
                </button>
              </div>
            </div>

            <div className="grid-2" style={{ justifyItems: 'center', gap: 20 }}>
              <KundliSvg
                styleMode={chartStyle}
                lagnaSignIndex={result.summary.lagnaSignIndex}
                placements={d1Placements}
                title="Rashi Chart (D1)"
              />
              {result.d9 && (
                <KundliSvg
                  styleMode={chartStyle}
                  lagnaSignIndex={result.d9.lagnaSignIndex}
                  placements={d9Placements}
                  title="Navamsha Chart (D9)"
                />
              )}
            </div>
          </div>

          {/* Planetary Positions & Avakahada */}
          <div className="grid-2" style={{ gap: 18 }}>
            <div className="card">
              <h3 className="serif-title" style={{ fontSize: 19, color: 'var(--gold)', marginBottom: 10 }}>
                Planetary Longitudes &amp; Nakshatras
              </h3>
              <table className="data-table" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th>Graha</th>
                    <th>Sign &amp; House</th>
                    <th>Nakshatra (Pada)</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(result.natal?.grahas ?? {}).map(([id, g]: [string, any]) => (
                    <tr key={id}>
                      <td>
                        <strong style={{ color: 'var(--text-main)' }}>{cap(id)}</strong>
                        {g.retrograde ? ' (R)' : ''}
                      </td>
                      <td>
                        {cap(g.sign)} · H{g.houses?.houseFromLagna ?? '—'}
                      </td>
                      <td>
                        {cap(g.nakshatra)} ({g.pada})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div className="card">
                <h3 className="serif-title" style={{ fontSize: 19, color: 'var(--gold)', marginBottom: 10 }}>
                  Avakahada &amp; Birth Panchang
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 13 }}>
                  <div><span style={{ color: 'var(--text-muted)' }}>Tithi:</span> <strong>{result.natalPanchang?.tithi ?? '—'}</strong></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Vara:</span> <strong>{result.natalPanchang?.vara ?? '—'}</strong></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Gana:</span> <strong>{result.avakahada?.gana ?? '—'}</strong></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Nadi:</span> <strong>{result.avakahada?.nadi ?? '—'}</strong></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Yoni:</span> <strong>{result.avakahada?.yoni ?? '—'}</strong></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Varna / Paya:</span> <strong>{result.avakahada?.varna} / {result.avakahada?.paya}</strong></div>
                </div>
              </div>

              <div className="card">
                <h3 className="serif-title" style={{ fontSize: 19, color: 'var(--gold)', marginBottom: 10 }}>
                  Detected Yogas &amp; Dosha Checks ({activeYogas.length})
                </h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {activeYogas.slice(0, 10).map((y: any) => (
                    <span
                      key={y.id}
                      className={`badge ${y.category === 'dosha' && y.strength !== 'cancelled' ? 'badge-amber' : 'badge-teal'}`}
                    >
                      {y.name}
                    </span>
                  ))}
                  {activeYogas.length === 0 && (
                    <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>No classical Dosha flags active.</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
