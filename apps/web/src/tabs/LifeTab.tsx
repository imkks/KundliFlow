import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, ZoomIn } from 'lucide-react';
import type { NatalChart, VimshottariDashaTree } from '@astro/engine';
import examples from '../../../../packages/content/life/life-example.json';
import { API_BASE_URL } from '../config.ts';
import { authHeaders } from '../services/apiClient.ts';
import { bounds, clamp, quarterIndex, scales, starGroup, starPath, type Bounds, type Group, type Reading, type Scale } from '../utils/lifeTimeline.ts';
import './life.css';

interface Chart { profileId: string | null; natal: NatalChart }
interface Props extends Chart { dashas: VimshottariDashaTree | null; onEdit: () => void }

const topics = { all: 'Overview', career: 'Career', relationships: 'Relationships', wealth: 'Money' };
type Topic = keyof typeof topics;

function useReadings(chart: Chart | undefined, scale: Scale, year: number, topic: Topic) {
  const [retry, setRetry] = useState(0);
  const id = chart?.profileId;
  const natal = chart?.natal;
  const cache = useMemo(() => new Map<string, Group>(), [id, natal]);
  const key = scale + '-' + year + '-' + topic;
  const [result, setResult] = useState<{ cache: typeof cache; key: string; data?: Group }>();
  useEffect(() => {
    if (!natal || cache.has(key)) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      const { time, ayanamsa, place } = natal;
      const endpoint = id ? '/api/profiles/' + encodeURIComponent(id) + '/life' : '/api/public/life';
      try {
        const params = new URLSearchParams({ scale, year: String(year) });
        if (topic !== 'all') params.set('topic', topic);
        const res = await fetch(API_BASE_URL + endpoint + '?' + params, {
          signal: abort.signal,
          ...(id ? { headers: authHeaders() } : {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              birthDate: time.birthLocal.slice(0, 10), birthTime: time.birthLocal.slice(11, 19),
              lat: place.lat, lon: place.lon, tzId: time.tzId, timeCertainty: time.timeCertainty, ayanamsa: ayanamsa.id,
            }),
          }),
        });
        if (!res.ok) throw new Error();
        const data: Group = await res.json();
        if (data.scale !== scale || !Array.isArray(data.stars)) throw new Error();
        if (abort.signal.aborted) return;
        cache.set(key, data);
        setResult({ key, cache, data });
      } catch {
        if (!abort.signal.aborted) setResult({ key, cache });
      }
    }, 180);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [id, natal, scale, year, topic, cache, key, retry]);
  const failed = result?.cache === cache && result.key === key && !result.data;
  return { group: cache.get(key), failed, reload: () => { cache.delete(key); setResult(undefined); setRetry(n => n + 1); } };
}

function example(scale: Scale, year: number, key: number): Reading {
  const prefix = scale === 'decades' ? 'd' : scale === 'years' ? 'y' : year === 2027 ? '2027q' : 'q';
  return { area: 'Career', ...examples[(prefix + key) as keyof typeof examples] };
}

const demoBounds = { first: 2000 * 4, last: 2049 * 4 + 3 };
const sampleFocus = 2027 * 4 + 1;
const captions = ['Follow a thread across the decades', 'One star for each year', 'How the year unfolds'];

