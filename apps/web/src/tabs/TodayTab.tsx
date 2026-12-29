import React, { useState, useMemo } from 'react';
import {
  MapPin,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  ArrowRight,
  ArrowUpRight,
  Moon,
  Sun,
  Scale,
  Sparkles,
  BatteryLow,
  Table2,
} from 'lucide-react';
import { cityClock } from '../utils/daily.ts';
import type { Activity, DayView, HourScore } from '@astro/engine';
import { useReading } from '../context/ReadingContext.tsx';
import { API_BASE_URL } from '../config.ts';
import { GooglePlaceAutocomplete } from '../components/GooglePlaceAutocomplete.tsx';
import { AskStarIcon, getPlanetGlyph } from '../components/StudioIcons.tsx';

export interface TodayLocation {
  name: string;
  lat: number;
  lon: number;
  tzId: string;
}

interface TodayTabProps {
  cityName: string;
  onCityChange?: (city: string) => void;
  onLocationChange?: (loc: TodayLocation) => void;
  dayView: DayView | null;
  currentScore: HourScore | null;
  activeCityName: string;
  backendProfileId?: string | null;
  onQuickCheckinSaved?: (entries: any[]) => void;
}

const HORA_GUIDANCE: Record<string, string> = {
  sun: 'Leadership, authority, visibility & bold decisions',
  moon: 'Empathy, creative flow, care & emotional check-ins',
  mars: 'Decisive execution, workouts, courage & clearing blockers',
  mercury: 'Writing, coding, negotiations, learning & calls',
  jupiter: 'Strategy, mentorship, long-term planning & growth',
  venus: 'Design, diplomacy, aesthetics, relationships & finances',
  saturn: 'Deep focus, systems, discipline & clearing backlogs',
};

const MOOD_STATES = [
  { value: 1, label: 'Depleted', Icon: BatteryLow },
  { value: 2, label: 'Low', Icon: Moon },
  { value: 3, label: 'Steady', Icon: Scale },
  { value: 4, label: 'Good', Icon: Sun },
  { value: 5, label: 'Radiant', Icon: Sparkles },
] as const;

function computeDashaProgress(startIso?: string, endIso?: string): { pct: number; remainingLabel: string } | null {
  if (!startIso || !endIso) return null;
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  const now = Date.now();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  const pct = Math.max(0, Math.min(100, Math.round(((now - start) / (end - start)) * 100)));
  const remDays = Math.max(0, Math.ceil((end - now) / 86400000));
  const remainingLabel =
    remDays >= 365
      ? `${(remDays / 365.25).toFixed(1)} yrs left`
      : remDays >= 45
      ? `${Math.round(remDays / 30.4)} mos left`
      : `${remDays}d left`;
  return { pct, remainingLabel };
}

const tasks = {
  focus: { label: 'Focus', step: 'Silence notifications and finish one piece of work you can hand over.' },
  conversation: { label: 'Talk', step: 'Choose one decision to discuss and agree on the next step together.' },
  planning: { label: 'Plan', step: 'Write down your two priorities and reserve time for each.' },
};
const hourLabel = (hour: number) => String(hour).padStart(2, '0') + ':00';

