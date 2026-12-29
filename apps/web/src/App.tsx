import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Route,
  BookOpen,
  User,
  Printer,
  HardDrive,
  Bot,
  WifiOff,
  Share2,
  Search,
  LogIn,
  LogOut,
  Plus,
  Trash2,
  Settings,
  ChevronDown,
  Download,
  Sparkles,
} from 'lucide-react';
import {
  calculateVargaSign,
  type NatalChart,
  type DayView,
  type HourScore,
  type VargaType,
  type AvakahadaDetails,
  type AshtakvargaResult,
  type ChalitChart,
  type VimshottariDashaTree,
  type YoginiDashaTree,
  type CharaDashaTree,
  type ShadbalaResult,
  type AyanamsaId,
  type LlmDossierInput,
  type SubjectiveLog,
} from '@astro/engine';
import { CITIES } from '@astro/content';
import { type ChartPlacement } from './components/NorthIndianChart.tsx';
import { OnboardingModal, type UserProfileInput } from './components/OnboardingModal.tsx';
import { FirstVisitOnboarding } from './components/FirstVisitOnboarding.tsx';
import { AuthOnboardingGate } from './components/AuthOnboardingGate.tsx';
import { ThemeToggle } from './components/ThemeToggle.tsx';
import { useTheme } from './hooks/useTheme.ts';
import {
  BrandDiamondEmblem,
  TodayHorizonIcon,
  AskStarIcon,
  KundliDiamondIcon,
  JournalAlmanacIcon,
} from './components/StudioIcons.tsx';
import { type JournalEntry } from './components/JournalExplorer.tsx';
import {
  ReadingProvider,
  useReading,
  LENS_META,
  type MainTab,
  type ReadingDepth,
} from './context/ReadingContext.tsx';
import { TodayTab } from './tabs/TodayTab.tsx';
import { AskAiTab } from './tabs/AskAiTab.tsx';
import { KundliTab } from './tabs/KundliTab.tsx';
import { watchMilestoneSync } from './utils/lifeEventsStore.ts';
import { JournalTab } from './tabs/JournalTab.tsx';
import { API_BASE_URL } from './config.ts';

// Lazy-load secondary, calculation-matrix, and report modals to keep initial JS lean
const PrintableNatalReport = React.lazy(() =>
  import('./components/PrintableNatalReport.tsx').then((m) => ({ default: m.PrintableNatalReport }))
);
const DataSovereigntyModal = React.lazy(() =>
  import('./components/DataSovereigntyModal.tsx').then((m) => ({ default: m.DataSovereigntyModal }))
);
const LlmDossierModal = React.lazy(() =>
  import('./components/LlmDossierModal.tsx').then((m) => ({ default: m.LlmDossierModal }))
);
const PlainEnglishExplainerModal = React.lazy(() =>
  import('./components/PlainEnglishExplainerModal.tsx').then((m) => ({ default: m.PlainEnglishExplainerModal }))
);
const ShareBlueprintModal = React.lazy(() =>
  import('./components/ShareBlueprintModal.tsx').then((m) => ({ default: m.ShareBlueprintModal }))
);
const CommandPaletteModal = React.lazy(() =>
  import('./components/CommandPaletteModal.tsx').then((m) => ({ default: m.CommandPaletteModal }))
);
const GoogleAuthModal = React.lazy(() =>
  import('./components/GoogleAuthModal.tsx').then((m) => ({ default: m.GoogleAuthModal }))
);
const LifeTab = React.lazy(() => import('./tabs/LifeTab.tsx'));
const LifeEventModal = React.lazy(() =>
  import('./components/LifeEventModal.tsx').then((m) => ({ default: m.LifeEventModal }))
);
const PatternDecoderModal = React.lazy(() =>
  import('./components/PatternDecoderModal.tsx').then((m) => ({ default: m.PatternDecoderModal }))
);
const QuantMatrixModal = React.lazy(() =>
  import('./components/QuantMatrixModal.tsx').then((m) => ({ default: m.QuantMatrixModal }))
);
const ChartSystemsModal = React.lazy(() =>
  import('./components/ChartSystemsModal.tsx').then((m) => ({ default: m.ChartSystemsModal }))
);
const DoshaAuditModal = React.lazy(() =>
  import('./components/DoshaAuditModal.tsx').then((m) => ({ default: m.DoshaAuditModal }))
);
import {
  fetchOrCreateStaticBundle,
  fetchPublicKundliBundle,
  fetchTodaySky,
  clearTodaySkyCache,
  syncLifeEvents,
  fetchAuthMe,
  logoutAuth,
  deleteProfileOnServer,
  type AuthUser,
  type ServerProfileSummary,
} from './services/apiClient.ts';

import {
  useAppStore,
  appStore,
  type ChartStyle,
} from './store/useAppStore.ts';

const ACTIVE_PROFILE_KEY = 'astro_active_profile_v1';
const PENDING_HANDOFF_KEY = 'astro_pending_profile_v1';

function readUrlEntryIntent(): { wantsAi: boolean; hasHandoff: boolean } {
  try {
    const params = new URLSearchParams(window.location.search);
    const qTab = (params.get('tab') || '').toLowerCase();
    const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
    return {
      wantsAi: qTab === 'ask' || hash === 'ask',
      hasHandoff: params.get('handoff') === '1',
    };
  } catch {
    return { wantsAi: false, hasHandoff: false };
  }
}

function loadPendingHandoff(): UserProfileInput | null {
  try {
    const raw = localStorage.getItem(PENDING_HANDOFF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.birthDate && Number.isFinite(Number(parsed.lat))) {
      return parsed as UserProfileInput;
    }
  } catch {
    // ignore
  }
  return null;
}

interface AppShellProps {
  milestoneId: string;
  userName: string;
  birthDate: string;
  birthTime: string;
  tzId: string;
  cityName: string;
  onCityChange: (c: string) => void;
  onLocationChange?: (loc: { name: string; lat: number; lon: number; tzId: string }) => void;
  lat: number;
  lon: number;
  natalChart: NatalChart;
  dayView: DayView | null;
  currentScore: HourScore | null;
  activeCityName: string;
  currentTransits: any;
  monthPeakSummary: any;
  chalit: ChalitChart | null;
  panchang: any;
  avakahada: AvakahadaDetails | null;
  dashas: VimshottariDashaTree | null;
  yoginiDashas: YoginiDashaTree | null;
  charaDashas: CharaDashaTree | null;
  shadbala: ShadbalaResult | null;
  ashtakvarga: AshtakvargaResult | null;
  sevenPlanetSigns: any;
  chartStyle: ChartStyle;
  onChartStyleChange: (s: ChartStyle) => void;
  chartPerspective: 'lagna' | 'chandra';
  onPerspectiveChange: (p: 'lagna' | 'chandra') => void;
  selectedVarga: VargaType;
  onVargaChange: (v: VargaType) => void;
  d1Placements: ChartPlacement[];
  vargaPlacements: ChartPlacement[];
  vargaLagnaSignIndex: number;
  charaKarakas: Record<string, string>;
  backendProfileId: string | null;
  serverLevel1?: any;
  calibrationLogs: SubjectiveLog[];
  onEntriesChange: (entries: JournalEntry[]) => void;
  onOpenEditProfile: () => void;
  onOpenAddProfile: () => void;
  onOpenPrintReport: () => void;
  onOpenLlmDossier: () => void;
  onOpenDataVault: () => void;
  authUser: AuthUser | null;
  savedProfiles: ServerProfileSummary[];
  onOpenAuthModal: () => void;
  onAuthSuccess: (payload: { token: string; user: AuthUser; profiles: ServerProfileSummary[] }) => void;
  onLogout: () => void;
  onSwitchProfile: (p: ServerProfileSummary) => void;
  onDeleteProfile: (id: string) => void;
}

