import React, { useEffect, useMemo, useState } from 'react';
import { vimshottariAt, type NatalChart, type VimshottariDashaTree } from '@astro/engine';
import { API_BASE_URL } from '../config.ts';
import { authHeaders } from '../services/apiClient.ts';
import { useReading } from '../context/ReadingContext.tsx';
import { chain, changes, clamp, label, localToday, pad, shift, title, topics, type LifeDay, type Topic, type Zoom } from '../utils/lifeTimeline.ts';
import { addLifeEvent, assignEvent, loadLifeEvents, removeLifeEvent, subscribeLifeEvents, unassignedEvents, type LifeEventItem } from '../utils/lifeEventsStore.ts';
import './life.css';

interface Props {
  profileId: string | null;
  milestoneId: string;
  natal: NatalChart;
  dashas: VimshottariDashaTree | null;
  onEdit: () => void;
}

function useLifeDay(profileId: string | null, natal: NatalChart, date: string, topic: Topic) {
  const [result, setResult] = useState<LifeDay | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    setResult(null);
    setError(false);
    const timer = setTimeout(async () => {
      const path = profileId ? '/api/profiles/' + encodeURIComponent(profileId) + '/life' : '/api/public/life';
      const { birthLocal, tzId, timeCertainty } = natal.time;
      try {
        const response = await fetch(API_BASE_URL + path + '?' + new URLSearchParams({ date, topic }), {
          signal: abort.signal,
          ...(profileId ? { headers: authHeaders() } : {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              birthDate: birthLocal.slice(0, 10), birthTime: birthLocal.slice(11, 19),
              lat: natal.place.lat, lon: natal.place.lon, tzId, timeCertainty, ayanamsa: natal.ayanamsa.id,
            }),
          }),
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!abort.signal.aborted) setResult(data);
      } catch { if (!abort.signal.aborted) setError(true); }
    }, 180);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [profileId, natal, date, topic, retry]);
  return { day: result?.date === date && result.topic === topic ? result : null, error, reload: () => setRetry(n => n + 1) };
}

function Memory({ id, date, topic }: { id: string; date: string; topic: Topic }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState(false);
  const choices = topic === 'career' ? ['New job', 'Promotion', 'Different responsibilities', 'Setback'] : [];
  if (!open) return <button onClick={() => setOpen(true)}>Add a memory for {label(date)}</button>;
  return <form onSubmit={e => {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      addLifeEvent({ date, title: text.trim(), category: topic === 'relationships' ? 'relationship' : topic === 'family' ? 'move' : topic }, id);
      setOpen(false);
      setText('');
    } catch { setError(true); }
  }}>
    <label>What do you remember about {label(date)}?
      <input autoFocus maxLength={140} value={text} onChange={e => setText(e.target.value)} placeholder="Describe it in your own words" />
    </label>
    <div className="lv-row">{[...choices, 'No significant change', 'Other'].map(choice =>
      <button type="button" key={choice} onClick={() => setText(choice === 'Other' ? '' : choice)}>{choice}</button>)}</div>
    {error && <p role="alert">Unable to save on this device. Check your browser storage.</p>}
    <div className="lv-row">
      <button type="submit" className="lv-primary" disabled={!text.trim()}>Confirm memory</button>
      <button type="button" onClick={() => { setOpen(false); setText(''); }}>Skip</button>
    </div>
  </form>;
}

export function DayDetails({ day }: { day: LifeDay }) {
  return <>
    <h3>{day.tithi} · {day.yoga}</h3>
    <p>Tithi and yoga at sunrise · {day.tzId}</p>
    {['Daylight horas', 'Night horas · to next sunrise'].map((part, i) =>
      <details key={part} open={i === 0}>
        <summary>{part}</summary>
        <div className="lv-hours">{day.horas.slice(i * 12, (i + 1) * 12).map((h, j) =>
          <div key={j}><strong>{title(h.lord)}</strong> {h.start} – {h.end}</div>)}</div>
      </details>)}
  </>;
}

const activity = {
  reinforced: 'Several timing methods highlight this theme.',
  active: 'The running periods connect to this theme.',
  indirect: 'The current periods show little direct connection.',
  unavailable: 'There is too little evidence to assess this date.',
};

