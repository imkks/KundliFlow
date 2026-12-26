import React, { useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Flame,
  PauseCircle,
  RefreshCw,
  Sparkles,
} from 'lucide-react';

export interface AiVerdictBadge {
  label: string;
  tone?: 'positive' | 'mixed' | 'caution' | 'neutral';
  confidence?: 'High' | 'Moderate' | 'Conditional';
}

export interface AiHighlights {
  engine?: string;
  brake?: string;
  nextMove?: string;
}

interface CareerExplanation {
  scope: 'natal' | 'current' | 'window';
  asOf: string;
  windowId?: string;
  periods: { aligned: number; evaluated: number; missing: number };
  activity: 'unavailable' | 'indirect' | 'active' | 'reinforced';
  balance: 'mixed' | 'supportive' | 'limited' | 'neutral';
  grade: 'High' | 'Moderate' | 'Conditional';
  observation: string;
  support?: string;
  cancellation?: string;
  limitation: string;
  alternative: string;
}

interface ReadingReference {
  id: string;
  target: string;
  kind: 'classical' | 'commentary';
  relationship: 'supports' | 'qualifies' | 'disagrees';
  title: string;
  author: string;
  school: string;
  edition: string;
  locator: string;
  paraphrase: string;
  conditions: string;
  exceptions: string[];
}

export interface AiChatMessage {
  references?: ReadingReference[];
  referencesWithdrawn?: boolean;
  referencesPending?: boolean;
  reasoning?: CareerExplanation[];
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  retryQuestion?: string;
  mode?: string;
  headline?: string;
  verdict?: AiVerdictBadge;
  highlights?: AiHighlights;
  because?: { claim: string; evidenceIds: string[]; referenceIds?: string[] }[];
  timing?: { windowId: string; startUtc: string; endUtc: string; summary: string }[];
  uncertainty?: string;
  reflect?: string;
  followUps?: string[];
  steps?: string[];
  error?: boolean;
}

