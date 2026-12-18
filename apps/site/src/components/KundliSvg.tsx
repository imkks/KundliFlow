import React from 'react';

export interface ChartPlacement {
  signIndex: number; // 0 = Aries .. 11 = Pisces
  items: Array<{
    label: string;
    isLagna?: boolean;
    isRetrograde?: boolean;
  }>;
}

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

const HOUSE_COORDS = [
  { numX: 180, numY: 54, textX: 180, textY: 84 },
  { numX: 90, numY: 22, textX: 90, textY: 44 },
  { numX: 28, numY: 82, textX: 40, textY: 104 },
  { numX: 90, numY: 150, textX: 90, textY: 180 },
  { numX: 28, numY: 254, textX: 40, textY: 276 },
  { numX: 90, numY: 320, textX: 90, textY: 342 },
  { numX: 180, numY: 244, textX: 180, textY: 274 },
  { numX: 270, numY: 320, textX: 270, textY: 342 },
  { numX: 332, numY: 254, textX: 320, textY: 276 },
  { numX: 270, numY: 150, textX: 270, textY: 180 },
  { numX: 332, numY: 82, textX: 320, textY: 104 },
  { numX: 270, numY: 22, textX: 270, textY: 44 },
];

const SOUTH_CELLS: Array<{ signIndex: number; row: number; col: number; label: string }> = [
  { signIndex: 11, row: 0, col: 0, label: 'Pi' },
  { signIndex: 0, row: 0, col: 1, label: 'Ar' },
  { signIndex: 1, row: 0, col: 2, label: 'Ta' },
  { signIndex: 2, row: 0, col: 3, label: 'Ge' },
  { signIndex: 3, row: 1, col: 3, label: 'Ca' },
  { signIndex: 4, row: 2, col: 3, label: 'Le' },
  { signIndex: 5, row: 3, col: 3, label: 'Vi' },
  { signIndex: 6, row: 3, col: 2, label: 'Li' },
  { signIndex: 7, row: 3, col: 1, label: 'Sc' },
  { signIndex: 8, row: 3, col: 0, label: 'Sg' },
  { signIndex: 9, row: 2, col: 0, label: 'Cp' },
  { signIndex: 10, row: 1, col: 0, label: 'Aq' },
];

const SHORT_NAMES: Record<string, string> = {
  sun: 'Su',
  moon: 'Mo',
  mars: 'Ma',
  mercury: 'Me',
  jupiter: 'Ju',
  venus: 'Ve',
  saturn: 'Sa',
  rahu: 'Ra',
  ketu: 'Ke',
};

export function buildPlacementsFromNatal(
  lagnaSignIndex: number,
  grahas: Record<string, { signIndex: number; retrograde?: boolean }>,
): ChartPlacement[] {
  const map = new Map<number, ChartPlacement['items']>();
  for (let s = 0; s < 12; s++) map.set(s, []);
  map.get(((lagnaSignIndex % 12) + 12) % 12)?.push({ label: 'Asc', isLagna: true });
  for (const [id, g] of Object.entries(grahas)) {
    const code = SHORT_NAMES[id];
    if (!code) continue;
    map.get(((g.signIndex % 12) + 12) % 12)?.push({
      label: code,
      isRetrograde: Boolean(g.retrograde),
    });
  }
  return Array.from(map.entries()).map(([signIndex, items]) => ({ signIndex, items }));
}