export function Evidence({ day }: { day: LifeDay }) {
  if (day.limited) return <p>{day.reflection}</p>;
  return <>
    <h3>{day.label}</h3>
    <p>Astrological interpretation · Outcomes remain uncertain.</p>
    <p>{activity[day.activity ?? 'unavailable']} {day.balance && 'The evidence is ' + day.balance + '.'}</p>
    {day.periods && <p>{day.periods.aligned} of {day.periods.evaluated} period methods align · {day.periods.missing} unavailable</p>}
    <p>{day.limitation}</p>
    <details>
      <summary>Why this reading?</summary>
      <p>House {day.house}{day.houseLord && ' · ' + title(day.houseLord)}{day.placedHouse && ' in house ' + day.placedHouse} · {day.division}</p>
      {!!day.houses?.length && <p>Linked houses · {day.houses.join(', ')}</p>}
      {day.yogini && <p>Yogini · {day.yogini}</p>}
      {day.chara && <p>Chara · {day.chara}</p>}
      {day.jupiter && <p>Jupiter · {day.jupiter} / Saturn · {day.saturn}</p>}
      {day.transit && <p>{day.transit}</p>}
      {day.cancellation && <p>{day.cancellation}</p>}
    </details>
    <p><em>{day.reflection}</em></p>
  </>;
}

const levels: Zoom[] = ['Life', 'Chapter', 'Year', 'Month', 'Day'];
const periodLabels = ['Mahadasha', 'Antardasha', 'Pratyantardasha'];

