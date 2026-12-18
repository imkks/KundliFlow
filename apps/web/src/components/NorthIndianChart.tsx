import React from 'react';

export interface ChartPlacement {
  signIndex: number; // 0 = Aries .. 11 = Pisces
  items: Array<{
    label: string;
    isLagna?: boolean;
    isRetrograde?: boolean;
  }>;
}

interface NorthIndianChartProps {
  lagnaSignIndex: number; // 0 = Aries .. 11 = Pisces
  placements: ChartPlacement[];
  title?: string;
  selectedHouse?: number;
  highlightHouse?: number;
  selectedPlanet?: string;
  maxWidth?: number;
  compact?: boolean;
  showLegend?: boolean;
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

const HOUSE_POLYGONS = [
  '180,0 270,90 180,180 90,90',     // H1
  '0,0 180,0 90,90',                // H2
  '0,0 90,90 0,180',                // H3
  '90,90 180,180 90,270 0,180',     // H4
  '0,180 90,270 0,360',             // H5
  '0,360 90,270 180,360',           // H6
  '180,180 270,270 180,360 90,270', // H7
  '180,360 270,270 360,360',        // H8
  '360,360 270,270 360,180',        // H9
  '180,180 270,90 360,180 270,270', // H10
  '360,180 270,90 360,0',           // H11
  '180,0 360,0 270,90',             // H12
];

/**
 * Architectural Obsidian & Burnished Brass North Indian Diamond Kundli.
 * House 1 stays fixed at top-center; sign numbers rotate from Lagna.
 */
export const NorthIndianChart: React.FC<NorthIndianChartProps> = ({
  lagnaSignIndex,
  placements,
  title,
  selectedHouse,
  highlightHouse,
  selectedPlanet,
  maxWidth = 370,
  compact = false,
  showLegend = true,
  onSelectHouse,
  onSelectPlanet,
}) => {
  const signItemsMap = new Map<number, ChartPlacement['items']>();
  for (const p of placements) {
    signItemsMap.set(p.signIndex, p.items);
  }

  const houseCoords = [
    { numX: 180, numY: 50, textX: 180, textY: 84 },   // H1
    { numX: 90, numY: 22, textX: 90, textY: 44 },     // H2
    { numX: 28, numY: 82, textX: 40, textY: 103 },    // H3
    { numX: 90, numY: 146, textX: 90, textY: 178 },   // H4
    { numX: 28, numY: 254, textX: 40, textY: 274 },   // H5
    { numX: 90, numY: 318, textX: 90, textY: 339 },   // H6
    { numX: 180, numY: 242, textX: 180, textY: 274 }, // H7
    { numX: 270, numY: 318, textX: 270, textY: 339 }, // H8
    { numX: 332, numY: 254, textX: 320, textY: 274 }, // H9
    { numX: 270, numY: 146, textX: 270, textY: 178 }, // H10
    { numX: 332, numY: 82, textX: 320, textY: 103 },  // H11
    { numX: 270, numY: 22, textX: 270, textY: 44 },   // H12
  ];

  const selectedPoly = selectedHouse ? HOUSE_POLYGONS[selectedHouse - 1] : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      {title && (
        <div
          className="eyebrow"
          style={{
            marginBottom: compact ? 6 : 10,
            color: 'var(--text-secondary)',
            letterSpacing: '0.09em',
          }}
        >
          {title}
        </div>
      )}
      <svg
        viewBox="0 0 360 360"
        className="chart-svg"
        style={{ maxWidth, width: '100%', borderRadius: 4, overflow: 'visible' }}
        role="img"
        aria-label={title || 'North Indian Kundli Chart'}
      >
        <defs>
          <radialGradient id="niObsidianGlow" cx="50%" cy="45%" r="65%">
            <stop offset="0%" stopColor="var(--chart-bg-inner)" />
            <stop offset="100%" stopColor="var(--chart-bg)" />
          </radialGradient>
        </defs>

        <rect
          width="360"
          height="360"
          rx="3"
          fill="url(#niObsidianGlow)"
          stroke="var(--chart-outer)"
          strokeWidth="1.2"
        />

        {HOUSE_POLYGONS.map((pts, i) => {
          const hNum = i + 1;
          const isSelected = selectedHouse === hNum;
          const isLinked = highlightHouse === hNum && !isSelected;
          return (
            <polygon
              key={`poly-${hNum}`}
              points={pts}
              className="svg-focusable"
              role={onSelectHouse ? 'button' : undefined}
              tabIndex={onSelectHouse ? 0 : undefined}
              aria-label={`House ${hNum}`}
              fill={
                isSelected
                  ? 'var(--gold-soft)'
                  : isLinked
                  ? 'var(--teal-soft)'
                  : 'transparent'
              }
              style={{ cursor: onSelectHouse ? 'pointer' : 'default', transition: 'fill 0.16s ease' }}
              onClick={() => onSelectHouse?.(hNum)}
              onKeyDown={(e) => {
                if (onSelectHouse && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onSelectHouse(hNum);
                }
              }}
            />
          );
        })}

        {/* Architectural fine slate geometry */}
        <line x1="0" y1="0" x2="360" y2="360" stroke="var(--chart-grid)" strokeWidth="1" pointerEvents="none" />
        <line x1="360" y1="0" x2="0" y2="360" stroke="var(--chart-grid)" strokeWidth="1" pointerEvents="none" />
        <polygon points="180,0 360,180 180,360 0,180" fill="none" stroke="var(--chart-diamond)" strokeWidth="1.1" pointerEvents="none" />

        {/* Burnished Brass highlight ring on active house */}
        {selectedPoly && (
          <polygon
            points={selectedPoly}
            fill="none"
            stroke="var(--gold)"
            strokeWidth="1.75"
            pointerEvents="none"
          />
        )}

        {/* Dashed Drishti / House-to-Lord connector */}
        {selectedHouse && highlightHouse && selectedHouse !== highlightHouse && (
          <>
            <line
              x1={houseCoords[selectedHouse - 1]?.textX ?? 180}
              y1={houseCoords[selectedHouse - 1]?.textY ?? 95}
              x2={houseCoords[highlightHouse - 1]?.textX ?? 180}
              y2={houseCoords[highlightHouse - 1]?.textY ?? 95}
              stroke="var(--periwinkle)"
              strokeWidth="1.3"
              strokeDasharray="4 4"
              opacity="0.72"
              pointerEvents="none"
            />
            <circle
              cx={houseCoords[highlightHouse - 1]?.textX ?? 180}
              cy={houseCoords[highlightHouse - 1]?.textY ?? 95}
              r="3"
              fill="var(--teal)"
              opacity="0.85"
              pointerEvents="none"
            />
          </>
        )}

        {houseCoords.map((h, i) => {
          const hNum = i + 1;
          const signIdx = (lagnaSignIndex + i) % 12;
          const signNumber = signIdx + 1;
          const items = signItemsMap.get(signIdx) || [];

          return (
            <g key={i}>
              <text
                x={h.numX}
                y={h.numY}
                fill={selectedHouse === hNum ? 'var(--gold)' : 'var(--text-muted)'}
                fontFamily="JetBrains Mono, monospace"
                fontSize={compact ? '9.5' : '10'}
                fontWeight={selectedHouse === hNum ? '600' : '500'}
                textAnchor="middle"
                style={{ cursor: onSelectHouse ? 'pointer' : 'default' }}
                onClick={() => onSelectHouse?.(hNum)}
              >
                {signNumber}
              </text>

              {items.length > 0 && (
                <text
                  x={h.textX}
                  y={h.textY}
                  fill="var(--text-main)"
                  fontFamily="JetBrains Mono, monospace"
                  fontSize={compact ? '10' : '11'}
                  fontWeight="500"
                  textAnchor="middle"
                >
                  {items.map((item, idx) => {
                    const planetId = LABEL_TO_PLANET[item.label];
                    const isSelectedPlanet = Boolean(planetId && selectedPlanet === planetId);
                    const shouldBreak = idx > 0 && idx % 2 === 0;
                    return (
                      <tspan
                        key={idx}
                        x={shouldBreak ? h.textX : undefined}
                        dy={shouldBreak ? '14' : undefined}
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
                        {idx > 0 && !shouldBreak ? ' ' : ''}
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
      {showLegend && !compact && (
        <div
          className="mono-num"
          style={{
            fontSize: 10.5,
            color: 'var(--text-muted)',
            marginTop: 8,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            justifyContent: 'center',
          }}
        >
          <span><span style={{ color: 'var(--gold)' }}>■</span> Active House</span>
          <span><span style={{ color: 'var(--periwinkle)' }}>┄</span> House → Lord</span>
          <span><span style={{ color: 'var(--amber)' }}>ᴿ</span> Retrograde</span>
        </div>
      )}
    </div>
  );
};
