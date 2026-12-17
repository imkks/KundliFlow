import React, { useState } from 'react';
import { Sparkles, ArrowRight, Layers, Compass, AlertCircle } from 'lucide-react';
import { buildAppHref, getApiBaseUrl, savePendingHandoff, type PendingBirthProfile } from '../../config.ts';
import { buildPlacementsFromNatal, KundliSvg } from '../KundliSvg.tsx';
import { BirthInputForm } from './BirthInputForm.tsx';

const SIGNS = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];

const VARGA_OPTIONS: Array<{ id: string; label: string; focus: string }> = [
  { id: 'D9', label: 'D9 Navamsha', focus: 'Marriage, Dharma & True Planetary Strength' },
  { id: 'D10', label: 'D10 Dashamsha', focus: 'Career Stature, Profession & Public Rise' },
  { id: 'D7', label: 'D7 Saptamsha', focus: 'Children, Creative Lineage & Vitality' },
  { id: 'D4', label: 'D4 Chaturthamsha', focus: 'Property, Fixed Assets & Domestic Fortune' },
  { id: 'D3', label: 'D3 Drekkana', focus: 'Courage, Siblings & Focused Initiative' },
  { id: 'D2', label: 'D2 Hora', focus: 'Wealth Accumulation & Liquid Sustenance' },
  { id: 'D12', label: 'D12 Dwadashamsha', focus: 'Parents, Heritage & Lineage Karma' },
  { id: 'D60', label: 'D60 Shashtiamsha', focus: 'Fine Karmic Confirmation & Nuance' },
];

function cap(s?: string | null): string {
  if (!s) return '—';
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const DivisionalChartsTool: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chartStyle, setChartStyle] = useState<'north' | 'south'>('north');
  const [selectedVarga, setSelectedVarga] = useState<string>('D9');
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
      setError(err?.message || 'Unable to calculate D9 Navamsha and Varga charts right now.');
    } finally {
      setLoading(false);
    }
  };

  const level1 = result?.level1Static;
  const natal = level1?.natal;
  const vargas = level1?.vargas ?? {};
  const d1LagnaIdx = natal?.lagna?.signIndex ?? natal?.grahas?.moon?.signIndex ?? 0;
  const activeVargaObj = vargas[selectedVarga];
  const d9Obj = vargas.D9;
  const activeMeta = VARGA_OPTIONS.find((v) => v.id === selectedVarga) ?? VARGA_OPTIONS[0]!;

  const d1Placements = natal?.grahas ? buildPlacementsFromNatal(d1LagnaIdx, natal.grahas) : [];
  const vargaPlacements = activeVargaObj?.grahas
    ? buildPlacementsFromNatal(
        activeVargaObj.lagnaSignIndex,
        Object.fromEntries(
          Object.entries(activeVargaObj.grahas).map(([k, sIdx]) => [
            k,
            { signIndex: Number(sIdx), retrograde: Boolean(natal?.grahas?.[k]?.retrograde) },
          ]),
        ),
      )
    : [];

  const vargottamaPlanets =
    natal?.grahas && d9Obj?.grahas
      ? Object.entries(natal.grahas)
          .filter(([k, g]: [string, any]) => Number(d9Obj.grahas[k]) === g.signIndex)
          .map(([k]) => cap(k))
      : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <BirthInputForm submitLabel="Generate D9 Navamsha & Varga Charts (D1–D60)" loading={loading} onSubmit={handleCalculate} />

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

      {natal && activeVargaObj && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card card-gold" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <div>
              <div className="eyebrow">
                D1 Lagna: {SIGNS[d1LagnaIdx]} · D9 Navamsha Lagna: {SIGNS[d9Obj?.lagnaSignIndex ?? 0]}
              </div>
              <h2 className="serif-title" style={{ fontSize: 25, color: 'var(--text-main)', marginTop: 4 }}>
                {activeMeta.label} Chart — {activeMeta.focus}
              </h2>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 0 }}>
                <strong>Vargottama Grahas (Same sign in D1 &amp; D9):</strong>{' '}
                {vargottamaPlanets.length > 0 ? vargottamaPlanets.join(', ') : 'None (verify Pushkara Navamsha & own-sign strength below)'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <a
                href={buildAppHref({ tab: 'kundli', handoff: true })}
                onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                className="btn btn-outline"
              >
                <Compass size={14} /> Open All 20 Vargas
              </a>
              <a
                href={buildAppHref({
                  tab: 'ask',
                  handoff: true,
                  prompt: `Analyze my D1–D9 crossovers (especially ${vargottamaPlanets.length > 0 ? `Vargottama ${vargottamaPlanets.join(', ')}` : '7th and 10th lords'}) alongside D10 Dashamsha for marriage and career maturity.`,
                })}
                onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                className="btn btn-primary"
              >
                <Sparkles size={14} /> Ask AI Kundli <ArrowRight size={14} />
              </a>
            </div>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {VARGA_OPTIONS.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVarga(v.id)}
                    className={selectedVarga === v.id ? 'btn btn-primary' : 'btn btn-outline'}
                    style={{ padding: '6px 12px', fontSize: 12.5 }}
                  >
                    <Layers size={12} /> {v.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setChartStyle('north')}
                  className={chartStyle === 'north' ? 'btn btn-primary' : 'btn btn-outline'}
                  style={{ padding: '5px 11px', fontSize: 12 }}
                >
                  North
                </button>
                <button
                  type="button"
                  onClick={() => setChartStyle('south')}
                  className={chartStyle === 'south' ? 'btn btn-primary' : 'btn btn-outline'}
                  style={{ padding: '5px 11px', fontSize: 12 }}
                >
                  South
                </button>
              </div>
            </div>

            <div className="grid-2" style={{ justifyItems: 'center', gap: 20 }}>
              <KundliSvg
                styleMode={chartStyle}
                lagnaSignIndex={d1LagnaIdx}
                placements={d1Placements}
                title={`D1 Rashi · ${SIGNS[d1LagnaIdx]} Lagna`}
              />
              <KundliSvg
                styleMode={chartStyle}
                lagnaSignIndex={activeVargaObj.lagnaSignIndex}
                placements={vargaPlacements}
                title={`${activeMeta.label} · ${SIGNS[activeVargaObj.lagnaSignIndex]} Lagna`}
              />
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="data-table" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th>Graha</th>
                    <th>D1 Rashi</th>
                    <th>D9 Navamsha</th>
                    <th>D10 Dashamsha</th>
                    <th>{selectedVarga} House</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(natal.grahas).map(([id, g]: [string, any]) => {
                    const d9SignIdx = Number(d9Obj?.grahas?.[id] ?? g.signIndex);
                    const d10SignIdx = Number(vargas.D10?.grahas?.[id] ?? g.signIndex);
                    const selSignIdx = Number(activeVargaObj.grahas?.[id] ?? g.signIndex);
                    const selHouse = ((selSignIdx - activeVargaObj.lagnaSignIndex + 12) % 12) + 1;
                    const isVargottama = d9SignIdx === g.signIndex;
                    return (
                      <tr key={id}>
                        <td>
                          <strong>{cap(id)}</strong>
                          {isVargottama ? (
                            <span className="badge badge-teal" style={{ marginLeft: 8, fontSize: 10 }}>
                              Vargottama
                            </span>
                          ) : null}
                        </td>
                        <td>{SIGNS[g.signIndex]} (H{g.houses?.houseFromLagna})</td>
                        <td>{SIGNS[d9SignIdx]}</td>
                        <td>{SIGNS[d10SignIdx]}</td>
                        <td>
                          {SIGNS[selSignIdx]} · House {selHouse}
                        </td>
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
