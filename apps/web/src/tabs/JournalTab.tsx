import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Trash2,
  Star,
  Calendar,
  ArrowRight,
  Activity,
  BookOpen,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import type {
  NatalChart,
  DayView,
  HourScore,
  AshtakvargaResult,
  VimshottariDashaTree,
  SubjectiveLog,
} from '@astro/engine';
import { type JournalEntry } from '../components/JournalExplorer.tsx';
import { CalibrationExplorer } from '../components/CalibrationExplorer.tsx';
import { API_BASE_URL } from '../config.ts';
import { useReading } from '../context/ReadingContext.tsx';
import { AskStarIcon, getPlanetGlyph } from '../components/StudioIcons.tsx';
import {
  assignEvent,
  unassignedEvents,
  loadLifeEvents,
  removeLifeEvent,
  subscribeLifeEvents,
  type LifeEventItem,
} from '../utils/lifeEventsStore.ts';

const JOURNAL_KEY = 'astro_journal_entries_v1';
const PRESET_TAGS = ['focus', 'work', 'creative', 'meditation', 'family', 'health', 'travel', 'study'];
const MOOD_LABELS: Record<number, string> = {
  1: 'Depleted',
  2: 'Low',
  3: 'Steady',
  4: 'Good',
  5: 'Radiant',
};

interface JournalTabProps {
  milestoneId: string;
  natalChart: NatalChart;
  currentScore: HourScore | null;
  dayView: DayView | null;
  ashtakvarga: AshtakvargaResult | null;
  dashas?: VimshottariDashaTree | null;
  backendProfileId: string | null;
  calibrationLogs: SubjectiveLog[];
  onEntriesChange: (entries: JournalEntry[]) => void;
}

type StreamFilter = 'all' | 'milestones' | 'logs' | 'work';

