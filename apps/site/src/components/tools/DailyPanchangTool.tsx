import React, { useState, useEffect } from 'react';
import { Sun, AlertTriangle, Sparkles, ArrowRight } from 'lucide-react';
import { buildAppHref, getApiBaseUrl } from '../../config.ts';
import { CitySelect, type CityChoice } from '../CitySelect.tsx';

function cap(s?: string | null): string {
  if (!s) return '—';
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function localDateInTz(tzId: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: tzId || 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function choghadiyaBadgeStyle(quality: string): { badgeClass: string; label: string } {
  if (quality === 'best') return { badgeClass: 'badge-teal', label: 'Best (Amrit)' };
  if (quality === 'good') return { badgeClass: 'badge-teal', label: 'Auspicious' };
  if (quality === 'neutral') return { badgeClass: 'badge-gold', label: 'Movable' };
  return { badgeClass: 'badge-amber', label: 'Caution' };
}

export const DailyPanchangTool: React.FC<{
  initialCity?: CityChoice;
  focusMode?: 'panchang' | 'rahu-kaal' | 'choghadiya';
}> = ({ initialCity, focusMode = 'panchang' }) => {
  const defaultTz = initialCity?.tzId || 'Asia/Kolkata';
  const [dateStr, setDateStr] = useState(() => localDateInTz(defaultTz));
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
          <CitySelect
            id="panchang-city"
            value={city.cityName}
            onSelect={(next) => {
              setCity(next);
              loadPanchang(dateStr, next);
            }}
          />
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
          <Sun size={15} />{' '}
          {loading
            ? 'Updating…'
            : focusMode === 'choghadiya'
            ? 'Show Choghadiya'
            : focusMode === 'rahu-kaal'
            ? 'Check Rahu Kaal'
            : 'Show Panchang'}
        </button>
      </form>

      {error && (
        <div className="card" style={{ borderColor: 'var(--amber)', color: 'var(--amber)' }}>
          {error}
        </div>
      )}

      {data && (
        <>
          {focusMode === 'rahu-kaal' && (
            <div className="card card-gold">
              <div className="eyebrow">Instant Precaution Window · {data.cityName} ({data.date})</div>
              <div className="grid-2" style={{ gap: 16, marginTop: 10 }}>
                <div style={{ padding: 14, borderRadius: 10, background: 'var(--amber-soft)', border: '1px solid rgba(224,138,79,0.4)' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--amber)' }}>TODAY&apos;S RAHU KAAL (AVOID NEW STARTS)</div>
                  <div className="serif-title" style={{ fontSize: 28, color: 'var(--text-main)', marginTop: 4, fontFamily: 'var(--font-mono)' }}>
                    {data.inauspicious?.rahuKalam?.startFormatted} – {data.inauspicious?.rahuKalam?.endFormatted}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                    {data.panchang?.wara?.name} · Sunrise {data.sunTimes?.sunriseTime} · Sunset {data.sunTimes?.sunsetTime}
                  </div>
                </div>
                <div style={{ padding: 14, borderRadius: 10, background: 'var(--teal-soft)', border: '1px solid var(--teal-border)' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--teal)' }}>ABHIJIT MUHURTA (PEAK AUSPICIOUS)</div>
                  <div className="serif-title" style={{ fontSize: 28, color: 'var(--text-main)', marginTop: 4, fontFamily: 'var(--font-mono)' }}>
                    {data.inauspicious?.abhijitMuhurta?.startFormatted} – {data.inauspicious?.abhijitMuhurta?.endFormatted}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                    Yamaganda: {data.inauspicious?.yamaganda?.startFormatted}–{data.inauspicious?.yamaganda?.endFormatted} · Gulika: {data.inauspicious?.gulika?.startFormatted}–{data.inauspicious?.gulika?.endFormatted}
                  </div>
                </div>
              </div>
            </div>
          )}

          {focusMode === 'choghadiya' && data.choghadiya && (
            <div className="card card-gold">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                <div>
                  <div className="eyebrow">Day &amp; Night Shubh Muhurta Windows · {data.panchang?.wara?.name}</div>
                  <h2 className="serif-title" style={{ fontSize: 24, color: 'var(--gold)', marginTop: 4 }}>
                    {data.cityName} Choghadiya ({data.date})
                  </h2>
                </div>
                <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                  Sunrise {data.sunTimes?.sunriseTime} · Sunset {data.sunTimes?.sunsetTime}
                </span>
              </div>

              <div className="grid-2" style={{ gap: 18 }}>
                {[
                  { title: 'Daytime Choghadiya (Sunrise → Sunset)', slots: data.choghadiya.day },
                  { title: 'Nighttime Choghadiya (Sunset → Next Sunrise)', slots: data.choghadiya.night },
                ].map((group) => (
                  <div key={group.title}>
                    <h3 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-main)', marginBottom: 8 }}>{group.title}</h3>
                    <table className="data-table" style={{ margin: 0 }}>
                      <thead>
                        <tr>
                          <th>Muhurta</th>
                          <th>Local Time</th>
                          <th>Quality</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.slots.map((slot: any) => {
                          const st = choghadiyaBadgeStyle(slot.quality);
                          return (
                            <tr key={`${group.title}-${slot.index}`}>
                              <td>
                                <strong>{slot.name}</strong>{' '}
                                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>({cap(slot.lord)})</span>
                              </td>
                              <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>
                                {slot.startFormatted} – {slot.endFormatted}
                              </td>
                              <td>
                                <span className={`badge ${st.badgeClass}`}>{st.label}</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            </div>
          )}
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

          {focusMode !== 'choghadiya' && data.choghadiya?.day && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                <h3 className="serif-title" style={{ fontSize: 19, color: 'var(--gold)' }}>
                  Daytime Choghadiya Muhurta ({data.cityName})
                </h3>
                <a href="/tools/choghadiya/" style={{ fontSize: 12.5, color: 'var(--teal)', fontWeight: 600 }}>
                  Full Day &amp; Night Choghadiya →
                </a>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 8 }}>
                {data.choghadiya.day.map((slot: any) => {
                  const st = choghadiyaBadgeStyle(slot.quality);
                  return (
                    <div key={slot.index} style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)', fontSize: 12.5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ color: 'var(--text-main)' }}>{slot.name}</strong>
                        <span className={`badge ${st.badgeClass}`} style={{ fontSize: 10, padding: '2px 7px' }}>{st.label}</span>
                      </div>
                      <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', fontSize: 11.5, marginTop: 3 }}>
                        {slot.startFormatted} – {slot.endFormatted}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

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
