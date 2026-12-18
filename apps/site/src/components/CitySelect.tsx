import React, { useState, useMemo, useRef, useEffect } from 'react';
import { MapPin } from 'lucide-react';
import { CITIES, formatPlaceLabel, searchCities, type Place } from '@astro/content';
import {
  ensureGooglePlacesLoaded,
  fetchGooglePlaceSuggestions,
  hasGooglePlacesConfigured,
  resolveGooglePlaceSelection,
  type GooglePlacePredictionItem,
} from '../lib/googlePlaces.ts';

export interface CityChoice {
  cityName: string;
  lat: number;
  lon: number;
  tzId: string;
}

type SuggestionOption =
  | { kind: 'local'; id: string; title: string; subtitle: string; choice: CityChoice }
  | { kind: 'google'; id: string; title: string; subtitle: string; prediction: any };

function toLocalOption(city: Place): SuggestionOption {
  const fullLabel = formatPlaceLabel(city);
  return {
    kind: 'local',
    id: `local-${city.id}`,
    title: city.name,
    subtitle: city.admin ? `${city.admin}, ${city.country}` : city.country,
    choice: {
      cityName: fullLabel,
      lat: city.lat,
      lon: city.lon,
      tzId: city.tzId,
    },
  };
}

export const CitySelect: React.FC<{
  value: string;
  onSelect: (choice: CityChoice) => void;
  id?: string;
  placeholder?: string;
}> = ({ value, onSelect, id, placeholder = 'Search city or town worldwide (e.g. Varanasi, London)...' }) => {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [remoteOptions, setRemoteOptions] = useState<SuggestionOption[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const sessionTokenRef = useRef<any>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestSeqRef = useRef(0);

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
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const localOptions = useMemo(
    () => searchCities(CITIES, query, 8).map(toLocalOption),
    [query],
  );

  const triggerGoogleSearch = (rawQuery: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = rawQuery.trim();
    if (trimmed.length < 2 || !hasGooglePlacesConfigured()) {
      setRemoteOptions([]);
      setLoadingPlaces(false);
      return;
    }

    const seq = ++requestSeqRef.current;
    debounceRef.current = setTimeout(async () => {
      setLoadingPlaces(true);
      try {
        const gpItems: GooglePlacePredictionItem[] = await fetchGooglePlaceSuggestions(
          trimmed,
          sessionTokenRef,
        );
        if (seq !== requestSeqRef.current) return;
        setRemoteOptions(
          gpItems.map((item) => ({
            kind: 'google',
            id: item.id,
            title: item.title,
            subtitle: item.subtitle,
            prediction: item.placePrediction,
          })),
        );
      } catch {
        if (seq === requestSeqRef.current) setRemoteOptions([]);
      } finally {
        if (seq === requestSeqRef.current) setLoadingPlaces(false);
      }
    }, 260);
  };

  // Merge Google Places worldwide predictions with instant offline cities (Google first when present)
  const options: SuggestionOption[] = useMemo(() => {
    if (remoteOptions.length === 0) return localOptions;
    const seen = new Set(remoteOptions.map((o) => o.title.toLowerCase()));
    const extraLocal = localOptions.filter((l) => !seen.has(l.title.toLowerCase())).slice(0, 3);
    return [...remoteOptions, ...extraLocal];
  }, [localOptions, remoteOptions]);

  const handleSelect = async (opt: SuggestionOption) => {
    setOpen(false);
    if (opt.kind === 'local') {
      setQuery(opt.choice.cityName);
      onSelect(opt.choice);
      return;
    }

    const fallbackDisplay = opt.subtitle ? `${opt.title}, ${opt.subtitle}` : opt.title;
    setQuery(fallbackDisplay);
    try {
      const resolved = await resolveGooglePlaceSelection(
        opt.prediction,
        fallbackDisplay,
        sessionTokenRef,
      );
      if (resolved) {
        setQuery(resolved.cityName);
        onSelect(resolved);
        return;
      }
    } catch {
      // Fallback to first matching curated city if fetchFields fails
    }

    const firstLocal = searchCities(CITIES, opt.title, 1)[0];
    if (firstLocal) {
      const fallback = toLocalOption(firstLocal);
      if (fallback.kind === 'local') {
        setQuery(fallback.choice.cityName);
        onSelect(fallback.choice);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || options.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev < options.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : options.length - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && options[activeIndex]) {
      e.preventDefault();
      void handleSelect(options[activeIndex]!);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const showRemoteFooter = remoteOptions.length > 0;

  return (
    <div ref={rootRef} style={{ position: 'relative' }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <MapPin size={15} style={{ position: 'absolute', left: 11, color: 'var(--text-muted)', pointerEvents: 'none' }} />
        <input
          id={id}
          type="text"
          className="form-input"
          value={query}
          onFocus={() => {
            setOpen(true);
            if (hasGooglePlacesConfigured()) {
              ensureGooglePlacesLoaded().catch(() => {});
            }
          }}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            setActiveIndex(-1);
            setOpen(true);
            triggerGoogleSearch(val);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          style={{ paddingLeft: 34 }}
        />
      </div>

      {open && options.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 80,
            maxHeight: 260,
            overflowY: 'auto',
            background: 'var(--surface-elevated)',
            border: '1px solid var(--gold-border)',
            borderRadius: 10,
            boxShadow: 'var(--shadow-popover)',
          }}
        >
          {options.map((opt, idx) => (
            <button
              key={opt.id}
              type="button"
              onMouseEnter={() => setActiveIndex(idx)}
              onClick={() => void handleSelect(opt)}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: '9px 12px',
                background: activeIndex === idx ? 'rgba(95, 194, 179, 0.14)' : 'transparent',
                border: 'none',
                borderBottom: '1px solid var(--border-subtle)',
                color: 'var(--text-main)',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                fontSize: 13,
              }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                <strong>{opt.title}</strong>
                {opt.subtitle ? (
                  <span style={{ color: 'var(--text-muted)' }}> · {opt.subtitle}</span>
                ) : null}
              </span>
              <span
                style={{
                  fontSize: 10.5,
                  color: opt.kind === 'google' ? 'var(--gold)' : 'var(--teal)',
                  fontFamily: 'var(--font-mono)',
                  flexShrink: 0,
                }}
              >
                {opt.kind === 'google' ? 'Places' : 'Fast'}
              </span>
            </button>
          ))}
          {(loadingPlaces || showRemoteFooter) && (
            <div
              style={{
                padding: '6px 12px',
                fontSize: 10.5,
                color: 'var(--text-muted)',
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span>{loadingPlaces ? 'Searching worldwide places…' : 'Worldwide Places'}</span>
              {showRemoteFooter && <span>Powered by Google</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