export const TodayTab: React.FC<TodayTabProps> = ({
  cityName,
  onCityChange,
  onLocationChange,
  dayView,
  currentScore,
  activeCityName,
  backendProfileId,
  onQuickCheckinSaved,
}) => {
  const {
    reading,
    isGuided,
    isQuant,
    openAskDrawer,
    openKundliModule,
    openQuantMatrix,
  } = useReading();

  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [showScoreFactors, setShowScoreFactors] = useState(false);
  const [selectedHourIdx, setSelectedHourIdx] = useState<number>();
  const [activity, setActivity] = useState<Activity>('focus');
  const now = new Date();
  const clock = cityClock(dayView?.tzId ?? Intl.DateTimeFormat().resolvedOptions().timeZone, now);
  const [quickMood, setQuickMood] = useState<number>(4);
  const [quickNote, setQuickNote] = useState('');
  const [checkinStatus, setCheckinStatus] = useState<'idle' | 'saving' | 'saved' | 'local_only'>('idle');

  const todayMoon = reading?.panchang?.todayMoon;
  const transitPlanets = reading?.transits?.planets ?? [];
  const keyShifts = useMemo(() => {
    const priority = ['moon', 'jupiter', 'saturn', 'rahu', 'venus'];
    const picked = transitPlanets.filter((tp: any) => priority.includes(String(tp.planet).toLowerCase()));
    return (picked.length > 0 ? picked : transitPlanets).slice(0, isQuant ? 4 : 2);
  }, [transitPlanets, isQuant]);

  const activeHora = [...(dayView?.preSunriseHoras ?? []), ...(dayView?.horas ?? [])].find(hr =>
    Date.parse(hr.startIso) <= now.getTime() && now.getTime() < Date.parse(hr.endIso));
  const activeHoraRuler = activeHora?.lord ?? currentScore?.horaRuler ?? '';
  const activeHoraWindow = activeHora ? activeHora.startFormatted + ' – ' + activeHora.endFormatted : 'Unavailable';

  const handleSaveQuickCheckin = () => {
    const nowIso = new Date().toISOString();
    const band = currentScore?.band ?? 'steady';
    const moodMeta = MOOD_STATES.find((m) => m.value === quickMood);
    const newEntry = {
      id: `checkin-${Date.now()}`,
      atUtc: nowIso,
      mood: quickMood,
      energy: quickMood,
      kind: 'checkin' as const,
      body: quickNote.trim() || `Daily self-attunement · ${moodMeta?.label ?? 'Steady'}`,
      tags: ['daily-checkin'],
      snapshot: {
        id: `snap-${Date.now()}`,
        atUtc: nowIso,
        score: currentScore?.score ?? 0,
        band,
        horaRuler: activeHoraRuler,
        moonSign: todayMoon?.sign ?? 'unknown',
        moonNakshatra: todayMoon?.nakshatra ?? 'unknown',
        dasha: reading?.dashas?.[0]?.lord ?? 'unknown',
        factors: (currentScore?.factors ?? []).map((f: any) => ({
          description: f.description ?? f.summary ?? '',
          points: f.points ?? f.value ?? 0,
        })),
        chandraBalaHouse: todayMoon?.houseFromMoon,
      },
    };

    try {
      const raw = localStorage.getItem('astro_journal_entries_v1');
      const existing = raw ? JSON.parse(raw) : [];
      const updated = [newEntry, ...(Array.isArray(existing) ? existing : [])];
      localStorage.setItem('astro_journal_entries_v1', JSON.stringify(updated));
      onQuickCheckinSaved?.(updated);
    } catch {
      // ignore
    }

    setQuickNote('');
    if (backendProfileId) {
      setCheckinStatus('saving');
      fetch(`${API_BASE_URL}/api/journal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newEntry.id,
          profileId: backendProfileId,
          entryDate: clock.date,
          note: newEntry.body,
          energy: quickMood,
          focus: quickMood,
          mood: quickMood,
          skySnapshot: newEntry.snapshot,
        }),
      })
        .then((res) => setCheckinStatus(res.ok ? 'saved' : 'local_only'))
        .catch(() => setCheckinStatus('local_only'))
        .finally(() => setTimeout(() => setCheckinStatus('idle'), 3500));
    } else {
      setCheckinStatus('local_only');
      setTimeout(() => setCheckinStatus('idle'), 3500);
    }
  };

  if (!dayView) {
    return (
      <div className="bento-panel" style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
        <div className="editorial-title" style={{ fontSize: 20, color: 'var(--text-main)', marginBottom: 6 }}>
          Aligning today&apos;s planetary rhythms…
        </div>
        <div className="mono-num" style={{ fontSize: 11.5 }}>Computing sunrise, Horas, Panchang &amp; Gochar</div>
      </div>
    );
  }

  const rawScore = currentScore?.score ?? 0;
  const ringTone = currentScore?.band === 'flowing' ? 'var(--teal)' : currentScore?.band === 'go_gently' ? 'var(--amber)' : 'var(--gold)';
  const ringCircumference = 2 * Math.PI * 34;
  const ringDashOffset = ringCircumference * (1 - (rawScore + 7) / 14);
  const dayNameStr = dayView.panchang.wara.name.toUpperCase();
  const tithiName = dayView.panchang.tithi.name;
  const nakshatraName = dayView.sunriseNakshatra?.replaceAll('_', ' ') ?? '—';
  const slots = dayView.activitySlots?.[activity] ?? [];
  const slot = clock.date === dayView.date ? slots.find(s => s.hour >= clock.hour) : undefined;
  const headline = dayView.dayBand === 'flowing' ? 'Give one priority your full attention today.'
    : dayView.dayBand === 'go_gently' ? 'Allow extra time to review your plans today.'
    : 'Keep today manageable with one clear goal.';
  const slotLabel = slot ? (slot.hour === clock.hour ? 'Now' : hourLabel(slot.hour)) + ' – ' + hourLabel(slot.hour + 1)
    : dayView.date !== clock.date ? 'Waiting for today’s calculation' : slots.length ? 'Today’s suggested hours have passed' : 'No clear window today';

  const hourly = dayView.hourlyScores;
  const svgW = 420;
  const svgH = 92;
  const points = hourly.map((h: any, idx: number) => {
    const sc = Number(h?.score ?? 0);
    const x = hourly.length > 1 ? (idx / (hourly.length - 1)) * (svgW - 20) + 10 : svgW / 2;
    const norm = Math.max(0.08, Math.min(0.92, (sc + 6) / 12));
    const y = svgH - 16 - norm * (svgH - 30);
    return { x, y, sc, hour: idx, label: h?.bandLabel ?? '' };
  });

  const splinePath = (() => {
    if (points.length < 2) return '';
    let d = `M ${points[0]!.x} ${points[0]!.y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i]!;
      const p1 = points[i + 1]!;
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  })();

  const areaPath = points.length >= 2
    ? `${splinePath} L ${points[points.length - 1]!.x} ${svgH - 10} L ${points[0]!.x} ${svgH - 10} Z`
    : '';

  const activePoint =
    points.find((p) => p.hour === selectedHourIdx) ??
    points.find((p) => p.hour === clock.hour) ??
    points[Math.floor(points.length / 2)];

  const selectedRuler = hourly[activePoint?.hour ?? clock.hour]?.horaRuler ?? '';
  const rahuKalam = (dayView as any).inauspicious?.rahuKalam;
  const yamaganda = (dayView as any).inauspicious?.yamaganda;
  const gulika = (dayView as any).inauspicious?.gulika;

  const activeMaha = reading?.dashas?.[0];
  const activeAntar = reading?.dashas?.[1];
  const dashaProg = computeDashaProgress(activeAntar?.startUtc ?? activeMaha?.startUtc, activeAntar?.endUtc ?? activeMaha?.endUtc);
  const factorsExpanded = isQuant || showScoreFactors;

  return (
    <div className="today-bento">
      {/* LEFT 64% STAGE */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <span className="eyebrow">Today · {dayView.dayBandLabel}</span>
            <div style={{ color: 'var(--text-secondary)', marginTop: 4, fontSize: 13 }}>
              {new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(dayView.date))}
              {' · '}{dayView.tzId}
            </div>
          </div>
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setShowLocationPicker((v) => !v)}
              className="btn btn-outline"
              style={{ height: 54, padding: '0 13px', borderRadius: 12, background: 'var(--surface-panel)' }}
              title="Change city for today's sunrise, Panchang & Hora timings"
            >
              <MapPin size={13} style={{ color: 'var(--gold)' }} />
              <span style={{ fontSize: 12, maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {activeCityName || cityName}
              </span>
            </button>
            {showLocationPicker && (
              <>
                <div onClick={() => setShowLocationPicker(false)} style={{ position: 'fixed', inset: 0, zIndex: 130 }} />
                <div className="studio-popover" style={{ right: 0, width: 310, padding: 12 }}>
                  <div className="eyebrow" style={{ marginBottom: 8 }}>Transit &amp; Sunrise City</div>
                  <GooglePlaceAutocomplete
                    value={cityName}
                    onPlaceSelect={(place) => {
                      onLocationChange?.({
                        name: place.cityName,
                        lat: place.lat,
                        lon: place.lon,
                        tzId: place.tzId,
                      });
                      onCityChange?.(place.cityName);
                      setShowLocationPicker(false);
                    }}
                    onTextChange={(txt) => onCityChange?.(txt)}
                    placeholder="Search city worldwide…"
                    showCurrentLocationBtn={true}
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {/* HERO EDITORIAL DAILY BRIEFING CARD */}
        <section
          className="bento-panel"
          style={{
            padding: '22px 24px',
            background: 'radial-gradient(ellipse at 50% 0%, rgba(218, 175, 98, 0.06), transparent 58%), var(--surface-panel)',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div className="mono-num" style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 7, letterSpacing: '0.05em' }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--gold)' }} />
              <span>{dayNameStr} · {String(tithiName).toUpperCase()} · {String(nakshatraName).toUpperCase()}</span>
            </div>
            <button
              type="button"
              onClick={() => openQuantMatrix('horas')}
              style={{ fontSize: 12, fontWeight: 500, color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              Full Panchang <ArrowUpRight size={13} />
            </button>
          </div>

          <h1
            className="editorial-title"
            style={{
              fontSize: 'clamp(24px, 2.5vw, 33px)',
              lineHeight: 1.24,
              color: 'var(--text-main)',
              fontWeight: 400,
              maxWidth: 680,
            }}
          >
            {headline}
          </h1>

          <div className="daily-plan">
            <div className="reading-choices" role="group" aria-label="Choose an activity">
              {(Object.keys(tasks) as Activity[]).map(task => <button type="button" key={task}
                aria-pressed={activity === task} onClick={() => setActivity(task)}>{tasks[task].label}</button>)}
            </div>
            <strong aria-live="polite">{slotLabel}</strong>
            <p>{tasks[activity].step}</p>
            <small>{slot
              ? (slot.suggested ? 'A traditional match for this activity' : 'A general opening') +
                ' during a flowing hour. ' + slot.ruler.charAt(0).toUpperCase() + slot.ruler.slice(1) +
                ' rules the start of the hour. All three caution periods are clear.'
              : 'Choose a time that fits your schedule. The chart gives no reason to postpone essential tasks.'}</small>
          </div>

          <div
            className="bento-panel-well daily-rhythm"
            style={{
              padding: '16px 18px',
              display: 'grid',
              gridTemplateColumns: 'minmax(195px, 0.72fr) minmax(0, 1.5fr)',
              gap: 18,
              alignItems: 'center',
            }}
          >
            {/* Left: Circular Quality Index Ring */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, paddingRight: 10, borderRight: '1px solid var(--border-subtle)' }}>
              <svg width="82" height="82" viewBox="0 0 82 82" style={{ flexShrink: 0 }}>
                <circle cx="41" cy="41" r="34" fill="none" stroke="var(--ring-track)" strokeWidth="4.5" />
                <circle
                  cx="41"
                  cy="41"
                  r="34"
                  fill="none"
                  stroke={ringTone}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  transform="rotate(-90 41 41)"
                />
                <text x="41" y="42" textAnchor="middle" fill="var(--text-main)" fontFamily="Newsreader, serif" fontSize="22" fontWeight="500">
                  {rawScore > 0 ? '+' : ''}{rawScore}
                </text>
                <text x="41" y="55" textAnchor="middle" fill="var(--text-muted)" fontFamily="JetBrains Mono, monospace" fontSize="9">
                  −7 to +7
                </text>
              </svg>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                <span className="eyebrow">Hourly score</span>
                <strong style={{ fontSize: 14.5, color: 'var(--text-main)', fontWeight: 600 }}>
                  {(currentScore as any)?.tierLabel ?? currentScore?.bandLabel ?? 'Balanced'}
                </strong>
                <span className="mono-num" style={{ fontSize: 11, color: ringTone, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  ● {hourLabel(clock.hour)}
                </span>
              </div>
            </div>

            {/* Right: Hourly guide Bezier Curve */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                <span className="eyebrow">Hourly guide</span>
                <span className="mono-num" style={{ fontSize: 11, color: 'var(--gold)' }}>
                  <span style={{ color: 'var(--teal)' }}>●</span>{' '}
                  {String(activePoint?.hour ?? clock.hour).padStart(2, '0')}:00 ·{' '}
                  {getPlanetGlyph(selectedRuler)} {selectedRuler.charAt(0).toUpperCase() + selectedRuler.slice(1)} Hora
                </span>
              </div>

              {points.length >= 2 && (
                <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 86, overflow: 'visible' }}>
                  <defs>
                    <linearGradient id="rhythmLine" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="var(--teal)" />
                      <stop offset="65%" stopColor="var(--gold)" />
                      <stop offset="100%" stopColor="var(--amber)" />
                    </linearGradient>
                    <linearGradient id="rhythmFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--teal)" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="var(--teal)" stopOpacity="0" />
                    </linearGradient>
                  </defs>

                  <path d={areaPath} fill="url(#rhythmFill)" />
                  <path d={splinePath} fill="none" stroke="url(#rhythmLine)" strokeWidth="2.2" strokeLinecap="round" />

                  {activePoint && (
                    <>
                      <line
                        x1={activePoint.x}
                        y1={activePoint.y}
                        x2={activePoint.x}
                        y2={svgH - 12}
                        stroke="var(--gold-border)"
                        strokeWidth="1.2"
                        strokeDasharray="3 3"
                      />
                      <circle cx={activePoint.x} cy={activePoint.y} r="5.5" fill="var(--surface-panel)" stroke="var(--gold)" strokeWidth="2" />
                    </>
                  )}

                  {/* Interactive clickable hour dots */}
                  {points.map((pt) => (
                    <circle
                      key={pt.hour}
                      cx={pt.x}
                      cy={pt.y}
                      r="7"
                      fill="transparent"
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedHourIdx(pt.hour)}
                    >
                      <title>{`${String(pt.hour).padStart(2, '0')}:00 · Score ${pt.sc > 0 ? `+${pt.sc}` : pt.sc}`}</title>
                    </circle>
                  ))}

                  {/* Clean Monospace Time Axis */}
                  {[0, Math.floor(points.length * 0.25), Math.floor(points.length * 0.5), Math.floor(points.length * 0.75), points.length - 1].map((idx) => {
                    const pt = points[idx];
                    if (!pt) return null;
                    return (
                      <text
                        key={idx}
                        x={pt.x}
                        y={svgH}
                        textAnchor="middle"
                        fill={pt.hour === activePoint?.hour ? 'var(--gold)' : 'var(--text-muted)'}
                        fontFamily="JetBrains Mono, monospace"
                        fontSize="13"
                      >
                        {String(pt.hour).padStart(2, '0')}:00
                      </text>
                    );
                  })}
                </svg>
              )}
            </div>
          </div>

          {/* Progressive Disclosure: Score Factors & Live 5-Limb Panchang (Explorer / Pro) */}
          {!isGuided && currentScore && (
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                type="button"
                onClick={() => setShowScoreFactors((v) => !v)}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  fontWeight: 500,
                }}
              >
                <span>Astrological score breakdown ({currentScore.factors.length} factors)</span>
                {factorsExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>

              {factorsExpanded && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
                  {currentScore.factors.map((f: any, i: number) => {
                    const pts = f.points ?? f.value ?? 0;
                    return (
                      <div
                        key={i}
                        style={{
                          padding: '7px 10px',
                          borderRadius: 8,
                          background: 'var(--bg-well)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 12,
                        }}
                      >
                        <span style={{ color: 'var(--text-secondary)' }}>{f.description ?? f.summary}</span>
                        <span className="mono-num" style={{ fontWeight: 600, color: pts > 0 ? 'var(--teal)' : pts < 0 ? 'var(--amber)' : 'var(--text-muted)' }}>
                          {pts > 0 ? `+${pts}` : pts}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {isQuant && dayView.panchang && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, paddingTop: 6 }}>
                  {[
                    { k: 'VARA', v: (dayView.panchang.wara as any)?.name ?? '—' },
                    { k: 'TITHI', v: (dayView.panchang.tithi as any)?.name ?? '—' },
                    { k: 'NAKSHATRA', v: nakshatraName },
                    { k: 'YOGA', v: (dayView.panchang.yoga as any)?.name ?? '—' },
                    { k: 'KARANA', v: (dayView.panchang.karana as any)?.name ?? '—' },
                  ].map((item) => (
                    <div key={item.k} style={{ padding: '7px 9px', borderRadius: 8, background: 'var(--surface-elevated)', border: '1px solid var(--border-subtle)' }}>
                      <div className="eyebrow" style={{ fontSize: 9.5 }}>{item.k}</div>
                      <div className="mono-num" style={{ fontSize: 11.5, color: 'var(--text-main)', marginTop: 2 }}>{item.v}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* 3-CARD ACTION WINDOWS STRIP */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
          {/* Card 2: Active Planetary Hora */}
          <div
            className="bento-panel"
            style={{
              padding: '16px 18px',
              borderTop: '2px solid var(--teal)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600, color: 'var(--text-main)' }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--teal)' }} />
                Active Hora
              </span>
              <span className="eyebrow" style={{ color: 'var(--teal)' }}>{activeHoraRuler}</span>
            </div>
            <div className="mono-num" style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--teal)' }}>
              {activeHoraWindow}
            </div>
            <p style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-secondary)', flex: 1 }}>
              {HORA_GUIDANCE[activeHoraRuler.toLowerCase()] ?? 'Align tasks with the active planetary ruler.'}
            </p>
            <div className="mono-num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: 'var(--text-muted)', paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
              <span>Current Planetary Hour</span>
              <button type="button" onClick={() => openQuantMatrix('horas')} style={{ color: 'var(--teal)', fontSize: 10.5 }}>
                24 Horas →
              </button>
            </div>
          </div>

          {/* Card 3: Caution Window (Rahu Kalam + Explorer/Pro Yamaganda/Gulika) */}
          <div className="bento-panel" style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600, color: 'var(--text-main)' }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--amber)' }} />
                Caution Window
              </span>
              <span className="eyebrow">Rahu Kalam</span>
            </div>
            <div className="mono-num" style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--amber)' }}>
              {rahuKalam?.startFormatted ? `${rahuKalam.startFormatted} – ${rahuKalam.endFormatted}` : '—'}
            </div>
            <p style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-secondary)', flex: 1 }}>
              Leave a little extra time for review if your schedule allows.
            </p>
            <div className="mono-num" style={{ display: 'flex', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', fontSize: 10.5, color: 'var(--text-muted)', paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
              <span>Yamaganda {yamaganda?.startFormatted} – {yamaganda?.endFormatted}</span>
              <span>Gulika {gulika?.startFormatted} – {gulika?.endFormatted}</span>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT 36% CONTEXTUAL STACK */}
      <aside style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* 1. Current Life Chapter (Active Dasha) */}
        <div className="bento-panel" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="eyebrow">Current Life Chapter</span>
            <span className="badge mono-num" style={{ fontSize: 9.5 }}>MAHADASHA</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
            <h3 className="editorial-title" style={{ fontSize: 22, color: 'var(--text-main)', textTransform: 'capitalize' }}>
              {activeMaha?.lord ?? 'Active'}{activeAntar?.lord ? ` — ${activeAntar.lord}` : ''}
            </h3>
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Antardasha</span>
          </div>

          {dashaProg && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ height: 4, borderRadius: 99, background: 'var(--surface-elevated)', overflow: 'hidden' }}>
                <div style={{ width: `${dashaProg.pct}%`, height: '100%', background: 'linear-gradient(90deg, var(--gold), var(--teal))' }} />
              </div>
              <div className="mono-num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>{dashaProg.pct}% elapsed</span>
                <span>{dashaProg.remainingLabel}</span>
              </div>
            </div>
          )}

          <p style={{ fontSize: 13, lineHeight: 1.55, color: 'var(--text-secondary)' }}>
            {activeAntar?.summary ?? activeMaha?.summary ?? 'No active period is available for this day.'}
          </p>

          <button
            type="button"
            onClick={() => openKundliModule('dashas', !isGuided)}
            style={{ alignSelf: 'flex-start', fontSize: 12.5, fontWeight: 600, color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            Inspect in Kundli <ArrowRight size={13} />
          </button>
        </div>

        {/* 2. Key Sky Shifts (Live Transits + Lunar Resonance in Explorer/Pro) */}
        <div className="bento-panel" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="editorial-title" style={{ fontSize: 16, color: 'var(--text-main)' }}>Key Sky Shifts</span>
            <button
              type="button"
              onClick={() => openKundliModule('transits', !isGuided)}
              className="badge"
              style={{ fontSize: 10.5 }}
            >
              Transits
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {keyShifts.length > 0 ? (
              keyShifts.map((tp: any) => (
                <div
                  key={tp.planet}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'var(--bg-well)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 11,
                  }}
                >
                  <div
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: '50%',
                      background: 'var(--surface-elevated)',
                      border: '1px solid var(--border-subtle)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: tp.planet === 'moon' ? 'var(--gold)' : 'var(--teal)',
                      fontSize: 14,
                      flexShrink: 0,
                    }}
                  >
                    {getPlanetGlyph(tp.planet)}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 }}>
                      <strong style={{ fontSize: 12.5, color: 'var(--text-main)', textTransform: 'capitalize' }}>
                        {tp.planet} in {tp.sign}
                      </strong>
                      <span className="mono-num" style={{ fontSize: 10.5, color: tp.planet === 'moon' ? 'var(--gold)' : 'var(--teal)' }}>
                        H{tp.houseFromLagna} from Lagna
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>
                      {tp.plainMeaning ?? tp.summary ?? `Transiting house ${tp.houseFromLagna} from Lagna`}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                Moon transiting {todayMoon?.sign ?? 'today’s nakshatra'}.
              </div>
            )}

            {!isGuided && todayMoon && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, paddingTop: 2 }}>
                <div style={{ padding: '7px 10px', borderRadius: 8, background: 'var(--surface-elevated)', border: '1px solid var(--border-subtle)' }}>
                  <div className="eyebrow" style={{ fontSize: 9.5 }}>Chandrabala</div>
                  <div className="mono-num" style={{ fontSize: 11.5, color: 'var(--teal)', marginTop: 2 }}>
                    H{todayMoon.houseFromMoon ?? '—'} · {todayMoon.chandraBala ?? 'Active'}
                  </div>
                </div>
                <div style={{ padding: '7px 10px', borderRadius: 8, background: 'var(--surface-elevated)', border: '1px solid var(--border-subtle)' }}>
                  <div className="eyebrow" style={{ fontSize: 9.5 }}>Tarabala</div>
                  <div className="mono-num" style={{ fontSize: 11.5, color: 'var(--gold)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {todayMoon.taraName?.split(' (')[0] ?? 'Aligned'}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 3. Daily Reflection / 1-Tap Check-in */}
        <div className="bento-panel" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="editorial-title" style={{ fontSize: 16, color: 'var(--text-main)' }}>Daily Reflection</span>
            <span className="eyebrow">Self-Attunement</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
            {MOOD_STATES.map(({ value, label, Icon }) => {
              const isSelected = quickMood === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setQuickMood(value)}
                  style={{
                    padding: '9px 4px',
                    borderRadius: 9,
                    background: isSelected ? 'var(--gold-soft)' : 'var(--bg-well)',
                    border: isSelected ? '1px solid var(--gold-border)' : '1px solid var(--border-subtle)',
                    color: isSelected ? 'var(--gold)' : 'var(--text-muted)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 4,
                    transition: 'all 0.14s ease',
                  }}
                >
                  <Icon size={14} />
                  <span style={{ fontSize: 10, fontWeight: isSelected ? 600 : 500 }}>{label}</span>
                </button>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveQuickCheckin();
            }}
            style={{ display: 'flex', gap: 6 }}
          >
            <input
              type="text"
              value={quickNote}
              onChange={(e) => setQuickNote(e.target.value)}
              placeholder="Capture a quick note about today's energy…"
              style={{
                flex: 1,
                padding: '9px 11px',
                borderRadius: 8,
                background: 'var(--bg-well)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-main)',
                fontSize: 12.5,
              }}
            />
            <button
              type="submit"
              disabled={checkinStatus === 'saving'}
              className="btn btn-outline"
              style={{ padding: '0 12px', fontSize: 12 }}
            >
              {checkinStatus === 'saved' || checkinStatus === 'local_only' ? (
                <CheckCircle2 size={14} style={{ color: 'var(--teal)' }} />
              ) : (
                'Log'
              )}
            </button>
          </form>

          {checkinStatus !== 'idle' && (
            <div className="mono-num" style={{ fontSize: 10.5, color: 'var(--teal)' }}>
              {checkinStatus === 'saving'
                ? 'Freezing sky snapshot…'
                : checkinStatus === 'saved'
                ? '✓ Logged to Journal with frozen sky snapshot'
                : '✓ Saved locally to Journal'}
            </div>
          )}

          <button
            type="button"
            onClick={() => openAskDrawer('How should I plan my day given today’s Moon, active Hora, and transits?')}
            className="btn btn-brass-soft"
            style={{ width: '100%', padding: '10px 14px', fontSize: 12.5 }}
          >
            <AskStarIcon size={14} /> Ask AI about Today <ArrowRight size={13} />
          </button>

          {isQuant && (
            <button
              type="button"
              onClick={() => openQuantMatrix('horas')}
              className="btn btn-outline"
              style={{ width: '100%', fontSize: 11.5 }}
            >
              <Table2 size={12} style={{ color: 'var(--gold)' }} /> Open 24 Horas &amp; Ghatak Matrix
            </button>
          )}
        </div>
      </aside>
    </div>
  );
};
