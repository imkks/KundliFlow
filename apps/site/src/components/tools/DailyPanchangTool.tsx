import React, { useState, useEffect } from 'react';
import { Sun, AlertTriangle, Sparkles, ArrowRight } from 'lucide-react';
import { buildAppHref, getApiBaseUrl } from '../../config.ts';
import { CitySelect, type CityChoice } from '../CitySelect.tsx';

function cap(s?: string | null): string {
  if (!s) return '—';
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const DailyPanchangTool: React.FC<{ initialCity?: CityChoice }> = ({ initialCity }) => {
  const [dateStr, setDateStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [city, setCity] = useState<CityChoice>(
    initialCity ?? {
      cityName: 'New Delhi, Delhi, IN',
      lat: 28.6139,
      lon: 77.209,
      tzId: 'Asia/Kolkata',
    },
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);

  const loadPanchang = async (d: string, c: CityChoice) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        date: d,
        lat: String(c.lat),
        lon: String(c.lon),
        tzId: c.tzId,
        cityName: c.cityName,
      });
      const res = await fetch(`${getApiBaseUrl()}/api/public/panchang?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
      setData(json);
    } catch (err: any) {
      setError(err?.message || 'Could not load Panchang right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPanchang(dateStr, city);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadPanchang(dateStr, city);
        }}
        className="card card-gold"
        style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr auto', gap: 12, alignItems: 'end' }}
      >
        <div className="form-field">
          <label className="form-label" htmlFor="panchang-city">City / Location</label>
          <CitySelect id="panchang-city" value={city.cityName} onSelect={setCity} />
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="panchang-date">Date</label>
          <input
            id="panchang-date"
            type="date"
            className="form-input"
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            required
          />
        </div>
        <button type="submit" disabled={loading} className="btn btn-primary" style={{ height: 42 }}>
          <Sun size={15} /> {loading ? 'Updating…' : 'Show Panchang'}
        </button>
      </form>

      {error && (
        <div className="card" style={{ borderColor: 'var(--amber)', color: 'var(--amber)' }}>
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid-2" style={{ gap: 18 }}>
            <div className="card">
              <div className="eyebrow">Five Limbs (Pancha-Anga) at Sunrise</div>
              <h2 className="serif-title" style={{ fontSize: 22, color: 'var(--gold)', margin: '6px 0 12px' }}>
                {data.cityName} · {data.date}
              </h2>
              <table className="data-table" style={{ margin: 0 }}>
                <tbody>
                  <tr><th>Vara (Weekday)</th><td>{data.panchang?.wara?.name} ({cap(data.panchang?.wara?.lord)})</td></tr>
                  <tr><th>Tithi</th><td>{data.panchang?.tithi?.paksha} {data.panchang?.tithi?.name}</td></tr>
                  <tr><th>Nakshatra</th><td>{cap(data.moon?.nakshatra)} · Pada {data.moon?.pada} ({cap(data.moon?.sign)} Moon)</td></tr>
                  <tr><th>Yoga</th><td>{data.panchang?.yoga?.name}</td></tr>
                  <tr><th>Karana</th><td>{data.panchang?.karana?.name}{data.panchang?.karana?.isVishtiBhadra ? ' (Bhadra)' : ''}</td></tr>
                  <tr><th>Sunrise / Sunset</th><td style={{ fontFamily: 'var(--font-mono)' }}>{data.sunTimes?.sunriseTime} / {data.sunTimes?.sunsetTime}</td></tr>
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="card" style={{ borderColor: 'var(--teal-border)' }}>
                <div className="eyebrow">Auspicious &amp; Caution Windows</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12, fontSize: 13.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--teal)', fontWeight: 600 }}>Abhijit Muhurta (Midday Peak)</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>
                      {data.inauspicious?.abhijitMuhurta?.startFormatted} – {data.inauspicious?.abhijitMuhurta?.endFormatted}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--amber)', fontWeight: 600 }}>Rahu Kaal (Avoid New Starts)</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>
                      {data.inauspicious?.rahuKalam?.startFormatted} – {data.inauspicious?.rahuKalam?.endFormatted}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Yamaganda</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>
                      {data.inauspicious?.yamaganda?.startFormatted} – {data.inauspicious?.yamaganda?.endFormatted}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Gulika Kaal</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>
                      {data.inauspicious?.gulika?.startFormatted} – {data.inauspicious?.gulika?.endFormatted}
                    </span>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="eyebrow">Muhurta Quality</div>
                <p style={{ marginTop: 8, fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  <strong>Panchaka Check:</strong> {data.panchaka?.description}
                </p>
                <p style={{ marginTop: 8, fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  <strong>Special Yogas:</strong> {data.specialMuhurtas?.description}
                </p>
                <div style={{ marginTop: 14 }}>
                  <a
                    href={buildAppHref({
                      tab: 'ask',
                      prompt: 'How do today’s Moon Nakshatra, Tara Bala, and Hora windows align personally with my natal birth chart?',
                    })}
                    className="btn btn-primary"
                    style={{ fontSize: 13 }}
                  >
                    <Sparkles size={14} /> Check Personalized Tara Bala in AI Kundli <ArrowRight size={13} />
                  </a>
                </div>
              </div>
            </div>
          </div>

          {Array.isArray(data.horas) && data.horas.length > 0 && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <h3 className="serif-title" style={{ fontSize: 19, color: 'var(--gold)' }}>
                  Daytime Planetary Horas (Sunrise to Sunset)
                </h3>
                <span style={{ fontSize: 12, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <AlertTriangle size={13} /> Local Time ({data.tzId})
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
                {data.horas.map((h: any) => (
                  <div key={h.index} style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)', fontSize: 12.5 }}>
                    <div style={{ fontWeight: 600, color: 'var(--gold)' }}>Hora {h.index} · {cap(h.lord)}</div>
                    <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', fontSize: 11.5 }}>
                      {h.startFormatted} – {h.endFormatted}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