const AppShell: React.FC<AppShellProps> = (props) => {
  const {
    depth,
    setDepth,
    isQuant,
    reading,
    apiOffline,
    retryReading,
    activeTab: requestedTab,
    setActiveTab,
    glossaryRequest,
    openGlossaryModal,
    closeGlossaryModal,
  } = useReading();

  const [showShareBlueprint, setShowShareBlueprint] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [chartsMenuOpen, setChartsMenuOpen] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);

  useEffect(() => {
    setAvatarBroken(false);
  }, [props.authUser?.picture]);

  // Global Cmd+K / Ctrl+K shortcut for Quick Search & Escape to close menus
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((o) => !o);
      } else if (e.key === 'Escape') {
        setChartsMenuOpen(false);
        setToolsMenuOpen(false);
        setAccountMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const limited = !props.natalChart.lagna || props.natalChart.time.timeCertainty === 'unknown';
  const activeTab = limited ? 'life' : requestedTab;
  const PILLARS: { id: MainTab; label: string; Icon: React.FC<{ size?: number }> }[] = [
    { id: 'today', label: 'Today', Icon: TodayHorizonIcon },
    { id: 'ask', label: 'Ask AI', Icon: AskStarIcon },
    { id: 'kundli', label: 'Kundli', Icon: KundliDiamondIcon },
    { id: 'life', label: 'Life', Icon: ({ size }) => <Route size={size} /> },
    { id: 'journal', label: 'Journal', Icon: JournalAlmanacIcon },
  ];

  const DEPTH_LEVELS: ReadingDepth[] = ['simple', 'standard', 'detailed'];

  const lagnaSign = props.natalChart.lagna?.sign
    ? props.natalChart.lagna.sign.charAt(0).toUpperCase() + props.natalChart.lagna.sign.slice(1)
    : 'Chandra';
  const moonNakshatra = props.natalChart.grahas.moon.nakshatra ?? props.natalChart.grahas.moon.sign;
  const userInitials = (props.authUser?.name || props.userName || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  const isFlushWorkspace = activeTab === 'ask' || activeTab === 'journal';

  return (
    <div className={`studio-shell ${activeTab === 'ask' ? 'is-ask-tab' : ''}`}>
      {/* 76px Slim Obsidian Navigation Rail (Desktop) */}
      <aside className="studio-rail" aria-label="Primary pillars">
        <button
          type="button"
          className="studio-rail-brand"
          onClick={() => setActiveTab('today')}
          title="Astoraya Observatory"
          aria-label="Astoraya Home"
        >
          <BrandDiamondEmblem size={32} />
        </button>

        <nav className="studio-rail-nav" role="tablist" aria-label="Primary navigation">
          {PILLARS.filter(p => !limited || p.id === 'life').map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(id)}
                className={`studio-rail-btn ${isActive ? 'is-active' : ''}`}
                title={label}
              >
                <Icon size={20} />
                <span className="studio-rail-label">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Quiet Bottom Utility Stack */}
        <div className="studio-rail-footer">
          {/* Tools & Vault Popover Trigger */}
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="studio-rail-util"
              onClick={() => {
                setToolsMenuOpen((o) => !o);
                setAccountMenuOpen(false);
                setChartsMenuOpen(false);
              }}
              aria-label="Tools, export and glossary"
              title="Tools, Export & Vault"
            >
              <Settings size={17} />
            </button>

            {toolsMenuOpen && (
              <>
                <div onClick={() => setToolsMenuOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 130 }} />
                <div
                  className="studio-popover"
                  style={{
                    top: 'auto',
                    bottom: 0,
                    left: 'calc(100% + 12px)',
                    width: 230,
                    padding: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                  }}
                >
                  <div className="eyebrow" style={{ padding: '6px 10px 4px' }}>Studio Tools &amp; Vault</div>
                  {[
                    { label: 'Share Cosmic Card', Icon: Share2, onClick: () => setShowShareBlueprint(true) },
                    { label: 'Export AI Dossier', Icon: Bot, onClick: props.onOpenLlmDossier },
                    { label: 'Print PDF Report', Icon: Printer, onClick: props.onOpenPrintReport },
                    { label: 'Plain English Glossary', Icon: BookOpen, onClick: () => openGlossaryModal({ category: activeTab }) },
                    { label: 'Data Backup Vault', Icon: HardDrive, onClick: props.onOpenDataVault },
                  ].map(({ label, Icon, onClick }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setToolsMenuOpen(false);
                        onClick();
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 9,
                        padding: '8px 10px',
                        borderRadius: 8,
                        fontSize: 12.5,
                        color: 'var(--text-main)',
                        textAlign: 'left',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface-elevated)')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <Icon size={14} style={{ color: 'var(--gold)' }} /> {label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Account Avatar Button */}
          <div style={{ position: 'relative' }}>
            {props.authUser ? (
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen((o) => !o);
                  setToolsMenuOpen(false);
                  setChartsMenuOpen(false);
                }}
                aria-label="Account menu"
                title={`${props.authUser.name} (${props.authUser.email})`}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  border: '1.5px solid var(--gold-border)',
                  background: 'var(--gold-soft)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--gold)',
                  fontSize: 11.5,
                  fontWeight: 700,
                }}
              >
                {props.authUser.picture && !avatarBroken ? (
                  <img
                    src={props.authUser.picture}
                    alt={props.authUser.name}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarBroken(true)}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  userInitials
                )}
              </button>
            ) : (
              <button
                type="button"
                className="studio-rail-util"
                onClick={props.onOpenAuthModal}
                aria-label="Sign in"
                title="Sign in with Google"
                style={{ color: 'var(--gold)', borderColor: 'var(--gold-border)' }}
              >
                <LogIn size={16} />
              </button>
            )}

            {accountMenuOpen && props.authUser && (
              <>
                <div onClick={() => setAccountMenuOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 130 }} />
                <div
                  className="studio-popover"
                  style={{
                    top: 'auto',
                    bottom: 0,
                    left: 'calc(100% + 12px)',
                    width: 245,
                    padding: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ overflow: 'hidden' }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {props.authUser.name}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {props.authUser.email}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      props.onLogout();
                    }}
                    className="btn btn-outline"
                    style={{ width: '100%', justifyContent: 'center', fontSize: 12, color: 'var(--amber)' }}
                  >
                    <LogOut size={13} /> Sign out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* Main Fluid Column */}
      <div className="studio-column">
        {/* Minimal 54px Top Utility Bar */}
        <header className="studio-topbar">
          {/* Left: Native Identity & Saved Charts Popover */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="studio-identity-pill"
                onClick={() => {
                  setChartsMenuOpen((o) => !o);
                  setToolsMenuOpen(false);
                  setAccountMenuOpen(false);
                }}
                title="Switch saved charts or edit birth details"
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--teal)', flexShrink: 0 }} />
                <span className="studio-identity-name" style={{ fontWeight: 600, color: 'var(--text-main)' }}>{props.userName}</span>
                <span className="desktop-only" style={{ color: 'var(--text-muted)' }}>·</span>
                <span className="desktop-only mono-num" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  {lagnaSign} ↑ · {moonNakshatra} ☽
                </span>
                <ChevronDown size={13} style={{ color: 'var(--text-muted)' }} />
              </button>

              {chartsMenuOpen && (
                <>
                  <div onClick={() => setChartsMenuOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 130 }} />
                  <div
                    className="studio-popover"
                    style={{
                      left: 0,
                      width: 290,
                      padding: 12,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="eyebrow">Active Birth Chart</span>
                      <button
                        type="button"
                        onClick={() => {
                          setChartsMenuOpen(false);
                          props.onOpenEditProfile();
                        }}
                        style={{ fontSize: 11.5, color: 'var(--gold)', fontWeight: 600 }}
                      >
                        Edit details
                      </button>
                    </div>
                    <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)', fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 3 }}>
                      <strong style={{ color: 'var(--text-main)', fontSize: 13 }}>{props.userName}</strong>
                      <span className="mono-num">{props.birthDate} · {props.birthTime.slice(0, 8)}</span>
                      <span>{props.cityName}</span>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4, borderTop: '1px solid var(--border-subtle)' }}>
                      <span className="eyebrow">Saved Charts ({props.savedProfiles.length})</span>
                      <button
                        type="button"
                        onClick={() => {
                          setChartsMenuOpen(false);
                          if (!props.authUser) {
                            props.onOpenAuthModal();
                            return;
                          }
                          props.onOpenAddProfile();
                        }}
                        style={{ fontSize: 11.5, color: 'var(--teal)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                      >
                        <Plus size={12} /> Add Chart
                      </button>
                    </div>

                    {props.savedProfiles.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 190, overflowY: 'auto' }}>
                        {props.savedProfiles.map((sp) => {
                          const isCurrent = sp.id === props.backendProfileId;
                          return (
                            <div
                              key={sp.id}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 6,
                                padding: '6px 8px',
                                borderRadius: 8,
                                background: isCurrent ? 'var(--gold-soft)' : 'transparent',
                                border: isCurrent ? '1px solid var(--gold-border)' : '1px solid transparent',
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  props.onSwitchProfile(sp);
                                  setChartsMenuOpen(false);
                                }}
                                style={{ flex: 1, textAlign: 'left', overflow: 'hidden' }}
                              >
                                <div style={{ fontSize: 12.5, fontWeight: isCurrent ? 600 : 500, color: isCurrent ? 'var(--gold)' : 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {sp.name}
                                </div>
                                <div className="mono-num" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                                  {sp.birthDate} · {sp.cityName}
                                </div>
                              </button>
                              {props.savedProfiles.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => props.onDeleteProfile(sp.id)}
                                  title={`Delete ${sp.name}`}
                                  style={{ color: 'var(--text-muted)', padding: 3 }}
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        Local guest chart active.
                      </div>
                    )}

                    {/* Quick mobile access to Tools */}
                    <div className="mobile-only-inline" style={{ width: '100%', paddingTop: 8, borderTop: '1px solid var(--border-subtle)', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      <button type="button" onClick={() => { setChartsMenuOpen(false); props.onOpenPrintReport(); }} className="btn btn-outline" style={{ fontSize: 11, flex: 1 }}>
                        <Printer size={12} /> PDF
                      </button>
                      <button type="button" onClick={() => { setChartsMenuOpen(false); openGlossaryModal({ category: activeTab }); }} className="btn btn-outline" style={{ fontSize: 11, flex: 1 }}>
                        <BookOpen size={12} /> Glossary
                      </button>
                      {props.authUser ? (
                        <button type="button" onClick={() => { setChartsMenuOpen(false); props.onLogout(); }} className="btn btn-outline" style={{ fontSize: 11, color: 'var(--amber)' }}>
                          <LogOut size={12} />
                        </button>
                      ) : (
                        <button type="button" onClick={() => { setChartsMenuOpen(false); props.onOpenAuthModal(); }} className="btn btn-brass-soft" style={{ fontSize: 11 }}>
                          <User size={12} /> Sign in
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {isQuant && props.natalChart.ayanamsa?.id && (
              <button
                type="button"
                onClick={props.onOpenEditProfile}
                className="desktop-only mono-num badge"
                style={{ fontSize: 10.5, textTransform: 'capitalize' }}
                title="Active Ayanamsa (click to change calculation settings)"
              >
                {props.natalChart.ayanamsa.id.replace('_', ' ')}
              </button>
            )}
          </div>

          {/* Right: 3-Mode Progressive Disclosure Pill + Quick Jump */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              role="radiogroup"
              aria-label="Experience complexity mode"
              className="lens-switcher"
              title="Switch seamlessly between Basic, Explorer, and Jyotish Pro"
            >
              {DEPTH_LEVELS.map((id) => {
                const meta = LENS_META[id];
                const isSelected = depth === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setDepth(id)}
                    title={`${meta.title}: ${meta.subtitle}`}
                    className={`lens-btn ${isSelected ? `active-${id}` : ''}`}
                  >
                    {meta.shortLabel}
                  </button>
                );
              })}
            </div>

            <ThemeToggle />

            {isQuant && (
              <button
                type="button"
                onClick={props.onOpenLlmDossier}
                className="desktop-only btn btn-outline"
                style={{ padding: '5px 10px', fontSize: 11.5 }}
                title="Export AI Dossier (Markdown / JSON)"
              >
                <Download size={13} style={{ color: 'var(--gold)' }} /> Dossier
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowCommandPalette(true)}
              className="btn btn-outline"
              style={{ padding: '5px 10px', fontSize: 11.5, color: 'var(--text-secondary)' }}
              title="Quick Jump to any house, planet, Dasha, or tool"
            >
              <Search size={13} />
              <span className="desktop-only mono-num" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>⌘K</span>
            </button>
          </div>
        </header>

        {/* Global API Offline Notice */}
        {apiOffline && (
          <div
            style={{
              padding: '8px 22px',
              background: 'var(--amber-soft)',
              borderBottom: '1px solid rgba(224, 138, 79, 0.35)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              fontSize: 12,
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-main)' }}>
              <WifiOff size={13} style={{ color: 'var(--amber)' }} />
              Backend API offline — displaying cached ephemeris snapshot. Live AI chat paused.
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" onClick={props.onOpenLlmDossier} className="btn btn-outline" style={{ padding: '3px 9px', fontSize: 11 }}>
                Copy AI Dossier
              </button>
              <button type="button" onClick={retryReading} className="btn btn-outline" style={{ padding: '3px 9px', fontSize: 11 }}>
                Retry
              </button>
            </div>
          </div>
        )}

        {/* Active Pillar Workspace */}
        <main className={`studio-main ${isFlushWorkspace ? 'is-flush' : ''} ${activeTab === 'ask' ? 'is-ask-flush' : ''}`}>
          {activeTab === 'today' && (
            <TodayTab
              cityName={props.cityName}
              onCityChange={props.onCityChange}
              onLocationChange={props.onLocationChange}
              dayView={props.dayView}
              currentScore={props.currentScore}
              activeCityName={props.activeCityName}
              backendProfileId={props.backendProfileId}
              onQuickCheckinSaved={props.onEntriesChange}
            />
          )}

          {activeTab === 'ask' && (
            props.authUser ? (
              <AskAiTab
                profileId={props.backendProfileId}
                profileName={props.userName}
                natalChart={props.natalChart}
                shadbala={props.shadbala}
                ashtakvarga={props.ashtakvarga}
                dashas={props.dashas}
                transits={props.currentTransits}
                chartStyle={props.chartStyle}
                d1Placements={props.d1Placements}
                onOpenDossier={props.onOpenLlmDossier}
              />
            ) : (
              <AuthOnboardingGate
                embedded
                headline="Sign in to Unlock AI Kundli"
                subtitle={`Ready to analyze ${props.userName}'s chart (${lagnaSign} Lagna · ${moonNakshatra} Moon). Sign in with Google to ask Astoraya AI across your D1, D9, Shadbala, and Dashas.`}
                onSuccess={props.onAuthSuccess}
                secondaryLabel="← Back to Free Chart Explorer"
                onSecondaryAction={() => setActiveTab('kundli')}
              />
            )
          )}

          {activeTab === 'kundli' && (
            <KundliTab
              milestoneId={props.milestoneId}
              profileId={props.backendProfileId}
              natalChart={props.natalChart}
              currentTransits={props.currentTransits}
              chalit={props.chalit}
              panchang={props.panchang}
              avakahada={props.avakahada}
              birthDate={props.birthDate}
              birthTime={props.birthTime}
              tzId={props.tzId}
              chartStyle={props.chartStyle}
              onChartStyleChange={props.onChartStyleChange}
              chartPerspective={props.chartPerspective}
              onPerspectiveChange={props.onPerspectiveChange}
              selectedVarga={props.selectedVarga}
              onVargaChange={props.onVargaChange}
              d1Placements={props.d1Placements}
              vargaPlacements={props.vargaPlacements}
              vargaLagnaSignIndex={props.vargaLagnaSignIndex}
              charaKarakas={props.charaKarakas}
              dashas={props.dashas}
              yoginiDashas={props.yoginiDashas}
              charaDashas={props.charaDashas}
              monthPeakSummary={props.monthPeakSummary}
              shadbala={props.shadbala}
              ashtakvarga={props.ashtakvarga}
              sevenPlanetSigns={props.sevenPlanetSigns}
              serverLevel1={props.serverLevel1}
              dayView={props.dayView}
              onOpenLlmDossier={props.onOpenLlmDossier}
            />
          )}

          {activeTab === 'life' && (
            <React.Suspense fallback={<p>Opening your timeline…</p>}>
              <LifeTab key={props.milestoneId} profileId={props.backendProfileId} milestoneId={props.milestoneId}
                natal={props.natalChart} dashas={props.dashas} onEdit={props.onOpenEditProfile} />
            </React.Suspense>
          )}

          {activeTab === 'journal' && (
            <JournalTab
              key={props.milestoneId}
              milestoneId={props.milestoneId}
              natalChart={props.natalChart}
              currentScore={props.currentScore}
              dayView={props.dayView}
              ashtakvarga={props.ashtakvarga}
              dashas={props.dashas}
              backendProfileId={props.backendProfileId}
              calibrationLogs={props.calibrationLogs}
              onEntriesChange={props.onEntriesChange}
            />
          )}
        </main>
      </div>

      {/* Shared Progressive Disclosure Modals */}
      <React.Suspense fallback={null}>
        <LifeEventModal
          key={props.milestoneId}
          profileId={props.milestoneId}
          natalChart={props.natalChart}
          dashas={props.dashas}
          yoginiDashas={props.yoginiDashas}
          charaDashas={props.charaDashas}
        />
        <PatternDecoderModal
          natalChart={props.natalChart}
          charaKarakas={props.charaKarakas}
        />
        <QuantMatrixModal
          natalChart={props.natalChart}
          charaKarakas={props.charaKarakas}
          shadbala={props.shadbala}
          ashtakvarga={props.ashtakvarga}
          sevenPlanetSigns={props.sevenPlanetSigns}
          dayView={props.dayView}
          currentTransits={props.currentTransits}
        />
        <ChartSystemsModal
          profileId={props.backendProfileId}
          natalChart={props.natalChart}
          currentTransits={props.currentTransits}
          chalit={props.chalit}
          panchang={props.panchang}
          avakahada={props.avakahada}
          birthDate={props.birthDate}
          birthTime={props.birthTime}
          tzId={props.tzId}
          chartStyle={props.chartStyle}
        />
        <DoshaAuditModal />
        {glossaryRequest && (
          <PlainEnglishExplainerModal
            initialTab={glossaryRequest.category ?? activeTab}
            initialSearch={glossaryRequest.term ?? ''}
            onClose={closeGlossaryModal}
          />
        )}
      </React.Suspense>

      {/* Cmd+K Global Search Palette */}
      {showCommandPalette && (
        <React.Suspense fallback={null}>
          <CommandPaletteModal
            isOpen={showCommandPalette}
            onClose={() => setShowCommandPalette(false)}
            onOpenShare={() => setShowShareBlueprint(true)}
          />
        </React.Suspense>
      )}

      {/* Shareable Cosmic Blueprint Modal */}
      {showShareBlueprint && (
        <React.Suspense fallback={null}>
          <ShareBlueprintModal
            userName={props.userName}
            natalChart={props.natalChart}
            reading={reading}
            charaKarakas={props.charaKarakas}
            onClose={() => setShowShareBlueprint(false)}
          />
        </React.Suspense>
      )}

      {/* Mobile navigation */}
      <nav className="studio-mobile-nav" aria-label="Mobile navigation">
        {PILLARS.filter(p => !limited || p.id === 'life').map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={`mob-${id}`}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`studio-mobile-tab ${isActive ? 'is-active' : ''}`}
              aria-label={label}
            >
              <Icon size={19} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default function App() {
  useTheme();
  const [onboardingMode, setOnboardingMode] = useState<'add' | 'edit'>('edit');
  const [guestAllowedWithoutAi, setGuestAllowedWithoutAi] = useState(false);
  const forceRecomputeRef = React.useRef(false);
  const entryIntent = useMemo(() => readUrlEntryIntent(), []);
  const store = useAppStore((s) => s);
  const {
    savedProfile,
    activeProfile,
    chartStyle,
    selectedVarga,
    chartPerspective,
    loading,
    todayLocation,
    todayCityName,
    showOnboarding,
    natalChart,
    dayView,
    currentScore,
    avakahada,
    dashas,
    yoginiDashas,
    charaDashas,
    shadbala,
    ashtakvarga,
    chalit,
    panchang,
    serverLevel1,
    serverLevel2,
    monthPeakSummary,
    serverError,
    retryTick,
    showPrintReport,
    showDataSovereignty,
    showLlmDossier,
    authChecked,
    authUser,
    savedProfiles,
    showAuthModal,
    selectedServerProfileId,
    backendProfileId,
    journalEntries,
    serverTransits,
  } = store;

  const userName = activeProfile.name;
  const cityName = activeProfile.cityName;
  const lat = activeProfile.lat;
  const lon = activeProfile.lon;
  const birthDate = activeProfile.birthDate;
  const birthTime = activeProfile.birthTime;
  const tzId = activeProfile.tzId;
  useEffect(() => {
    if (!authUser || !backendProfileId || !savedProfiles.some(p => p.id === backendProfileId)) return;
    return watchMilestoneSync(backendProfileId, events => syncLifeEvents(backendProfileId, events));
  }, [authUser?.id, backendProfileId, savedProfiles]);

  const timeCertainty = activeProfile.timeCertainty;
  const ayanamsa = activeProfile.ayanamsa;

  const setChartStyle = useCallback((s: ChartStyle) => appStore.setChartStyle(s), []);
  const setSelectedVarga = useCallback((v: VargaType) => appStore.setState({ selectedVarga: v }), []);
  const setChartPerspective = useCallback((p: 'lagna' | 'chandra') => appStore.setState({ chartPerspective: p }), []);
  const setShowOnboarding = (v: boolean) => appStore.setState({ showOnboarding: v });
  const setShowPrintReport = (v: boolean) => appStore.setState({ showPrintReport: v });
  const setShowDataSovereignty = (v: boolean) => appStore.setState({ showDataSovereignty: v });
  const setShowLlmDossier = (v: boolean) => appStore.setState({ showLlmDossier: v });
  const setShowAuthModal = (v: boolean) => appStore.setState({ showAuthModal: v });
  const setSelectedServerProfileId = (id: string | null) => appStore.setState({ selectedServerProfileId: id });
  const setBackendProfileId = (id: string | null) => appStore.setBackendProfileId(id);
  const setSavedProfiles = (p: ServerProfileSummary[]) => appStore.setState({ savedProfiles: p });
  const setAuthUser = (u: AuthUser | null) => appStore.setState({ authUser: u });
  const setAuthChecked = (b: boolean) => appStore.setState({ authChecked: b });
  const setSavedProfile = (p: UserProfileInput | null) => appStore.setState({ savedProfile: p });
  const setNatalChart = (c: NatalChart | null) => appStore.setState({ natalChart: c });
  const setJournalEntries = (e: JournalEntry[]) => appStore.setJournalEntries(e);
  const setLoading = (l: boolean) => appStore.setState({ loading: l });
  const setServerError = (e: string | null) => appStore.setState({ serverError: e });
  const setRetryTick = (updater: (prev: number) => number) =>
    appStore.setState((s) => ({ retryTick: updater(s.retryTick) }));
  const setServerLevel1 = (l: any) => appStore.setState({ serverLevel1: l });
  const setServerLevel2 = (l: any) => appStore.setState({ serverLevel2: l });
  const setServerTransits = (t: any) => appStore.setState({ serverTransits: t });
  const setDayView = (d: any) => appStore.setState({ dayView: d });
  const setCurrentScore = (s: any) => appStore.setState({ currentScore: s });
  const setMonthPeakSummary = (m: any) => appStore.setState({ monthPeakSummary: m });
  const setAvakahada = (a: any) => appStore.setState({ avakahada: a });
  const setDashas = (d: any) => appStore.setState({ dashas: d });
  const setYoginiDashas = (y: any) => appStore.setState({ yoginiDashas: y });
  const setCharaDashas = (c: any) => appStore.setState({ charaDashas: c });
  const setShadbala = (s: any) => appStore.setState({ shadbala: s });
  const setAshtakvarga = (a: any) => appStore.setState({ ashtakvarga: a });
  const setChalit = (c: any) => appStore.setState({ chalit: c });
  const setPanchang = (p: any) => appStore.setState({ panchang: p });
  const setTodayLocation = (loc: any) => appStore.setState({ todayLocation: loc });
  const setTodayCityName = (name: string) => appStore.setState({ todayCityName: name });

  useEffect(() => {
    try {
      localStorage.setItem('astro_chart_style_v1', chartStyle);
    } catch {
      // ignore
    }
  }, [chartStyle]);

  const applyServerProfileToState = (sp: ServerProfileSummary) => {
    const p: UserProfileInput = {
      name: sp.name,
      birthDate: sp.birthDate,
      birthTime: sp.birthTime,
      cityName: sp.cityName,
      lat: sp.lat,
      lon: sp.lon,
      tzId: sp.tzId,
      timeCertainty: (sp.timeCertainty as any) || 'exact',
      ayanamsa: (sp.ayanamsa as AyanamsaId) || 'lahiri',
    };
    setSelectedServerProfileId(sp.id);
    setBackendProfileId(sp.id);
    setSavedProfile(p);
    setTodayCityName(p.cityName);
    setTodayLocation({ name: p.cityName, lat: p.lat, lon: p.lon, tzId: p.tzId });
    try {
      localStorage.setItem(ACTIVE_PROFILE_KEY, JSON.stringify(p));
      localStorage.setItem('astro_backend_profile_id_v1', sp.id);
    } catch {
      // ignore
    }
  };

  // Hydrate pending handoff from SEO calculators on initial load (even when not signed in)
  useEffect(() => {
    const pending = loadPendingHandoff();
    if (pending && (entryIntent.hasHandoff || !savedProfile)) {
      setSavedProfile(pending);
      setTodayCityName(pending.cityName);
      setTodayLocation({ name: pending.cityName, lat: pending.lat, lon: pending.lon, tzId: pending.tzId });
      try {
        localStorage.setItem(ACTIVE_PROFILE_KEY, JSON.stringify(pending));
      } catch {
        // ignore
      }
    }
  }, []);

  // Restore Google-authenticated session & user's saved profile history on mount
  useEffect(() => {
    let cancelled = false;
    fetchAuthMe()
      .then((res) => {
        if (cancelled) return;
        if (res) {
          setAuthUser(res.user);
          setSavedProfiles(res.profiles);
          const pending = loadPendingHandoff();
          if (entryIntent.hasHandoff && pending) {
            setSavedProfile(pending);
            setSelectedServerProfileId(null);
            try {
              localStorage.removeItem(PENDING_HANDOFF_KEY);
            } catch {
              // ignore
            }
          } else if (res.profiles.length > 0) {
            let localId: string | null = null;
            try {
              localId = localStorage.getItem('astro_backend_profile_id_v1');
            } catch {
              // ignore
            }
            const active =
              (localId ? res.profiles.find((p) => p.id === localId) : undefined) ??
              res.profiles.find((p) => p.isActive) ??
              res.profiles[0]!;
            applyServerProfileToState(active);
          } else {
            // Logged in but no saved charts yet -> show Step 2 birth details onboarding
            setSavedProfile(pending ?? null);
            setSelectedServerProfileId(null);
          }
        } else {
          setAuthUser(null);
          setSavedProfiles([]);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setAuthChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAuthSuccess = (payload: { token: string; user: AuthUser; profiles: ServerProfileSummary[] }) => {
    setAuthUser(payload.user);
    setSavedProfiles(payload.profiles);
    const pending = loadPendingHandoff();
    const guestActive = pending ?? savedProfile;

    if (guestActive && (entryIntent.hasHandoff || payload.profiles.length === 0 || !selectedServerProfileId)) {
      // Preserve the visitor's active free calculator / guest chart and persist it to their Google account
      setSelectedServerProfileId(null);
      setBackendProfileId(null);
      setSavedProfile(guestActive);
      forceRecomputeRef.current = true;
      setRetryTick((t) => t + 1);
      try {
        localStorage.removeItem(PENDING_HANDOFF_KEY);
      } catch {
        // ignore
      }
      return;
    }

    if (payload.profiles.length > 0) {
      // Returning user: pick active saved profile immediately
      const active = payload.profiles.find((p) => p.isActive) ?? payload.profiles[0]!;
      applyServerProfileToState(active);
    } else {
      // New user with 0 saved profiles: show Step 2 onboarding card to enter birth details
      setSelectedServerProfileId(null);
      setBackendProfileId(null);
      setNatalChart(null);
      setSavedProfile(null);
    }
  };

  const handleSwitchProfile = async (sp: ServerProfileSummary) => {
    applyServerProfileToState(sp);
  };

  const handleDeleteProfile = async (profileIdToDelete: string) => {
    try {
      const remaining = await deleteProfileOnServer(profileIdToDelete);
      setSavedProfiles(remaining);
      if (backendProfileId === profileIdToDelete) {
        if (remaining.length > 0) {
          applyServerProfileToState(remaining[0]!);
        } else {
          setSelectedServerProfileId(null);
          setBackendProfileId(null);
          setSavedProfile(null);
        }
      }
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    logoutAuth();
    setAuthUser(null);
    setSavedProfiles([]);
    setSelectedServerProfileId(null);
    setBackendProfileId(null);
    setNatalChart(null);
    setSavedProfile(null);
    try {
      localStorage.removeItem(ACTIVE_PROFILE_KEY);
    } catch {
      // ignore
    }
  };

  const handleSaveProfile = (p: UserProfileInput, mode: 'add' | 'edit' = 'add') => {
    if (!authUser) {
      p = { ...p, localId: (mode === 'edit' && activeProfile.localId) || 'guest-' + crypto.randomUUID() };
    }
    const preservedId = mode === 'edit' ? (selectedServerProfileId ?? backendProfileId ?? null) : null;
    forceRecomputeRef.current = true;
    try {
      if (preservedId) {
        localStorage.removeItem(`astro_bundle_cache_v1_${preservedId}`);
        localStorage.removeItem(`astro_server_bundle_v2_${preservedId}`);
      }
      if (backendProfileId && backendProfileId !== preservedId) {
        localStorage.removeItem(`astro_bundle_cache_v1_${backendProfileId}`);
        localStorage.removeItem(`astro_server_bundle_v2_${backendProfileId}`);
      }
      clearTodaySkyCache(preservedId);
      clearTodaySkyCache(backendProfileId);
    } catch {
      // ignore
    }
    appStore.setState((s) => ({
      savedProfile: p,
      activeProfile: p,
      selectedServerProfileId: preservedId,
      todayCityName: p.cityName,
      todayLocation: { name: p.cityName, lat: p.lat, lon: p.lon, tzId: p.tzId },
      serverLevel1: null,
      serverLevel2: null,
      natalChart: null,
      retryTick: s.retryTick + 1,
    }));
    try {
      localStorage.setItem(ACTIVE_PROFILE_KEY, JSON.stringify(p));
    } catch {
      // ignore
    }
  };

  const currentTransits = serverTransits;

  const currentProfile: UserProfileInput = useMemo(() => ({
    name: userName,
    birthDate,
    birthTime,
    cityName,
    lat,
    lon,
    tzId,
    timeCertainty,
    ayanamsa,
  }), [userName, birthDate, birthTime, cityName, lat, lon, tzId, timeCertainty, ayanamsa]);

  const calibrationLogs: SubjectiveLog[] = useMemo(() => {
    return journalEntries.map((e) => ({
      mood: e.mood,
      energy: e.energy,
      atUtc: e.atUtc,
      snapshot: {
        score: e.snapshot.score,
        band: e.snapshot.band,
        horaRuler: e.snapshot.horaRuler,
        moonSign: e.snapshot.moonSign,
        moonNakshatra: e.snapshot.moonNakshatra,
        dasha: e.snapshot.dasha,
        chandraBalaHouse: e.snapshot.chandraBalaHouse,
        taraBalaCategory: e.snapshot.taraBalaCategory,
        horaCompatibility: e.snapshot.horaCompatibility,
        savBindus: e.snapshot.savBindus,
      },
    }));
  }, [journalEntries]);

  const llmDossierInput: LlmDossierInput | null = useMemo(() => {
    if (!natalChart || !serverLevel1) return null;
    return {
      userName,
      birthDate,
      birthTime,
      cityName,
      lat,
      lon,
      tzId,
      ayanamsa,
      timeCertainty,
      natalChart,
      panchang,
      avakahada,
      dashas,
      ashtakvarga,
      shadbala,
      chalit,
      yogas: serverLevel1.yogas ?? [],
      karakas: serverLevel1.karakas ?? {},
      avasthas: serverLevel1.avasthas ?? {},
      ghatak: serverLevel1.ghatak,
      aspects: serverLevel1.aspects ?? [],
      bhavas: serverLevel1.bhavas ?? [],
    };
  }, [
    natalChart, serverLevel1, userName, birthDate, birthTime, cityName, lat, lon, tzId, ayanamsa,
    timeCertainty, panchang, avakahada, dashas, ashtakvarga, shadbala, chalit,
  ]);

  const activeCity = useMemo(() => {
    return todayLocation;
  }, [todayLocation]);

  useEffect(() => {
    if (!authChecked || !savedProfile) {
      setLoading(false);
      return;
    }
    let cancelled = false;

    async function loadFromServer() {
      setLoading(true);
      setServerError(null);
      const forceRecompute = forceRecomputeRef.current;
      forceRecomputeRef.current = false;
      const nowLocal = new Date();
      const todayStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;

      try {
        if (!authUser) {
          // Guest Preview Mode: stateless calculation without saving profile to SQLite
          const guestRes = await fetchPublicKundliBundle(
            {
              name: userName || 'My Natal Chart',
              birthDate,
              birthTime,
              cityName,
              lat,
              lon,
              tzId,
              timeCertainty,
              ayanamsa,
            },
            {
              todayDate: todayStr,
              todayTzId: activeCity.tzId || tzId,
              todayLat: activeCity.lat,
              todayLon: activeCity.lon,
            },
          );
          if (cancelled) return;
          setBackendProfileId(null);
          const l1 = guestRes.level1Static;
          const l2 = guestRes.level2Static;
          const todayPayload = guestRes.todayPayload;
          setServerLevel1(l1);
          setServerLevel2(l2);
          setNatalChart(l1.natal);
          setAvakahada(l1.avakahada ?? null);
          setPanchang(l1.panchang ?? null);
          setDashas(l1.dashas ?? null);
          setYoginiDashas(l1.yogini ?? null);
          setCharaDashas(l1.chara ?? null);
          setAshtakvarga(l1.ashtakvarga ?? null);
          setChalit(l1.chalit ?? null);
          setShadbala(l1.shadbala ?? null);
          setDayView(todayPayload.dayView);
          setServerTransits(todayPayload.transits);
          setMonthPeakSummary(todayPayload.monthPeakSummary ?? null);
          const curHour = nowLocal.getHours();
          setCurrentScore(todayPayload.dayView?.hourlyScores?.[curHour] || todayPayload.dayView?.hourlyScores?.[12] || null);
          return;
        }

        const { profileId, bundle, fromServerMutation } = await fetchOrCreateStaticBundle({
          ...(selectedServerProfileId ? { id: selectedServerProfileId } : {}),
          forceRecompute,
          name: userName,
          birthDate,
          birthTime,
          cityName,
          lat,
          lon,
          tzId,
          timeCertainty,
          ayanamsa,
        });
        if (cancelled) return;

        setBackendProfileId(profileId);
        // Only refresh saved profiles list & sync delta when a profile was created or edited on the server
        if (authUser && fromServerMutation) {
          fetchAuthMe()
            .then((me) => {
              if (!cancelled && me) setSavedProfiles(me.profiles);
            })
            .catch(() => {});
        }
        const l1 = bundle.level1Static;
        const l2 = bundle.level2Static;
        setServerLevel1(l1);
        setServerLevel2(l2);
        setNatalChart(l1.natal);
        setAvakahada(l1.avakahada ?? null);
        setPanchang(l1.panchang ?? null);
        setDashas(l1.dashas ?? null);
        setYoginiDashas(l1.yogini ?? null);
        setCharaDashas(l1.chara ?? null);
        setAshtakvarga(l1.ashtakvarga ?? null);
        setChalit(l1.chalit ?? null);
        setShadbala(l1.shadbala ?? null);

        const todayPayload = await fetchTodaySky(
          profileId,
          todayStr,
          activeCity.tzId || tzId,
          activeCity.lat,
          activeCity.lon,
        );
        if (cancelled) return;

        setDayView(todayPayload.dayView);
        setServerTransits(todayPayload.transits);
        setMonthPeakSummary(todayPayload.monthPeakSummary ?? null);
        const curHour = nowLocal.getHours();
        setCurrentScore(todayPayload.dayView?.hourlyScores?.[curHour] || todayPayload.dayView?.hourlyScores?.[12] || null);


      } catch (err: any) {
        if (!cancelled) {
          setServerError(err?.message ?? 'Could not connect to Astoraya API server.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadFromServer();
    return () => {
      cancelled = true;
    };
  }, [authChecked, savedProfile, selectedServerProfileId, authUser?.id, userName, birthDate, birthTime, cityName, lat, lon, tzId, timeCertainty, ayanamsa, retryTick]);

  // Refresh ONLY /today when the user changes their current location city (never mutates birth profile!)
  useEffect(() => {
    if (!natalChart) return;
    let cancelled = false;
    const nowLocal = new Date();
    const todayStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
    if (!backendProfileId) {
      fetchPublicKundliBundle(
        {
          name: userName || 'My Natal Chart',
          birthDate,
          birthTime,
          cityName,
          lat,
          lon,
          tzId,
          timeCertainty,
          ayanamsa,
        },
        {
          todayDate: todayStr,
          todayTzId: activeCity.tzId || tzId,
          todayLat: activeCity.lat,
          todayLon: activeCity.lon,
        },
      )
        .then((res) => {
          if (cancelled) return;
          setDayView(res.todayPayload.dayView);
          setServerTransits(res.todayPayload.transits);
          setMonthPeakSummary(res.todayPayload.monthPeakSummary ?? null);
          const curHour = nowLocal.getHours();
          setCurrentScore(res.todayPayload.dayView?.hourlyScores?.[curHour] || res.todayPayload.dayView?.hourlyScores?.[12] || null);
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }
    fetchTodaySky(backendProfileId, todayStr, activeCity.tzId || tzId, activeCity.lat, activeCity.lon)
      .then((todayPayload) => {
        if (cancelled) return;
        setDayView(todayPayload.dayView);
        setServerTransits(todayPayload.transits);
        setMonthPeakSummary(todayPayload.monthPeakSummary ?? null);
        const curHour = nowLocal.getHours();
        setCurrentScore(todayPayload.dayView?.hourlyScores?.[curHour] || todayPayload.dayView?.hourlyScores?.[12] || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeCity.name, activeCity.lat, activeCity.lon, activeCity.tzId]);

  const d1Placements: ChartPlacement[] = useMemo(() => {
    if (!natalChart || !natalChart.lagna) return [];
    const map = new Map<number, ChartPlacement['items']>();
    for (let s = 0; s < 12; s++) map.set(s, []);
    map.get(natalChart.lagna.signIndex)?.push({ label: 'Asc', isLagna: true });
    const shortNames: Record<string, string> = {
      sun: 'Su', moon: 'Mo', mars: 'Ma', mercury: 'Me', jupiter: 'Ju',
      venus: 'Ve', saturn: 'Sa', rahu: 'Ra', ketu: 'Ke', uranus: 'Ur', neptune: 'Ne', pluto: 'Pl',
    };
    for (const [id, g] of Object.entries(natalChart.grahas)) {
      map.get(g.signIndex)?.push({ label: shortNames[id] || id.slice(0, 2), isRetrograde: g.retrograde });
    }
    return Array.from(map.entries()).map(([signIndex, items]) => ({ signIndex, items }));
  }, [natalChart]);

  const vargaPlacements: ChartPlacement[] = useMemo(() => {
    if (!natalChart || !natalChart.lagna) return [];
    const map = new Map<number, ChartPlacement['items']>();
    for (let s = 0; s < 12; s++) map.set(s, []);

    const precomputed = serverLevel1?.vargas?.[selectedVarga];
    const lagnaSign = precomputed !== undefined
      ? precomputed.lagnaSignIndex
      : calculateVargaSign(natalChart.lagna.lon, selectedVarga);
    map.get(lagnaSign)?.push({ label: 'Asc', isLagna: true });

    const shortNames: Record<string, string> = {
      sun: 'Su', moon: 'Mo', mars: 'Ma', mercury: 'Me', jupiter: 'Ju',
      venus: 'Ve', saturn: 'Sa', rahu: 'Ra', ketu: 'Ke',
    };
    for (const [id, g] of Object.entries(natalChart.grahas)) {
      if (!shortNames[id]) continue;
      const sign = precomputed?.grahas?.[id] !== undefined
        ? precomputed.grahas[id]
        : calculateVargaSign(g.lon, selectedVarga);
      map.get(sign)?.push({ label: shortNames[id]!, isRetrograde: g.retrograde });
    }
    return Array.from(map.entries()).map(([signIndex, items]) => ({ signIndex, items }));
  }, [natalChart, selectedVarga, serverLevel1]);

  const vargaLagnaSignIndex = useMemo(() => {
    if (serverLevel1?.vargas?.[selectedVarga]?.lagnaSignIndex !== undefined) {
      return serverLevel1.vargas[selectedVarga].lagnaSignIndex;
    }
    if (!natalChart || !natalChart.lagna) return 0;
    return calculateVargaSign(natalChart.lagna.lon, selectedVarga);
  }, [natalChart, selectedVarga, serverLevel1]);

  const charaKarakas = useMemo(() => {
    return serverLevel1?.karakas ?? {};
  }, [serverLevel1]);

  const sevenPlanetSigns = useMemo(() => {
    if (!natalChart) return undefined;
    return {
      sun: natalChart.grahas.sun.signIndex,
      moon: natalChart.grahas.moon.signIndex,
      mars: natalChart.grahas.mars.signIndex,
      mercury: natalChart.grahas.mercury.signIndex,
      jupiter: natalChart.grahas.jupiter.signIndex,
      venus: natalChart.grahas.venus.signIndex,
      saturn: natalChart.grahas.saturn.signIndex,
    };
  }, [natalChart]);

  // Step 0: Restoring existing authenticated session
  if (!authChecked) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: 16 }}>
        <Sparkles style={{ color: 'var(--gold)', width: 34, height: 34 }} className="spin" />
        <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Checking your account…</p>
      </div>
    );
  }

  // Step 1 (Only required upfront if visitor clicked "AI Kundli" directly without a saved/guest chart)
  if (!authUser && !savedProfile && entryIntent.wantsAi && !guestAllowedWithoutAi) {
    return (
      <>
        <div style={{ position: 'fixed', top: 14, right: 16, zIndex: 120 }}>
          <ThemeToggle />
        </div>
        <AuthOnboardingGate
          headline="Sign in to Open AI Kundli"
          subtitle="Sign in with Google to ask Astoraya AI across your D1, D9, Shadbala, and active Dashas, or explore deterministic charts first without an account."
          onSuccess={handleAuthSuccess}
          secondaryLabel="Explore Free Charts Without Signing In →"
          onSecondaryAction={() => setGuestAllowedWithoutAi(true)}
        />
      </>
    );
  }

  // Step 2: No chart yet -> Enter Birth Details + Choose Experience Lens (no sign-in required!)
  if (!savedProfile) {
    return (
      <>
        <FirstVisitOnboarding
          onComplete={(p, lens) => {
            try {
              localStorage.setItem('astro_reading_depth_v1', lens);
            } catch {
              // ignore
            }
            if (!window.location.hash && !new URLSearchParams(window.location.search).has('tab')) {
              window.history.replaceState(null, '', '#/life');
            }
            handleSaveProfile(p, 'add');
          }}
          onRequestSignIn={!authUser ? () => setShowAuthModal(true) : undefined}
        />
        <div style={{ position: 'fixed', top: 14, right: 16, zIndex: 120, display: 'flex', alignItems: 'center', gap: 8 }}>
          <ThemeToggle />
          {authUser && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '5px 12px 5px 6px',
                borderRadius: 20,
                background: 'var(--surface-overlay)',
                border: '1px solid var(--teal-border)',
                fontSize: 12,
                color: 'var(--teal)',
                fontWeight: 600,
                boxShadow: 'var(--shadow-card)',
              }}
            >
              {authUser.picture && (
                <img
                  src={authUser.picture}
                  alt={authUser.name}
                  referrerPolicy="no-referrer"
                  style={{ width: 22, height: 22, borderRadius: '50%', objectFit: 'cover' }}
                />
              )}
              <span>{authUser.name.split(' ')[0]}</span>
              <button
                onClick={handleLogout}
                style={{ background: 'transparent', border: 'none', color: 'var(--amber)', cursor: 'pointer', fontSize: 11, fontWeight: 700, padding: '0 2px' }}
              >
                Sign out
              </button>
            </div>
          )}
        </div>
        {showAuthModal && (
          <React.Suspense fallback={null}>
            <GoogleAuthModal
              open={showAuthModal}
              onClose={() => setShowAuthModal(false)}
              onSuccess={handleAuthSuccess}
            />
          </React.Suspense>
        )}
      </>
    );
  }

  if (serverError && !natalChart) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: 14, padding: 24, textAlign: 'center' }}>
        <WifiOff size={36} style={{ color: 'var(--amber)' }} />
        <h2 className="serif-title" style={{ color: 'var(--gold)', margin: 0 }}>Astoraya Server Unreachable</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: 13, maxWidth: 440, margin: 0 }}>
          {serverError} Make sure the Astoraya API server is running at <code>{API_BASE_URL}</code>.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button onClick={() => setRetryTick((t) => t + 1)} className="btn btn-primary">
            Retry Connection
          </button>
          <button
            onClick={() => {
              setOnboardingMode('edit');
              setShowOnboarding(true);
            }}
            className="btn btn-outline"
          >
            Edit Birth Details
          </button>
        </div>
        <OnboardingModal
          isOpen={showOnboarding}
          mode={onboardingMode}
          onClose={() => setShowOnboarding(false)}
          currentProfile={currentProfile}
          onSaveProfile={handleSaveProfile}
        />
      </div>
    );
  }

  if (loading || !natalChart) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: 16 }}>
        <Sparkles style={{ color: 'var(--gold)', width: 36, height: 36 }} className="spin" />
        <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Preparing your Vedic chart &amp; life readings…</p>
      </div>
    );
  }

  return (
    <ReadingProvider
      profileId={backendProfileId}
      natalChart={natalChart}
      shadbala={shadbala}
      ashtakvarga={ashtakvarga}
      dashas={dashas}
      transits={currentTransits}
      serverLevel2={serverLevel2}
    >
      <AppShell
        milestoneId={backendProfileId ?? activeProfile.localId ?? ['guest', userName, birthDate, birthTime, lat, lon].join('|')}
        userName={userName}
        birthDate={birthDate}
        birthTime={birthTime}
        tzId={tzId}
        cityName={todayCityName}
        onCityChange={setTodayCityName}
        onLocationChange={(loc) => {
          setTodayLocation(loc);
          setTodayCityName(loc.name);
        }}
        lat={lat}
        lon={lon}
        natalChart={natalChart}
        serverLevel1={serverLevel1}
        dayView={dayView}
        currentScore={currentScore}
        activeCityName={activeCity.name}
        currentTransits={currentTransits}
        monthPeakSummary={monthPeakSummary}
        chalit={chalit}
        panchang={panchang}
        avakahada={avakahada}
        dashas={dashas}
        yoginiDashas={yoginiDashas}
        charaDashas={charaDashas}
        shadbala={shadbala}
        ashtakvarga={ashtakvarga}
        sevenPlanetSigns={sevenPlanetSigns}
        chartStyle={chartStyle}
        onChartStyleChange={setChartStyle}
        chartPerspective={chartPerspective}
        onPerspectiveChange={setChartPerspective}
        selectedVarga={selectedVarga}
        onVargaChange={setSelectedVarga}
        d1Placements={d1Placements}
        vargaPlacements={vargaPlacements}
        vargaLagnaSignIndex={vargaLagnaSignIndex}
        charaKarakas={charaKarakas}
        backendProfileId={backendProfileId}
        calibrationLogs={calibrationLogs}
        onEntriesChange={setJournalEntries}
        onOpenEditProfile={() => {
          setOnboardingMode('edit');
          setShowOnboarding(true);
        }}
        onOpenAddProfile={() => {
          setOnboardingMode('add');
          setShowOnboarding(true);
        }}
        onOpenPrintReport={() => setShowPrintReport(true)}
        onOpenLlmDossier={() => setShowLlmDossier(true)}
        onOpenDataVault={() => setShowDataSovereignty(true)}
        authUser={authUser}
        savedProfiles={savedProfiles}
        onOpenAuthModal={() => setShowAuthModal(true)}
        onAuthSuccess={handleAuthSuccess}
        onLogout={handleLogout}
        onSwitchProfile={handleSwitchProfile}
        onDeleteProfile={handleDeleteProfile}
      />

      {showAuthModal && (
        <React.Suspense fallback={null}>
          <GoogleAuthModal
            open={showAuthModal}
            onClose={() => setShowAuthModal(false)}
            onSuccess={handleAuthSuccess}
          />
        </React.Suspense>
      )}

      <OnboardingModal
        isOpen={showOnboarding}
        mode={onboardingMode}
        onClose={() => setShowOnboarding(false)}
        currentProfile={currentProfile}
        onSaveProfile={handleSaveProfile}
      />

      {showPrintReport && (
        <React.Suspense fallback={null}>
          <PrintableNatalReport
            userName={userName}
            cityName={cityName}
            birthDate={birthDate}
            birthTime={birthTime}
            tzId={tzId}
            lat={lat}
            lon={lon}
            ayanamsa={ayanamsa}
            timeCertainty={timeCertainty}
            natalChart={natalChart}
            avakahada={avakahada}
            dashas={dashas}
            ashtakvarga={ashtakvarga}
            shadbala={shadbala}
            chalit={chalit}
            panchang={panchang}
            onClose={() => setShowPrintReport(false)}
          />
        </React.Suspense>
      )}

      {showDataSovereignty && (
        <React.Suspense fallback={null}>
          <DataSovereigntyModal
            currentProfile={currentProfile}
            onRestoreData={(newProfile, newEntries) => {
              handleSaveProfile(newProfile);
              setJournalEntries(newEntries);
            }}
            onHardReset={() => window.location.reload()}
            onClose={() => setShowDataSovereignty(false)}
          />
        </React.Suspense>
      )}

      {showLlmDossier && llmDossierInput && (
        <React.Suspense fallback={null}>
          <LlmDossierModal input={llmDossierInput} onClose={() => setShowLlmDossier(false)} />
        </React.Suspense>
      )}
    </ReadingProvider>
  );
}