interface AiReadingCardProps {
  msg: AiChatMessage;
  isQuant?: boolean;
  compact?: boolean;
  onSendFollowUp: (question: string) => void;
  onCitationClick?: (claim: string, evidenceId: string) => void;
  onOpenJournal?: () => void;
  onOpenDossier?: () => void;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatCompactDateRange(startUtc: string, endUtc: string): string {
  const s = String(startUtc).slice(0, 10);
  const e = String(endUtc).slice(0, 10);
  const sMatch = s.match(/^(\d{4})-(\d{2})/);
  const eMatch = e.match(/^(\d{4})-(\d{2})/);
  if (!sMatch || !eMatch) return `${s} → ${e}`;
  const sYear = sMatch[1]!;
  const sMonth = SHORT_MONTHS[Math.max(0, Math.min(11, Number(sMatch[2]) - 1))]!;
  const eYear = eMatch[1]!;
  const eMonth = SHORT_MONTHS[Math.max(0, Math.min(11, Number(eMatch[2]) - 1))]!;
  if (sYear === eYear && sMonth === eMonth) return `${sMonth} ${sYear}`;
  if (sYear === eYear) return `${sMonth}–${eMonth} ${sYear}`;
  return `${sMonth} '${sYear.slice(2)}–${eMonth} '${eYear.slice(2)}`;
}

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} style={{ color: 'var(--text-main)', fontWeight: 600 }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function renderFormattedProse(text: string, compact: boolean = false): React.ReactNode {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let bulletGroup: string[] = [];

  const flushBullets = (keyPrefix: string) => {
    if (bulletGroup.length === 0) return;
    blocks.push(
      <ul
        key={`ul-${keyPrefix}`}
        style={{
          margin: '4px 0 6px 0',
          padding: 0,
          listStyle: 'none',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        {bulletGroup.map((item, idx) => (
          <li
            key={idx}
            style={{
              display: 'grid',
              gridTemplateColumns: '10px minmax(0, 1fr)',
              gap: 8,
              alignItems: 'start',
              padding: compact ? '6px 9px' : '7px 11px',
              borderRadius: 8,
              background: 'var(--surface-panel)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <span style={{ color: 'var(--gold)', fontWeight: 700, lineHeight: 1.5 }}>•</span>
            <span style={{ lineHeight: 1.55 }}>{renderInlineBold(item)}</span>
          </li>
        ))}
      </ul>,
    );
    bulletGroup = [];
  };

  lines.forEach((rawLine, i) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushBullets(`empty-${i}`);
      return;
    }
    if (/^[-•*]\s+/.test(trimmed)) {
      bulletGroup.push(trimmed.replace(/^[-•*]\s+/, ''));
      return;
    }
    const headingMatch = trimmed.match(/^#{2,4}\s+(.+)$/);
    if (headingMatch) {
      flushBullets(`h-${i}`);
      blocks.push(
        <h4
          key={`h-${i}`}
          style={{
            margin: blocks.length === 0 ? '2px 0 6px 0' : '12px 0 6px 0',
            fontFamily: 'var(--font-serif)',
            fontSize: compact ? 13.8 : 15,
            fontWeight: 600,
            lineHeight: 1.35,
            color: 'var(--gold)',
            letterSpacing: '-0.005em',
          }}
        >
          {renderInlineBold(headingMatch[1]!.trim())}
        </h4>,
      );
      return;
    }
    flushBullets(`p-${i}`);
    blocks.push(
      <p key={`p-${i}`} style={{ margin: '0 0 9px 0', lineHeight: compact ? 1.58 : 1.68 }}>
        {renderInlineBold(trimmed)}
      </p>,
    );
  });
  flushBullets('end');
  return blocks;
}

function getTimingBadgeStyle(summary: string): { label: string; color: string; bg: string } {
  const s = summary.toLowerCase();
  if (s.includes('peak') || s.includes('breakthrough') || s.includes('double transit')) {
    return { label: 'PEAK', color: 'var(--teal)', bg: 'rgba(45, 212, 191, 0.14)' };
  }
  if (s.includes('caution') || s.includes('consolidat') || s.includes('brake') || s.includes('6/8')) {
    return { label: 'CAUTION', color: 'var(--amber)', bg: 'rgba(245, 158, 11, 0.14)' };
  }
  if (s.includes('inflection') || s.includes('ingress') || s.includes('shift') || s.includes('transition')) {
    return { label: 'SHIFT', color: 'var(--gold)', bg: 'rgba(212, 175, 55, 0.14)' };
  }
  return { label: 'BUILD', color: 'var(--periwinkle)', bg: 'rgba(148, 163, 255, 0.14)' };
}

function getVerdictToneStyle(tone?: AiVerdictBadge['tone']): { color: string; bg: string; border: string } {
  if (tone === 'positive') {
    return { color: 'var(--teal)', bg: 'rgba(45, 212, 191, 0.12)', border: 'rgba(45, 212, 191, 0.3)' };
  }
  if (tone === 'caution') {
    return { color: 'var(--amber)', bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.3)' };
  }
  if (tone === 'mixed') {
    return { color: 'var(--gold)', bg: 'rgba(212, 175, 55, 0.12)', border: 'rgba(212, 175, 55, 0.3)' };
  }
  return { color: 'var(--periwinkle)', bg: 'rgba(148, 163, 255, 0.12)', border: 'rgba(148, 163, 255, 0.28)' };
}

function ReferenceDetails({ msg }: { msg: AiChatMessage }) {
  const refs = msg.references ?? [];
  if (!refs.length && !msg.referencesWithdrawn && !msg.referencesPending) return null;
  return (
    <section style={{ fontSize: 12.5, lineHeight: 1.55, color: 'var(--text-secondary)', overflowWrap: 'anywhere' }}>
      {msg.referencesWithdrawn && (
        <div style={{ color: 'var(--amber)' }}>A source has changed or been withdrawn since this answer was saved.</div>
      )}
      {msg.referencesPending && <div>Reconnect to check the sources for this reading.</div>}
      {refs.length > 0 && (
        <details>
          <summary style={{ color: 'var(--gold)', fontWeight: 600, cursor: 'pointer' }}>References ({refs.length})</summary>
          <div style={{ marginTop: 6 }}>Review confirms the attribution only. The passage cannot establish an individual outcome.</div>
          {refs.map((ref) => {
            const claim = msg.because?.find((b) => b.referenceIds?.includes(ref.id) && b.evidenceIds.includes(ref.target));
            const role = { supports: 'Supports', qualifies: 'Qualifies', disagrees: 'Disagrees with' }[ref.relationship];
            return (
              <div key={ref.id} style={{ marginTop: 9, padding: '8px 12px', borderLeft: '2px solid var(--gold)', background: 'var(--surface-panel)' }}>
                <strong style={{ color: 'var(--gold)' }}>
                  {ref.kind === 'classical' ? 'Verified passage' : 'Modern commentary'} · {ref.school}
                </strong>
                <div><cite>{ref.title}</cite> · {ref.author}</div>
                <div style={{ color: 'var(--text-muted)' }}>{ref.edition} · {ref.locator}</div>
                <div style={{ marginTop: 6 }}>{role} {claim ? <>the interpretation “{claim.claim}”</> : 'the explanation above'}.</div>
                <div>{ref.paraphrase}</div>
                <div><strong>Applies when</strong> {ref.conditions}</div>
                {ref.exceptions.map((exception) => <div key={exception} style={{ color: 'var(--amber)' }}>{exception}</div>)}
              </div>
            );
          })}
        </details>
      )}
    </section>
  );
}

function CareerDetails({ msg }: { msg: AiChatMessage }) {
  const first = msg.reasoning?.[0];
  if (!first) return null;
  return (
    <section style={{ display: 'grid', gap: 7, fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
      <strong style={{ color: 'var(--text-main)' }}>Career and responsibilities</strong>
      <div>{first.observation}</div>
      {first.cancellation && <div>{first.cancellation}</div>}
      {msg.reasoning!.map((a) => {
        const timing = msg.timing?.find((t) => t.windowId === a.windowId);
        const { aligned, evaluated, missing } = a.periods;
        return (
          <div key={a.windowId ?? a.scope} style={{ display: 'grid', gap: 3, borderLeft: '2px solid var(--gold)', paddingLeft: 9 }}>
            <strong>{timing ? formatCompactDateRange(timing.startUtc, timing.endUtc)
              : a.scope === 'natal' ? 'Birth chart' : 'As of ' + a.asOf} · {a.grade} agreement</strong>
            <div>
              {a.scope !== 'natal' && (a.activity === 'reinforced' ? 'Multiple period families point to career activity. '
                : a.activity === 'active' ? 'One period family points to career activity. '
                : a.activity === 'indirect' ? 'The timing link is indirect. ' : '')}
              Overall support is {a.balance}.
            </div>
            {a.scope !== 'natal' && (
              <div style={{ color: 'var(--text-muted)' }}>
                {timing && <>Sampled {a.asOf} · </>}
                {evaluated ? <>{aligned} of {evaluated} period methods align</> : 'Period data unavailable'}
                {missing > 0 && evaluated > 0 ? `, ${missing} unavailable` : ''}
              </div>
            )}
            {a.support && <div>{a.support}</div>}
            {a.limitation !== a.alternative && <div style={{ color: 'var(--amber)' }}>{a.limitation}</div>}
          </div>
        );
      })}
      <div>{first.alternative}</div>
    </section>
  );
}

export const AiReadingCard: React.FC<AiReadingCardProps> = ({
  msg,
  isQuant = false,
  compact = false,
  onSendFollowUp,
  onCitationClick,
  onOpenJournal,
  onOpenDossier,
}) => {
  const [showProof, setShowProof] = useState<boolean>(isQuant);
  const [showSteps, setShowSteps] = useState<boolean>(false);
  const [reflectChoice, setReflectChoice] = useState<'yes' | 'no' | null>(null);

  const verdictStyle = getVerdictToneStyle(msg.verdict?.tone);
  const hasEngine = Boolean(msg.highlights?.engine?.trim());
  const hasBrake = Boolean(msg.highlights?.brake?.trim());
  const hasNextMove = Boolean(msg.highlights?.nextMove?.trim());
  const hasProof = Boolean(msg.reasoning?.length || msg.because?.length || msg.uncertainty);
  const limit = msg.reasoning?.[0]?.limitation;

  return (
    <article style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: compact ? 9 : 11 }}>
      {/* 1. Glanceable Top Strip: Verdict Pill + Collapsible Verified Signals */}
      {(msg.verdict || (msg.steps && msg.steps.length > 0)) && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {msg.verdict && (
              <span
                className="mono-num"
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: '3px 9px',
                  borderRadius: 999,
                  color: verdictStyle.color,
                  background: verdictStyle.bg,
                  border: `1px solid ${verdictStyle.border}`,
                  letterSpacing: '0.03em',
                }}
              >
                {msg.verdict.label}
                {msg.verdict.confidence ? ` · ${msg.verdict.confidence}` : ''}
              </span>
            )}
          </div>

          {msg.steps && msg.steps.length > 0 && (
            <button
              type="button"
              onClick={() => setShowSteps((v) => !v)}
              className="mono-num"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 10.5,
                color: 'var(--teal)',
                opacity: 0.9,
              }}
            >
              <CheckCircle2 size={11} />
              Checked {msg.steps.length} chart signal{msg.steps.length === 1 ? '' : 's'}
              {showSteps ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            </button>
          )}
        </div>
      )}

      {showSteps && msg.steps && msg.steps.length > 0 && (
        <div
          className="mono-num"
          style={{
            padding: '7px 11px',
            borderRadius: 8,
            background: 'var(--surface-panel)',
            border: '1px solid var(--border-subtle)',
            fontSize: 10.5,
            color: 'var(--teal)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '4px 12px',
          }}
        >
          {msg.steps.slice(0, 6).map((s, idx) => (
            <span key={idx}>✓ {s}</span>
          ))}
        </div>
      )}

      {/* 2. High-Impact Mirror Hook Headline */}
      {msg.headline && !msg.error && (
        <h3
          style={{
            margin: 0,
            fontFamily: 'var(--font-serif)',
            fontSize: compact ? 15.5 : 18.5,
            fontWeight: 600,
            lineHeight: 1.32,
            color: 'var(--text-main)',
            letterSpacing: '-0.01em',
          }}
        >
          {msg.headline}
        </h3>
      )}

      {/* 3. Concise Editorial Core Prose */}
      <div
        style={{
          fontSize: compact ? 13.5 : 14.5,
          lineHeight: compact ? 1.58 : 1.65,
          color: msg.error ? 'var(--amber)' : 'var(--text-main)',
        }}
      >
        {msg.error ? msg.text : renderFormattedProse(msg.text, compact)}
      </div>

      {/* 4. 2-Column Engine vs Brake Highlights (3-Second Visual Scan) */}
      {(hasEngine || hasBrake) && !msg.error && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              !compact && hasEngine && hasBrake ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)',
            gap: 8,
          }}
        >
          {hasEngine && (
            <div
              style={{
                padding: compact ? '8px 10px' : '9px 12px',
                borderRadius: 9,
                background: 'rgba(45, 212, 191, 0.06)',
                border: '1px solid rgba(45, 212, 191, 0.22)',
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
              }}
            >
              <span
                className="mono-num"
                style={{ fontSize: 10, fontWeight: 700, color: 'var(--teal)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                <Flame size={11} /> DRIVING YOU
              </span>
              <span style={{ fontSize: compact ? 12.2 : 12.8, lineHeight: 1.45, color: 'var(--text-secondary)' }}>
                {msg.highlights!.engine}
              </span>
            </div>
          )}
          {hasBrake && (
            <div
              style={{
                padding: compact ? '8px 10px' : '9px 12px',
                borderRadius: 9,
                background: 'rgba(245, 158, 11, 0.06)',
                border: '1px solid rgba(245, 158, 11, 0.22)',
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
              }}
            >
              <span
                className="mono-num"
                style={{ fontSize: 10, fontWeight: 700, color: 'var(--amber)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                <PauseCircle size={11} /> WATCH FOR
              </span>
              <span style={{ fontSize: compact ? 12.2 : 12.8, lineHeight: 1.45, color: 'var(--text-secondary)' }}>
                {msg.highlights!.brake}
              </span>
            </div>
          )}
        </div>
      )}

      {/* 5. Visual Timing Milestones Strip */}
      {msg.timing && msg.timing.length > 0 && !msg.error && (
        <div
          style={{
            borderRadius: 10,
            background: 'var(--surface-panel)',
            border: '1px solid var(--border-subtle)',
            padding: compact ? '9px 11px' : '11px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div className="mono-num" style={{ fontSize: 10, fontWeight: 700, color: 'var(--teal)', letterSpacing: '0.06em' }}>
            KEY WINDOWS
          </div>
          {msg.timing.slice(0, 5).map((t) => {
            const badge = getTimingBadgeStyle(t.summary);
            return (
              <div
                key={t.windowId}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 8,
                  paddingLeft: 9,
                  borderLeft: `2px solid ${badge.color}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap', flex: '1 1 180px' }}>
                  <span
                    className="mono-num"
                    style={{
                      fontSize: 9.5,
                      fontWeight: 700,
                      padding: '1px 5px',
                      borderRadius: 4,
                      color: badge.color,
                      background: badge.bg,
                    }}
                  >
                    {badge.label}
                  </span>
                  <span style={{ fontSize: compact ? 12.2 : 13, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    {t.summary}
                  </span>
                </div>
                <span
                  className="teal-badge mono-num"
                  title={`${String(t.startUtc).slice(0, 10)} → ${String(t.endUtc).slice(0, 10)}`}
                  style={{ fontSize: 10.5, whiteSpace: 'nowrap' }}
                >
                  {formatCompactDateRange(t.startUtc, t.endUtc)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* 6. Actionable Move Strip */}
      {hasNextMove && !msg.error && (
        <div
          style={{
            padding: compact ? '8px 10px' : '9px 13px',
            borderRadius: 9,
            background: 'rgba(212, 175, 55, 0.08)',
            border: '1px solid rgba(212, 175, 55, 0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: compact ? 12.5 : 13,
            color: 'var(--text-main)',
          }}
        >
          <Compass size={14} style={{ color: 'var(--gold)', flexShrink: 0 }} />
          <div>
            <strong className="mono-num" style={{ fontSize: 10.5, color: 'var(--gold)', marginRight: 6 }}>
              YOUR MOVE:
            </strong>
            <span>{msg.highlights!.nextMove}</span>
          </div>
        </div>
      )}

      {/* 7. Interactive 1-Tap Calibration / Reflect Bar */}
      {msg.reflect && !msg.error && (
        <div
          style={{
            padding: compact ? '8px 10px' : '10px 13px',
            borderRadius: 9,
            background: 'var(--surface-panel)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic', fontSize: compact ? 13 : 14, color: 'var(--text-main)', flex: '1 1 210px' }}>
            “{msg.reflect}”
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
            {reflectChoice ? (
              <span className="mono-num" style={{ fontSize: 10.5, color: 'var(--teal)' }}>
                {reflectChoice === 'yes' ? '✓ Calibration noted' : '✓ Adjusted lens'}
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setReflectChoice('yes');
                    onSendFollowUp(`Yes — "${msg.reflect}" resonates. What unlocks next from here?`);
                  }}
                  className="btn btn-outline"
                  style={{ fontSize: 11, padding: '3px 9px', borderRadius: 999 }}
                >
                  Spot on
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReflectChoice('no');
                    onSendFollowUp(`Not quite on "${msg.reflect}" — check D9/Chalit or alternate angle.`);
                  }}
                  className="btn btn-outline"
                  style={{ fontSize: 11, padding: '3px 9px', borderRadius: 999, color: 'var(--text-muted)' }}
                >
                  Slightly off
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Keep the main limitation in view even with the details closed. */}
      {limit && !msg.error && !msg.uncertainty?.includes(limit) && !msg.text.includes(limit) && (
        <div style={{ fontSize: 12, color: 'var(--amber)', lineHeight: 1.5 }}>{limit}</div>
      )}
      {hasProof && !msg.error && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              aria-expanded={showProof}
              onClick={() => setShowProof((v) => !v)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 11.5,
                fontWeight: 600,
                color: 'var(--gold)',
              }}
            >
              <Sparkles size={12} />
              Why this reading?
              {showProof ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>

            {onOpenJournal && (
              <button
                type="button"
                onClick={onOpenJournal}
                style={{ fontSize: 11, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                <BookOpen size={11} /> Save to Journal
              </button>
            )}
          </div>

          {!showProof && msg.uncertainty && (
            <div style={{ fontSize: 11.5, color: 'var(--amber)', lineHeight: 1.45 }}>
              <strong>Note:</strong> {msg.uncertainty}
            </div>
          )}

          {showProof && (
            <div
              style={{
                borderRadius: 9,
                background: 'var(--surface-panel)',
                border: '1px solid var(--border-subtle)',
                padding: compact ? '9px 11px' : '11px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
              }}
            >
              <CareerDetails msg={msg} />
              {msg.because?.slice(0, isQuant ? 6 : 5).map((b, i) => (
                <div key={i} style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                  <span>• {b.claim}</span>
                  {b.evidenceIds?.length > 0 && (
                    <span style={{ display: 'inline-flex', gap: 4, marginLeft: 6, flexWrap: 'wrap' }}>
                      {b.evidenceIds.slice(0, 2).map((evId) =>
                        onCitationClick ? (
                          <button
                            key={evId}
                            type="button"
                            className="citation-chip"
                            onClick={() => onCitationClick(b.claim, evId)}
                          >
                            {evId}
                          </button>
                        ) : (
                          <span key={evId} className="citation-chip">
                            {evId}
                          </span>
                        ),
                      )}
                    </span>
                  )}
                </div>
              ))}
              {msg.uncertainty && (
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--amber)',
                    lineHeight: 1.5,
                    borderTop: msg.because?.length ? '1px solid var(--border-subtle)' : 'none',
                    paddingTop: msg.because?.length ? 6 : 0,
                  }}
                >
                  <strong>Caveat:</strong> {msg.uncertainty}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {!msg.error && <ReferenceDetails msg={msg} />}

      {/* 9. Curiosity-Gap Follow-Up Chips & Recovery Actions */}
      {(msg.followUps?.length || msg.error || msg.mode === 'level2_fallback') && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', paddingTop: 2 }}>
          {!msg.error &&
            msg.followUps?.slice(0, 3).map((fu, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onSendFollowUp(fu)}
                className="btn btn-outline"
                style={{ fontSize: 11.5, padding: '5px 11px', borderRadius: 999, textAlign: 'left' }}
              >
                {fu} <ArrowUpRight size={11} style={{ color: 'var(--gold)' }} />
              </button>
            ))}
          {msg.error && msg.retryQuestion && (
            <button
              type="button"
              onClick={() => onSendFollowUp(msg.retryQuestion!)}
              className="btn btn-brass-soft"
              style={{ fontSize: 11.5 }}
            >
              <RefreshCw size={12} /> Retry
            </button>
          )}
          {msg.mode === 'level2_fallback' && onOpenDossier && (
            <button type="button" onClick={onOpenDossier} className="btn btn-outline" style={{ fontSize: 11.5 }}>
              Export Full LLM Dossier
            </button>
          )}
        </div>
      )}
    </article>
  );
};
