import { useCallback, useEffect, useState } from 'react';

export const THEME_STORAGE_KEY = 'astro_theme_mode_v1';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

function isValidThemeMode(val: unknown): val is ThemeMode {
  return val === 'system' || val === 'light' || val === 'dark';
}

export function getStoredThemeMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidThemeMode(raw)) return raw;
  } catch {
    // ignore storage failures
  }
  return 'system';
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === 'light' || mode === 'dark') return mode;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return 'dark';
}

function applyThemeToDom(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveTheme(mode);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.theme = resolved;
    root.dataset.themeMode = mode;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', resolved === 'light' ? '#fbf9f5' : '#09090d');
    }
  }
  return resolved;
}

type ThemeListener = (mode: ThemeMode, resolved: ResolvedTheme) => void;
const listeners = new Set<ThemeListener>();

function broadcastTheme(mode: ThemeMode) {
  const resolved = applyThemeToDom(mode);
  listeners.forEach((fn) => fn(mode, resolved));
}

/**
 * Synchronized 3-state theme hook ('system' | 'light' | 'dark') backed by
 * localStorage['astro_theme_mode_v1'] and prefers-color-scheme.
 */
export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>(() => getStoredThemeMode());
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(getStoredThemeMode())
  );

  useEffect(() => {
    const syncLocal = (nextMode: ThemeMode, nextResolved: ResolvedTheme) => {
      setModeState(nextMode);
      setResolvedTheme(nextResolved);
    };
    listeners.add(syncLocal);

    // Ensure DOM matches state on mount
    const current = getStoredThemeMode();
    const resolved = applyThemeToDom(current);
    setModeState(current);
    setResolvedTheme(resolved);

    const mql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: light)')
        : null;

    const handleMediaChange = () => {
      const latestMode = getStoredThemeMode();
      if (latestMode === 'system') {
        broadcastTheme('system');
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        broadcastTheme(getStoredThemeMode());
      }
    };

    if (mql) {
      mql.addEventListener('change', handleMediaChange);
    }
    window.addEventListener('storage', handleStorage);

    return () => {
      listeners.delete(syncLocal);
      if (mql) {
        mql.removeEventListener('change', handleMediaChange);
      }
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setMode = useCallback((nextMode: ThemeMode) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextMode);
    } catch {
      // ignore storage failures
    }
    broadcastTheme(nextMode);
  }, []);

  const cycleMode = useCallback(() => {
    const order: ThemeMode[] = ['light', 'system', 'dark'];
    const next = order[(order.indexOf(getStoredThemeMode()) + 1) % order.length] ?? 'system';
    setMode(next);
  }, [setMode]);

  return { mode, resolvedTheme, setMode, cycleMode };
}
