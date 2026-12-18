import { resolveTimezoneFromPlace } from '@astro/content';

const MAPS_API_KEY = String((import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || '').trim();

let loadPromise: Promise<any> | null = null;

export function hasGooglePlacesConfigured(): boolean {
  return Boolean(MAPS_API_KEY);
}

export function ensureGooglePlacesLoaded(): Promise<any> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }
  const g = (window as any).google;
  if (g?.maps?.places) {
    return Promise.resolve(g.maps);
  }
  if (!MAPS_API_KEY) {
    return Promise.reject(new Error('VITE_GOOGLE_MAPS_API_KEY not configured'));
  }
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src*="maps.googleapis.com/maps/api/js"]');
    if (existing) {
      if ((window as any).google?.maps?.places) {
        resolve((window as any).google.maps);
        return;
      }
      existing.addEventListener('load', () => {
        if ((window as any).google?.maps) resolve((window as any).google.maps);
        else reject(new Error('Google Maps loaded without google.maps'));
      });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Maps script')));
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      MAPS_API_KEY,
    )}&libraries=places&v=weekly&loading=async`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if ((window as any).google?.maps) resolve((window as any).google.maps);
      else reject(new Error('Google Maps loaded without google.maps'));
    };
    script.onerror = () => {
      loadPromise = null;
      reject(new Error('Failed to load Google Maps script'));
    };
    document.head.appendChild(script);
  });

  return loadPromise;
}

export interface GooglePlacePredictionItem {
  id: string;
  title: string;
  subtitle: string;
  placePrediction: any;
}

export async function fetchGooglePlaceSuggestions(
  query: string,
  sessionTokenRef: { current: any },
): Promise<GooglePlacePredictionItem[]> {
  const maps = await ensureGooglePlacesLoaded();
  const placesLib = maps.importLibrary ? await maps.importLibrary('places') : maps.places;
  if (!placesLib?.AutocompleteSuggestion?.fetchAutocompleteSuggestions) {
    return [];
  }

  if (!sessionTokenRef.current && placesLib.AutocompleteSessionToken) {
    sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
  }

  const request: Record<string, any> = { input: query.trim() };
  if (sessionTokenRef.current) {
    request.sessionToken = sessionTokenRef.current;
  }

  const response = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
  const rawList: any[] = response?.suggestions ?? [];
  return rawList.slice(0, 6).map((s: any, idx: number) => {
    const p = s.placePrediction;
    const title =
      p?.mainText?.text ||
      p?.mainText?.toString() ||
      p?.text?.text ||
      p?.text?.toString() ||
      'Location';
    const subtitle = p?.secondaryText?.text || p?.secondaryText?.toString() || '';
    return {
      id: p?.placeId || `gp-${idx}-${title}`,
      title,
      subtitle,
      placePrediction: p,
    };
  });
}

export async function resolveGooglePlaceSelection(
  prediction: any,
  fallbackDisplayName: string,
  sessionTokenRef: { current: any },
): Promise<{ cityName: string; lat: number; lon: number; tzId: string } | null> {
  if (!prediction?.toPlace) return null;
  const place = prediction.toPlace();
  await place.fetchFields({
    fields: ['displayName', 'formattedAddress', 'location', 'addressComponents'],
  });
  if (!place.location) return null;

  const lat = Number(place.location.lat().toFixed(4));
  const lon = Number(place.location.lng().toFixed(4));
  const cityName = place.formattedAddress || place.displayName || fallbackDisplayName;
  const tzId = resolveTimezoneFromPlace(place.addressComponents, lat, lon);
  sessionTokenRef.current = null;

  return { cityName, lat, lon, tzId };
}
