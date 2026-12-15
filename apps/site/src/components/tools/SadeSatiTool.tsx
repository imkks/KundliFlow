import React, { useState } from 'react';
import { Sparkles, ArrowRight, AlertCircle, Orbit } from 'lucide-react';
import { buildAppHref, getApiBaseUrl, savePendingHandoff, type PendingBirthProfile } from '../../config.ts';
import { BirthInputForm } from './BirthInputForm.tsx';

function cap(s?: string | null): string {
  if (!s) return '—';
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const SadeSatiTool: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastProfile, setLastProfile] = useState<PendingBirthProfile | null>(null);
  const [result, setResult] = useState<any>(null);

  const handleCheck = async (profile: PendingBirthProfile) => {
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
      setError(err?.message || 'Failed to evaluate Sade Sati and current transits.');
    } finally {
      setLoading(false);
    }
  };

  const sade = result?.sadeSati ?? null;
  const saturn = result?.saturnTransit ?? null;
  const jupiter = result?.jupiterTransit ?? null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <BirthInputForm
        submitLabel="Check Sade-Sati & Saturn Transit"
        loading={loading}
        showAyanamsa={false}
        onSubmit={handleCheck}
      />

      {error && (
        <div className="card" style={{ borderColor: 'var(--amber)', color: 'var(--amber)', display: 'flex', gap: 10 }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {result && sade && (
        <div className="card card-gold" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div className="eyebrow">Shani Sade-Sati &amp; Gochar Status</div>
              <h2 className="serif-title" style={{ fontSize: 26, color: sade.isActive ? 'var(--amber)' : 'var(--teal)', marginTop: 4 }}>
                {sade.isActive
                  ? `Sade Sati Active — ${cap(sade.phase)} Phase`
                  : 'Sade Sati Inactive Right Now'}
              </h2>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                Natal Moon Sign: <strong>{cap(result.summary?.moonSign)}</strong> ({cap(result.summary?.moonNakshatra)}) ·{' '}
                Current Transit Saturn: <strong>{cap(saturn?.sign)}</strong> (House {saturn?.houseFromMoon} from Moon)
              </p>
            </div>

            <a
              href={buildAppHref({
                tab: 'ask',
                handoff: true,
                prompt: 'Analyze my current Saturn and Jupiter transits against Ashtakavarga BAV bindus and my active Vimshottari Dasha.',
              })}
              onClick={() => lastProfile && savePendingHandoff(lastProfile)}
              className="btn btn-primary"
            >
              <Sparkles size={15} /> Ask AI Kundli About Saturn Timing <ArrowRight size={14} />
            </a>
          </div>

          <div className="grid-2" style={{ gap: 14 }}>
            <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--gold)', fontWeight: 600, marginBottom: 6 }}>
                <Orbit size={16} /> Saturn Transit (Gochar)
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Transiting <strong>{cap(saturn?.sign)}</strong> (House {saturn?.houseFromMoon} from Moon, House {saturn?.houseFromLagna} from Lagna).
                {saturn?.ashtakvargaBindus !== undefined ? ` Natal Saturn BAV: ${saturn.ashtakvargaBindus}/8 bindus.` : ''}
              </p>
            </div>

            <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--teal)', fontWeight: 600, marginBottom: 6 }}>
                <Orbit size={16} /> Jupiter Transit Cushion
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Transiting <strong>{cap(jupiter?.sign)}</strong> (House {jupiter?.houseFromMoon} from Moon, House {jupiter?.houseFromLagna} from Lagna).
                {jupiter?.ashtakvargaBindus !== undefined ? ` Natal Jupiter BAV: ${jupiter.ashtakvargaBindus}/8 bindus.` : ''}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