export const KundliSvg: React.FC<{
  styleMode?: 'north' | 'south';
  lagnaSignIndex: number;
  placements: ChartPlacement[];
  title?: string;
  maxWidth?: number;
}> = ({ styleMode = 'north', lagnaSignIndex, placements, title, maxWidth = 340 }) => {
  const bySign = new Map<number, ChartPlacement['items']>();
  for (const p of placements) bySign.set(p.signIndex, p.items);

  if (styleMode === 'south') {
    const size = 90;
    return (
      <figure style={{ margin: 0, maxWidth, width: '100%' }}>
        {title && (
          <figcaption style={{ fontSize: 12, fontWeight: 600, color: 'var(--gold)', marginBottom: 6, textAlign: 'center' }}>
            {title}
          </figcaption>
        )}
        <svg viewBox="0 0 360 360" style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--chart-bg)', borderRadius: 10, border: '1px solid var(--gold-border)' }}>
          {SOUTH_CELLS.map((cell) => {
            const x = cell.col * size;
            const y = cell.row * size;
            const items = bySign.get(cell.signIndex) ?? [];
            const isLagnaCell = cell.signIndex === lagnaSignIndex;
            return (
              <g key={cell.signIndex}>
                <rect
                  x={x}
                  y={y}
                  width={size}
                  height={size}
                  fill={isLagnaCell ? 'var(--gold-soft)' : 'transparent'}
                  stroke="var(--chart-grid)"
                  strokeWidth="1"
                />
                <text x={x + 8} y={y + 16} fill="var(--text-muted)" fontSize="10" fontWeight="600">
                  {cell.label}
                </text>
                <text x={x + 45} y={y + 46} textAnchor="middle" fill="var(--text-main)" fontSize="11.5" fontWeight="600">
                  {items.map((it, idx) => (
                    <tspan
                      key={`${it.label}-${idx}`}
                      x={x + 45}
                      dy={idx === 0 ? 0 : 14}
                      fill={it.isLagna ? 'var(--gold)' : it.isRetrograde ? 'var(--amber)' : 'var(--text-main)'}
                    >
                      {it.label}
                      {it.isRetrograde ? '(R)' : ''}
                    </tspan>
                  ))}
                </text>
              </g>
            );
          })}
          <rect x={90} y={90} width={180} height={180} fill="var(--chart-well)" stroke="var(--chart-grid)" strokeWidth="1" />
          <text x={180} y={175} textAnchor="middle" fill="var(--gold)" fontSize="13" fontWeight="600">
            South Indian
          </text>
          <text x={180} y={195} textAnchor="middle" fill="var(--text-muted)" fontSize="11">
            Rashi Chakra
          </text>
        </svg>
      </figure>
    );
  }

  return (
    <figure style={{ margin: 0, maxWidth, width: '100%' }}>
      {title && (
        <figcaption style={{ fontSize: 12, fontWeight: 600, color: 'var(--gold)', marginBottom: 6, textAlign: 'center' }}>
          {title}
        </figcaption>
      )}
      <svg viewBox="0 0 360 360" style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--chart-bg)', borderRadius: 10, border: '1px solid var(--gold-border)' }}>
        {HOUSE_POLYGONS.map((points, idx) => {
          const house = idx + 1;
          const signIdx = (lagnaSignIndex + idx) % 12;
          const items = bySign.get(signIdx) ?? [];
          const c = HOUSE_COORDS[idx]!;
          return (
            <g key={house}>
              <polygon
                points={points}
                fill={house === 1 ? 'var(--gold-soft)' : 'transparent'}
                stroke="var(--chart-grid)"
                strokeWidth="1.2"
              />
              <text x={c.numX} y={c.numY} textAnchor="middle" fill="var(--text-muted)" fontSize="10.5" fontWeight="600">
                {signIdx + 1}
              </text>
              <text x={c.textX} y={c.textY} textAnchor="middle" fill="var(--text-main)" fontSize="11.5" fontWeight="600">
                {items.slice(0, 4).map((it, i) => (
                  <tspan
                    key={`${it.label}-${i}`}
                    x={c.textX}
                    dy={i === 0 ? 0 : 13}
                    fill={it.isLagna ? 'var(--gold)' : it.isRetrograde ? 'var(--amber)' : 'var(--text-main)'}
                  >
                    {it.label}
                    {it.isRetrograde ? '(R)' : ''}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
};
