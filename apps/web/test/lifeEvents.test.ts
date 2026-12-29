import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { addLifeEvent, assignEvent, loadLifeEvents, removeLifeEvent, unassignedEvents, watchMilestoneSync } from '../src/utils/lifeEventsStore.ts';

beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('localStorage', {
    setItem: (key: string, value: string) => values.set(key, value),
    getItem: (key: string) => values.get(key) ?? null,
  });
});
afterEach(() => vi.unstubAllGlobals());

const item = { title: 'No significant change', date: '2024-05-01', category: 'career' } as const;
it('requires explicit assignment and keeps two profiles separate', () => {
  localStorage.setItem('astro_life_events_v1', JSON.stringify([{ ...item, id: 'old' }]));
  expect(loadLifeEvents('a')).toEqual([]);
  assignEvent('old', 'a');
  expect(unassignedEvents()).toEqual([]);
  expect(loadLifeEvents('a')[0]).toMatchObject(item);
  expect(loadLifeEvents('b')).toEqual([]);
});

it('keeps a deletion made during upload and ignores pending or foreign events', async () => {
  const [event] = addLifeEvent(item, 'a');
  const send = vi.fn(async () => [
    { ...item, id: 'foreign', eventDate: item.date, profileId: 'b' },
    { ...item, id: 'candidate', eventDate: item.date, profileId: 'a', confirmed: false },
    { ...item, id: 'confirmed', eventDate: item.date, profileId: 'a' },
  ]);
  const stop = watchMilestoneSync('a', send);
  removeLifeEvent(event.id, 'a');
  await vi.waitFor(() => expect(loadLifeEvents('a').map(e => e.id)).toEqual(['confirmed']));
  expect(send).toHaveBeenLastCalledWith([expect.objectContaining({ id: event.id, deleted: true })]);
  stop();
});
