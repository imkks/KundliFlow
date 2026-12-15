import React, { useState, useEffect } from 'react';
import { Calendar, Clock, Sparkles, User } from 'lucide-react';
import { CitySelect, type CityChoice } from '../CitySelect.tsx';
import { PENDING_PROFILE_KEY, type PendingBirthProfile } from '../../config.ts';

export const DEFAULT_BIRTH_PROFILE: PendingBirthProfile = {
  name: 'My Chart',
  birthDate: '1995-08-15',
  birthTime: '09:30:00',
  cityName: 'New Delhi, Delhi, IN',
  lat: 28.6139,
  lon: 77.209,
  tzId: 'Asia/Kolkata',
  timeCertainty: 'exact',
  ayanamsa: 'lahiri',
};

export function loadSavedOrDefaultProfile(): PendingBirthProfile {
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(PENDING_PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.birthDate && Number.isFinite(Number(parsed.lat))) {
          return { ...DEFAULT_BIRTH_PROFILE, ...parsed };
        }
      }
    } catch {
      // ignore
    }
  }
  return DEFAULT_BIRTH_PROFILE;
}

export const BirthInputForm: React.FC<{
  submitLabel?: string;
  loading?: boolean;
  showAyanamsa?: boolean;
  compactTitle?: string;
  initialProfile?: PendingBirthProfile;
  onSubmit: (profile: PendingBirthProfile) => void;
}> = ({
  submitLabel = 'Calculate Free Chart',
  loading = false,
  showAyanamsa = true,
  compactTitle,
  initialProfile,
  onSubmit,
}) => {
  const [name, setName] = useState(initialProfile?.name ?? DEFAULT_BIRTH_PROFILE.name);
  const [birthDate, setBirthDate] = useState(initialProfile?.birthDate ?? DEFAULT_BIRTH_PROFILE.birthDate);
  const [birthTime, setBirthTime] = useState((initialProfile?.birthTime ?? DEFAULT_BIRTH_PROFILE.birthTime).slice(0, 5));
  const [timeCertainty, setTimeCertainty] = useState<'exact' | 'approx' | 'unknown'>(
    initialProfile?.timeCertainty ?? 'exact',
  );
  const [ayanamsa, setAyanamsa] = useState<PendingBirthProfile['ayanamsa']>(
    initialProfile?.ayanamsa ?? 'lahiri',
  );
  const [city, setCity] = useState<CityChoice>({
    cityName: initialProfile?.cityName ?? DEFAULT_BIRTH_PROFILE.cityName,
    lat: initialProfile?.lat ?? DEFAULT_BIRTH_PROFILE.lat,
    lon: initialProfile?.lon ?? DEFAULT_BIRTH_PROFILE.lon,
    tzId: initialProfile?.tzId ?? DEFAULT_BIRTH_PROFILE.tzId,
  });

  useEffect(() => {
    if (initialProfile) return;
    const saved = loadSavedOrDefaultProfile();
    setName(saved.name);
    setBirthDate(saved.birthDate);
    setBirthTime(saved.birthTime.slice(0, 5));
    setTimeCertainty(saved.timeCertainty);
    setAyanamsa(saved.ayanamsa);
    setCity({ cityName: saved.cityName, lat: saved.lat, lon: saved.lon, tzId: saved.tzId });
  }, [initialProfile]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedTime =
      timeCertainty === 'unknown'
        ? '12:00:00'
        : birthTime.length === 5
        ? `${birthTime}:00`
        : birthTime;
    onSubmit({
      name: name.trim() || 'My Chart',
      birthDate,
      birthTime: normalizedTime,
      cityName: city.cityName,
      lat: city.lat,
      lon: city.lon,
      tzId: city.tzId,
      timeCertainty,
      ayanamsa,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="card card-gold" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {compactTitle && (
        <div className="serif-title" style={{ fontSize: 18, color: 'var(--gold)' }}>
          {compactTitle}
        </div>
      )}

      <div className="grid-2" style={{ gap: 12 }}>
        <div className="form-field">
          <label className="form-label" htmlFor="tool-name">Name (Optional)</label>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <User size={15} style={{ position: 'absolute', left: 11, color: 'var(--text-muted)', pointerEvents: 'none' }} />
            <input
              id="tool-name"
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aarav"
              style={{ paddingLeft: 34 }}
            />
          </div>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="tool-city">Birth City</label>
          <CitySelect id="tool-city" value={city.cityName} onSelect={setCity} />
        </div>
      </div>

      <div className="grid-3" style={{ gap: 12 }}>
        <div className="form-field">
          <label className="form-label" htmlFor="tool-date">Birth Date</label>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Calendar size={15} style={{ position: 'absolute', left: 11, color: 'var(--text-muted)', pointerEvents: 'none' }} />
            <input
              id="tool-date"
              type="date"
              required
              className="form-input"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              style={{ paddingLeft: 34 }}
            />
          </div>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="tool-time">Birth Time</label>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Clock size={15} style={{ position: 'absolute', left: 11, color: 'var(--text-muted)', pointerEvents: 'none' }} />
            <input
              id="tool-time"
              type="time"
              disabled={timeCertainty === 'unknown'}
              className="form-input"
              value={birthTime}
              onChange={(e) => setBirthTime(e.target.value)}
              style={{ paddingLeft: 34, opacity: timeCertainty === 'unknown' ? 0.5 : 1 }}
            />
          </div>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="tool-certainty">Time Certainty</label>
          <select
            id="tool-certainty"
            className="form-select"
            value={timeCertainty}
            onChange={(e) => setTimeCertainty(e.target.value as any)}
          >
            <option value="exact">Exact (With Lagna)</option>
            <option value="approx">Approximate (±15m)</option>
            <option value="unknown">Unknown (Moon Chart)</option>
          </select>
        </div>
      </div>

      {showAyanamsa && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label className="form-label" htmlFor="tool-ayanamsa" style={{ margin: 0 }}>Ayanamsha:</label>
            <select
              id="tool-ayanamsa"
              className="form-select"
              style={{ width: 'auto', padding: '6px 10px', fontSize: 13 }}
              value={ayanamsa}
              onChange={(e) => setAyanamsa(e.target.value as any)}
            >
              <option value="lahiri">Lahiri (Chitra Paksha)</option>
              <option value="kp_new">KP New</option>
              <option value="raman">B.V. Raman</option>
              <option value="yukteshwar">Sri Yukteshwar</option>
            </select>
          </div>

          <button type="submit" disabled={loading} className="btn btn-primary" style={{ padding: '10px 20px' }}>
            <Sparkles size={15} /> {loading ? 'Calculating via Swiss Ephemeris…' : submitLabel}
          </button>
        </div>
      )}

      {!showAyanamsa && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" disabled={loading} className="btn btn-primary" style={{ padding: '10px 20px' }}>
            <Sparkles size={15} /> {loading ? 'Calculating…' : submitLabel}
          </button>
        </div>
      )}
    </form>
  );
};
