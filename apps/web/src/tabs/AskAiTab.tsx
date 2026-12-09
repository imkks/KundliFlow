import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Send,
  Loader2,
  Trash2,
  Target,
  ArrowUpRight,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  MessageSquare,
  Compass,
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
import { AiReadingCard, type AiChatMessage } from '../components/AiReadingCard.tsx';
import { AskStarIcon, getPlanetGlyph } from '../components/StudioIcons.tsx';
import { useReading } from '../context/ReadingContext.tsx';
import { API_BASE_URL } from '../config.ts';
import { authHeaders } from '../services/apiClient.ts';

type ChatMessage = AiChatMessage;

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
  const [streamingPreview, setStreamingPreview] = useState<{
    headline?: string;
    verdict?: { label: string; tone?: string; confidence?: string };
    answer?: string;
  } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [evidenceVarga, setEvidenceVarga] = useState<'D1' | 'D9' | 'D10'>('D1');
  const [mobilePane, setMobilePane] = useState<'chat' | 'chart'>('chat');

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
              headline: typeof resp?.headline === 'string' && resp.headline.trim() ? resp.headline : undefined,
              verdict: resp?.verdict,
              highlights: resp?.highlights,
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
    setMobilePane('chat');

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
                } else if (currentEvent === 'partial' && payload?.data) {
                  setStreamingPreview(payload.data);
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
        headline: typeof resp.headline === 'string' && resp.headline.trim() ? resp.headline : undefined,
        verdict: resp.verdict,
        highlights: resp.highlights,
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
      setStreamingPreview(null);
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
        className={`ask-chat-pane ${mobilePane !== 'chat' ? 'is-mobile-hidden' : ''}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          height: '100%',
          overflow: 'hidden',
          borderRight: '1px solid var(--border-subtle)',
          background: 'var(--bg-canvas)',
        }}
      >
        {/* Conversation Control Strip */}
        <div
          className="ask-control-strip"
          style={{
            padding: '10px 22px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            flexShrink: 0,
            background: 'rgba(12, 13, 18, 0.65)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <AskStarIcon size={16} style={{ color: 'var(--gold)', flexShrink: 0 }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap' }}>
              Jyotish Copilot
            </span>
            <span className="mono-num ask-desktop-inline" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              · {profileName.split(' ')[0]}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, flexWrap: 'wrap' }}>
            {/* Mobile / Tablet Pane Toggle so chart never buries the chat composer */}
            <div className="lens-switcher ask-mobile-only" style={{ padding: 2 }} role="tablist" aria-label="Switch between Chat and Chart">
              <button
                type="button"
                role="tab"
                aria-selected={mobilePane === 'chat'}
                onClick={() => setMobilePane('chat')}
                className={`lens-btn ${mobilePane === 'chat' ? 'active-standard' : ''}`}
                style={{ minHeight: 22, padding: '2px 8px', fontSize: 11 }}
              >
                <MessageSquare size={11} /> Chat
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobilePane === 'chart'}
                onClick={() => setMobilePane('chart')}
                className={`lens-btn ${mobilePane === 'chart' ? 'active-detailed' : ''}`}
                style={{ minHeight: 22, padding: '2px 8px', fontSize: 11 }}
              >
                <Compass size={11} /> Chart · H{selectedHouse}
              </button>
            </div>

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
                ✦ Deep<span className="ask-desktop-inline"> Jyotish</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => openLifeEventModal()}
              className="btn btn-outline"
              style={{ padding: '4px 9px', fontSize: 11.5 }}
              title="Validate Past or Future Event Date"
            >
              <Calendar size={12} style={{ color: 'var(--teal)' }} />
              <span className="ask-desktop-inline"> Validate Date</span>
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
          className="ask-dialogue-scroll"
          style={{
            flex: '1 1 0%',
            minHeight: 0,
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            padding: '22px 26px',
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
          }}
        >
          {messages.length === 0 ? (
            <div style={{ margin: 'auto 0', maxWidth: 640, display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div>
                <div className="eyebrow" style={{ color: 'var(--gold)', marginBottom: 8 }}>
                  GROUNDED IN YOUR VERIFIED EPHEMERIS
                </div>
                <h2 className="editorial-title ask-welcome-title" style={{ fontSize: 30, lineHeight: 1.22, color: 'var(--text-main)' }}>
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
                  <AiReadingCard
                    msg={msg}
                    isQuant={isQuant}
                    onSendFollowUp={(q) => sendQuestion(q)}
                    onCitationClick={(claim, evId) => {
                      const ctx = detectChartContextFromText(`${claim} ${evId}`);
                      if (ctx.house) setSelectedHouse(ctx.house);
                      if (ctx.planet) setSelectedPlanet(ctx.planet);
                      if (ctx.varga) setEvidenceVarga(ctx.varga);
                      if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1120px)').matches) {
                        setMobilePane('chart');
                      }
                    }}
                    onOpenJournal={() => setActiveTab('journal')}
                    onOpenDossier={onOpenDossier}
                  />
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
                <Loader2 size={13} className="spin" /> {streamingPreview?.answer ? 'Streaming & verifying citations…' : 'Tracing chart evidence…'}
              </div>
              {streamingPreview?.headline && (
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-main)', marginTop: 2 }}>
                  {streamingPreview.headline}
                </div>
              )}
              {streamingPreview?.answer && (
                <div style={{ fontSize: 12.5, lineHeight: 1.55, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>
                  {streamingPreview.answer}
                </div>
              )}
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
        <div
          className="ask-composer-bar"
          style={{
            padding: '14px 22px 16px',
            borderTop: '1px solid var(--border-subtle)',
            background: 'var(--bg-rail)',
            flexShrink: 0,
          }}
        >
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
              style={{ padding: '6px 9px', fontSize: 11.5, borderRadius: 8, flexShrink: 0 }}
              title="Pick a life event date to analyze"
              aria-label="Pick a life event date to analyze"
            >
              <Target size={13} style={{ color: 'var(--teal)' }} />
              <span className="ask-desktop-inline"> Event Date</span>
            </button>
            <input
              type="text"
              className="ask-composer-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onFocus={() => setTimeout(() => endRef.current?.scrollIntoView({ block: 'nearest' }), 180)}
              placeholder="Ask about your chart, career, transits…"
              style={{
                flex: 1,
                minWidth: 0,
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
                width: 36,
                height: 36,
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
          <div className="mono-num ask-composer-meta" style={{ marginTop: 7, display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: 'var(--text-muted)' }}>
            <span>Grounded in Parashara Hora Shastra · Swiss Ephemeris · SAV</span>
            <span>Enter to send</span>
          </div>
        </div>
      </section>

      {/* RIGHT PANE: Live Synchronized Chart & Evidence Canvas */}
      <aside
        className={`ask-evidence-pane ${mobilePane !== 'chart' ? 'is-mobile-hidden' : ''}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          height: '100%',
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          background: '#0d0e14',
          padding: '16px 22px 20px',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={() => setMobilePane('chat')}
              className="btn btn-brass-soft ask-mobile-only"
              style={{ padding: '4px 10px', fontSize: 11.5 }}
            >
              <ArrowLeft size={12} /> Chat
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--gold)' }} />
              <span className="eyebrow" style={{ color: 'var(--text-secondary)' }}>Live Referenced Evidence</span>
            </div>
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
        <div className="ask-evidence-cards">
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
