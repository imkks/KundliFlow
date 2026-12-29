import { expect, it } from 'vitest';
import { bounds, quarterIndex, starGroup, starPath } from '../src/utils/lifeTimeline.ts';

it('keeps calendar decades and partial years inside the chart and preserves the anchor', () => {
  const range = bounds('1998-09-07', '2101-04-01');
  const anchor = quarterIndex('2027-05-01');
  const decades = starGroup('decades', anchor, range, 1300);
  expect(decades.points).toHaveLength(5);
  expect(decades.selected.key).toBe(2020);
  const years = starGroup('years', anchor, range, 1300);
  expect(years.stars).toHaveLength(10);
  expect(years.selected.key).toBe(2027);
  const quarter = starGroup('quarters', years.selected.target, range, 390);
  expect(quarter.selected.period).toBe('April – June 2027');
  const first = starGroup('years', range.first, range, 390);
  expect(first.stars.map(s => s.key)).toEqual([1998, 1999]);
  expect(first.requestYear).toBe(1998);
  expect(starGroup('quarters', first.selected.target, range, 320).stars.map(s => s.key)).toEqual([3, 4]);
  const final = starGroup('quarters', range.last, range, 320);
  expect(final.stars.map(s => s.key)).toEqual([1]);
  expect(starPath(final.points)).not.toMatch(/NaN|undefined/);
});

it('keeps every star reachable on narrow screens without asking for each individual year', () => {
  const range = bounds('2000-01-01', '2110-01-01');
  for (let i = 0; i < 10; i++) {
    const year = starGroup('years', (2030 + i) * 4, range, 320);
    expect(year.requestYear).toBe(2030);
    expect(year.points).toContainEqual(expect.objectContaining({ key: 2030 + i }));
    expect(year.points).toHaveLength(4);
  }
});
