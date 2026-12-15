export const SITE_ORIGIN = 'https://astoraya.com';
export const SITE_NAME = 'Astoraya';
export const PENDING_PROFILE_KEY = 'astro_pending_profile_v1';

export function getApiBaseUrl(): string {
  const viteEnv = (import.meta as any).env;
  if (viteEnv?.VITE_API_BASE_URL) return String(viteEnv.VITE_API_BASE_URL);
  if (viteEnv?.VITE_API_URL) return String(viteEnv.VITE_API_URL);
  if (typeof process !== 'undefined' && process.env?.VITE_API_BASE_URL) {
    return process.env.VITE_API_BASE_URL;
  }
  return 'http://localhost:8787';
}

export function buildAppHref(options?: {
  tab?: 'today' | 'ask' | 'kundli' | 'journal';
  prompt?: string;
  handoff?: boolean;
}): string {
  const params = new URLSearchParams();
  if (options?.tab) params.set('tab', options.tab);
  if (options?.handoff) params.set('handoff', '1');
  if (options?.prompt) params.set('prompt', options.prompt);
  const qs = params.toString();
  return qs ? `/app/?${qs}` : '/app/';
}

export interface PendingBirthProfile {
  name: string;
  birthDate: string;
  birthTime: string;
  cityName: string;
  lat: number;
  lon: number;
  tzId: string;
  timeCertainty: 'exact' | 'approx' | 'unknown';
  ayanamsa: 'lahiri' | 'kp_old' | 'kp_new' | 'raman' | 'yukteshwar';
}

export function savePendingHandoff(profile: PendingBirthProfile): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PENDING_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}
