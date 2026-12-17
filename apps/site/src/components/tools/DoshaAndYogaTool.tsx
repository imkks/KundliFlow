import React, { useState } from 'react';
import { Sparkles, ArrowRight, ShieldCheck, AlertTriangle, Award, Compass, AlertCircle } from 'lucide-react';
import { buildAppHref, getApiBaseUrl, savePendingHandoff, type PendingBirthProfile } from '../../config.ts';
import { BirthInputForm } from './BirthInputForm.tsx';

function cap(s?: string | null): string {
  if (!s) return '—';
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

const NODAL_DOSHA_IDS = new Set([
  'kaal_sarp',
  'pitra_dosha',
  'guru_chandal',
  'angarak_dosha',
  'grahan_dosha',
  'vish_dosha',
  'kemadruma',
  'gandanta_dosha',
  'kuja_dosha',
]);

export const DoshaAndYogaTool: React.FC<{ focusMode?: 'kaal-sarp' | 'yogas' }> = ({
  focusMode = 'kaal-sarp',
}) => {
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
        body: JSON.stringify({ ...profile, mode: 'teaser' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      setResult(data);
    } catch (err: any) {
      setError(err?.message || 'Unable to inspect yogas and doshas right now.');
    } finally {
      setLoading(false);
    }
  };

  const yogas: any[] = Array.isArray(result?.yogas) ? result.yogas : [];
  const kaalSarp = yogas.find((y) => y.id === 'kaal_sarp');
  const doshasList = yogas.filter((y) => y.category === 'dosha' || NODAL_DOSHA_IDS.has(y.id));
  const auspiciousList = yogas.filter((y) => y.presence && y.category !== 'dosha');
  const activeCount = auspiciousList.length;

  const isKaalSarpPresent = Boolean(kaalSarp?.presence);
  const isKaalSarpMitigated = kaalSarp?.strength === 'cancelled';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <BirthInputForm
        submitLabel={focusMode === 'kaal-sarp' ? 'Check Kaal Sarp & Nodal Doshas' : 'Detect Raja, Dhana & Classical Yogas'}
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

      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {focusMode === 'kaal-sarp' ? (
            <>
              <div
                className="card"
                style={{
                  borderColor: !isKaalSarpPresent || isKaalSarpMitigated ? 'var(--teal-border)' : 'rgba(224,138,79,0.45)',
                  background: !isKaalSarpPresent || isKaalSarpMitigated
                    ? 'linear-gradient(135deg, rgba(62,207,180,0.08), var(--surface-panel))'
                    : 'var(--surface-panel)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {!isKaalSarpPresent || isKaalSarpMitigated ? (
                        <ShieldCheck size={20} style={{ color: 'var(--teal)' }} />
                      ) : (
                        <AlertTriangle size={20} style={{ color: 'var(--amber)' }} />
                      )}
                      <span className="eyebrow">
                        Rahu in {cap(result.natal?.grahas?.rahu?.sign)} (H{result.natal?.grahas?.rahu?.houses?.houseFromLagna}) · Ketu in{' '}
                        {cap(result.natal?.grahas?.ketu?.sign)} (H{result.natal?.grahas?.ketu?.houses?.houseFromLagna})
                      </span>
                    </div>
                    <h2 className="serif-title" style={{ fontSize: 26, color: 'var(--text-main)', marginTop: 6 }}>
                      {!isKaalSarpPresent
                        ? 'No Kaal Sarp Dosha Present'
                        : isKaalSarpMitigated
                        ? `${kaalSarp?.name} — Mitigated / Bhanga`
                        : `${kaalSarp?.name} Detected`}
                    </h2>
                    <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 6 }}>
                      {kaalSarp?.description}
                    </p>
                    {kaalSarp?.cancellationNote && (
                      <p style={{ fontSize: 13.5, color: 'var(--teal)', marginTop: 6 }}>
                        <strong>Classical Bhanga:</strong> {kaalSarp.cancellationNote}
                      </p>
                    )}
                    <p style={{ fontSize: 13.5, color: 'var(--text-main)', marginTop: 6, marginBottom: 0 }}>
                      {kaalSarp?.effect}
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
                        prompt: `Audit Rahu (${cap(result.natal?.grahas?.rahu?.sign)}) and Ketu (${cap(result.natal?.grahas?.ketu?.sign)}) in my chart, verify any Kaal Sarp or Pitra cancellations, and clarify what classical Jyotish prioritizes.`,
                      })}
                      onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                      className="btn btn-primary"
                    >
                      <Sparkles size={14} /> Ask AI Kundli <ArrowRight size={14} />
                    </a>
                  </div>
                </div>
              </div>

              <div className="card">
                <h3 className="serif-title" style={{ fontSize: 20, color: 'var(--gold)', marginBottom: 12 }}>
                  Complete Classical Dosha &amp; Mitigation Audit
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {doshasList.map((d) => (
                    <div
                      key={d.id}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: 'var(--bg-well)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                        <strong style={{ color: 'var(--text-main)' }}>{d.name}</strong>
                        <span
                          className={`badge ${
                            !d.presence || d.strength === 'cancelled' ? 'badge-teal' : 'badge-amber'
                          }`}
                        >
                          {!d.presence ? 'Absent' : d.strength === 'cancelled' ? 'Mitigated (Bhanga)' : cap(d.strength)}
                        </span>
                      </div>
                      <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: '5px 0 0' }}>{d.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
                <div>
                  <div className="eyebrow">
                    {cap(result.summary?.lagnaSign)} Lagna · {cap(result.summary?.moonSign)} Moon
                  </div>
                  <h2 className="serif-title" style={{ fontSize: 26, color: 'var(--text-main)', marginTop: 4 }}>
                    {activeCount} Active Classical Yoga{activeCount === 1 ? '' : 's'} Detected
                  </h2>
                  <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 0 }}>
                    Evaluated deterministically across Raja, Dhana, Pancha Mahapurusha, Vipareeta Raja, Neecha Bhanga, and Lunar/Solar combinations.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <a
                    href={buildAppHref({ tab: 'kundli', handoff: true })}
                    onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                    className="btn btn-outline"
                  >
                    <Compass size={14} /> Check D9 Strength
                  </a>
                  <a
                    href={buildAppHref({
                      tab: 'ask',
                      handoff: true,
                      prompt: `Evaluate all active Raja, Dhana, and Pancha Mahapurusha Yogas in my chart using Shadbala strength, D9 Navamsha dignity, and running Mahadasha timing.`,
                    })}
                    onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                    className="btn btn-primary"
                  >
                    <Sparkles size={14} /> Rank Strength with AI <ArrowRight size={14} />
                  </a>
                </div>
              </div>

              <div className="card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <Award size={18} style={{ color: 'var(--gold)' }} />
                  <h3 className="serif-title" style={{ fontSize: 21, color: 'var(--gold)' }}>
                    Active Raja, Dhana &amp; Benefic Yogas
                  </h3>
                </div>
                {auspiciousList.length === 0 ? (
                  <p style={{ color: 'var(--text-secondary)' }}>
                    No textbook standalone Raja/Mahapurusha trigger matched verbatim in D1; check house-lord friendships and D9 Navamsha dignity in the Full Chart Workbench.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {auspiciousList.map((y) => (
                      <div
                        key={y.id}
                        style={{
                          padding: '12px 14px',
                          borderRadius: 10,
                          background: 'var(--bg-well)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                          <strong style={{ color: 'var(--text-main)', fontSize: 15 }}>{y.name}</strong>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <span className="badge badge-gold">{cap(y.category)}</span>
                            <span className="badge badge-teal">{cap(y.strength)}</span>
                          </div>
                        </div>
                        <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: '6px 0 4px' }}>{y.description}</p>
                        <p style={{ fontSize: 13, color: 'var(--text-main)', margin: 0 }}>{y.effect}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
