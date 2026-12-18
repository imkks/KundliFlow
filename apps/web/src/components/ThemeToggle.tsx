import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemeMode } from '../hooks/useTheme.ts';

interface ThemeToggleProps {
  compact?: boolean;
}

/**
 * Accessible 3-state theme switcher (Light · System · Dark) synced with OS
 * prefers-color-scheme when set to 'system'.
 */
export const ThemeToggle: React.FC<ThemeToggleProps> = ({ compact = false }) => {
  const { mode, resolvedTheme, setMode } = useTheme();

  const options: Array<{
    id: ThemeMode;
    label: string;
    title: string;
    Icon: React.ComponentType<{ size?: number | string }>;
  }> = [
    {
      id: 'light',
      label: 'Light',
      title: 'Light theme (Solar Manuscript)',
      Icon: Sun,
    },
    {
      id: 'system',
      label: 'System',
      title: `System theme (currently ${resolvedTheme === 'light' ? 'Light' : 'Dark'})`,
      Icon: Monitor,
    },
    {
      id: 'dark',
      label: 'Dark',
      title: 'Dark theme (Obsidian Observatory)',
      Icon: Moon,
    },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Color theme"
      className={`theme-toggle ${compact ? 'is-compact' : ''}`}
      title={`Theme: ${mode === 'system' ? `System (${resolvedTheme})` : mode}`}
    >
      {options.map(({ id, label, title, Icon }) => {
        const isActive = mode === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={label}
            title={title}
            onClick={() => setMode(id)}
            className={`theme-toggle-btn ${isActive ? 'is-active' : ''}`}
          >
            <Icon size={13} />
          </button>
        );
      })}
    </div>
  );
};
