import { it, expect } from 'vitest';
import { computeVimshottariDashas, vimshottariAt } from '@astro/engine';
import { changes, shift } from '../src/utils/lifeTimeline.ts';

it('preserves civil dates across year, month, leap day and day boundaries', () => {
  expect(shift('2024-02-29', 12)).toBe('2025-02-28');
  expect(shift('2024-03-31', -1)).toBe('2024-02-29');
  expect(shift('2026-01-01', 0, -1)).toBe('2025-12-31');
});

it('shows each change once, hides pre-birth subperiods and resolves the first day of each chapter', () => {
  const birth = '1998-09-07';
  const tree = computeVimshottariDashas(25, 0.4, birth + 'T23:20:34', 3);
  const markers = changes(tree, birth);
  expect(markers.length).toBeGreaterThan(100);
  expect(markers.every(m => m.startDateIso > birth)).toBe(true);
  expect(new Set(markers.map(m => m.startDateIso)).size).toBe(markers.length);
  for (const p of tree.periods.slice(1)) {
    expect(markers.find(m => m.startDateIso === p.startDateIso)).toBe(p);
    expect(vimshottariAt(tree, p.startDateIso)[0]).toBe(p);
    expect(vimshottariAt(tree, shift(p.startDateIso, 0, -1))[0]).not.toBe(p);
  }
});
