import React, { useState, useMemo, useRef, useEffect } from 'react';
import { MapPin } from 'lucide-react';
import { CITIES, type Place } from '@astro/content';

export interface CityChoice {
  cityName: string;
  lat: number;
  lon: number;
  tzId: string;
}

export const CitySelect: React.FC<{
  value: string;
  onSelect: (choice: CityChoice) => void;
  id?: string;
  placeholder?: string;
}> = ({ value, onSelect, id, placeholder = 'Search city (e.g. Varanasi, Mumbai, London)...' }) => {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const suggestions: Place[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CITIES.slice(0, 10);
    return CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.admin && c.admin.toLowerCase().includes(q)) ||
        c.country.toLowerCase().includes(q),
    )
      .sort((a, b) => {
        const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
        const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
        return aStarts - bStarts || a.name.localeCompare(b.name);
      })
      .slice(0, 10);
  }, [query]);

  return (
    <div ref={rootRef} style={{ position: 'relative' }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <MapPin size={15} style={{ position: 'absolute', left: 11, color: 'var(--text-muted)', pointerEvents: 'none' }} />
        <input
          id={id}
          type="text"
          className="form-input"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          autoComplete="off"
          style={{ paddingLeft: 34 }}
        />
      </div>

      {open && suggestions.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 80,
            maxHeight: 240,
            overflowY: 'auto',
            background: 'var(--surface-elevated)',
            border: '1px solid var(--gold-border)',
            borderRadius: 10,
            boxShadow: '0 14px 36px rgba(0,0,0,0.55)',
          }}
        >
          {suggestions.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                const label = c.admin ? `${c.name}, ${c.admin}, ${c.country}` : `${c.name}, ${c.country}`;
                setQuery(label);
                setOpen(false);
                onSelect({
                  cityName: label,
                  lat: c.lat,
                  lon: c.lon,
                  tzId: c.tzId,
                });
              }}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: '9px 12px',
                background: 'transparent',
                border: 'none',
                borderBottom: '1px solid var(--border-subtle)',
                color: 'var(--text-main)',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: 13,
              }}
            >
              <span>
                <strong>{c.name}</strong>
                {c.admin ? <span style={{ color: 'var(--text-muted)' }}>, {c.admin}</span> : null}
              </span>
              <span style={{ fontSize: 11, color: 'var(--teal)', fontFamily: 'var(--font-mono)' }}>{c.country}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
