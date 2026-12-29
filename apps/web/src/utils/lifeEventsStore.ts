export type LifeEventCategory = 'career' | 'relationship' | 'move' | 'health' | 'breakthrough' | 'wealth' | 'education' | 'growth';

export interface LifeEventItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  category: LifeEventCategory;
  notes?: string;
  createdAt?: string;
}

type ProfileId = string | null | undefined;
type StoredEvent = LifeEventItem & { pending?: boolean; deleted?: boolean };
const legacyKey = 'astro_life_events_v1';
const changed = 'myastro:life-events-changed';
const keyFor = (id: string) => 'astro_life_events_v2_' + id;

function read(key: string): StoredEvent[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

function write(id: string, events: StoredEvent[]) {
  localStorage.setItem(keyFor(id), JSON.stringify(events));
  window.dispatchEvent(new CustomEvent(changed, { detail: id }));
}

export function loadLifeEvents(id: ProfileId): LifeEventItem[] {
  return id ? read(keyFor(id)).filter(e => !e.deleted) : [];
}

export function addLifeEvent(item: Omit<LifeEventItem, 'id' | 'createdAt'>, id: ProfileId) {
  if (!id) return [];
  write(id, [{
    ...item, id: 'ev-' + crypto.randomUUID(), createdAt: new Date().toISOString(), pending: true,
  }, ...read(keyFor(id))]);
  return loadLifeEvents(id);
}

export function removeLifeEvent(eventId: string, id: ProfileId) {
  if (!id) return [];
  write(id, read(keyFor(id)).map(e => e.id === eventId ? { ...e, deleted: true, pending: true } : e));
  return loadLifeEvents(id);
}

// The old key carried no profile ID. Move only entries the user selects.
export const unassignedEvents = () => read(legacyKey);
export function assignEvent(eventId: string, id: string) {
  const old = unassignedEvents();
  const entry = old.find(e => e.id === eventId);
  if (!entry) return;
  addLifeEvent(entry, id);
  localStorage.setItem(legacyKey, JSON.stringify(old.filter(e => e.id !== eventId)));
}

export function subscribeLifeEvents(cb: (events: LifeEventItem[]) => void, id: ProfileId) {
  const refresh = () => cb(loadLifeEvents(id));
  const onCustom = (e: Event) => { if ((e as CustomEvent).detail === id) refresh(); };
  const onStorage = (e: StorageEvent) => { if (id && e.key === keyFor(id)) refresh(); };
  refresh();
  window.addEventListener(changed, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(changed, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

export interface RemoteEvent extends Omit<LifeEventItem, 'date'> {
  profileId: string;
  eventDate: string;
  deleted?: boolean;
  confirmed?: boolean;
}

// Serialize writes. A removal made during a slow upload must survive its response.
export function watchMilestoneSync(id: string, send: (events: StoredEvent[]) => Promise<RemoteEvent[]>) {
  let stopped = false;
  let running = false;
  async function sync() {
    if (running || stopped) return;
    running = true;
    try {
      while (!stopped) {
        const snapshot = localStorage.getItem(keyFor(id));
        const pending = read(keyFor(id)).filter(e => e.pending);
        const server = await send(pending);
        if (stopped) return;
        if (snapshot !== localStorage.getItem(keyFor(id))) continue;
        const confirmed = server.filter(e => e.profileId === id && e.confirmed !== false && !e.deleted)
          .map(e => ({ id: e.id, title: e.title, date: e.eventDate, category: e.category }));
        write(id, confirmed);
        break;
      }
    } catch {
      // Remain local until the next write, app start or network reconnection.
    } finally { running = false; }
  }
  const unsubscribe = subscribeLifeEvents(() => {
    if (read(keyFor(id)).some(e => e.pending)) void sync();
  }, id);
  window.addEventListener('online', sync);
  void sync();
  return () => { stopped = true; unsubscribe(); window.removeEventListener('online', sync); };
}