export default function LifeTab({ profileId, milestoneId, natal, dashas, onEdit }: Props) {
  const { openAskDrawer, openKundliModule, setActiveTab } = useReading();
  const { tzId, birthLocal, timeCertainty } = natal.time;
  const tree = timeCertainty === 'unknown' || !natal.lagna || !dashas?.periods.length ? null : dashas;
  const birth = birthLocal.slice(0, 10);
  const today = localToday(tzId);
  const last = dashas?.periods.at(-1)?.endDateIso;
  const end = last ? shift(last, 0, -1) : shift(birth, 120 * 12);
  const [date, setDate] = useState(() => clamp(today, birth, end));
  const [zoom, setZoom] = useState<Zoom>(tree ? 'Life' : 'Month');
  const [topic, setTopic] = useState<Topic>('career');
  const [pin, setPin] = useState('');
  const [events, setEvents] = useState<LifeEventItem[]>(() => loadLifeEvents(milestoneId));
  useEffect(() => subscribeLifeEvents(setEvents, milestoneId), [milestoneId]);
  const [unassigned, setUnassigned] = useState(unassignedEvents);
  const { day, error, reload } = useLifeDay(profileId, natal, date, topic);
  const transitions = useMemo(() => changes(tree, birth), [tree, birth]);
  const active = vimshottariAt(tree, date);
  const [maha] = active;
  const next = transitions.find(p => p.startDateIso > date && p.level <= 2);
  const year = date.slice(0, 4);
  const month = date.slice(0, 7);
  const monthStart = month + '-01';
  const monthSize = Number(shift(monthStart, 1, -1).slice(-2));
  const monthOffset = (new Date(monthStart).getUTCDay() + 6) % 7;
  const common = pin ? vimshottariAt(tree, pin).filter((p, i) => active[i]?.lord === p.lord) : [];
  const selected = events.filter(e => e.date === date);
  const visibleChanges = transitions.filter(p => p.startDateIso.startsWith(zoom === 'Year' ? year : month));
  function go(value: string, level = zoom) {
    setDate(clamp(value, birth, end));
    setZoom(level);
  }
  function move(n: number) {
    if (zoom === 'Chapter' && maha) return n < 0 ? shift(maha.startDateIso, 0, -1) : maha.endDateIso;
    return zoom === 'Day' ? shift(date, 0, n) : shift(date, n * (zoom === 'Month' ? 1 : 12));
  }
  const unitLength = zoom === 'Year' ? 4 : zoom === 'Month' ? 7 : 10;
  const atLimit = (n: number) => {
    const target = move(n).slice(0, unitLength);
    return target < birth.slice(0, unitLength) || target > end.slice(0, unitLength);
  };
  const heading = zoom === 'Life' ? 'Your chapters' : zoom === 'Chapter' ? title(maha.lord) + ' chapter'
    : zoom === 'Year' ? year : label(date, zoom === 'Day');
  const bands = zoom === 'Life' ? tree?.periods : maha?.subPeriods;
  const question = 'Explain ' + topics[topic].toLowerCase() + ' on ' + date + (pin && pin !== date ? ' compared with ' + pin : '') +
    '. Use my chart and the periods on each date. Explain conflicting signals and uncertainty. Do not assume what happened.';
  return <div className="life-view">
    <header className="lv-row lv-spread">
      <div><span className="lv-kicker">Life · {tzId}</span><h1 className="serif-title">Your timeline</h1></div>
      <div className="lv-row">
        <input type="date" aria-label="Explore date" min={birth} max={end} value={date}
          onChange={e => { if (e.target.validity.valid && e.target.value) go(e.target.value); }} />
        <button onClick={() => go(today)}>Today</button>
        {shift(today, -12) >= birth && <button onClick={() => go(shift(today, -12), 'Year')}>A year ago</button>}
        {shift(today, 12) <= end && <button onClick={() => go(shift(today, 12), 'Year')}>In a year</button>}
        {tree && <button onClick={() => openKundliModule('dashas', true)}>Dasha tools ↗</button>}
      </div>
    </header>
    {!tree && <div className="lv-warning">Personal timing is unavailable without a reliable birth time and period sequence. Explore the local calendar or record memories. <button onClick={onEdit}>Edit birth details</button></div>}
    {timeCertainty === 'approx' && <div className="lv-warning">Your birth time is approximate. Period boundaries and house positions may shift.</div>}
    <div className="lv-row" aria-label="Life area">{(Object.keys(topics) as Topic[]).map(t =>
      <button key={t} aria-pressed={t === topic} onClick={() => setTopic(t)}>{topics[t]}</button>)}</div>
    <div className="lv-columns">
      <section className="lv-panel">
        <nav className="lv-levels" aria-label="Timeline scale">
          {(tree ? levels : levels.slice(2)).map(z =>
            <button key={z} aria-pressed={zoom === z} onClick={() => setZoom(z)}>{z}</button>)}
        </nav>
        <div className="lv-row lv-spread">
          <h2 className="serif-title">{heading}</h2>
          {zoom !== 'Life' && <div className="lv-row">
            {[-1, 1].map(n => <button key={n} aria-label={(n < 0 ? 'Previous ' : 'Next ') + zoom}
              disabled={atLimit(n)}
              onClick={() => go(move(n))}>{n < 0 ? '←' : '→'}</button>)}
          </div>}
        </div>
        {(zoom === 'Life' || zoom === 'Chapter') && <>
          <p>{zoom === 'Life' ? 'Choose a major period to see its smaller chapters.' : 'Choose a subperiod to open its year.'} Dates show the first and last days.</p>
          {bands?.filter(p => p.endDateIso > birth).map(p => {
            const from = clamp(p.startDateIso, birth, end);
            const to = shift(p.endDateIso, 0, -1);
            const current = from <= date && date <= to;
            const count = events.filter(e => e.date >= from && e.date <= to).length;
            return <button className="lv-band" key={from} aria-pressed={current}
              onClick={() => go(current ? date : from, zoom === 'Life' ? 'Chapter' : 'Year')}>
              <span><strong>{title(p.lord)}</strong>{from <= today && today <= to ? ' · Now' : ''}{!!count && ' · ◆ ' + count}
                <i style={{ width: Math.min(100, p.durationDays / (zoom === 'Life' ? 73 : 12)) + '%' }} /></span>
              <span>{label(from)} – {label(to)} ›</span>
            </button>;
          })}
          <p>Vimshottari · {tree?.yearDays} days per year. Different calendar conventions can shift dates. The sequence ends at the calculation limit and says nothing about lifespan.</p>
        </>}
        {zoom === 'Year' && <div className="lv-year">
          {Array.from({ length: 12 }, (_, i) => {
            const m = year + '-' + pad(i + 1);
            const count = visibleChanges.filter(p => p.startDateIso.startsWith(m)).length;
            return <button key={m} aria-pressed={m === month} disabled={m < birth.slice(0, 7) || m > end.slice(0, 7)}
              onClick={() => go(m === month ? date : m + '-01', 'Month')}>
              <strong>{label(m + '-01', false).split(' ')[0]} {events.some(e => e.date.startsWith(m)) && '◆'}</strong>
              {tree && <small>{count ? count + (count === 1 ? ' change' : ' changes') : 'Continuing'}</small>}
            </button>;
          })}
        </div>}
        {zoom === 'Month' && <div className="lv-month">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <small key={i}>{d}</small>)}
          {Array.from({ length: monthSize }, (_, i) => {
            const value = month + '-' + pad(i + 1);
            return <button key={value} style={i ? undefined : { gridColumnStart: monthOffset + 1 }}
              aria-pressed={date === value} disabled={value < birth || value > end} onClick={() => go(value, 'Day')}>
              {i + 1}<small>{visibleChanges.some(p => p.startDateIso === value) && '●'}{events.some(e => e.date === value) && '◆'}</small>
            </button>;
          })}
        </div>}
        {(zoom === 'Year' || zoom === 'Month') && <>
          <p>{tree && '● Period change · '}◆ Your memory</p>
          {visibleChanges.map(p => <button key={p.startDateIso} className="lv-band" onClick={() => go(p.startDateIso, 'Day')}>
            <strong>{label(p.startDateIso)}</strong>{title(p.lord)} · {periodLabels[p.level - 1]} ›
          </button>)}
        </>}
        {zoom === 'Day' && (day ? <DayDetails day={day}/> : <p>{error ? 'Day details unavailable.' : 'Loading the local calendar…'}</p>)}
      </section>
      <aside>
        <section className="lv-panel lv-selected">
          <span className="lv-kicker">Selected day · {label(date)}</span>
          {tree && <h2 className="serif-title">{chain(tree, date)}</h2>}
          {day && !tree && <h3>{day.tithi} · {day.yoga}</h3>}
          {next && <button onClick={() => go(next.startDateIso, 'Year')}>Next {periodLabels[next.level - 1]} · {label(next.startDateIso)} →</button>}
          {error ? <p>Day details unavailable. <button onClick={reload}>Retry</button></p>
            : day ? <Evidence day={day}/> : <p role="status">Checking {topics[topic].toLowerCase()}…</p>}
          {pin && <div className="lv-pin">
            <strong>Pinned · {label(pin)}</strong><p>{chain(tree, pin)} {events.filter(e => e.date === pin).map(e => e.title).join(' · ')}</p>
            {pin !== date && tree && <p>{common.length
              ? 'Same lord · ' + common.map(p => periodLabels[p.level - 1] + ' (' + title(p.lord) + ')').join(', ')
              : 'All period lords differ.'}</p>}
            {pin !== date && <button onClick={() => { go(pin); setPin(date); }}>Swap dates</button>}
          </div>}
          <div className="lv-row">
            <button onClick={() => setPin(pin ? '' : date)}>{pin ? 'Unpin' : 'Pin to compare'}</button>
            {tree && !day?.limited && <button onClick={() => openAskDrawer(question)}>Ask AI about {pin && pin !== date ? 'both dates' : 'this date'} ↗</button>}
          </div>
        </section>
        <section className="lv-panel">
          <div className="lv-row lv-spread"><h3>Your memories</h3>{tree && <button onClick={() => setActiveTab('journal')}>Journal ↗</button>}</div>
          {!events.length && <p>Your timeline works with birth details alone. Pick a past date to add a memory if you’d like.</p>}
          {selected.map(e => <p key={e.id}>◆ {e.title} {!tree && <button onClick={() => {
            if (window.confirm('Remove this memory?')) removeLifeEvent(e.id, milestoneId);
          }}>Remove</button>}</p>)}
          {date <= today && <Memory key={date + topic} id={milestoneId} date={date} topic={topic}/>}
          <p>{profileId ? 'Confirmed entries sync with your account.' : 'Guest memories stay on this device.'}</p>
          {!!events.length && <details><summary>All memories ({events.length})</summary>
            {events.map(e => <button key={e.id} className="lv-band" onClick={() => go(e.date, 'Day')}>{label(e.date)} · {e.title} ›</button>)}
          </details>}
          {!!unassigned.length && <details><summary>Assign earlier entries from this browser</summary>
            {unassigned.map(e => <button className="lv-band" key={e.id} onClick={() => {
              assignEvent(e.id, milestoneId); setUnassigned(unassignedEvents());
            }}>Move {e.date} · {e.title} to this chart</button>)}
          </details>}
        </section>
      </aside>
    </div>
  </div>;
}