function StarView({ range, start, chart, edit }: { range: Bounds; start: number; chart?: Chart; edit?: () => void }) {
  const [level, setLevel] = useState(0);
  const [focus, setFocus] = useState(() => clamp(start, range));
  const [width, setWidth] = useState(360);
  const scene = useRef<HTMLDivElement>(null);
  const path = useRef<HTMLDivElement>(null);
  const previousLevel = useRef(level);
  const focusStar = () => requestAnimationFrame(() => path.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true }));
  const scale = scales[level]!;
  const { points, heading, stars, index, selected, requestYear } = starGroup(scale, focus, range, width);
  const [topic, setTopic] = useState<Topic>('all');
  const { group, failed, reload } = useReadings(chart, scale, requestYear, topic);
  const reading = chart ? group?.stars.find(s => s.key === selected.key) : example(scale, requestYear, selected.key);
  const limited = Boolean(edit || group?.limited);
  const zoom = (by: number) => setLevel(l => Math.min(2, Math.max(0, l + by)));
  const move = (by: number) => { const s = stars[index + by]; if (s) setFocus(s.target); };
  const wheelAfter = useRef(0);
  const clickAfter = useRef(0);
  const isSample = !chart;
  const active = points.find(p => p.key === selected.key)!;
  const touch = useRef<{ x: number; y: number; spread: number; used: boolean }>();
  const spread = (t: React.TouchList) => t.length === 2
    ? Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) : 0;

  useEffect(() => {
    const el = scene.current!;
    const sizing = new ResizeObserver(([entry]) => { if (entry.contentRect.width > 0) setWidth(entry.contentRect.width); });
    sizing.observe(el);
    return () => sizing.disconnect();
  }, []);
  useEffect(() => {
    const el = scene.current!;
    let sum = 0, last = 0;
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const now = performance.now();
      if (now < wheelAfter.current) { e.preventDefault(); return; }
      if ((level === 0 && e.deltaY > 0) || (level === 2 && e.deltaY < 0)) return;
      e.preventDefault();
      if (now - last > 200) sum = 0;
      last = now;
      sum += e.deltaY * (e.ctrlKey ? 4 : 1);
      if (Math.abs(sum) > 34) {
        zoom(sum < 0 ? 1 : -1);
        if (path.current?.contains(document.activeElement)) focusStar();
        wheelAfter.current = now + 500;
        sum = 0;
      }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [level]);
  useEffect(() => {
    const before = previousLevel.current;
    previousLevel.current = level;
    if (before === level || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    path.current?.animate([
      { opacity: 0, transform: 'scale(' + (level > before ? .3 : 1.45) + ')' },
      { opacity: 1, transform: 'scale(1)' },
    ], { duration: 420, easing: 'cubic-bezier(.22,.78,.32,1)' });
  }, [level]);

  return <section className="life-stars" aria-label="Life in stars" onKeyDown={e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      move(e.key === 'ArrowLeft' ? -1 : 1);
      focusStar();
    } else if (e.key === '+' || e.key === '=' || e.key === '-') {
      e.preventDefault();
      zoom(e.key === '-' ? -1 : 1);
      focusStar();
    }
  }}>
    <div className="ls-sky">
      <div className="ls-scales" role="group" aria-label="Zoom level">
        {scales.map((s, i) => <button type="button" key={s} aria-pressed={i === level} onClick={() => setLevel(i)}>{s}</button>)}
      </div>
      <div ref={scene} className="ls-scene"
        onTouchStart={e => {
          const t = e.touches;
          touch.current = { x: t[0].clientX, y: t[0].clientY, spread: spread(t), used: false };
        }}
        onTouchMove={e => {
          const g = touch.current;
          if (!g || g.used || !g.spread || e.touches.length !== 2) return;
          const delta = spread(e.touches) - g.spread;
          if (Math.abs(delta) > 34) { g.used = true; clickAfter.current = performance.now() + 500; zoom(Math.sign(delta)); }
        }}
        onTouchEnd={e => {
          const g = touch.current;
          if (!g || g.used || g.spread) return;
          const dx = e.changedTouches[0].clientX - g.x;
          if (Math.abs(dx) > Math.max(38, Math.abs(e.changedTouches[0].clientY - g.y))) {
            move(-Math.sign(dx)); clickAfter.current = performance.now() + 400;
          }
        }}>
        <h1>{heading}</h1>
        <p>{isSample ? 'Fictional example' : captions[level]}</p>
        <div className="ls-path" ref={path} style={{ transformOrigin: active.x + '% ' + active.y + '%' }}>
          <svg className="ls-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path vectorEffect="non-scaling-stroke" d={starPath(points)} />
          </svg>
          {points.map(p => {
            const lit = p.key === selected.key;
            const current = !isSample && p.base <= start && start < p.end;
            return <button type="button" key={scale + p.key} className="ls-star" aria-pressed={lit}
              aria-label={p.period + (current ? ', now' : '')}
              style={{ left: p.x + '%', top: p.y + '%' }}
              onClick={e => {
                if (e.detail && performance.now() < clickAfter.current) return;
                if (lit) zoom(1); else setFocus(p.target);
                focusStar();
              }}>
              {(lit || current) && <b>{current ? 'Now' : level === 0 ? 'Decade' : level === 1 ? 'Year' : 'Q' + p.key}</b>}
              <svg viewBox="0 0 60 60" aria-hidden="true">
                <path d="M30 0Q32 28 60 30Q32 32 30 60Q28 32 0 30Q28 28 30 0Z" />
                <path d="M14 14L30 27L46 14L33 30L46 46L30 33L14 46L27 30Z" />
              </svg>
              <span>{p.label}</span>
            </button>;
          })}
        </div>
        <div className="ls-hint">
          {level < 2 && <ZoomIn size={15} />}
          {level === 2 ? 'Choose a quarter to read its theme' : width < 700 ? 'Swipe to explore · Tap the gold star to zoom' : 'Select a star · Click the gold star to zoom in'}
        </div>
      </div>
    </div>
    {chart && <div className="ls-topics" role="group" aria-label="Focus your reading">
      {(Object.keys(topics) as Topic[]).map(id => <button key={id} type="button"
        aria-pressed={topic === id} onClick={() => setTopic(id)}>{topics[id]}</button>)}
    </div>}
    <div className="ls-reading">
      <div className="ls-copy" aria-live="polite">
        <div className="ls-label">{selected.period}{reading && '  ·  ' + reading.area}</div>
        {reading ? <><h2>{reading.title}</h2><p>{reading.text}</p></>
          : failed || group ? <p>Reading unavailable. <button type="button" onClick={reload}>Try again</button></p>
          : <p role="status">Reading this period…</p>}
        {topic !== 'all' && <details className="ls-method">
          <summary>Why this period?</summary>
          {scale === 'decades' ? 'Subperiods' : 'Shorter subperiods'} are compared within this {scale.slice(0, -1)}.
          Dates appear when a period’s ruling planet occupies or rules a house linked to your topic. The longest matching period is shown. The timing of real events may differ.
        </details>}
      </div>
      <div className="ls-actions">
        {level < 2 && <button type="button" className="ls-primary" onClick={() => zoom(1)}>
          {level === 0 ? 'Explore years' : 'Explore quarters'} <ArrowRight size={16} />
        </button>}
        {level > 0 && <button type="button" onClick={() => zoom(-1)}><ArrowLeft size={14} />{level === 1 ? 'All decades' : 'Back to years'}</button>}
      </div>
    </div>
    <div className="ls-footer">
      <span>{limited ? 'Personal readings need a known birth time.' : isSample ? 'Sample readings' :
        chart?.natal.time.timeCertainty === 'approx' ? 'Approximate birth time · Themes may shift' : 'Astrological themes · Outcomes can vary'}
        {edit && <button type="button" onClick={edit}>Edit birth details</button>}
      </span>
      <div>
        <button type="button" onClick={() => { setFocus(clamp(start, range)); setLevel(0); }}>{isSample || start !== clamp(start, range) ? 'Start over' : 'Now'}</button>
        <button type="button" aria-label="Previous period" disabled={index === 0} onClick={() => move(-1)}><ChevronLeft size={17} /></button>
        <button type="button" aria-label="Next period" disabled={index === stars.length - 1} onClick={() => move(1)}><ChevronRight size={17} /></button>
      </div>
    </div>
  </section>;
}

export function LifePreview({ edit }: { edit?: () => void }) {
  return <StarView range={demoBounds} start={sampleFocus} edit={edit} />;
}

export default function LifeTab({ profileId, natal, dashas, onEdit }: Props) {
  const end = dashas?.periods.at(-1)?.endDateIso;
  if (!natal.lagna || natal.time.timeCertainty === 'unknown' || !end) return <LifePreview edit={onEdit} />;
  const range = bounds(natal.time.birthLocal, end);
  const now = new Intl.DateTimeFormat('sv-SE', { timeZone: natal.time.tzId }).format(new Date());
  return <StarView chart={{ profileId, natal }} range={range} start={quarterIndex(now)} />;
}
