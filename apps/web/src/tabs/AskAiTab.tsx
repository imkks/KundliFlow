import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Send,
  Loader2,
  Trash2,
  Target,
  RefreshCw,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import {
  calculateVargaSign,
  SIGNS,
  type NatalChart,
  type VargaType,
  type VimshottariDashaTree,
  type AshtakvargaResult,
} from '@astro/engine';
import { NorthIndianChart, type ChartPlacement } from '../components/NorthIndianChart.tsx';
import { SouthIndianChart } from '../components/SouthIndianChart.tsx';
import { AskStarIcon, getPlanetGlyph } from '../components/StudioIcons.tsx';
import { useReading } from '../context/ReadingContext.tsx';
import { API_BASE_URL } from '../config.ts';
import { authHeaders } from '../services/apiClient.ts';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  retryQuestion?: string;
  mode?: string;
  because?: { claim: string; evidenceIds: string[] }[];
  timing?: { windowId: string; startUtc: string; endUtc: string; summary: string }[];
  uncertainty?: string;
  reflect?: string;
  followUps?: string[];
  steps?: string[];
  error?: boolean;
}

/**
 * Lightweight, XSS-safe inline formatter for paragraphs, `- ` bullets, and `**bold**` spans.
 */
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

function renderFormattedProse(text: string): React.ReactNode {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let bulletGroup: string[] = [];

  const flushBullets = (keyPrefix: string) => {
    if (bulletGroup.length === 0) return;
    blocks.push(
      <ul
        key={`ul-${keyPrefix}`}
        style={{
          margin: '6px 0 8px 0',
          padding: 0,
          listStyle: 'none',
          display: 'flex',
          flexDirection: 'column',
          gap: 7,
        }}
      >
        {bulletGroup.map((item, idx) => (
          <li
            key={idx}
            style={{
              display: 'grid',
              gridTemplateColumns: '12px minmax(0, 1fr)',
              gap: 8,
              alignItems: 'start',
              padding: '7px 11px',
              borderRadius: 8,
              background: 'var(--surface-panel)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <span style={{ color: 'var(--gold)', fontWeight: 700, lineHeight: 1.55 }}>•</span>
            <span style={{ lineHeight: 1.6 }}>{renderInlineBold(item)}</span>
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
    flushBullets(`p-${i}`);
    blocks.push(
      <p key={`p-${i}`} style={{ margin: '0 0 8px 0', lineHeight: 1.68 }}>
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
    return { label: 'PEAK', color: 'var(--teal)', bg: 'rgba(45, 212, 191, 0.12)' };
  }
  if (s.includes('caution') || s.includes('consolidat') || s.includes('brake') || s.includes('6/8')) {
    return { label: 'CAUTION', color: 'var(--amber)', bg: 'rgba(245, 158, 11, 0.12)' };
  }
  if (s.includes('inflection') || s.includes('ingress') || s.includes('shift') || s.includes('transition')) {
    return { label: 'INFLECTION', color: 'var(--gold)', bg: 'rgba(212, 175, 55, 0.12)' };
  }
  return { label: 'PHASE', color: 'var(--periwinkle)', bg: 'rgba(148, 163, 255, 0.12)' };
}

const CHAT_STORAGE_PREFIX = 'astro_copilot_chat_v2_';

const PLANET_CODES: Record<string, string> = {
  sun: 'Su',
  moon: 'Mo',
  mars: 'Ma',
  mercury: 'Me',
  jupiter: 'Ju',
  venus: 'Ve',
  saturn: 'Sa',
  rahu: 'Ra',
  ketu: 'Ke',
};

const HOUSE_NAMES: Record<number, string> = {
  1: 'Self & Vitality',
  2: 'Wealth & Voice',
  3: 'Courage & Skills',
  4: 'Home & Peace',
  5: 'Creativity & Focus',
  6: 'Work & Health',
  7: 'Love & Partnerships',
  8: 'Transformation',
  9: 'Wisdom & Fortune',
  10: 'Career & Calling',
  11: 'Gains & Ambition',
  12: 'Rest & Solitude',
};

const SIGN_LORDS: Record<number, string> = {
  0: 'mars',
  1: 'venus',
  2: 'mercury',
  3: 'moon',
  4: 'sun',
  5: 'mercury',
  6: 'venus',
  7: 'mars',
  8: 'jupiter',
  9: 'saturn',
  10: 'saturn',
  11: 'jupiter',
};

function detectChartContextFromText(text: string): { house?: number; planet?: string; varga?: 'D1' | 'D9' | 'D10' } {
  const lower = text.toLowerCase();
  const out: { house?: number; planet?: string; varga?: 'D1' | 'D9' | 'D10' } = {};

  if (/\bd10\b|dashamsha|career|promotion|job|work/.test(lower)) out.varga = 'D10';
  else if (/\bd9\b|navamsha|marriage|spouse|partner|love/.test(lower)) out.varga = 'D9';

  const houseMatch = lower.match(/\b(?:house\s*([1-9]|1[0-2])|h([1-9]|1[0-2])|([1-9]|1[0-2])(?:st|nd|rd|th)\s+house)\b/);
  if (houseMatch) {
    const num = Number(houseMatch[1] || houseMatch[2] || houseMatch[3]);
    if (num >= 1 && num <= 12) out.house = num;
  } else if (/career|job|work|promotion|recognition/.test(lower)) {
    out.house = 10;
  } else if (/marriage|love|partner|spouse|relationship/.test(lower)) {
    out.house = 7;
  } else if (/wealth|money|finance|income|savings/.test(lower)) {
    out.house = 2;
  } else if (/home|property|mother|peace|relocation/.test(lower)) {
    out.house = 4;
  }

  for (const p of ['saturn', 'jupiter', 'venus', 'mercury', 'mars', 'moon', 'sun', 'rahu', 'ketu']) {
    if (new RegExp(`\\b${p}\\b`).test(lower)) {
      out.planet = p;
      break;
    }
  }
  return out;
}

function buildVargaChartPlacements(natalChart: NatalChart, varga: VargaType): { lagnaIdx: number; placements: ChartPlacement[] } {
  const lagnaLon = natalChart.lagna?.lon ?? natalChart.grahas.moon.lon;
  const lagnaIdx = varga === 'D1' ? Math.floor(lagnaLon / 30) % 12 : calculateVargaSign(lagnaLon, varga);
  const bySign = new Map<number, ChartPlacement['items']>();
  bySign.set(lagnaIdx, [{ label: 'Asc', isLagna: true }]);

  for (const [id, g] of Object.entries(natalChart.grahas) as Array<[string, any]>) {
    const sIdx = varga === 'D1' ? g.signIndex : calculateVargaSign(g.lon, varga);
    const list = bySign.get(sIdx) ?? [];
    list.push({ label: PLANET_CODES[id] ?? id.slice(0, 2), isRetrograde: Boolean(g.isRetrograde) });
    bySign.set(sIdx, list);
  }

  return {
    lagnaIdx,
    placements: Array.from(bySign.entries()).map(([signIndex, items]) => ({ signIndex, items })),
  };
}

interface AskAiTabProps {
  apiBaseUrl?: string;
  profileId: string | null;
  profileName: string;
  natalChart: NatalChart;
  shadbala: any;
  ashtakvarga: AshtakvargaResult | null;
  dashas: VimshottariDashaTree | null;
  transits: any;
  chartStyle: 'north' | 'south';
  d1Placements: ChartPlacement[];
  onOpenDossier?: () => void;
}

export const AskAiTab: React.FC<AskAiTabProps> = ({
  apiBaseUrl = API_BASE_URL,
  profileId,
  profileName,
  natalChart,
  shadbala,
  ashtakvarga,
  dashas,
  transits,
  chartStyle,
  d1Placements,
  onOpenDossier,
}) => {
  const {
    askPrefill,
    setAskPrefill,
    isGuided,
    isQuant,
    selectedHouse,
    setSelectedHouse,
    selectedPlanet,
    setSelectedPlanet,
    openLifeEventModal,
    openKundliModule,
    setActiveTab,
  } = useReading();

  const [input, setInput] = useState('');
  const [deepMode, setDeepMode] = useState<boolean>(isQuant);
  const [sending, setSending] = useState(false);
  const [liveSteps, setLiveSteps] = useState<Array<{ id: string; text: string; kind: string }>>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [evidenceVarga, setEvidenceVarga] = useState<'D1' | 'D9' | 'D10'>('D1');

  const storageKey = `${CHAT_STORAGE_PREFIX}${profileId ?? 'guest'}`;
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isQuant) setDeepMode(true);
  }, [isQuant]);

  // Load persisted messages or hydrate from server once
  useEffect(() => {
    let cancelled = false;
    let hasLocal = false;
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        hasLocal = true;
        setMessages(parsed);
      } else {
        setMessages([]);
      }
    } catch {
      setMessages([]);
    }

    if (profileId && !hasLocal) {
      fetch(`${apiBaseUrl}/api/conversations/${encodeURIComponent(profileId)}`, {
        headers: authHeaders(),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (cancelled || !data || !Array.isArray(data.messages) || data.messages.length === 0) return;
          const serverMsgs: ChatMessage[] = data.messages.map((m: any, idx: number) => {
            const resp = m.structured?.response;
            return {
              id: m.id ?? `srv-${idx}`,
              role: m.role === 'user' ? 'user' : 'assistant',
              text: m.content ?? '',
              timestamp: m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
              mode: m.structured?.mode,
              because: Array.isArray(resp?.because) ? resp.because : undefined,
              timing: Array.isArray(resp?.timing) ? resp.timing : undefined,
              uncertainty: typeof resp?.uncertainty === 'string' && resp.uncertainty.trim() ? resp.uncertainty : undefined,
              reflect: typeof resp?.reflect === 'string' && resp.reflect.trim() ? resp.reflect : undefined,
              followUps: Array.isArray(resp?.followUps) ? resp.followUps : undefined,
            };
          });
          setMessages(serverMsgs);
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [profileId, apiBaseUrl, storageKey]);

  useEffect(() => {
    if (askPrefill) {
      setInput(askPrefill);
      const detected = detectChartContextFromText(askPrefill);
      if (detected.house) setSelectedHouse(detected.house);
      if (detected.planet) setSelectedPlanet(detected.planet);
      if (detected.varga) setEvidenceVarga(detected.varga);
      setAskPrefill('');
    }
  }, [askPrefill, setAskPrefill, setSelectedHouse, setSelectedPlanet]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore
    }
  }, [messages, storageKey]);

  useEffect(() => {
    setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  }, [messages.length, sending]);

  // Active Dasha snapshot for right evidence pane
  const activeDasha = useMemo(() => {
    const nowIso = new Date().toISOString();
    const md = dashas?.periods?.find((p) => nowIso >= p.startDateIso && nowIso < p.endDateIso) ?? dashas?.periods?.[0];
    const ad = md?.subPeriods?.find((a) => nowIso >= a.startDateIso && nowIso < a.endDateIso) ?? md?.subPeriods?.[0];
    if (!md) return null;
    const startMs = new Date(ad?.startDateIso ?? md.startDateIso).getTime();
    const endMs = new Date(ad?.endDateIso ?? md.endDateIso).getTime();
    const pct = endMs > startMs ? Math.max(0, Math.min(100, Math.round(((Date.now() - startMs) / (endMs - startMs)) * 100))) : 50;
    return {
      mdLord: md.lord,
      adLord: ad?.lord ?? null,
      endLabel: (ad?.endDateIso ?? md.endDateIso).slice(0, 7),
      pct,
    };
  }, [dashas]);

  const sendQuestion = async (rawQ?: string) => {
    const q = (rawQ ?? input).trim();
    if (!q || sending) return;

    const detected = detectChartContextFromText(q);
    if (detected.house) setSelectedHouse(detected.house);
    if (detected.planet) setSelectedPlanet(detected.planet);
    if (detected.varga) setEvidenceVarga(detected.varga);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);
    setLiveSteps([{ id: 'init', text: 'Querying verified Swiss Ephemeris & Jyotish rules…', kind: 'trace' }]);

    const collectedToolSteps: string[] = [];

    try {
      const res = await fetch(`${apiBaseUrl}/api/ask`, {
        method: 'POST',
        headers: authHeaders({
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        }),
        body: JSON.stringify(
          profileId
            ? { profileId, question: q, deepMode: deepMode || isQuant, deep: deepMode || isQuant }
            : { natal: natalChart, shadbala, ashtakvarga, dashas, transits, question: q, deepMode: deepMode || isQuant, deep: deepMode || isQuant },
        ),
      });
      if (!res.ok) throw new Error(`API HTTP ${res.status}`);

      let finalData: any = null;
      const contentType = res.headers.get('content-type') || '';

      if (contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let currentEvent = 'message';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line) {
              currentEvent = 'message';
              continue;
            }
            if (line.startsWith('event:')) {
              currentEvent = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              const jsonStr = line.slice(5).trim();
              try {
                const payload = JSON.parse(jsonStr);
                if (currentEvent === 'result') {
                  finalData = payload;
                } else if (currentEvent === 'error') {
                  throw new Error(payload?.error || 'Stream error');
                } else if (payload?.message) {
                  if (currentEvent === 'tool_call') collectedToolSteps.push(String(payload.message));
                  setLiveSteps((prev) => {
                    const filtered = prev.filter((s) => s.id !== 'init');
                    if (filtered.some((s) => s.text === payload.message)) return filtered;
                    return [...filtered, { id: `${Date.now()}-${Math.random()}`, text: String(payload.message), kind: currentEvent }];
                  });
                }
              } catch (parseErr: any) {
                if (currentEvent === 'error') throw parseErr;
              }
            }
          }
        }
      } else {
        finalData = await res.json();
      }

      const data = finalData ?? {};
      const resp = data.response ?? {};
      const answerText = resp.answer || 'No response received.';
      const ansCtx = detectChartContextFromText(answerText);
      if (ansCtx.house) setSelectedHouse(ansCtx.house);
      if (ansCtx.planet) setSelectedPlanet(ansCtx.planet);

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: answerText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        mode: data.mode,
        because: resp.because,
        timing: resp.timing,
        uncertainty: typeof resp.uncertainty === 'string' && resp.uncertainty.trim() ? resp.uncertainty : undefined,
        reflect: resp.reflect,
        followUps: resp.followUps,
        steps: collectedToolSteps.length > 0 ? collectedToolSteps : undefined,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: `Could not reach Astoraya AI (${err?.message ?? 'offline'}). Verify @astro/api is running on port 8787.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          retryQuestion: q,
          error: true,
        },
      ]);
    } finally {
      setSending(false);
      setLiveSteps([]);
    }
  };

  // Compute live right-pane chart placements
  const lagnaSignIdx = natalChart.lagna?.signIndex ?? natalChart.grahas.moon.signIndex;
  const activeVargaChart = useMemo(() => {
    if (evidenceVarga === 'D1') return { lagnaIdx: lagnaSignIdx, placements: d1Placements };
    return buildVargaChartPlacements(natalChart, evidenceVarga);
  }, [evidenceVarga, lagnaSignIdx, d1Placements, natalChart]);

  const focusedSignIdx = (lagnaSignIdx + (selectedHouse - 1)) % 12;
  const focusedSignName = SIGNS[focusedSignIdx] ?? 'Aries';
  const focusedLord = SIGN_LORDS[focusedSignIdx] ?? 'sun';
  const focusedLordDetail = (natalChart.grahas as any)?.[focusedLord];
  const lordPlacedHouse: number | undefined = focusedLordDetail?.houses?.houseFromLagna;
  const focusedSav: number | undefined = ashtakvarga?.sarva?.[focusedSignIdx];

  const starterPrompts = useMemo(
    () => [
      {
        tag: 'CAREER · H10',
        title: 'Why has career momentum felt uneven, and when does clarity accelerate?',
        prompt: isGuided
          ? 'In plain everyday language, what does my 10th house and current Dasha show about my career momentum over the next 12 months?'
          : 'Analyze my 10th house, 10th lord, D10 Dashamsha, and current Dasha/Saturn transit for career momentum and upcoming shift windows.',
      },
      {
        tag: 'ACTIVE CHAPTER',
        title: `What is my ${activeDasha ? `${activeDasha.mdLord.toUpperCase()}–${(activeDasha.adLord ?? '').toUpperCase()}` : 'current'} Dasha activating right now?`,
        prompt: 'What is my active Vimshottari Mahadasha and Antardasha activating right now, and how should I align my energy?',
      },
      {
        tag: 'LOVE · D9',
        title: 'What do my 7th house and Navamsha reveal about partnerships?',
        prompt: 'What do my 7th house, Venus/Jupiter, and D9 Navamsha reveal about relationships and partnership harmony?',
      },
      {
        tag: 'TODAY · TIMING',
        title: 'How should I pace my decisions and focus today?',
        prompt: 'How should I plan today given my Moon transit, active Hora, and current time quality?',
      },
    ],
    [activeDasha, isGuided],
  );

  return (
    <div className="ask-split">
      {/* LEFT PANE: Grounded Jyotish Dialogue */}
      <section
        style={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          height: '100%',
          borderRight: '1px solid var(--border-subtle)',
          background: 'var(--bg-canvas)',
        }}
      >
        {/* Conversation Control Strip */}
        <div
          style={{
            padding: '10px 22px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            background: 'rgba(12, 13, 18, 0.65)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AskStarIcon size={16} style={{ color: 'var(--gold)' }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-main)' }}>
              Jyotish Copilot
            </span>
            <span className="mono-num" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              · {profileName.split(' ')[0]}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="lens-switcher" style={{ padding: 2 }}>
              <button
                type="button"
                onClick={() => setDeepMode(false)}
                className={`lens-btn ${!deepMode && !isQuant ? 'active-standard' : ''}`}
                style={{ minHeight: 22, padding: '2px 9px', fontSize: 11 }}
              >
                Fast
              </button>
              <button
                type="button"
                onClick={() => setDeepMode(true)}
                className={`lens-btn ${deepMode || isQuant ? 'active-detailed' : ''}`}
                style={{ minHeight: 22, padding: '2px 9px', fontSize: 11 }}
              >
                ✦ Deep Jyotish
              </button>
            </div>

            <button
              type="button"
              onClick={() => openLifeEventModal()}
              className="btn btn-outline"
              style={{ padding: '4px 10px', fontSize: 11.5 }}
            >
              <Calendar size={12} style={{ color: 'var(--teal)' }} /> Validate Date
            </button>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                title="Clear conversation"
                style={{ padding: 5, color: 'var(--text-muted)', borderRadius: 6 }}
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Dialogue Area */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '22px 26px',
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
          }}
        >
          {messages.length === 0 ? (
            <div style={{ margin: 'auto 0', maxWidth: 640, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div>
                <div className="eyebrow" style={{ color: 'var(--gold)', marginBottom: 8 }}>
                  GROUNDED IN YOUR VERIFIED EPHEMERIS
                </div>
                <h2 className="editorial-title" style={{ fontSize: 30, lineHeight: 1.22, color: 'var(--text-main)' }}>
                  Ask anything about your chart, timing, or a turning point in life.
                </h2>
                <p style={{ marginTop: 8, fontSize: 13.5, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                  Every answer cross-checks your D1, Navamsha, Dashas, and active transits — and highlights the exact house &amp; planets in the live evidence pane beside you.
                </p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
                {starterPrompts.map((item) => (
                  <button
                    key={item.tag}
                    type="button"
                    onClick={() => sendQuestion(item.prompt)}
                    style={{
                      textAlign: 'left',
                      padding: '14px 15px',
                      borderRadius: 10,
                      background: 'var(--surface-panel)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      transition: 'border-color 0.15s ease, background 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'var(--gold-border)';
                      e.currentTarget.style.background = 'var(--surface-elevated)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'var(--border-subtle)';
                      e.currentTarget.style.background = 'var(--surface-panel)';
                    }}
                  >
                    <span className="mono-num" style={{ fontSize: 10, color: 'var(--gold)', letterSpacing: '0.06em' }}>
                      {item.tag}
                    </span>
                    <span style={{ fontSize: 13, lineHeight: 1.45, color: 'var(--text-main)', fontWeight: 500 }}>
                      {item.title}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start',
                }}
              >
                {msg.role === 'user' ? (
                  <div
                    style={{
                      maxWidth: '84%',
                      padding: '12px 16px',
                      borderRadius: 12,
                      background: 'var(--surface-elevated)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div className="mono-num" style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>
                      {profileName.toUpperCase()} · {msg.timestamp}
                    </div>
                    <div style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--text-main)' }}>{msg.text}</div>
                  </div>
                ) : (
                  <article style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {/* Monospace verification trace */}
                    {msg.steps && msg.steps.length > 0 && (
                      <div
                        className="mono-num"
                        style={{
                          padding: '7px 12px',
                          borderRadius: 8,
                          background: 'var(--surface-panel)',
                          border: '1px solid var(--border-subtle)',
                          fontSize: 11,
                          color: 'var(--teal)',
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '6px 14px',
                        }}
                      >
                        {msg.steps.slice(0, 4).map((s, idx) => (
                          <span key={idx}>✓ {s}</span>
                        ))}
                      </div>
                    )}

                    {/* Main editorial prose (formatted paragraphs, timeline bullets & bold emphasis) */}
                    <div
                      style={{
                        fontSize: 14.5,
                        lineHeight: 1.68,
                        color: msg.error ? 'var(--amber)' : 'var(--text-main)',
                      }}
                    >
                      {msg.error ? msg.text : renderFormattedProse(msg.text)}
                    </div>

                    {/* Structured Synthesis Card (CHART BASIS / TIMING / NUANCE / REFLECT) */}
                    {(msg.because?.length || msg.timing?.length || msg.uncertainty || msg.reflect) && (
                      <div
                        style={{
                          borderRadius: 10,
                          background: 'var(--surface-panel)',
                          border: '1px solid var(--border-subtle)',
                          overflow: 'hidden',
                        }}
                      >
                        {msg.because && msg.because.length > 0 && (
                          <div style={{ padding: '12px 15px', borderBottom: msg.timing?.length || msg.uncertainty || msg.reflect ? '1px solid var(--border-subtle)' : 'none', display: 'grid', gridTemplateColumns: '92px minmax(0,1fr)', gap: 12 }}>
                            <div className="mono-num" style={{ fontSize: 10.5, color: 'var(--gold)', fontWeight: 600, paddingTop: 2 }}>
                              ┃ CHART BASIS
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                              {msg.because.slice(0, 4).map((b, i) => (
                                <div key={i} style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                                  <span>{b.claim}</span>
                                  {b.evidenceIds?.length > 0 && (
                                    <span style={{ display: 'inline-flex', gap: 5, marginLeft: 6, flexWrap: 'wrap' }}>
                                      {b.evidenceIds.slice(0, 2).map((evId) => (
                                        <button
                                          key={evId}
                                          type="button"
                                          className="citation-chip"
                                          onClick={() => {
                                            const ctx = detectChartContextFromText(`${b.claim} ${evId}`);
                                            if (ctx.house) setSelectedHouse(ctx.house);
                                            if (ctx.planet) setSelectedPlanet(ctx.planet);
                                            if (ctx.varga) setEvidenceVarga(ctx.varga);
                                          }}
                                        >
                                          {evId}
                                        </button>
                                      ))}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {msg.timing && msg.timing.length > 0 && (
                          <div style={{ padding: '12px 15px', borderBottom: msg.uncertainty || msg.reflect ? '1px solid var(--border-subtle)' : 'none', display: 'grid', gridTemplateColumns: '92px minmax(0,1fr)', gap: 12 }}>
                            <div className="mono-num" style={{ fontSize: 10.5, color: 'var(--teal)', fontWeight: 600, paddingTop: 2 }}>
                              ┃ TIMING
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                              {msg.timing.slice(0, 4).map((t) => {
                                const badge = getTimingBadgeStyle(t.summary);
                                return (
                                  <div key={t.windowId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flex: '1 1 220px', flexWrap: 'wrap' }}>
                                      <span
                                        className="mono-num"
                                        style={{
                                          fontSize: 9.5,
                                          fontWeight: 700,
                                          padding: '2px 6px',
                                          borderRadius: 4,
                                          color: badge.color,
                                          background: badge.bg,
                                          letterSpacing: '0.04em',
                                        }}
                                      >
                                        {badge.label}
                                      </span>
                                      <span style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.45 }}>{t.summary}</span>
                                    </div>
                                    <span className="teal-badge mono-num" style={{ fontSize: 10.5, whiteSpace: 'nowrap' }}>
                                      {String(t.startUtc).slice(0, 10)} → {String(t.endUtc).slice(0, 10)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {msg.uncertainty && (
                          <div style={{ padding: '11px 15px', borderBottom: msg.reflect ? '1px solid var(--border-subtle)' : 'none', display: 'grid', gridTemplateColumns: '92px minmax(0,1fr)', gap: 12 }}>
                            <div className="mono-num" style={{ fontSize: 10.5, color: 'var(--amber)', fontWeight: 600, paddingTop: 2 }}>
                              ┃ NUANCE
                            </div>
                            <div style={{ fontSize: 12.8, lineHeight: 1.55, color: 'var(--text-secondary)' }}>
                              {msg.uncertainty}
                            </div>
                          </div>
                        )}

                        {msg.reflect && (
                          <div style={{ padding: '12px 15px', display: 'grid', gridTemplateColumns: '92px minmax(0,1fr)', gap: 12 }}>
                            <div className="mono-num" style={{ fontSize: 10.5, color: 'var(--periwinkle)', fontWeight: 600, paddingTop: 2 }}>
                              ┃ REFLECT
                            </div>
                            <div style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic', fontSize: 14.5, color: 'var(--text-main)' }}>
                              “{msg.reflect}”
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Action & Follow-Up Row */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                      {msg.followUps?.slice(0, 3).map((fu, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => sendQuestion(fu)}
                          className="btn btn-outline"
                          style={{ fontSize: 11.5, padding: '5px 11px', borderRadius: 999 }}
                        >
                          <Sparkles size={11} style={{ color: 'var(--gold)' }} /> {fu}
                        </button>
                      ))}
                      {msg.error && msg.retryQuestion && (
                        <button
                          type="button"
                          onClick={() => sendQuestion(msg.retryQuestion)}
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
                      {!msg.error && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('journal')}
                          style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 6px' }}
                        >
                          <BookOpen size={11} /> Save note in Journal
                        </button>
                      )}
                    </div>
                  </article>
                )}
              </div>
            ))
          )}

          {/* Live Streaming Verification Trace */}
          {sending && (
            <div
              style={{
                padding: '12px 15px',
                borderRadius: 10,
                background: 'var(--surface-panel)',
                border: '1px solid var(--gold-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--gold)', fontWeight: 600 }}>
                <Loader2 size={13} className="spin" /> Tracing chart evidence…
              </div>
              {liveSteps.map((s) => (
                <div key={s.id} className="mono-num" style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <CheckCircle2 size={11} style={{ color: 'var(--teal)' }} /> {s.text}
                </div>
              ))}
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Anchored Bottom Glassmorphic Composer */}
        <div style={{ padding: '14px 22px 16px', borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-rail)' }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 10px 8px 12px',
              borderRadius: 12,
              background: 'var(--surface-panel)',
              border: '1px solid var(--border-strong)',
            }}
          >
            <button
              type="button"
              onClick={() => openLifeEventModal()}
              className="btn btn-outline"
              style={{ padding: '5px 10px', fontSize: 11.5, borderRadius: 8 }}
              title="Pick a life event date to analyze"
            >
              <Target size={12} style={{ color: 'var(--teal)' }} /> Event Date
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your chart, career timing, transits, or a life event…"
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: 'var(--text-main)',
                fontSize: 13.5,
              }}
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send question"
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: sending || !input.trim() ? 'var(--surface-elevated)' : 'var(--gold)',
                color: sending || !input.trim() ? 'var(--text-muted)' : '#161106',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                transition: 'all 0.15s ease',
              }}
            >
              {sending ? <Loader2 size={15} className="spin" /> : <Send size={14} />}
            </button>
          </form>
          <div className="mono-num" style={{ marginTop: 7, display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: 'var(--text-muted)' }}>
            <span>Grounded in Parashara Hora Shastra · Swiss Ephemeris · SAV</span>
            <span>Enter to send</span>
          </div>
        </div>
      </section>

      {/* RIGHT PANE: Live Synchronized Chart & Evidence Canvas */}
      <aside
        style={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          height: '100%',
          overflowY: 'auto',
          background: '#0d0e14',
          padding: '16px 22px 20px',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--gold)' }} />
            <span className="eyebrow" style={{ color: 'var(--text-secondary)' }}>Live Referenced Evidence</span>
          </div>
          <div className="lens-switcher" style={{ padding: 2 }}>
            {(['D1', 'D10', 'D9'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setEvidenceVarga(v)}
                className={`lens-btn ${evidenceVarga === v ? 'active-detailed' : ''}`}
                style={{ minHeight: 22, padding: '2px 9px', fontSize: 11 }}
              >
                {v === 'D1' ? 'D1 Rashi' : v === 'D10' ? 'D10 Career' : 'D9 Navamsha'}
              </button>
            ))}
          </div>
        </div>

        {/* Synchronized Interactive Chart */}
        <div
          className="bento-panel-well"
          style={{
            padding: '18px 16px 14px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span className="editorial-title" style={{ fontSize: 16, fontStyle: 'italic', color: 'var(--text-main)' }}>
              {evidenceVarga === 'D1' ? 'Birth Chart (Lagna Kundli)' : evidenceVarga === 'D10' ? 'Dashamsha (Career D10)' : 'Navamsha (Dharma D9)'}
            </span>
            <span className="mono-num" style={{ fontSize: 11, color: 'var(--gold)' }}>
              Focus: H{selectedHouse} · {focusedSignName.slice(0, 3).toUpperCase()}
            </span>
          </div>

          {chartStyle === 'north' ? (
            <NorthIndianChart
              lagnaSignIndex={activeVargaChart.lagnaIdx}
              placements={activeVargaChart.placements}
              selectedHouse={selectedHouse}
              highlightHouse={evidenceVarga === 'D1' ? lordPlacedHouse : undefined}
              selectedPlanet={selectedPlanet}
              maxWidth={340}
              onSelectHouse={(h) => setSelectedHouse(h)}
              onSelectPlanet={(p) => setSelectedPlanet(p)}
            />
          ) : (
            <SouthIndianChart
              lagnaSignIndex={activeVargaChart.lagnaIdx}
              placements={activeVargaChart.placements}
              selectedHouse={selectedHouse}
              highlightHouse={evidenceVarga === 'D1' ? lordPlacedHouse : undefined}
              selectedPlanet={selectedPlanet}
              maxWidth={340}
              onSelectHouse={(h) => setSelectedHouse(h)}
              onSelectPlanet={(p) => setSelectedPlanet(p)}
            />
          )}
        </div>

        {/* Synchronized Bottom Evidence Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
          <div className="bento-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="mono-num" style={{ fontSize: 10.5, color: 'var(--gold)' }}>
                H{selectedHouse} · {focusedSignName.toUpperCase()}
              </span>
              {typeof focusedSav === 'number' && (
                <span className="mono-num" style={{ fontSize: 11, color: focusedSav >= 28 ? 'var(--teal)' : 'var(--amber)' }}>
                  SAV {focusedSav}
                </span>
              )}
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-main)' }}>
              {HOUSE_NAMES[selectedHouse]}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              Lord: <strong style={{ color: 'var(--text-main)', textTransform: 'capitalize' }}>{getPlanetGlyph(focusedLord)} {focusedLord}</strong>
              {lordPlacedHouse ? ` placed in H${lordPlacedHouse}` : ''}
              {focusedLordDetail?.dignity ? ` (${focusedLordDetail.dignity})` : ''}.
            </div>
          </div>

          <div className="bento-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="eyebrow">Active Timing</span>
              {activeDasha && (
                <span className="mono-num" style={{ fontSize: 10.5, color: 'var(--teal)' }}>
                  {activeDasha.pct}% elapsed
                </span>
              )}
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-main)', textTransform: 'capitalize' }}>
              {activeDasha ? `${activeDasha.mdLord} MD / ${activeDasha.adLord ?? '—'} AD` : 'Vimshottari Active'}
            </div>
            {activeDasha && (
              <>
                <div style={{ height: 4, borderRadius: 99, background: 'var(--surface-elevated)', overflow: 'hidden' }}>
                  <div style={{ width: `${activeDasha.pct}%`, height: '100%', background: 'linear-gradient(90deg, var(--teal), var(--gold))' }} />
                </div>
                <div className="mono-num" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                  Sub-period ends {activeDasha.endLabel}
                </div>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => openKundliModule('charts')}
          className="btn btn-outline"
          style={{ width: '100%', justifyContent: 'center', padding: '10px 14px', fontSize: 12 }}
        >
          Open Full Chart &amp; Calculations in Kundli Studio <ArrowUpRight size={13} />
        </button>
      </aside>
    </div>
  );
};