function loadStoredJournal(): JournalEntry[] {
  try {
    const raw = localStorage.getItem(JOURNAL_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const JournalTab: React.FC<JournalTabProps> = ({
  currentScore,
  dayView,
  dashas,
  backendProfileId,
  milestoneId,
  calibrationLogs,
  onEntriesChange,
}) => {
  const { openLifeEventModal, openAskDrawer, reading } = useReading();

  const [viewMode, setViewMode] = useState<'almanac' | 'calibration'>('almanac');
  const [filter, setFilter] = useState<StreamFilter>('all');
  const [entries, setEntries] = useState<JournalEntry[]>(() => loadStoredJournal());
  const [unassigned, setUnassigned] = useState(unassignedEvents);
  const [lifeEvents, setLifeEvents] = useState<LifeEventItem[]>(() => loadLifeEvents(milestoneId));

  const [selectedId, setSelectedId] = useState<string | null>(() => loadStoredJournal()[0]?.id ?? null);
  const [isComposing, setIsComposing] = useState<boolean>(() => loadStoredJournal().length === 0);

  // Composer state
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftMood, setDraftMood] = useState<number>(4);
  const [draftEnergy, setDraftEnergy] = useState<number>(4);
  const [draftTags, setDraftTags] = useState<string[]>(['focus']);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  useEffect(() => subscribeLifeEvents(setLifeEvents, milestoneId), [milestoneId]);

  // Keep local list fresh if TodayTab logged a quick check-in
  useEffect(() => {
    const synced = loadStoredJournal();
    setEntries(synced);
    if (!selectedId && synced[0]) {
      setSelectedId(synced[0].id);
      setIsComposing(false);
    }
  }, [calibrationLogs.length]);

  const activeDashaStr = useMemo(() => {
    const nowIso = new Date().toISOString();
    const md = dashas?.periods?.find((p) => nowIso >= p.startDateIso && nowIso < p.endDateIso) ?? dashas?.periods?.[0];
    const ad = md?.subPeriods?.find((a) => nowIso >= a.startDateIso && nowIso < a.endDateIso);
    if (!md) return reading?.dashas?.[0]?.lord ?? 'Active';
    return `${md.lord.slice(0, 3)} / ${ad?.lord ? ad.lord.slice(0, 3) : '—'}`;
  }, [dashas, reading]);

  const activeHora = currentScore?.horaRuler ?? dayView?.panchang?.wara?.lord ?? 'sun';
  const todayMoon = reading?.panchang?.todayMoon;

  const unifiedStream = useMemo(() => {
    const items: Array<
      | { kind: 'entry'; id: string; sortDate: string; entry: JournalEntry }
      | { kind: 'milestone'; id: string; sortDate: string; event: LifeEventItem }
    > = [];

    if (filter !== 'milestones') {
      for (const entry of entries) {
        if (filter === 'work' && !(entry.tags ?? []).some((t) => /work|focus|career|strategy/i.test(t))) continue;
        items.push({ kind: 'entry', id: entry.id, sortDate: entry.atUtc || '', entry });
      }
    }
    if (filter === 'all' || filter === 'milestones' || filter === 'work') {
      for (const ev of lifeEvents) {
        if (filter === 'work' && ev.category !== 'career') continue;
        items.push({ kind: 'milestone', id: `ms-${ev.id}`, sortDate: `${ev.date}T12:00:00Z`, event: ev });
      }
    }
    return items.sort((a, b) => b.sortDate.localeCompare(a.sortDate));
  }, [entries, lifeEvents, filter]);

  const activeItem = useMemo(() => {
    if (isComposing) return null;
    return unifiedStream.find((i) => i.id === selectedId) ?? unifiedStream[0] ?? null;
  }, [isComposing, unifiedStream, selectedId]);

  const persistEntries = (updated: JournalEntry[], latestSaved?: JournalEntry) => {
    setEntries(updated);
    try {
      localStorage.setItem(JOURNAL_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    onEntriesChange(updated);

    if (backendProfileId && latestSaved) {
      fetch(`${API_BASE_URL}/api/journal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: latestSaved.id,
          profileId: backendProfileId,
          entryDate: (latestSaved.atUtc ?? new Date().toISOString()).slice(0, 10),
          note: latestSaved.body,
          energy: latestSaved.energy,
          focus: latestSaved.energy,
          mood: latestSaved.mood,
          skySnapshot: latestSaved.snapshot,
        }),
      }).catch(() => {});
    }
  };

  const handleSaveNewReflection = (e: React.FormEvent) => {
    e.preventDefault();
    const combinedBody = draftTitle.trim()
      ? draftBody.trim()
        ? `${draftTitle.trim()}\n\n${draftBody.trim()}`
        : draftTitle.trim()
      : draftBody.trim();
    if (!combinedBody) return;

    const nowIso = new Date().toISOString();
    const rawSc = currentScore?.score ?? 0;
    const band: 'flowing' | 'steady' | 'go_gently' = rawSc > 1 ? 'flowing' : rawSc < -1 ? 'go_gently' : 'steady';

    const newEntry: JournalEntry = {
      id: `log-${Date.now()}`,
      atUtc: nowIso,
      mood: draftMood,
      energy: draftEnergy,
      kind: 'reflection',
      body: combinedBody,
      tags: draftTags.length > 0 ? draftTags : ['reflection'],
      snapshot: {
        id: `snap-${Date.now()}`,
        atUtc: nowIso,
        score: rawSc,
        band,
        horaRuler: activeHora,
        moonSign: todayMoon?.sign ?? 'unknown',
        moonNakshatra: todayMoon?.taraName?.split(' (')[0] ?? todayMoon?.nakshatra ?? 'unknown',
        dasha: activeDashaStr,
        factors: (currentScore?.factors ?? []).map((f: any) => ({
          description: f.description ?? f.summary ?? '',
          points: f.points ?? f.value ?? 0,
        })),
        chandraBalaHouse: todayMoon?.houseFromMoon,
      },
    };

    const updated = [newEntry, ...entries];
    persistEntries(updated, newEntry);
    setDraftTitle('');
    setDraftBody('');
    setIsComposing(false);
    setSelectedId(newEntry.id);
    setSaveNotice('Reflection saved with frozen sky snapshot');
    setTimeout(() => setSaveNotice(null), 3500);
  };

  const handleDeleteEntry = (id: string) => {
    const updated = entries.filter((e) => e.id !== id);
    persistEntries(updated);
    if (selectedId === id) {
      setSelectedId(updated[0]?.id ?? null);
      if (updated.length === 0) setIsComposing(true);
    }
  };

  const toggleTag = (tag: string) => {
    setDraftTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  // Empirical calibration quick telemetry
  const logCount = Math.max(entries.length, calibrationLogs.length);
  const calTarget = 30;
  const calPct = Math.min(100, Math.round((logCount / calTarget) * 100));
  const calCirc = 2 * Math.PI * 24;

  const horaStats = useMemo(() => {
    const byHora = new Map<string, { sum: number; n: number }>();
    for (const e of entries) {
      const h = e.snapshot?.horaRuler;
      if (!h) continue;
      const prev = byHora.get(h) ?? { sum: 0, n: 0 };
      byHora.set(h, { sum: prev.sum + (e.mood ?? 3), n: prev.n + 1 });
    }
    const sorted = Array.from(byHora.entries())
      .map(([hora, v]) => ({ hora, avg: v.sum / v.n, n: v.n }))
      .sort((a, b) => b.avg - a.avg);
    return sorted[0] ?? null;
  }, [entries]);

  const splitEntryTitleAndBody = (body: string) => {
    const lines = body.split('\n');
    const first = lines[0]?.trim() || 'Daily Reflection';
    const rest = lines.slice(1).join('\n').trim();
    return { title: first.length > 96 ? `${first.slice(0, 96)}…` : first, rest: rest || first };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      {/* Top Journal Sub-Bar */}
      <div
        style={{
          padding: '9px 22px',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-rail)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div className="lens-switcher" style={{ padding: 2 }}>
          <button
            type="button"
            onClick={() => setViewMode('almanac')}
            className={`lens-btn ${viewMode === 'almanac' ? 'active-standard' : ''}`}
            style={{ minHeight: 24, padding: '3px 11px' }}
          >
            <BookOpen size={12} /> Entries &amp; Milestones
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calibration')}
            className={`lens-btn ${viewMode === 'calibration' ? 'active-detailed' : ''}`}
            style={{ minHeight: 24, padding: '3px 11px' }}
          >
            <Activity size={12} /> Personal Patterns
            <span className="mono-num" style={{ fontSize: 10, color: 'var(--teal)', marginLeft: 2 }}>
              {calPct}%
            </span>
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            onClick={() => openLifeEventModal()}
            className="btn btn-outline"
            style={{ padding: '5px 11px', fontSize: 11.5 }}
          >
            <Calendar size={12} style={{ color: 'var(--teal)' }} /> Add Milestone
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('almanac');
              setIsComposing(true);
            }}
            className="btn btn-brass-soft"
            style={{ padding: '5px 12px', fontSize: 11.5 }}
          >
            <Plus size={13} /> Log Reflection
          </button>
        </div>
      </div>

      {viewMode === 'calibration' ? (
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px 36px', maxWidth: 1400, width: '100%', margin: '0 auto' }}>
          <CalibrationExplorer realJournalLogs={calibrationLogs} />
        </div>
      ) : (
        <div className="journal-sanctuary" style={{ flex: 1 }}>
          {/* LEFT PANE (28%): Chronological Almanac Stream */}
          <aside
            style={{
              background: 'var(--bg-rail)',
              borderRight: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
            }}
          >
            <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'milestones', label: '★ Milestones' },
                  { id: 'logs', label: 'Daily Logs' },
                  { id: 'work', label: 'Work' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  style={{
                    padding: '4px 9px',
                    borderRadius: 6,
                    fontSize: 11.5,
                    fontWeight: filter === f.id ? 600 : 500,
                    background: filter === f.id ? 'var(--surface-elevated)' : 'transparent',
                    color: filter === f.id ? 'var(--text-main)' : 'var(--text-muted)',
                    border: filter === f.id ? '1px solid var(--border-strong)' : '1px solid transparent',
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div style={{ flex: 1, overflowY: 'auto' }}>
              {unifiedStream.length === 0 ? (
                <div style={{ padding: 22, textAlign: 'center', fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  Your almanac is quiet. Log a reflection or add a past life milestone to begin calibrating your chart.
                </div>
              ) : (
                unifiedStream.map((item) => {
                  const isSelected = !isComposing && activeItem?.id === item.id;
                  if (item.kind === 'milestone') {
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setIsComposing(false);
                          setSelectedId(item.id);
                        }}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '13px 15px',
                          borderBottom: '1px solid var(--border-subtle)',
                          borderLeft: isSelected ? '2px solid var(--gold)' : '2px solid transparent',
                          background: isSelected ? 'var(--surface-panel)' : 'transparent',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 5,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <span className="gold-badge mono-num" style={{ fontSize: 9.5, padding: '1px 7px' }}>
                            <Star size={9} /> MILESTONE
                          </span>
                          <span className="mono-num" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                            {item.event.date}
                          </span>
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-main)' }}>
                          {item.event.title}
                        </div>
                        <div className="mono-num" style={{ fontSize: 10.5, color: 'var(--gold)' }}>
                          {item.event.category.toUpperCase()}
                        </div>
                      </button>
                    );
                  }

                  const { title } = splitEntryTitleAndBody(item.entry.body);
                  const moodColor =
                    item.entry.mood >= 4 ? 'var(--teal)' : item.entry.mood <= 2 ? 'var(--amber)' : 'var(--periwinkle)';
                  const scIndex = Math.max(22, Math.min(98, Math.round(58 + (item.entry.snapshot?.score ?? 0) * 7.5)));
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setIsComposing(false);
                        setSelectedId(item.id);
                      }}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '13px 15px',
                        borderBottom: '1px solid var(--border-subtle)',
                        borderLeft: isSelected ? '2px solid var(--gold)' : '2px solid transparent',
                        background: isSelected ? 'var(--surface-panel)' : 'transparent',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 5,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-secondary)' }}>
                          <span style={{ width: 6, height: 6, borderRadius: '50%', background: moodColor }} />
                          <span className="mono-num">{new Date(item.entry.atUtc).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                        </span>
                        <span className="mono-num" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                          {new Date(item.entry.atUtc).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {title}
                      </div>
                      <div className="mono-num" style={{ fontSize: 10.5, color: 'var(--text-muted)', display: 'flex', gap: 8 }}>
                        <span style={{ color: moodColor }}>Score {scIndex}</span>
                        {item.entry.snapshot?.horaRuler && (
                          <span style={{ textTransform: 'capitalize' }}>· {item.entry.snapshot.horaRuler} Hora</span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="mono-num" style={{ padding: '10px 14px', borderTop: '1px solid var(--border-subtle)', fontSize: 10.5, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
              {unassigned.length > 0 && <details>
                <summary>Assign earlier entries</summary>
                {unassigned.map(e => <button type="button" key={e.id} onClick={() => {
                  assignEvent(e.id, milestoneId);
                  setUnassigned(unassignedEvents());
                }}>Move {e.date} · {e.title} to this chart</button>)}
              </details>}
              <span>{entries.length} Logs · {lifeEvents.length} Milestones</span>
              <span style={{ color: 'var(--teal)' }}>● Local-First</span>
            </div>
          </aside>

          {/* CENTER PANE (44%): Editorial Reader / Composer + Frozen Sky Snapshot */}
          <main style={{ background: 'var(--bg-canvas)', overflowY: 'auto', padding: '26px 32px', display: 'flex', flexDirection: 'column', gap: 20 }}>
            {saveNotice && (
              <div className="teal-badge mono-num" style={{ alignSelf: 'flex-start', padding: '5px 12px' }}>
                <CheckCircle2 size={12} /> {saveNotice}
              </div>
            )}

            {isComposing || !activeItem ? (
              <form onSubmit={handleSaveNewReflection} style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 640 }}>
                <div className="mono-num" style={{ fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.06em' }}>
                  {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()} · NEW REFLECTION
                </div>

                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Headline for today's reflection…"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    borderBottom: '1px solid var(--border-subtle)',
                    paddingBottom: 10,
                    fontFamily: 'var(--font-serif)',
                    fontSize: 28,
                    color: 'var(--text-main)',
                    outline: 'none',
                  }}
                />

                <textarea
                  rows={5}
                  value={draftBody}
                  onChange={(e) => setDraftBody(e.target.value)}
                  placeholder="How did your clarity, decisions, and emotional rhythm feel today? Your current planetary sky will be frozen automatically alongside this note…"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-main)',
                    fontSize: 15,
                    lineHeight: 1.72,
                    resize: 'vertical',
                    outline: 'none',
                  }}
                />

                {/* Tactile Mood & Energy Bar */}
                <div className="bento-panel" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Mood:</span>
                      <strong style={{ fontSize: 12.5, color: 'var(--teal)', minWidth: 66 }}>{MOOD_LABELS[draftMood]} ({draftMood}/5)</strong>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setDraftMood(n)}
                            aria-label={`Mood ${n}`}
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: '50%',
                              background: n <= draftMood ? 'var(--teal)' : 'var(--surface-elevated)',
                              border: n === draftMood ? '2px solid var(--text-main)' : '1px solid var(--border-strong)',
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Energy:</span>
                      <strong style={{ fontSize: 12.5, color: 'var(--gold)', minWidth: 50 }}>{draftEnergy}/5</strong>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setDraftEnergy(n)}
                            aria-label={`Energy ${n}`}
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: '50%',
                              background: n <= draftEnergy ? 'var(--gold)' : 'var(--surface-elevated)',
                              border: n === draftEnergy ? '2px solid var(--text-main)' : '1px solid var(--border-strong)',
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)', marginRight: 4 }}>Context:</span>
                    {PRESET_TAGS.map((tag) => {
                      const active = draftTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag(tag)}
                          className="mono-num"
                          style={{
                            padding: '3px 9px',
                            borderRadius: 6,
                            fontSize: 11,
                            background: active ? 'var(--gold-soft)' : 'var(--bg-well)',
                            border: active ? '1px solid var(--gold-border)' : '1px solid var(--border-subtle)',
                            color: active ? 'var(--gold)' : 'var(--text-muted)',
                          }}
                        >
                          #{tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Preview of Sky Snapshot to be Frozen */}
                <div className="bento-panel" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="eyebrow" style={{ color: 'var(--gold)' }}>● Live Sky Snapshot · Will Freeze on Save</span>
                    <span className="badge mono-num" style={{ fontSize: 10 }}>Immutable Anchor</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }}>
                    <div>
                      <div className="eyebrow" style={{ fontSize: 9.5 }}>Time Quality</div>
                      <div className="mono-num" style={{ fontSize: 13, color: 'var(--teal)', marginTop: 3 }}>
                        {Math.max(22, Math.min(98, Math.round(58 + (currentScore?.score ?? 0) * 7.5)))}
                      </div>
                    </div>
                    <div>
                      <div className="eyebrow" style={{ fontSize: 9.5 }}>Lunar Sky</div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-main)', marginTop: 3, textTransform: 'capitalize' }}>
                        ☽ {todayMoon?.sign ?? '—'}
                      </div>
                    </div>
                    <div>
                      <div className="eyebrow" style={{ fontSize: 9.5 }}>Active Hora</div>
                      <div style={{ fontSize: 12.5, color: 'var(--gold)', marginTop: 3, textTransform: 'capitalize' }}>
                        {getPlanetGlyph(activeHora)} {activeHora}
                      </div>
                    </div>
                    <div>
                      <div className="eyebrow" style={{ fontSize: 9.5 }}>Dasha Chapter</div>
                      <div className="mono-num" style={{ fontSize: 12, color: 'var(--text-main)', marginTop: 3, textTransform: 'capitalize' }}>
                        {activeDashaStr}
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="submit" disabled={!draftTitle.trim() && !draftBody.trim()} className="btn btn-primary" style={{ padding: '9px 18px' }}>
                    Save Reflection &amp; Freeze Sky
                  </button>
                  {entries.length > 0 && (
                    <button type="button" onClick={() => setIsComposing(false)} className="btn btn-outline">
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            ) : activeItem.kind === 'milestone' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 640 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="gold-badge mono-num">
                    <Star size={11} /> LIFE MILESTONE · {activeItem.event.date}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = removeLifeEvent(activeItem.event.id, milestoneId);
                      setLifeEvents(next);
                      setSelectedId(entries[0]?.id ?? null);
                    }}
                    className="btn btn-outline"
                    style={{ fontSize: 11.5, color: 'var(--amber)' }}
                  >
                    <Trash2 size={12} /> Remove
                  </button>
                </div>

                <h2 className="editorial-title" style={{ fontSize: 30, color: 'var(--text-main)', lineHeight: 1.24 }}>
                  {activeItem.event.title}
                </h2>
                <div className="mono-num" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  LIFE AREA: {activeItem.event.category.toUpperCase()}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    openAskDrawer(
                      `Explain my life milestone "${activeItem.event.title}" on ${activeItem.event.date} (${activeItem.event.category}) against my birth chart, active Mahadasha/Antardasha, and transits.`,
                    )
                  }
                  className="btn btn-brass-soft"
                  style={{ alignSelf: 'flex-start', padding: '10px 16px' }}
                >
                  <AskStarIcon size={14} /> Ask AI to decode this milestone <ArrowRight size={13} />
                </button>
              </div>
            ) : (() => {
              const e = activeItem.entry;
              const { title, rest } = splitEntryTitleAndBody(e.body);
              const snap = e.snapshot;
              const scIdx = Math.max(22, Math.min(98, Math.round(58 + (snap?.score ?? 0) * 7.5)));
              return (
                <article style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 640 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <span className="mono-num" style={{ fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.06em' }}>
                      {new Date(e.atUtc).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()} · {new Date(e.atUtc).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="badge" style={{ textTransform: 'capitalize' }}>{e.kind}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(e.id)}
                        title="Delete entry"
                        style={{ color: 'var(--text-muted)', padding: 4 }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <h2 className="editorial-title" style={{ fontSize: 30, lineHeight: 1.24, color: 'var(--text-main)' }}>
                    {title}
                  </h2>

                  <p style={{ fontSize: 15, lineHeight: 1.74, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>
                    {rest}
                  </p>

                  {/* Mood, Energy & Tags Card */}
                  <div className="bento-panel" style={{ padding: '13px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
                      <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                        Mood: <strong style={{ color: 'var(--teal)' }}>{MOOD_LABELS[e.mood] ?? 'Steady'} ({e.mood}/5)</strong>
                      </span>
                      <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                        Energy: <strong style={{ color: 'var(--gold)' }}>{e.energy}/5</strong>
                      </span>
                    </div>
                    {(e.tags ?? []).length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {e.tags.map((t) => (
                          <span key={t} className="badge mono-num" style={{ fontSize: 10.5 }}>#{t}</span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Immutable Frozen Sky Snapshot */}
                  {snap && (
                    <div className="bento-panel" style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className="eyebrow" style={{ color: 'var(--gold)' }}>
                          ● Frozen Sky Snapshot · Captured at {new Date(snap.atUtc).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <span className="badge mono-num" style={{ fontSize: 10 }}>Immutable Ephemeris</span>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12, padding: '12px 14px', borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
                        <div>
                          <div className="eyebrow" style={{ fontSize: 9.5 }}>Time Quality</div>
                          <div className="mono-num" style={{ fontSize: 14, fontWeight: 600, color: 'var(--teal)', marginTop: 4 }}>
                            {scIdx} <span style={{ fontSize: 10.5, fontWeight: 400 }}>{snap.band}</span>
                          </div>
                        </div>
                        <div>
                          <div className="eyebrow" style={{ fontSize: 9.5 }}>Lunar Sky</div>
                          <div style={{ fontSize: 12.5, color: 'var(--text-main)', marginTop: 4, textTransform: 'capitalize' }}>
                            ☽ {snap.moonSign} · {snap.moonNakshatra}
                          </div>
                        </div>
                        <div>
                          <div className="eyebrow" style={{ fontSize: 9.5 }}>Active Hora</div>
                          <div style={{ fontSize: 12.5, color: 'var(--gold)', marginTop: 4, textTransform: 'capitalize' }}>
                            {getPlanetGlyph(snap.horaRuler)} {snap.horaRuler} Hora
                          </div>
                        </div>
                        <div>
                          <div className="eyebrow" style={{ fontSize: 9.5 }}>Dasha Chapter</div>
                          <div className="mono-num" style={{ fontSize: 12.5, color: 'var(--text-main)', marginTop: 4, textTransform: 'capitalize' }}>
                            {snap.dasha}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      openAskDrawer(
                        `Analyze my journal reflection from ${e.atUtc.slice(0, 10)} ("${title}") against the active sky snapshot (${snap?.horaRuler ?? ''} Hora, ${snap?.moonSign ?? ''} Moon, ${snap?.dasha ?? ''} Dasha).`,
                      )
                    }
                    style={{ alignSelf: 'flex-start', fontSize: 12.5, fontWeight: 600, color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <AskStarIcon size={14} /> Ask AI to analyze this entry against my chart <ArrowRight size={13} />
                  </button>
                </article>
              );
            })()}
          </main>

          {/* RIGHT PANE (28%): Empirical Calibration & Life Event Validator */}
          <aside
            style={{
              background: 'var(--surface-panel)',
              borderLeft: '1px solid var(--border-subtle)',
              overflowY: 'auto',
              padding: '20px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: 20,
            }}
          >
            {/* Section 1: Empirical Calibration */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="eyebrow">Empirical Calibration</span>
                <span className="teal-badge mono-num" style={{ fontSize: 9.5 }}>Live Model</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <svg width="60" height="60" viewBox="0 0 60 60" style={{ flexShrink: 0 }}>
                  <circle cx="30" cy="30" r="24" fill="none" stroke="var(--ring-track)" strokeWidth="4" />
                  <circle
                    cx="30"
                    cy="30"
                    r="24"
                    fill="none"
                    stroke="var(--gold)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={calCirc}
                    strokeDashoffset={calCirc * (1 - calPct / 100)}
                    transform="rotate(-90 30 30)"
                  />
                  <text x="30" y="30" textAnchor="middle" fill="var(--text-main)" fontFamily="JetBrains Mono, monospace" fontSize="12" fontWeight="600">
                    {logCount}
                  </text>
                  <text x="30" y="42" textAnchor="middle" fill="var(--text-muted)" fontFamily="JetBrains Mono, monospace" fontSize="8.5">
                    /{calTarget}
                  </text>
                </svg>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-main)' }}>
                    Pattern Confidence
                  </div>
                  <div className="mono-num" style={{ fontSize: 11, color: 'var(--gold)' }}>
                    {calPct}% toward 95% CI
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                    {logCount >= calTarget
                      ? 'Baseline coefficients unlocked.'
                      : `${calTarget - logCount} more logs to verify natal bootstrap stats.`}
                  </div>
                </div>
              </div>

              {horaStats && (
                <div style={{ padding: '12px 13px', borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span className="mono-num" style={{ fontSize: 11.5, color: 'var(--teal)', fontWeight: 600, textTransform: 'capitalize' }}>
                    ↗ Strongest Hora · {horaStats.hora}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    Average mood {horaStats.avg.toFixed(1)}/5 across {horaStats.n} logged reflection{horaStats.n > 1 ? 's' : ''}.
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setViewMode('calibration')}
                className="btn btn-outline"
                style={{ width: '100%', justifyContent: 'space-between', fontSize: 12 }}
              >
                <span>Open Full Calibration Stats</span>
                <ArrowRight size={13} />
              </button>
            </div>

            <div style={{ height: 1, background: 'var(--border-subtle)' }} />

            {/* Section 2: Life Event Validator */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="eyebrow">Life Event Validator</span>
                <span className="mono-num" style={{ fontSize: 10, color: 'var(--gold)' }}>Empirical</span>
              </div>
              <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                Test major career shifts, relocations, or milestones against your Vimshottari, Yogini, and Chara Dashas to verify chart timing accuracy.
              </p>
              <button
                type="button"
                onClick={() => openLifeEventModal()}
                className="btn btn-outline"
                style={{ width: '100%', justifyContent: 'space-between', padding: '10px 13px', fontSize: 12 }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <Calendar size={13} style={{ color: 'var(--gold)' }} /> Test a life milestone date
                </span>
                <ArrowRight size={13} />
              </button>
              {lifeEvents[0] && (
                <div className="mono-num" style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>Latest logged:</span>
                  <span style={{ color: 'var(--teal)' }}>✓ {lifeEvents[0].date}</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => openAskDrawer('Look at my recent journal logs and saved life milestones — what recurring planetary patterns do you notice?')}
                style={{ alignSelf: 'flex-start', marginTop: 4, fontSize: 12, color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <Sparkles size={12} /> Ask AI about my patterns →
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
