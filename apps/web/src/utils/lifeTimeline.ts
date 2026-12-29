export const scales = ['decades', 'years', 'quarters'] as const;
export type Scale = typeof scales[number];
export interface Reading { title: string; text: string; area: string }
export interface Group { scale: Scale; limited: boolean; stars: (Reading & { key: number })[] }
export interface Bounds { first: number; last: number }

const quarters = ['January – March', 'April – June', 'July – September', 'October – December'];
const short = ['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec'];

// Use a continuous quarter index for navigation. Day precision stays on the
// server. Clamping protects partial birth and final years on both zoom paths.
export function quarterIndex(iso: string) {
  return Number(iso.slice(0, 4)) * 4 + Math.floor((Number(iso.slice(5, 7)) - 1) / 3);
}

export function bounds(birth: string, endExclusive: string): Bounds {
  const lastDay = new Date(Date.parse(endExclusive) - 86_400_000).toISOString();
  return { first: quarterIndex(birth), last: quarterIndex(lastDay) };
}

export const clamp = (q: number, range: Bounds) => Math.max(range.first, Math.min(q, range.last));

export function starGroup(scale: Scale, focus: number, range: Bounds, width: number) {
  const year = Math.floor(focus / 4);
  const decade = Math.floor(year / 10) * 10;
  const decades = scale === 'decades';
  const years = scale === 'years';
  const unit = decades ? 40 : years ? 4 : 1;
  const start = decades ? Math.floor(range.first / unit) : years ? decade : year * 4;
  const count = decades ? Math.floor(range.last / unit) - start + 1 : years ? 10 : 4;
  const stars = Array.from({ length: count }, (_, i) => {
    const base = (start + i) * unit;
    const key = decades ? (start + i) * 10 : years ? start + i : i + 1;
    return {
      key, base, end: base + unit,
      target: clamp(base + (focus % unit), range),
      label: decades ? key + 's' : years ? String(key) : short[i]!,
      period: decades ? key + ' – ' + (key + 9) : years ? String(key) : quarters[i] + ' ' + year,
    };
  }).filter(s => s.base <= range.last && s.end > range.first);
  const index = stars.findIndex(s => s.base <= focus && focus < s.end);
  const visible = Math.min(stars.length, decades ? 5 : years ? Math.max(4, Math.floor(width / 77)) : 4);
  const offset = Math.max(0, Math.min(stars.length - visible, index - Math.floor(visible / 2)));
  const span = width < 700 ? (visible === 4 ? 72 : 78) : visible <= 4 ? 68 : 79;
  const heights = decades ? [58, 33, 50, 28, 52] : years ? [52, 41, 56, 62, 49, 36, 49, 33, 43, 59] : [54, 32, 51, 38];
  const points = stars.slice(offset, offset + visible).map((s, i) => ({
    ...s, x: visible === 1 ? 50 : 50 + span * (i / (visible - 1) - .5),
    y: visible === 1 ? 47 : heights[i]!,
  }));
  const heading = decades ? 'Your life in stars' : years ? 'The ' + decade + 's' : String(year);
  // One request per chart, scale and parent, including partial decades.
  const requestYear = decades ? Math.floor(range.first / 4) : years ? stars[0]!.key : year;
  return { heading, points, stars, index, selected: stars[index]!, requestYear };
}

export function starPath(points: { x: number; y: number }[]) {
  const gap = points.length < 2 ? 55 : points[1]!.x - points[0]!.x;
  const nodes = [{ x: points[0]!.x - gap, y: 63 }, ...points, { x: points.at(-1)!.x + gap, y: 41 }];
  return nodes.map(({ x, y }, i) => {
    if (!i) return 'M ' + x + ' ' + y;
    const prev = nodes[i - 1]!;
    const a = prev.y + (y - (nodes[i - 2]?.y ?? prev.y)) / 6;
    const b = y - ((nodes[i + 1]?.y ?? y) - prev.y) / 6;
    return 'C ' + [x - gap * 2 / 3, a, x - gap / 3, b, x, y].join(' ');
  }).join(' ');
}
