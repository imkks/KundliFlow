import React, { useState } from 'react';
import { ShieldCheck, Sparkles, ArrowRight, AlertCircle } from 'lucide-react';
import { buildAppHref, getApiBaseUrl, savePendingHandoff, type PendingBirthProfile } from '../../config.ts';
import { buildPlacementsFromNatal, KundliSvg } from '../KundliSvg.tsx';
import { BirthInputForm } from './BirthInputForm.tsx';

function cap(s?: string | null): string {
  if (!s) return '—';
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const MangalDoshaTool: React.FC = () => {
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
      setError(err?.message || 'Failed to check Mangal Dosha.');
    } finally {
      setLoading(false);
    }
  };

  const kuja = result?.yogas?.find((y: any) => y.id === 'kuja_dosha') ?? null;
  const mars = result?.natal?.grahas?.mars ?? null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <BirthInputForm
        submitLabel="Check Mangal Dosha & Bhanga Rules"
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

      {kuja && (
        <div className="card card-gold" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div className="eyebrow">Classical Kuja Dosha &amp; Cancellation Audit</div>
              <h2 className="serif-title" style={{ fontSize: 26, color: kuja.presence ? 'var(--amber)' : 'var(--teal)', marginTop: 4 }}>
                {kuja.strength === 'cancelled'
                  ? 'Mangal Placement Neutralized by Bhanga'
                  : kuja.presence
                  ? `Active Kuja Dosha (${cap(kuja.strength)})`
                  : 'No Mangal Dosha Present'}
              </h2>
            </div>

            <a
              href={buildAppHref({
                tab: 'ask',
                handoff: true,
                prompt: 'Check my Mars placement, Kuja Dosha cancellations, 7th house lord, and D9 Navamsha for relationship timing.',
              })}
              onClick={() => lastProfile && savePendingHandoff(lastProfile)}
              className="btn btn-primary"
            >
              <Sparkles size={15} /> Ask AI Kundli About Marriage &amp; Mars <ArrowRight size={14} />
            </a>
          </div>

          <div className="grid-2" style={{ gap: 20, alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--gold)', fontWeight: 600, marginBottom: 6 }}>
                  <ShieldCheck size={16} /> Mars Placement Summary
                </div>
                <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  Mars sits in <strong>{cap(mars?.sign)}</strong> — House <strong>{mars?.houses?.houseFromLagna}</strong> from Lagna and House <strong>{mars?.houses?.houseFromMoon}</strong> from Moon.
                </p>
                <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 8 }}>
                  {kuja.description}
                </p>
              </div>

              {kuja.cancellationNote && (
                <div style={{ padding: 14, borderRadius: 12, background: 'var(--teal-soft)', border: '1px solid var(--teal-border)', color: 'var(--teal)', fontSize: 13.5 }}>
                  <strong>Classical Bhanga Reason:</strong> {kuja.cancellationNote}
                </div>
              )}

              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                <strong>Interpretation:</strong> {kuja.plainMeaning || kuja.effect}
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <KundliSvg
                lagnaSignIndex={result.summary.lagnaSignIndex}
                placements={buildPlacementsFromNatal(result.summary.lagnaSignIndex, result.natal.grahas)}
                title="Rashi Chart (D1)"
                maxWidth={300}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
