import React, { useState } from 'react';
import { Sparkles, ArrowRight, Compass, AlertCircle, BookOpen } from 'lucide-react';
import { buildAppHref, getApiBaseUrl, savePendingHandoff, type PendingBirthProfile } from '../../config.ts';
import { NAKSHATRA_GUIDES } from '../../data/jyotishCatalog.ts';
import { BirthInputForm } from './BirthInputForm.tsx';

function cap(s?: string | null): string {
  if (!s) return '—';
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const NakshatraFinderTool: React.FC<{ focusMode?: 'nakshatra' | 'baby-names' }> = ({
  focusMode = 'nakshatra',
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterQ, setFilterQ] = useState('');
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
      setError(err?.message || 'Unable to look up Nakshatra and Rashi right now.');
    } finally {
      setLoading(false);
    }
  };

  const moonNakIdx = typeof result?.summary?.moonNakshatraIndex === 'number' ? result.summary.moonNakshatraIndex : null;
  const nakEntry = moonNakIdx !== null ? NAKSHATRA_GUIDES[moonNakIdx] : null;
  const activePada = Number(result?.summary?.moonPada || 1);
  const activeSyllable = nakEntry ? nakEntry.padas[Math.max(0, Math.min(3, activePada - 1))] : null;

  const filteredAllNaks = NAKSHATRA_GUIDES.filter((n) => {
    const q = filterQ.trim().toLowerCase();
    if (!q) return true;
    return (
      n.name.toLowerCase().includes(q) ||
      n.padas.some((p) => p.toLowerCase().includes(q)) ||
      n.lord.toLowerCase().includes(q)
    );
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <BirthInputForm
        submitLabel={
          focusMode === 'baby-names'
            ? 'Find Baby Nakshatra Pada & Naming Syllables'
            : 'Find Janma Nakshatra, Pada & Moon Rashi'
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

      {result && nakEntry && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card card-gold" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div className="eyebrow">
                  {focusMode === 'baby-names' ? 'Baby Naming Akshara Match' : 'Janma Nakshatra Result'} · {cap(result.summary?.moonSign)} Moon · {cap(result.summary?.lagnaSign)} Lagna
                </div>
                <h2 className="serif-title" style={{ fontSize: 28, color: 'var(--text-main)', marginTop: 4 }}>
                  {nakEntry.name} Nakshatra · Pada {activePada}
                  {activeSyllable ? (
                    <span style={{ color: 'var(--teal)', marginLeft: 10 }}>
                      (Syllable: &ldquo;{activeSyllable}&rdquo;)
                    </span>
                  ) : null}
                </h2>
                <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 0 }}>
                  {nakEntry.rashiSpan} · Lord: {nakEntry.lord} · Deity: {nakEntry.deity} · D9 Pada Sign:{' '}
                  <strong>{nakEntry.navamshaPadas[Math.max(0, Math.min(3, activePada - 1))]}</strong>
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <a href={`/nakshatras/${nakEntry.slug}/`} className="btn btn-outline">
                  <BookOpen size={14} /> Full {nakEntry.name} Guide
                </a>
                <a
                  href={buildAppHref({
                    tab: 'ask',
                    handoff: true,
                    prompt: `Explain what ${nakEntry.name} Nakshatra Pada ${activePada} (${nakEntry.navamshaPadas[Math.max(0, Math.min(3, activePada - 1))]} Navamsha) indicates for temperament, ${nakEntry.lord} starting Mahadasha, and career.`,
                  })}
                  onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                  className="btn btn-primary"
                >
                  <Sparkles size={14} /> Ask AI Kundli <ArrowRight size={14} />
                </a>
              </div>
            </div>

            <div className="grid-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
              {[0, 1, 2, 3].map((idx) => {
                const isActive = idx + 1 === activePada;
                return (
                  <div
                    key={idx}
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      border: `1px solid ${isActive ? 'var(--teal)' : 'var(--border-subtle)'}`,
                      background: isActive ? 'rgba(62,207,180,0.09)' : 'var(--bg-well)',
                    }}
                  >
                    <div style={{ fontSize: 11.5, color: isActive ? 'var(--teal)' : 'var(--text-muted)', fontWeight: 700 }}>
                      Pada {idx + 1} {isActive ? '· ACTIVE BIRTH PADA' : ''}
                    </div>
                    <div className="serif-title" style={{ fontSize: 22, color: 'var(--text-main)', marginTop: 2 }}>
                      &ldquo;{nakEntry.padas[idx]}&rdquo;
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      D9 Navamsha: {nakEntry.navamshaPadas[idx]}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid-2" style={{ gap: 18 }}>
            <div className="card">
              <h3 className="serif-title" style={{ fontSize: 19, color: 'var(--gold)', marginBottom: 10 }}>
                Avakahada Chakra Details
              </h3>
              <table className="data-table" style={{ margin: 0 }}>
                <tbody>
                  <tr><th>Gana (Temperament)</th><td>{result.avakahada?.gana ?? nakEntry.gana}</td></tr>
                  <tr><th>Nadi</th><td>{result.avakahada?.nadi ?? nakEntry.nadi}</td></tr>
                  <tr><th>Yoni Animal</th><td>{result.avakahada?.yoni ?? nakEntry.yoni}</td></tr>
                  <tr><th>Varna / Vashya</th><td>{result.avakahada?.varna ?? '—'} · {result.avakahada?.vashya ?? '—'}</td></tr>
                  <tr><th>Nakshatra Paya</th><td>{result.avakahada?.paya ?? '—'}</td></tr>
                </tbody>
              </table>
            </div>

            <div className="card">
              <h3 className="serif-title" style={{ fontSize: 19, color: 'var(--teal)', marginBottom: 10 }}>
                Temperament &amp; Starting Dasha
              </h3>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 10 }}>{nakEntry.summary}</p>
              <p style={{ fontSize: 13.5, color: 'var(--text-main)', marginBottom: 12 }}>
                <strong>Birth Mahadasha:</strong> {cap(result.activeDasha?.mahadasha?.lord)} ·{' '}
                <strong>Career Focus:</strong> {nakEntry.careerThemes}
              </p>
              <a
                href={buildAppHref({ tab: 'kundli', handoff: true })}
                onClick={() => lastProfile && savePendingHandoff(lastProfile)}
                className="btn btn-outline"
              >
                <Compass size={14} /> Open Full D1–D60 Chart
              </a>
            </div>
          </div>
        </div>
      )}

      {focusMode === 'baby-names' && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
            <div>
              <h3 className="serif-title" style={{ fontSize: 21, color: 'var(--gold)' }}>
                Complete 108 Baby Naming Syllables (Akshara Filter)
              </h3>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                Search by Nakshatra name, ruling planet, or starting syllable (e.g. &ldquo;Ka&rdquo;, &ldquo;Ashwini&rdquo;, &ldquo;Jupiter&rdquo;).
              </p>
            </div>
            <input
              type="search"
              placeholder="Filter syllable, Nakshatra, or lord..."
              value={filterQ}
              onChange={(e) => setFilterQ(e.target.value)}
              style={{
                padding: '8px 12px',
                borderRadius: 10,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-well)',
                color: 'var(--text-main)',
                minWidth: 230,
                fontSize: 13.5,
              }}
            />
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ margin: 0 }}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Nakshatra</th>
                  <th>Ruler</th>
                  <th>Pada 1</th>
                  <th>Pada 2</th>
                  <th>Pada 3</th>
                  <th>Pada 4</th>
                </tr>
              </thead>
              <tbody>
                {filteredAllNaks.map((n) => (
                  <tr key={n.slug}>
                    <td>{n.index + 1}</td>
                    <td>
                      <a href={`/nakshatras/${n.slug}/`} style={{ color: 'var(--gold)', fontWeight: 600 }}>
                        {n.name}
                      </a>
                    </td>
                    <td>{n.lord}</td>
                    {n.padas.map((syl, pIdx) => (
                      <td key={pIdx} style={{ fontFamily: 'var(--font-mono)', color: 'var(--teal)' }}>
                        {syl}
                      </td>
                    ))}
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
