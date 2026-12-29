import { it, expect } from 'vitest';
import { prevailingLord } from '../src/life-reading.js';

it('counts full duration, including repeated lords, before highlighting a period', () => {
  const spans = [
    { from: -5, until: 4, lord: 'sun' },
    { from: 4, until: 5, lord: 'ketu' },
    { from: 5, until: 10, lord: 'moon' },
    { from: 10, until: 14, lord: 'sun' },
  ] as const;
  expect(prevailingLord([...spans], 0, 14)).toBe('sun');
  expect(prevailingLord([...spans], 4, 5)).toBe('ketu');
  expect(prevailingLord([...spans], 5, 10)).toBe('moon');
  expect(prevailingLord([...spans], 10, 15)).toBeUndefined();
});

it('rejects a gap even when an overlapping span would make up the missing duration', () => {
  expect(prevailingLord([
    { from: 0, until: 4, lord: 'mars' },
    { from: 3, until: 5, lord: 'moon' },
    { from: 6, until: 10, lord: 'sun' },
  ], 0, 10)).toBeUndefined();
});
