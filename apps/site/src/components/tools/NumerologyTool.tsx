import React, { useState } from 'react';
import { Sparkles, ArrowRight, Hash, Calendar, CheckCircle2 } from 'lucide-react';
import { buildAppHref } from '../../config.ts';
import { calculateVedicNumerology, type NumerologyReport } from '../../lib/numerology.ts';

export const NumerologyTool: React.FC = () => {
  const [dob, setDob] = useState('1998-09-07');
  const [fullName, setFullName] = useState('Aarav Sharma');
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<NumerologyReport>(() => calculateVedicNumerology('1998-09-07', 'Aarav Sharma'));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      setReport(calculateVedicNumerology(dob, fullName));
    } catch (err: any) {
      setError(err?.message || 'Enter a valid birth date.');
    }
  };

  const aiPrompt = `Cross-check my Vedic Numerology (Moolank ${report.moolank} - ${report.moolankProfile.vedicPlanet}, Bhagyank ${report.bhagyank} - ${report.bhagyankProfile.vedicPlanet}, 2027 Personal Year ${report.personalYear2027}) with my birth chart’s Ascendant lord, Moon Nakshatra, and running Vimshottari Mahadasha.`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <form onSubmit={handleSubmit} className="card">
        <div className="eyebrow" style={{ marginBottom: 10 }}>
          Instant Zero-API Numerology · Moolank, Bhagyank &amp; Chaldean Name Check
        </div>
        <div className="grid-2" style={{ gap: 14 }}>
          <div>
            <label htmlFor="num-dob" style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>
              Date of Birth
            </label>
            <input
              id="num-dob"
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 10,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-well)',
                color: 'var(--text-main)',
                fontSize: 14,
              }}
            />
          </div>

          <div>
            <label htmlFor="num-name" style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5 }}>
              Full Name (for Chaldean Name Number — Optional)
            </label>
            <input
              id="num-name"
              type="text"
              placeholder="e.g., Priya Nair"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 10,
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-well)',
                color: 'var(--text-main)',
                fontSize: 14,
              }}
            />
          </div>
        </div>

        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Computes Moolank (Root), Bhagyank (Destiny), 2027 Personal Year (11/2), and Chaldean Vibration instantly.
          </span>
          <button type="submit" className="btn btn-primary">
            <Hash size={15} /> Calculate Numerology Profile
          </button>
        </div>

        {error && (
          <p style={{ color: 'var(--amber)', fontSize: 13.5, marginTop: 10, marginBottom: 0 }}>{error}</p>
        )}
      </form>

      {/* Core Results */}
      <div className="card card-gold" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div className="eyebrow">Vedic Anka Jyotish Breakdown</div>
            <h2 className="serif-title" style={{ fontSize: 28, color: 'var(--text-main)', marginTop: 4 }}>
              Moolank <span style={{ color: 'var(--gold)' }}>{report.moolank}</span> · Bhagyank{' '}
              <span style={{ color: 'var(--teal)' }}>{report.bhagyank}</span> · 2027 Year{' '}
              <span style={{ color: 'var(--gold)' }}>{report.personalYear2027}</span>
            </h2>
          </div>

          <a href={buildAppHref({ tab: 'ask', prompt: aiPrompt })} className="btn btn-primary">
            <Sparkles size={14} /> Verify With My Birth Chart (AI Kundli) <ArrowRight size={14} />
          </a>
        </div>

        <div className="grid-3" style={{ gap: 14 }}>
          <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
            <div className="eyebrow">Moolank (Root Number)</div>
            <div className="serif-title" style={{ fontSize: 32, color: 'var(--gold)', marginTop: 4 }}>
              {report.moolank} <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 500 }}>(Day {report.moolankRawDay})</span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--teal)', fontWeight: 600, marginTop: 2 }}>
              Ruler: {report.moolankProfile.vedicPlanet}
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, marginBottom: 0 }}>
              <strong>{report.moolankProfile.archetype}:</strong> {report.moolankProfile.coreStrengths}
            </p>
          </div>

          <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
            <div className="eyebrow">Bhagyank (Destiny Number)</div>
            <div className="serif-title" style={{ fontSize: 32, color: 'var(--teal)', marginTop: 4 }}>
              {report.bhagyank}{' '}
              <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 500 }}>({report.bhagyankCompound})</span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--gold)', fontWeight: 600, marginTop: 2 }}>
              Ruler: {report.bhagyankProfile.vedicPlanet}
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, marginBottom: 0 }}>
              <strong>Life Direction:</strong> {report.bhagyankProfile.coreStrengths}
            </p>
          </div>

          <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
            <div className="eyebrow">
              <Calendar size={11} style={{ verticalAlign: 'middle' }} /> 2027 Personal Year
            </div>
            <div className="serif-title" style={{ fontSize: 32, color: 'var(--gold)', marginTop: 4 }}>
              {report.personalYear2027}{' '}
              <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 500 }}>(in Universal 11/2)</span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--teal)', fontWeight: 600, marginTop: 2 }}>
              Yearly Ruler: {report.personalYearProfile.vedicPlanet}
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, marginBottom: 0 }}>
              {report.personalYearProfile.personalYear2027Theme}
            </p>
          </div>
        </div>

        <div style={{ padding: 14, borderRadius: 12, background: 'rgba(45, 212, 191, 0.08)', border: '1px solid rgba(45, 212, 191, 0.25)' }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--teal)', marginBottom: 4 }}>
            Moolank × Bhagyank Combination Audit
          </div>
          <p style={{ fontSize: 14, color: 'var(--text-main)', margin: 0 }}>{report.synergyNote}</p>
        </div>

        <div className="grid-2" style={{ gap: 14 }}>
          <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
            <div className="eyebrow" style={{ marginBottom: 6 }}>Chaldean Name Number Audit</div>
            {report.chaldeanName.profile ? (
              <>
                <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-main)' }}>
                  Compound {report.chaldeanName.compoundTotal} → Single Digit {report.chaldeanName.singleDigit} (
                  {report.chaldeanName.profile.vedicPlanet})
                </div>
                <div style={{ marginTop: 6, display: 'inline-flex', alignItems: 'center', gap: 6 }} className="badge badge-gold">
                  <CheckCircle2 size={12} /> Moolank {report.moolank} Sync: {report.chaldeanName.harmonyWithMoolank}
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8, marginBottom: 0 }}>
                  Watch-out to balance: {report.chaldeanName.profile.watchOuts}
                </p>
              </>
            ) : (
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: 0 }}>
                Enter your full English name above to evaluate its Chaldean compound vibration and Moolank alignment.
              </p>
            )}
          </div>

          <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
            <div className="eyebrow" style={{ marginBottom: 6 }}>Practical Lucky Profile &amp; Alignment</div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 5 }}>
              <li><strong>Friendly Partner/Team Numbers:</strong> {report.moolankProfile.friendlyNumbers.join(', ')}</li>
              <li><strong>Numbers Needing Patience:</strong> {report.moolankProfile.challengingNumbers.join(', ')}</li>
              <li><strong>Strong Days:</strong> {report.moolankProfile.luckyDays}</li>
              <li><strong>Favorable Colors:</strong> {report.moolankProfile.luckyColors}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
