import React, { useState } from 'react';
import { Sparkles, ArrowRight, Clock, AlertCircle, BookOpen } from 'lucide-react';
import { buildAppHref, getApiBaseUrl, savePendingHandoff, type PendingBirthProfile } from '../../config.ts';
import { BirthInputForm } from './BirthInputForm.tsx';

function cap(s?: string | null): string {
  if (!s) return '—';
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function fmtIsoDate(iso?: string): string {
  return iso ? iso.slice(0, 10) : '—';
}

export const DashaTool: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastProfile, setLastProfile] = useState<PendingBirthProfile | null>(null);
  const [result, setResult] = useState<any>(null);
  const [selectedMdIdx, setSelectedMdIdx] = useState<number>(0);
  const [selectedAdIdx, setSelectedAdIdx] = useState<number>(0);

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

      // Focus currently running Mahadasha & Antardasha by today's ISO date
      const today = new Date().toISOString().slice(0, 10);
      const periods: any[] = data?.level1Static?.dashas?.periods ?? [];
      const mdIdx = Math.max(
        0,
        periods.findIndex((p) => today >= fmtIsoDate(p.startDateIso) && today < fmtIsoDate(p.endDateIso)),
      );
      setSelectedMdIdx(mdIdx);
      const subs: any[] = periods[mdIdx]?.subPeriods ?? [];
      const adIdx = Math.max(
        0,
        subs.findIndex((p) => today >= fmtIsoDate(p.startDateIso) && today < fmtIsoDate(p.endDateIso)),
      );
      setSelectedAdIdx(adIdx);
    } catch (err: any) {
      setError(err?.message || 'Unable to compute Vimshottari Dasha periods right now.');
    } finally {
      setLoading(false);
    }
  };

  const dashas = result?.level1Static?.dashas;
  const periods: any[] = dashas?.periods ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const runningMd =
    periods.find((p) => today >= fmtIsoDate(p.startDateIso) && today < fmtIsoDate(p.endDateIso)) ?? periods[0];
  const runningAd =
    runningMd?.subPeriods?.find((p: any) => today >= fmtIsoDate(p.startDateIso) && today < fmtIsoDate(p.endDateIso)) ??
    runningMd?.subPeriods?.[0];
  const runningPd =
    runningAd?.subPeriods?.find((p: any) => today >= fmtIsoDate(p.startDateIso) && today < fmtIsoDate(p.endDateIso)) ??
    runningAd?.subPeriods?.[0];

  const activeMd = periods[selectedMdIdx] ?? periods[0];
  const activeAd = activeMd?.subPeriods?.[selectedAdIdx] ?? activeMd?.subPeriods?.[0];
  const natal = result?.level1Static?.natal;
  const dashaGuideSlug =
    runningMd?.lord && runningAd?.lord
      ? `/dasha/${runningMd.lord}-mahadasha-${runningAd.lord}-antardasha/`
      : '/dasha/';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <BirthInputForm submitLabel="Calculate 120-Year Vimshottari Dasha" loading={loading} onSubmit={handleCalculate} />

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

      {result && periods.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card card-gold" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
              <div>
                <div className="eyebrow">
                  Birth Nakshatra: {cap(natal?.grahas?.moon?.nakshatra)} (Pada {natal?.grahas?.moon?.pada}) · Balance at Birth:{' '}
                  {dashas?.balance?.formattedBalance ?? '—'}
                </div>
                <h2 className="serif-title" style={{ fontSize: 25, color: 'var(--text-main)', marginTop: 4 }}>
                  Running Now: {cap(runningMd?.lord)} Mahadasha · {cap(runningAd?.lord)} Antardasha · {cap(runningPd?.lord)} Pratyantardasha
                </h2>
                <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 0 }}>
                  Current Antardasha window: {fmtIsoDate(runningAd?.startDateIso)} to {fmtIsoDate(runningAd?.endDateIso)} · Current Pratyantar:{' '}
                  {fmtIsoDate(runningPd?.startDateIso)} to {fmtIsoDate(runningPd?.endDateIso)}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <a href={dashaGuideSlug} className="btn btn-outline">
                  <BookOpen size={14} /> Read {cap(runningMd?.lord)}-{cap(runningAd?.lord)} Guide
                </a>
                <a
                  href={buildAppHref({
                    tab: 'ask',
                    handoff: true,
                    prompt: `Interpret my active ${cap(runningMd?.lord)} Mahadasha and ${cap(runningAd?.lord)} Antardasha based on their Lagna lordships, Shadbala, D9 Navamsha, and transits.`,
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
            <h3 className="serif-title" style={{ fontSize: 21, color: 'var(--gold)', marginBottom: 12 }}>
              Interactive Mahadasha, Antardasha &amp; Pratyantardasha Explorer
            </h3>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 14 }}>
              Select any Mahadasha below to inspect its 9 Antardasha periods, then click any Antardasha row to drill into Pratyantardasha windows.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
              {periods.map((md, idx) => {
                const isRunning = md === runningMd;
                const isSelected = idx === selectedMdIdx;
                return (
                  <button
                    key={`${md.lord}-${idx}`}
                    type="button"
                    onClick={() => {
                      setSelectedMdIdx(idx);
                      setSelectedAdIdx(0);
                    }}
                    className={isSelected ? 'btn btn-primary' : 'btn btn-outline'}
                    style={{ padding: '7px 12px', fontSize: 12.5 }}
                  >
                    <Clock size={12} /> {cap(md.lord)} ({fmtIsoDate(md.startDateIso).slice(0, 4)}–{fmtIsoDate(md.endDateIso).slice(0, 4)})
                    {isRunning ? ' · Now' : ''}
                  </button>
                );
              })}
            </div>

            {activeMd && (
              <div className="grid-2" style={{ gap: 18 }}>
                <div>
                  <h4 style={{ fontSize: 15, color: 'var(--gold)', marginBottom: 8 }}>
                    {cap(activeMd.lord)} Mahadasha → Antardashas ({fmtIsoDate(activeMd.startDateIso)} to {fmtIsoDate(activeMd.endDateIso)})
                  </h4>
                  <table className="data-table" style={{ margin: 0 }}>
                    <thead>
                      <tr>
                        <th>Antardasha</th>
                        <th>Start</th>
                        <th>End</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(activeMd.subPeriods ?? []).map((ad: any, idx: number) => {
                        const isSel = idx === selectedAdIdx;
                        const isNow = ad === runningAd;
                        return (
                          <tr
                            key={`${ad.lord}-${idx}`}
                            onClick={() => setSelectedAdIdx(idx)}
                            style={{
                              cursor: 'pointer',
                              background: isSel ? 'var(--gold-soft)' : undefined,
                            }}
                          >
                            <td>
                              <strong>{cap(ad.lord)}</strong>
                              {isNow ? (
                                <span className="badge badge-teal" style={{ marginLeft: 8, fontSize: 10 }}>
                                  Active
                                </span>
                              ) : null}
                            </td>
                            <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>{fmtIsoDate(ad.startDateIso)}</td>
                            <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>{fmtIsoDate(ad.endDateIso)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div>
                  <h4 style={{ fontSize: 15, color: 'var(--teal)', marginBottom: 8 }}>
                    {cap(activeMd.lord)}–{cap(activeAd?.lord)} → Pratyantardashas
                  </h4>
                  <table className="data-table" style={{ margin: 0 }}>
                    <thead>
                      <tr>
                        <th>Pratyantar</th>
                        <th>Start</th>
                        <th>End</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(activeAd?.subPeriods ?? []).map((pd: any, idx: number) => (
                        <tr
                          key={`${pd.lord}-${idx}`}
                          style={{ background: pd === runningPd ? 'rgba(62,207,180,0.08)' : undefined }}
                        >
                          <td>
                            <strong>{cap(pd.lord)}</strong>
                            {pd === runningPd ? (
                              <span className="badge badge-teal" style={{ marginLeft: 8, fontSize: 10 }}>
                                Now
                              </span>
                            ) : null}
                          </td>
                          <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>{fmtIsoDate(pd.startDateIso)}</td>
                          <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>{fmtIsoDate(pd.endDateIso)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
