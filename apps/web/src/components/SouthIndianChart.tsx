import React from 'react';
import type { ChartPlacement } from './NorthIndianChart.tsx';

interface SouthIndianChartProps {
  lagnaSignIndex: number; // 0 = Aries .. 11 = Pisces
  placements: ChartPlacement[];
  title?: string;
  selectedHouse?: number;
  highlightHouse?: number;
  selectedPlanet?: string;
  maxWidth?: number;
  compact?: boolean;
  onSelectHouse?: (house: number) => void;
  onSelectPlanet?: (planet: string) => void;
}

const LABEL_TO_PLANET: Record<string, string> = {
  Su: 'sun',
  Mo: 'moon',
  Ma: 'mars',
  Me: 'mercury',
  Ju: 'jupiter',
  Ve: 'venus',
  Sa: 'saturn',
  Ra: 'rahu',
  Ke: 'ketu',
};

/**
 * Architectural Obsidian & Burnished Brass South Indian Kundli Chart.
 * Fixed zodiac signs; Lagna marked cleanly with brass accent.
 */
export const SouthIndianChart: React.FC<SouthIndianChartProps> = ({
  lagnaSignIndex,
  placements,
  title,
  selectedHouse,
  highlightHouse,
  selectedPlanet,
  maxWidth = 370,
  compact = false,
  onSelectHouse,
  onSelectPlanet,
}) => {
  const signItemsMap = new Map<number, ChartPlacement['items']>();
  for (const p of placements) {
    signItemsMap.set(p.signIndex, p.items);
  }

  const signCells: Array<{ signIdx: number; row: number; col: number }> = [
    { signIdx: 11, row: 0, col: 0 },
    { signIdx: 0, row: 0, col: 1 },
    { signIdx: 1, row: 0, col: 2 },
    { signIdx: 2, row: 0, col: 3 },
    { signIdx: 3, row: 1, col: 3 },
    { signIdx: 4, row: 2, col: 3 },
    { signIdx: 5, row: 3, col: 3 },
    { signIdx: 6, row: 3, col: 2 },
    { signIdx: 7, row: 3, col: 1 },
    { signIdx: 8, row: 3, col: 0 },
    { signIdx: 9, row: 2, col: 0 },
    { signIdx: 10, row: 1, col: 0 },
  ];

  const cellSize = 90;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      {title && (
        <div className="eyebrow" style={{ marginBottom: compact ? 6 : 10, color: 'var(--text-secondary)' }}>
          {title}
        </div>
      )}
      <svg
        viewBox="0 0 360 360"
        className="chart-svg"
        style={{ maxWidth, width: '100%', borderRadius: 4 }}
        role="img"
        aria-label={title || 'South Indian Kundli Chart'}
      >
        <rect width="360" height="360" rx="3" fill="var(--chart-bg)" stroke="var(--chart-outer)" strokeWidth="1.2" />
        <rect x="90" y="90" width="180" height="180" fill="var(--chart-well)" stroke="var(--chart-grid)" strokeWidth="1" />

        <line x1="90" y1="0" x2="90" y2="360" stroke="var(--chart-grid)" strokeWidth="1" />
        <line x1="180" y1="0" x2="180" y2="90" stroke="var(--chart-grid)" strokeWidth="1" />
        <line x1="180" y1="270" x2="180" y2="360" stroke="var(--chart-grid)" strokeWidth="1" />
        <line x1="270" y1="0" x2="270" y2="360" stroke="var(--chart-grid)" strokeWidth="1" />

        <line x1="0" y1="90" x2="360" y2="90" stroke="var(--chart-grid)" strokeWidth="1" />
        <line x1="0" y1="180" x2="90" y2="180" stroke="var(--chart-grid)" strokeWidth="1" />
        <line x1="270" y1="180" x2="360" y2="180" stroke="var(--chart-grid)" strokeWidth="1" />
        <line x1="0" y1="270" x2="360" y2="270" stroke="var(--chart-grid)" strokeWidth="1" />

        <text x="180" y="174" fill="var(--gold)" fontSize="14" fontWeight="500" textAnchor="middle" fontFamily="Newsreader, serif">
          {title ? title.split(' ')[0] : 'Rashi Chakra'}
        </text>
        <text x="180" y="194" fill="var(--text-muted)" fontSize="9.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
          SOUTH · FIXED SIGNS
        </text>

        {signCells.map((c) => {
          const x = c.col * cellSize;
          const y = c.row * cellSize;
          const isLagna = c.signIdx === lagnaSignIndex;
          const houseNum = ((c.signIdx - lagnaSignIndex + 12) % 12) + 1;
          const isSelected = selectedHouse === houseNum;
          const isLinked = highlightHouse === houseNum && !isSelected;
          const items = signItemsMap.get(c.signIdx) || [];

          return (
            <g key={c.signIdx}>
              <rect
                x={x}
                y={y}
                width={cellSize}
                height={cellSize}
                className="svg-focusable"
                role={onSelectHouse ? 'button' : undefined}
                tabIndex={onSelectHouse ? 0 : undefined}
                aria-label={`House ${houseNum}, Sign ${c.signIdx + 1}`}
                fill={
                  isSelected
                    ? 'var(--gold-soft)'
                    : isLinked
                    ? 'var(--teal-soft)'
                    : 'transparent'
                }
                stroke={isSelected ? 'var(--gold)' : 'none'}
                strokeWidth={isSelected ? '1.6' : '0'}
                style={{ cursor: onSelectHouse ? 'pointer' : 'default' }}
                onClick={() => onSelectHouse?.(houseNum)}
                onKeyDown={(e) => {
                  if (onSelectHouse && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onSelectHouse(houseNum);
                  }
                }}
              />

              {isLagna && (
                <line x1={x} y1={y} x2={x + 22} y2={y + 22} stroke="var(--gold)" strokeWidth="1.5" opacity="0.85" pointerEvents="none" />
              )}

              <text
                x={x + 7}
                y={y + 15}
                fill={isSelected ? 'var(--gold)' : 'var(--text-muted)'}
                fontFamily="JetBrains Mono, monospace"
                fontSize="9"
                fontWeight="600"
                pointerEvents="none"
              >
                H{houseNum}
              </text>

              {isLagna && (
                <text x={x + cellSize - 6} y={y + 15} fill="var(--gold)" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fontWeight="600" textAnchor="end" pointerEvents="none">
                  ASC
                </text>
              )}

              {items.length > 0 && (
                <text x={x + cellSize / 2} y={y + 46} fill="var(--text-main)" fontFamily="JetBrains Mono, monospace" fontSize="10.5" textAnchor="middle">
                  {items.map((item, idx) => {
                    const planetId = LABEL_TO_PLANET[item.label];
                    const isSelectedPlanet = Boolean(planetId && selectedPlanet === planetId);
                    return (
                      <tspan
                        key={idx}
                        fill={
                          item.isLagna
                            ? 'var(--gold)'
                            : isSelectedPlanet
                            ? 'var(--teal)'
                            : item.isRetrograde
                            ? 'var(--amber)'
                            : 'var(--text-main)'
                        }
                        fontWeight={item.isLagna || isSelectedPlanet ? '600' : '500'}
                        style={{
                          cursor: planetId && onSelectPlanet ? 'pointer' : 'default',
                          textDecoration: isSelectedPlanet ? 'underline' : 'none',
                        }}
                        onClick={(e) => {
                          if (planetId && onSelectPlanet) {
                            e.stopPropagation();
                            onSelectPlanet(planetId);
                          }
                        }}
                      >
                        {idx > 0 && idx % 2 === 0 ? <tspan x={x + cellSize / 2} dy="14" /> : idx > 0 ? ' ' : ''}
                        {item.label}
                        {item.isRetrograde ? 'ᴿ' : ''}
                      </tspan>
                    );
                  })}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
