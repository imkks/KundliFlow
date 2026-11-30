import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

export const BrandDiamondEmblem: React.FC<IconProps> = ({ size = 20, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#DAAF62" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={style} aria-hidden="true">
    <polygon points="12 2 22 12 12 22 2 12 12 2" />
    <polygon points="12 7 17 12 12 17 7 12 12 7" opacity="0.65" />
    <circle cx="12" cy="12" r="1.4" fill="#DAAF62" stroke="none" />
  </svg>
);

export const TodayHorizonIcon: React.FC<IconProps> = ({ size = 20, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={style} aria-hidden="true">
    <path d="M12 3v2.5" />
    <path d="M5.6 6.6l1.8 1.8" />
    <path d="M18.4 6.6l-1.8 1.8" />
    <path d="M3 16h18" />
    <path d="M7 16a5 5 0 0 1 10 0" />
    <path d="M6 20h12" opacity="0.55" />
  </svg>
);

export const AskStarIcon: React.FC<IconProps> = ({ size = 20, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={style} aria-hidden="true">
    <path d="M12 2.5L14.3 9.7L21.5 12L14.3 14.3L12 21.5L9.7 14.3L2.5 12L9.7 9.7L12 2.5Z" />
    <circle cx="18.5" cy="5.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

export const KundliDiamondIcon: React.FC<IconProps> = ({ size = 20, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={style} aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="1.5" />
    <polygon points="12 3 21 12 12 21 3 12" />
    <line x1="3" y1="3" x2="21" y2="21" opacity="0.65" />
    <line x1="21" y1="3" x2="3" y2="21" opacity="0.65" />
  </svg>
);

export const JournalAlmanacIcon: React.FC<IconProps> = ({ size = 20, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={style} aria-hidden="true">
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22V5.5z" />
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M13.8 7.6a3 3 0 1 0 2.6 4.4A2.4 2.4 0 0 1 13.8 7.6z" />
  </svg>
);

export const PLANET_GLYPHS: Record<string, string> = {
  sun: '☉',
  moon: '☽',
  mars: '♂',
  mercury: '☿',
  jupiter: '♃',
  venus: '♀',
  saturn: '♄',
  rahu: '☊',
  ketu: '☋',
};

export function getPlanetGlyph(planet?: string): string {
  if (!planet) return '✦';
  return PLANET_GLYPHS[planet.toLowerCase()] ?? '✦';
}
