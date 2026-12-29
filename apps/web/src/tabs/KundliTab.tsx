import React, { useState, useMemo, useEffect } from 'react';
import {
  Briefcase,
  Heart,
  Wallet,
  Home,
  Compass,
  LayoutGrid,
  ArrowUpRight,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
  GitBranch,
  ShieldCheck,
  Table2,
  Calendar,
} from 'lucide-react';
import {
  calculateVargaSign,
  degToDms,
  SIGNS,
  VARGA_TYPES,
  VARGA_LABELS,
  type NatalChart,
  type VargaType,
  type AvakahadaDetails,
  type ChalitChart,
  type VimshottariDashaTree,
  type YoginiDashaTree,
  type CharaDashaTree,
  type ShadbalaResult,
  type AshtakvargaResult,
  type DayView,
} from '@astro/engine';
import { NorthIndianChart, type ChartPlacement } from '../components/NorthIndianChart.tsx';
import { SouthIndianChart } from '../components/SouthIndianChart.tsx';
import { DualKundliChart } from '../components/DualKundliChart.tsx';
import { ShadbalaTable } from '../components/ShadbalaTable.tsx';
import { AshtakvargaTable } from '../components/AshtakvargaTable.tsx';
import { FriendshipMatrix } from '../components/FriendshipMatrix.tsx';
import { KpTable } from '../components/KpTable.tsx';
import { ChalitTable } from '../components/ChalitTable.tsx';
import { SpecialLagnasAndVarshaphal } from '../components/SpecialLagnasAndVarshaphal.tsx';
import { VimshottariExplorer } from '../components/VimshottariExplorer.tsx';
import { CalendarExplorer } from '../components/CalendarExplorer.tsx';
import { TimingTab } from './TimingTab.tsx';
import { StrengthsTab } from './StrengthsTab.tsx';
import { AskStarIcon, getPlanetGlyph } from '../components/StudioIcons.tsx';
import {
  useReading,
  LIFE_TOPICS,
  type LifeTopicId,
  type KundliModuleId,
} from '../context/ReadingContext.tsx';

export interface KundliTabProps {
  milestoneId?: string;
  profileId?: string | null;
  natalChart: NatalChart;
  currentTransits: any;
  chalit: ChalitChart | null;
  panchang: any;
  avakahada: AvakahadaDetails | null;
  birthDate: string;
  birthTime: string;
  tzId: string;
  chartStyle: 'north' | 'south';
  onChartStyleChange: (s: 'north' | 'south') => void;
  chartPerspective: 'lagna' | 'chandra';
  onPerspectiveChange: (p: 'lagna' | 'chandra') => void;
  selectedVarga: VargaType;
  onVargaChange: (v: VargaType) => void;
  d1Placements: ChartPlacement[];
  vargaPlacements: ChartPlacement[];
  vargaLagnaSignIndex: number;
  charaKarakas: Record<string, string>;
  dashas?: VimshottariDashaTree | null;
  yoginiDashas?: YoginiDashaTree | null;
  charaDashas?: CharaDashaTree | null;
  monthPeakSummary?: any;
  shadbala?: ShadbalaResult | null;
  ashtakvarga?: AshtakvargaResult | null;
  sevenPlanetSigns?: any;
  serverLevel1?: any;
  dayView?: DayView | null;
  onOpenLlmDossier?: () => void;
}

const HOUSE_THEMES: Record<number, { short: string; title: string; headline: string }> = {
  1: { short: 'Self', title: '1st House · Identity & Vitality', headline: 'Your core presence, instincts, and personal trajectory.' },
  2: { short: 'Wealth', title: '2nd House · Wealth, Voice & Roots', headline: 'How you build lasting assets, articulate value, and anchor security.' },
  3: { short: 'Skills', title: '3rd House · Initiative & Craft', headline: 'Courage, communication mastery, and self-directed momentum.' },
  4: { short: 'Home', title: '4th House · Home & Inner Peace', headline: 'Emotional sanctuary, domestic grounding, and enduring calm.' },
  5: { short: 'Creative', title: '5th House · Creativity & Intelligence', headline: 'Original thinking, discernment, joy, and expressive mastery.' },
  6: { short: 'Work', title: '6th House · Discipline & Service', headline: 'Daily systems, resilience, and turning friction into skill.' },
  7: { short: 'Love', title: '7th House · Love & Partnerships', headline: 'Relational harmony, commitment, and long-term alliances.' },
  8: { short: 'Depth', title: '8th House · Transformation & Insight', headline: 'Deep research, shared resources, and catalytic renewal.' },
  9: { short: 'Wisdom', title: '9th House · Dharma & Fortune', headline: 'Mentorship, higher perspective, and fortunate openings.' },
  10: { short: 'Career', title: '10th House · Career & Calling', headline: 'Built for craft, quiet authority, and enduring leadership.' },
  11: { short: 'Gains', title: '11th House · Ambition & Network', headline: 'Compounding gains, allies, and long-horizon goals realized.' },
  12: { short: 'Rest', title: '12th House · Solitude & Release', headline: 'Restorative quiet, spiritual depth, and global horizons.' },
};

const SIGN_LORDS: Record<number, string> = {
  0: 'mars', 1: 'venus', 2: 'mercury', 3: 'moon', 4: 'sun', 5: 'mercury',
  6: 'venus', 7: 'mars', 8: 'jupiter', 9: 'saturn', 10: 'saturn', 11: 'jupiter',
};

const PLANET_LIST = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'] as const;
const PLANET_CODES: Record<string, string> = {
  sun: 'Su', moon: 'Mo', mars: 'Ma', mercury: 'Me', jupiter: 'Ju', venus: 'Ve', saturn: 'Sa', rahu: 'Ra', ketu: 'Ke',
};

const PRO_MODULES: Array<{ id: KundliModuleId; label: string; tag?: string }> = [
  { id: 'charts', label: 'Charts & Vargas' },
  { id: 'dashas', label: 'Dashas', tag: 'Vim · Yog · Chara' },
  { id: 'strengths', label: 'Strengths', tag: 'Shadbala · SAV' },
  { id: 'yogas', label: 'Yogas & Doshas' },
  { id: 'transits', label: 'Transits & Panchang' },
  { id: 'systems', label: 'KP · Jaimini · Tajika' },
];

const TOPIC_ICON: Record<LifeTopicId, React.ComponentType<{ size?: number | string }>> = {
  career: Briefcase,
  love: Heart,
  wealth: Wallet,
  health: Home,
  year: Compass,
};

function buildVargaPlacements(natalChart: NatalChart, varga: VargaType): { lagnaIdx: number; placements: ChartPlacement[] } {
  const lagnaLon = natalChart.lagna?.lon ?? natalChart.grahas.moon.lon;
  const lagnaIdx = varga === 'D1' ? Math.floor(lagnaLon / 30) % 12 : calculateVargaSign(lagnaLon, varga);
  const bySign = new Map<number, ChartPlacement['items']>();
  bySign.set(lagnaIdx, [{ label: 'Asc', isLagna: true }]);
  for (const id of PLANET_LIST) {
    const g = (natalChart.grahas as any)[id];
    if (!g) continue;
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

export const KundliTab: React.FC<KundliTabProps> = ({
  profileId,
  milestoneId = profileId,
  natalChart,
  currentTransits,
  chalit,
  panchang,
  avakahada,
  birthDate,
  birthTime,
  tzId,
  chartStyle,
  onChartStyleChange,
  chartPerspective,
  onPerspectiveChange,
  selectedVarga,
  onVargaChange,
  d1Placements,
  charaKarakas,
  dashas,
  yoginiDashas,
  charaDashas,
  monthPeakSummary,
  shadbala,
  ashtakvarga,
  sevenPlanetSigns,
  serverLevel1,
  onOpenLlmDossier,
}) => {
  const {
    isGuided,
    isQuant,
    setDepth,
    reading,
    selectedHouse,
    setSelectedHouse,
    selectedPlanet,
    setSelectedPlanet,
    activeTopic,
    setActiveTopic,
    kundliModule,
    setKundliModule,
    openAskDrawer,
    openPatternDecoder,
    openQuantMatrix,
    openLifeEventModal,
    setDoshaAuditOpen,
  } = useReading();

  // Basic / Explorer inner sub-mode ('chart' | 'yogas' | 'chapters')
  const [essentialsView, setEssentialsView] = useState<'chart' | 'yogas' | 'chapters'>('chart');
  const [whyOpenKey, setWhyOpenKey] = useState<string | null>(null);

  // Jyotish Pro inner states
  const [proRightTable, setProRightTable] = useState<'grahas' | 'houses' | 'chalit'>('grahas');
  const [proStrengthTab, setProStrengthTab] = useState<'shadbala' | 'ashtakvarga' | 'maitri'>('shadbala');
  const [proTransitTab, setProTransitTab] = useState<'gochar' | 'calendar' | 'dual'>('gochar');
  const [proSystemTab, setProSystemTab] = useState<'kp' | 'varshaphal' | 'chalit' | 'birth'>('kp');

  // If user jumped to kundliModule 'dashas' or 'yogas' while in Basic mode, sync essentialsView
  useEffect(() => {
    if (!isQuant) {
      if (kundliModule === 'dashas') setEssentialsView('chapters');
      else if (kundliModule === 'yogas' || kundliModule === 'strengths') setEssentialsView('yogas');
      else setEssentialsView('chart');
    }
  }, [kundliModule, isQuant]);

  const lagnaSignIdx =
    chartPerspective === 'chandra'
      ? natalChart.grahas.moon.signIndex
      : natalChart.lagna?.signIndex ?? natalChart.grahas.moon.signIndex;

  // D9 / active secondary varga placements for Pro Dual Stage
  const secondaryVarga: VargaType = selectedVarga === 'D1' ? 'D9' : selectedVarga;
  const secondaryChart = useMemo(
    () => buildVargaPlacements(natalChart, secondaryVarga),
    [natalChart, secondaryVarga],
  );

  // Active house details
  const focusedSignIdx = (lagnaSignIdx + (selectedHouse - 1)) % 12;
  const focusedSignName = SIGNS[focusedSignIdx] ?? 'Aries';
  const focusedLordId = SIGN_LORDS[focusedSignIdx] ?? 'sun';
  const focusedLord = (natalChart.grahas as any)[focusedLordId];
  const lordHouse: number | undefined = focusedLord?.houses?.houseFromLagna;

  const houseReading = useMemo(
    () => reading?.houses?.find((h: any) => h.house === selectedHouse),
    [reading, selectedHouse],
  );
  const houseOccupants = useMemo(() => {
    return PLANET_LIST.filter((p) => {
      const g = (natalChart.grahas as any)[p];
      const h = chartPerspective === 'chandra' ? g?.houses?.houseFromMoon : g?.houses?.houseFromLagna;
      return h === selectedHouse;
    });
  }, [natalChart, selectedHouse, chartPerspective]);

  const yogasAll = reading?.yogas ?? [];
  const activeYogas = yogasAll.filter((y: any) => y.presence !== false && y.category !== 'dosha');
  const activeDoshas = yogasAll.filter((y: any) => y.presence !== false && y.category === 'dosha' && y.strength !== 'cancelled');
  const topYoga = activeYogas[0];

  // House strength intuitive % (derived from real SAV bindus & lord Shadbala)
  const houseSav = ashtakvarga?.sarva?.[focusedSignIdx] ?? 28;
  const savPct = Math.max(32, Math.min(96, Math.round((houseSav / 38) * 100)));
  const lordShadbalaRatio: number = (shadbala as any)?.planets?.[focusedLordId]?.strengthRatio ?? 1.15;
  const lordPct = Math.max(35, Math.min(96, Math.round(lordShadbalaRatio * 62)));

  // Active Vimshottari ribbon snapshot
  const activeDashaRibbon = useMemo(() => {
    const nowIso = new Date().toISOString();
    const md = dashas?.periods?.find((p) => nowIso >= p.startDateIso && nowIso < p.endDateIso) ?? dashas?.periods?.[0];
    const ad = md?.subPeriods?.find((a) => nowIso >= a.startDateIso && nowIso < a.endDateIso) ?? md?.subPeriods?.[0];
    const pd = ad?.subPeriods?.find((p) => nowIso >= p.startDateIso && nowIso < p.endDateIso);
    if (!md) return null;
    const sMs = new Date(ad?.startDateIso ?? md.startDateIso).getTime();
    const eMs = new Date(ad?.endDateIso ?? md.endDateIso).getTime();
    const pct = eMs > sMs ? Math.max(0, Math.min(100, Math.round(((Date.now() - sMs) / (eMs - sMs)) * 100))) : 50;
    return {
      mdLabel: `${md.lord.charAt(0).toUpperCase() + md.lord.slice(1)} (${md.startDateIso.slice(0, 4)}–${md.endDateIso.slice(0, 4)})`,
      adLabel: ad ? `${ad.lord.charAt(0).toUpperCase() + ad.lord.slice(1)} (${ad.startDateIso.slice(0, 4)}–${ad.endDateIso.slice(0, 4)})` : '—',
      pdLabel: pd ? `${pd.lord.charAt(0).toUpperCase() + pd.lord.slice(1)} PD` : 'Active',
      nextShift: ad?.endDateIso?.slice(0, 10) ?? md.endDateIso.slice(0, 10),
      pct,
    };
  }, [dashas]);

  // Reverse Chara Karaka map: planet -> code (AK, AmK, ...)
  const planetToKaraka = useMemo(() => {
    const out: Record<string, string> = {};
    for (const [code, planet] of Object.entries(charaKarakas || {})) {
      if (planet) out[String(planet).toLowerCase()] = code;
    }
    return out;
  }, [charaKarakas]);

  // Big Three strings
  const lagnaSignStr = natalChart.lagna?.sign ? natalChart.lagna.sign.charAt(0).toUpperCase() + natalChart.lagna.sign.slice(1) : 'Chandra';
  const lagnaNakStr = natalChart.lagna?.nakshatra ?? 'Rising';
  const moonG = natalChart.grahas.moon;
  const sunG = natalChart.grahas.sun;

  // ============================================================================
  // RENDER MODE A: BASIC / EXPLORER — CALM ESSENTIALS STUDIO
  // ============================================================================
  if (!isQuant) {
    const themeMeta = HOUSE_THEMES[selectedHouse] ?? HOUSE_THEMES[10]!;
    const activeTopicMeta = LIFE_TOPICS.find((t) => t.id === activeTopic);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, margin: '-18px -24px 0' }}>
        {/* Clean Horizontal Life Area Strip */}
        <div className="life-strip">
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                setActiveTopic(null);
                setSelectedHouse(1);
                setEssentialsView('chart');
              }}
              className={`life-pill ${!activeTopic && essentialsView === 'chart' ? 'is-active' : ''}`}
            >
              <LayoutGrid size={13} /> Overview
            </button>
            {LIFE_TOPICS.map((t) => {
              const Icon = TOPIC_ICON[t.id];
              const isActive = activeTopic === t.id && essentialsView === 'chart';
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTopic(t.id);
                    setSelectedHouse(t.house);
                    setEssentialsView('chart');
                  }}
                  className={`life-pill ${isActive ? 'is-active' : ''}`}
                >
                  <Icon size={13} /> {t.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="lens-switcher" style={{ padding: 2 }}>
            {(
              [
                { id: 'chart', label: 'Chart' },
                { id: 'yogas', label: `Yogas (${activeYogas.length})` },
                { id: 'chapters', label: 'Life Chapters' },
              ] as const
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setEssentialsView(sub.id)}
                className={`lens-btn ${essentialsView === sub.id ? 'active-standard' : ''}`}
                style={{ minHeight: 24, padding: '3px 11px', fontSize: 11.5 }}
              >
                {sub.label}
              </button>
            ))}
          </div>
        </div>

        {/* Main Essentials Workspace */}
        <div style={{ padding: '0 24px 28px' }}>
          {essentialsView === 'chart' && (
            <div className="kundli-essentials-grid">
              {/* LEFT 50%: Luminous Architectural Chart Card */}
              <section className="bento-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span className="eyebrow">Natal Kundli · D1 Rashi</span>
                    <span className="gold-badge mono-num" style={{ fontSize: 10.5 }}>
                      ● H{selectedHouse} · {themeMeta.short}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div className="lens-switcher" style={{ padding: 2 }}>
                      <button
                        type="button"
                        onClick={() => onChartStyleChange('north')}
                        className={`lens-btn ${chartStyle === 'north' ? 'active-standard' : ''}`}
                        style={{ minHeight: 22, padding: '2px 8px', fontSize: 11 }}
                      >
                        North
                      </button>
                      <button
                        type="button"
                        onClick={() => onChartStyleChange('south')}
                        className={`lens-btn ${chartStyle === 'south' ? 'active-standard' : ''}`}
                        style={{ minHeight: 22, padding: '2px 8px', fontSize: 11 }}
                      >
                        South
                      </button>
                    </div>
                    <div className="lens-switcher" style={{ padding: 2 }}>
                      <button
                        type="button"
                        onClick={() => onPerspectiveChange('lagna')}
                        className={`lens-btn ${chartPerspective === 'lagna' ? 'active-standard' : ''}`}
                        style={{ minHeight: 22, padding: '2px 8px', fontSize: 11 }}
                      >
                        Lagna
                      </button>
                      <button
                        type="button"
                        onClick={() => onPerspectiveChange('chandra')}
                        className={`lens-btn ${chartPerspective === 'chandra' ? 'active-standard' : ''}`}
                        style={{ minHeight: 22, padding: '2px 8px', fontSize: 11 }}
                      >
                        Moon
                      </button>
                    </div>
                  </div>
                </div>

                {/* Spacious Inset Chart Well */}
                <div
                  className="bento-panel-well"
                  style={{
                    flex: 1,
                    padding: '22px 16px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {chartStyle === 'north' ? (
                    <NorthIndianChart
                      lagnaSignIndex={lagnaSignIdx}
                      placements={d1Placements}
                      selectedHouse={selectedHouse}
                      highlightHouse={lordHouse}
                      selectedPlanet={selectedPlanet}
                      maxWidth={380}
                      onSelectHouse={(h) => {
                        setSelectedHouse(h);
                        setActiveTopic(null);
                      }}
                      onSelectPlanet={(p) => setSelectedPlanet(p)}
                    />
                  ) : (
                    <SouthIndianChart
                      lagnaSignIndex={lagnaSignIdx}
                      placements={d1Placements}
                      selectedHouse={selectedHouse}
                      highlightHouse={lordHouse}
                      selectedPlanet={selectedPlanet}
                      maxWidth={380}
                      onSelectHouse={(h) => {
                        setSelectedHouse(h);
                        setActiveTopic(null);
                      }}
                      onSelectPlanet={(p) => setSelectedPlanet(p)}
                    />
                  )}
                </div>

                {/* Big Three Anchor Bar */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
                  <div style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
                    <div className="eyebrow" style={{ fontSize: 9.5 }}>Ascendant · Lagna</div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-main)', marginTop: 4 }}>
                      {lagnaSignStr} · {lagnaNakStr}
                    </div>
                    <div className="mono-num" style={{ fontSize: 10.5, color: 'var(--gold)', marginTop: 2 }}>
                      {natalChart.lagna ? degToDms(natalChart.lagna.degInSign) : 'Moon Ref'}
                    </div>
                  </div>
                  <div style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="eyebrow" style={{ fontSize: 9.5 }}>Moon · Rashi</span>
                      {moonG.dignity && moonG.dignity !== 'neutral' && (
                        <span className="teal-badge mono-num" style={{ fontSize: 8.5, padding: '1px 5px', textTransform: 'uppercase' }}>{moonG.dignity}</span>
                      )}
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-main)', marginTop: 4, textTransform: 'capitalize' }}>
                      {moonG.sign} · {moonG.nakshatra ?? ''}
                    </div>
                    <div className="mono-num" style={{ fontSize: 10.5, color: 'var(--teal)', marginTop: 2 }}>
                      {degToDms(moonG.degInSign)}
                    </div>
                  </div>
                  <div style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
                    <div className="eyebrow" style={{ fontSize: 9.5 }}>Sun · Soul</div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-main)', marginTop: 4, textTransform: 'capitalize' }}>
                      {sunG.sign} · {sunG.nakshatra ?? ''}
                    </div>
                    <div className="mono-num" style={{ fontSize: 10.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {degToDms(sunG.degInSign)}
                    </div>
                  </div>
                </div>
              </section>

              {/* RIGHT 50%: Calm Plain-English Narrative Inspector */}
              <section className="bento-panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span className="eyebrow" style={{ color: 'var(--gold)' }}>
                    {themeMeta.title} · {focusedSignName.toUpperCase()}
                  </span>
                  <span className={houseSav >= 28 ? 'teal-badge' : 'gold-badge'}>
                    ● {houseSav >= 30 ? 'Strong Alignment' : houseSav >= 26 ? 'Steady Support' : 'Growth Area'}
                  </span>
                </div>

                <div>
                  <h2 className="editorial-title" style={{ fontSize: 28, lineHeight: 1.22, color: 'var(--text-main)', marginBottom: 10 }}>
                    {themeMeta.headline}
                  </h2>
                  <p style={{ fontSize: 14, lineHeight: 1.66, color: 'var(--text-secondary)' }}>
                    {houseReading?.summary ||
                      houseReading?.findings?.[0]?.plainText ||
                      reading?.overview?.coreNature ||
                      `${focusedSignName} governs your ${themeMeta.short.toLowerCase()} house, guided by ${focusedLordId.toUpperCase()} placed in House ${lordHouse ?? selectedHouse}. Tap any house on the chart to inspect its plain-English story.`}
                  </p>
                </div>

                {/* Intuitive Visual Strength Meters (Zero raw Virupa clutter in Basic) */}
                <div style={{ padding: '14px 16px', borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                      <span style={{ color: 'var(--text-main)', fontWeight: 500 }}>Natural Potential</span>
                      <span className="mono-num" style={{ color: 'var(--teal)', fontWeight: 600 }}>{savPct}% · {houseSav >= 30 ? 'Strong' : 'Balanced'}</span>
                    </div>
                    <div style={{ height: 5, borderRadius: 99, background: 'var(--surface-elevated)', overflow: 'hidden' }}>
                      <div style={{ width: `${savPct}%`, height: '100%', background: 'var(--teal)', borderRadius: 99 }} />
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                      <span style={{ color: 'var(--text-main)', fontWeight: 500 }}>Ruler Strength ({focusedLordId.charAt(0).toUpperCase() + focusedLordId.slice(1)})</span>
                      <span className="mono-num" style={{ color: 'var(--gold)', fontWeight: 600 }}>{lordPct}% · {lordShadbalaRatio >= 1.1 ? 'Resilient' : 'Developing'}</span>
                    </div>
                    <div style={{ height: 5, borderRadius: 99, background: 'var(--surface-elevated)', overflow: 'hidden' }}>
                      <div style={{ width: `${lordPct}%`, height: '100%', background: 'var(--gold)', borderRadius: 99 }} />
                    </div>
                  </div>
                </div>

                {/* Primary Planetary Drivers (with calm progressive Why?) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="eyebrow">Primary Planetary Drivers</span>
                    {!isGuided && (
                      <button
                        type="button"
                        onClick={() => openPatternDecoder({ kind: 'house', house: selectedHouse })}
                        style={{ fontSize: 11.5, color: 'var(--teal)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        <GitBranch size={12} /> Trace Causal Chain
                      </button>
                    )}
                  </div>

                  {/* Driver 1: House Ruler */}
                  <div style={{ borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)', overflow: 'hidden' }}>
                    <button
                      type="button"
                      onClick={() => setWhyOpenKey((k) => (k === 'ruler' ? null : 'ruler'))}
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        textAlign: 'left',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                        <span style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--surface-elevated)', border: '1px solid var(--border-subtle)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--gold)', fontSize: 15 }}>
                          {getPlanetGlyph(focusedLordId)}
                        </span>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-main)', textTransform: 'capitalize' }}>
                            {focusedLordId} · {themeMeta.short} Ruler{' '}
                            {focusedLord?.dignity && focusedLord.dignity !== 'neutral' && (
                              <span className="teal-badge" style={{ marginLeft: 6, fontSize: 9.5, padding: '1px 6px' }}>{focusedLord.dignity}</span>
                            )}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2, textTransform: 'capitalize' }}>
                            Placed in {focusedLord?.sign} (House {lordHouse ?? '—'}) · {focusedLord?.nakshatra ?? ''}
                          </div>
                        </div>
                      </div>
                      <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        Why? {whyOpenKey === 'ruler' ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </span>
                    </button>
                    {whyOpenKey === 'ruler' && (
                      <div style={{ padding: '0 14px 12px 57px', fontSize: 12.5, lineHeight: 1.55, color: 'var(--text-secondary)' }}>
                        Because {focusedSignName} sits in your House {selectedHouse}, its ruling planet {focusedLordId} directs where this area&apos;s energy expresses — channeling it through House {lordHouse ?? selectedHouse} themes.
                      </div>
                    )}
                  </div>

                  {/* Driver 2: First Occupant (if present) */}
                  {houseOccupants[0] && (() => {
                    const occId = houseOccupants[0];
                    const occG = (natalChart.grahas as any)[occId];
                    const pRead = reading?.planets?.find((p: any) => p.planet === occId);
                    return (
                      <div style={{ borderRadius: 10, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)', overflow: 'hidden' }}>
                        <button
                          type="button"
                          onClick={() => setWhyOpenKey((k) => (k === 'occ' ? null : 'occ'))}
                          style={{
                            width: '100%',
                            padding: '12px 14px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 12,
                            textAlign: 'left',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                            <span style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--surface-elevated)', border: '1px solid var(--border-subtle)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--teal)', fontSize: 15 }}>
                              {getPlanetGlyph(occId)}
                            </span>
                            <div>
                              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-main)', textTransform: 'capitalize' }}>
                                {occId} · Placed Directly in H{selectedHouse}
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                                {pRead?.headline ?? pRead?.summary ?? `Active planetary presence shaping your ${themeMeta.short.toLowerCase()}.`}
                              </div>
                            </div>
                          </div>
                          <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            Why? {whyOpenKey === 'occ' ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          </span>
                        </button>
                        {whyOpenKey === 'occ' && (
                          <div style={{ padding: '0 14px 12px 57px', fontSize: 12.5, lineHeight: 1.55, color: 'var(--text-secondary)' }}>
                            {pRead?.summary ?? `${occId.toUpperCase()} occupies ${occG?.sign} (${degToDms(occG?.degInSign ?? 0)}), coloring House ${selectedHouse} directly.`}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Notable Signature Yoga Highlight */}
                {topYoga && (
                  <div
                    style={{
                      padding: '12px 15px',
                      borderRadius: 10,
                      background: 'linear-gradient(90deg, var(--gold-soft), var(--surface-panel))',
                      border: '1px solid var(--gold-border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div className="mono-num" style={{ fontSize: 10.5, color: 'var(--gold)', fontWeight: 600, letterSpacing: '0.06em' }}>
                        ★ {String(topYoga.name).toUpperCase()} ACTIVE
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3, lineHeight: 1.45 }}>
                        {topYoga.plainText ?? topYoga.summary ?? 'Auspicious classical pattern elevating this chart.'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEssentialsView('yogas')}
                      className="gold-badge mono-num"
                      style={{ fontSize: 10, flexShrink: 0 }}
                    >
                      All {activeYogas.length}
                    </button>
                  </div>
                )}

                {/* Calm 2-Button Footer */}
                <div style={{ marginTop: 'auto', paddingTop: 6, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => setDepth('detailed')}
                    className="btn btn-outline"
                    style={{ padding: '11px 14px', fontSize: 12 }}
                  >
                    Switch to Jyotish Pro <ArrowUpRight size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openAskDrawer(
                        activeTopicMeta?.askPrompt ??
                          `What does my House ${selectedHouse} (${themeMeta.short}) and its ruler ${focusedLordId} reveal in plain everyday language?`,
                      )
                    }
                    className="btn btn-primary"
                    style={{ padding: '11px 14px', fontSize: 12.5 }}
                  >
                    <AskStarIcon size={14} /> Ask AI about {activeTopicMeta?.shortLabel ?? themeMeta.short} <ArrowRight size={13} />
                  </button>
                </div>
              </section>
            </div>
          )}

          {essentialsView === 'yogas' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h2 className="editorial-title" style={{ fontSize: 24, color: 'var(--text-main)' }}>
                    Signature Yogas &amp; Chart Patterns
                  </h2>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                    Classical planetary combinations active in your birth chart.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={() => setDoshaAuditOpen(true)} className="btn btn-outline">
                    <ShieldCheck size={13} style={{ color: 'var(--teal)' }} /> Dosha Cancellation Audit
                  </button>
                  <button type="button" onClick={() => setDepth('detailed')} className="btn btn-brass-soft">
                    Open Full Jyotish Pro →
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
                {activeYogas.map((y: any, idx: number) => (
                  <div key={y.id ?? idx} className="bento-panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong className="editorial-title" style={{ fontSize: 17, color: 'var(--gold)' }}>{y.name}</strong>
                      <span className="teal-badge mono-num" style={{ fontSize: 10 }}>Active</span>
                    </div>
                    <p style={{ fontSize: 13, lineHeight: 1.55, color: 'var(--text-secondary)', flex: 1 }}>
                      {y.plainText ?? y.summary}
                    </p>
                    <button
                      type="button"
                      onClick={() => openAskDrawer(`How and when does my ${y.name} activate practically in my life?`)}
                      style={{ alignSelf: 'flex-start', fontSize: 12, color: 'var(--teal)', fontWeight: 600 }}
                    >
                      Ask AI about this Yoga →
                    </button>
                  </div>
                ))}
                {activeDoshas.map((d: any, idx: number) => (
                  <div key={d.id ?? idx} className="bento-panel" style={{ padding: 18, borderColor: 'rgba(224,138,79,0.28)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong className="editorial-title" style={{ fontSize: 17, color: 'var(--amber)' }}>{d.name}</strong>
                      <span className="amber-badge mono-num" style={{ fontSize: 10 }}>Mindful</span>
                    </div>
                    <p style={{ fontSize: 13, lineHeight: 1.55, color: 'var(--text-secondary)', flex: 1 }}>
                      {d.plainText ?? d.summary}
                    </p>
                    <button
                      type="button"
                      onClick={() => openAskDrawer(`How should I balance my ${d.name} practically without fear?`)}
                      style={{ alignSelf: 'flex-start', fontSize: 12, color: 'var(--gold)', fontWeight: 600 }}
                    >
                      Ask AI for balanced guidance →
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {essentialsView === 'chapters' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h2 className="editorial-title" style={{ fontSize: 24, color: 'var(--text-main)' }}>
                    Your Planetary Life Chapters (Vimshottari Dasha)
                  </h2>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                    Major multi-year themes shaping your focus, growth, and turning points.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={() => openLifeEventModal()} className="btn btn-outline">
                    <Calendar size={13} style={{ color: 'var(--teal)' }} /> Test a Life Milestone Date
                  </button>
                  <button type="button" onClick={() => openAskDrawer('Explain what my current Mahadasha and Antardasha mean in simple everyday language.')} className="btn btn-brass-soft">
                    <Sparkles size={13} /> Ask AI about my Chapter
                  </button>
                </div>
              </div>

              {dashas ? (
                <VimshottariExplorer dashas={dashas} />
              ) : (
                <div className="bento-panel" style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                  Computing planetary life chapters…
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // RENDER MODE B: JYOTISH PRO — 6-MODULE CLASSICAL OBSERVATORY WORKBENCH
  // ============================================================================
  return (
    <div style={{ display: 'flex', flexDirection: 'column', margin: '-18px -24px 0' }}>
      {/* Clean 6-Module Classical Jyotish Domain Sub-Navigation */}
      <nav className="pro-subnav" aria-label="Jyotish Pro calculation modules">
        {PRO_MODULES.map((m) => {
          const isActive = kundliModule === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setKundliModule(m.id)}
              className={`pro-subnav-btn ${isActive ? 'is-active' : ''}`}
            >
              <span>{m.label}</span>
              {m.tag && (
                <span className="mono-num" style={{ fontSize: 10, color: isActive ? 'var(--gold)' : 'var(--text-dim)', padding: '1px 6px', borderRadius: 4, background: 'var(--surface-panel)' }}>
                  {m.tag}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active Jyotish Pro Module Canvas */}
      <div style={{ padding: '16px 22px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* MODULE 1: CHARTS & VARGAS (Observatory Split Stage + Nirayana Matrix + Bottom Dasha & SAV Ribbon) */}
        {kundliModule === 'charts' && (
          <>
            <div className="kundli-pro-top">
              {/* Top-Left: Side-by-Side D1 + D9 / Varga Dual Chart Stage */}
              <section className="bento-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                    {(['D9', 'D10', 'D2', 'D7', 'D60'] as VargaType[]).map((v) => {
                      const active = secondaryVarga === v;
                      return (
                        <button
                          key={v}
                          type="button"
                          onClick={() => onVargaChange(v)}
                          className="mono-num"
                          style={{
                            padding: '4px 9px',
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: active ? 600 : 500,
                            background: active ? 'var(--gold-soft)' : 'var(--bg-well)',
                            border: active ? '1px solid var(--gold-border)' : '1px solid var(--border-subtle)',
                            color: active ? 'var(--gold)' : 'var(--text-muted)',
                          }}
                        >
                          {v === 'D9' ? 'D1 + D9' : v}
                        </button>
                      );
                    })}
                    <select
                      aria-label="Select divisional chart"
                      value={secondaryVarga}
                      onChange={(e) => onVargaChange(e.target.value as VargaType)}
                      className="mono-num"
                      style={{
                        padding: '4px 7px',
                        borderRadius: 6,
                        fontSize: 11,
                        background: 'var(--bg-well)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {VARGA_TYPES.filter((v) => v !== 'D1').map((v) => (
                        <option key={v} value={v}>
                          {v} · {(VARGA_LABELS as any)[v] ?? v}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div className="lens-switcher" style={{ padding: 2 }}>
                      <button
                        type="button"
                        onClick={() => onChartStyleChange('north')}
                        className={`lens-btn ${chartStyle === 'north' ? 'active-standard' : ''}`}
                        style={{ minHeight: 20, padding: '2px 7px', fontSize: 10.5 }}
                      >
                        North
                      </button>
                      <button
                        type="button"
                        onClick={() => onChartStyleChange('south')}
                        className={`lens-btn ${chartStyle === 'south' ? 'active-standard' : ''}`}
                        style={{ minHeight: 20, padding: '2px 7px', fontSize: 10.5 }}
                      >
                        South
                      </button>
                    </div>
                    <div className="lens-switcher" style={{ padding: 2 }}>
                      <button
                        type="button"
                        onClick={() => onPerspectiveChange('lagna')}
                        className={`lens-btn ${chartPerspective === 'lagna' ? 'active-standard' : ''}`}
                        style={{ minHeight: 20, padding: '2px 7px', fontSize: 10.5 }}
                      >
                        Lagna
                      </button>
                      <button
                        type="button"
                        onClick={() => onPerspectiveChange('chandra')}
                        className={`lens-btn ${chartPerspective === 'chandra' ? 'active-standard' : ''}`}
                        style={{ minHeight: 20, padding: '2px 7px', fontSize: 10.5 }}
                      >
                        Moon
                      </button>
                    </div>
                  </div>
                </div>

                {/* Side-by-side Dual Charts */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12, flex: 1, alignItems: 'center' }}>
                  <div className="bento-panel-well" style={{ padding: '12px 10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                      <span className="editorial-title" style={{ fontSize: 14, color: 'var(--text-main)' }}>D1 · Rashi</span>
                      <span className="mono-num" style={{ fontSize: 10, color: 'var(--gold)' }}>
                        Asc {lagnaSignStr.slice(0, 3)}
                      </span>
                    </div>
                    {chartStyle === 'north' ? (
                      <NorthIndianChart
                        lagnaSignIndex={lagnaSignIdx}
                        placements={d1Placements}
                        selectedHouse={selectedHouse}
                        highlightHouse={lordHouse}
                        selectedPlanet={selectedPlanet}
                        maxWidth={270}
                        compact
                        showLegend={false}
                        onSelectHouse={setSelectedHouse}
                        onSelectPlanet={setSelectedPlanet}
                      />
                    ) : (
                      <SouthIndianChart
                        lagnaSignIndex={lagnaSignIdx}
                        placements={d1Placements}
                        selectedHouse={selectedHouse}
                        highlightHouse={lordHouse}
                        selectedPlanet={selectedPlanet}
                        maxWidth={270}
                        compact
                        onSelectHouse={setSelectedHouse}
                        onSelectPlanet={setSelectedPlanet}
                      />
                    )}
                  </div>

                  <div className="bento-panel-well" style={{ padding: '12px 10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                      <span className="editorial-title" style={{ fontSize: 14, color: 'var(--text-main)' }}>
                        {secondaryVarga} · {secondaryVarga === 'D9' ? 'Navamsha' : ((VARGA_LABELS as any)[secondaryVarga] ?? secondaryVarga).split(' ')[0]}
                      </span>
                      <span className="mono-num" style={{ fontSize: 10, color: 'var(--teal)' }}>
                        {SIGNS[secondaryChart.lagnaIdx]?.slice(0, 3)} ↑
                      </span>
                    </div>
                    {chartStyle === 'north' ? (
                      <NorthIndianChart
                        lagnaSignIndex={secondaryChart.lagnaIdx}
                        placements={secondaryChart.placements}
                        selectedPlanet={selectedPlanet}
                        maxWidth={270}
                        compact
                        showLegend={false}
                        onSelectPlanet={setSelectedPlanet}
                      />
                    ) : (
                      <SouthIndianChart
                        lagnaSignIndex={secondaryChart.lagnaIdx}
                        placements={secondaryChart.placements}
                        selectedPlanet={selectedPlanet}
                        maxWidth={270}
                        compact
                        onSelectPlanet={setSelectedPlanet}
                      />
                    )}
                  </div>
                </div>

                {/* Single-line Ephemeris Metadata Footer */}
                <div className="mono-num" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingTop: 8, borderTop: '1px solid var(--border-subtle)', fontSize: 10.5, color: 'var(--text-muted)' }}>
                  <span>Ayanamsa: {(natalChart.ayanamsa?.id ?? 'lahiri').toUpperCase()}</span>
                  <span>{birthDate} · {birthTime.slice(0, 8)} · {tzId}</span>
                  <button type="button" onClick={() => openQuantMatrix('degrees')} style={{ color: 'var(--gold)', fontSize: 10.5 }}>
                    D1–D60 Matrix ↗
                  </button>
                </div>
              </section>

              {/* Top-Right: Crisp Sidereal Nirayana Positions & Bala Table */}
              <section className="bento-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span className="eyebrow" style={{ color: 'var(--text-main)' }}>
                    <span style={{ color: 'var(--gold)', marginRight: 6 }}>┃</span>
                    Sidereal Nirayana Positions &amp; Bala
                  </span>
                  <div className="lens-switcher" style={{ padding: 2 }}>
                    {(
                      [
                        { id: 'grahas', label: 'Grahas (9)' },
                        { id: 'houses', label: 'Houses (12)' },
                        { id: 'chalit', label: 'Bhava Cusps' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setProRightTable(tab.id)}
                        className={`lens-btn ${proRightTable === tab.id ? 'active-detailed' : ''}`}
                        style={{ minHeight: 20, padding: '2px 8px', fontSize: 10.5 }}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {proRightTable === 'grahas' && (
                  <div style={{ overflowX: 'auto', flex: 1 }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5 }}>
                      <thead>
                        <tr className="eyebrow" style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', fontSize: 9.5 }}>
                          <th style={{ padding: '6px 6px' }}>Graha</th>
                          <th style={{ padding: '6px 6px' }}>Sign &amp; DMS</th>
                          <th style={{ padding: '6px 6px' }}>Nakshatra</th>
                          <th style={{ padding: '6px 4px', textAlign: 'center' }}>H</th>
                          <th style={{ padding: '6px 6px' }}>Dignity</th>
                          <th style={{ padding: '6px 6px', textAlign: 'right' }}>Shadbala</th>
                          <th style={{ padding: '6px 4px', textAlign: 'right' }}>SAV</th>
                          <th style={{ padding: '6px 6px', textAlign: 'right' }}>Karaka</th>
                        </tr>
                      </thead>
                      <tbody>
                        {PLANET_LIST.map((id) => {
                          const g = (natalChart.grahas as any)[id];
                          if (!g) return null;
                          const houseNum = chartPerspective === 'chandra' ? g.houses?.houseFromMoon : g.houses?.houseFromLagna;
                          const d9Sign = calculateVargaSign(g.lon, 'D9');
                          const isVargottama = d9Sign === g.signIndex;
                          const sbRatio: number | undefined = (shadbala as any)?.planets?.[id]?.strengthRatio;
                          const savVal: number | undefined = ashtakvarga?.sarva?.[g.signIndex];
                          const karaka = planetToKaraka[id];
                          const isSelected = selectedPlanet === id;
                          const digLower = String(g.dignity ?? 'neutral').toLowerCase();
                          const digColor =
                            digLower.includes('exalt') || digLower.includes('own') || digLower.includes('moola')
                              ? 'var(--teal)'
                              : digLower.includes('debil') || digLower.includes('enemy')
                              ? 'var(--amber)'
                              : 'var(--text-muted)';

                          return (
                            <tr
                              key={id}
                              onClick={() => {
                                setSelectedPlanet(id);
                                if (houseNum) setSelectedHouse(houseNum);
                              }}
                              style={{
                                borderBottom: '1px solid var(--border-subtle)',
                                background: isSelected ? 'var(--gold-soft)' : 'transparent',
                                cursor: 'pointer',
                              }}
                            >
                              <td style={{ padding: '7px 6px', fontWeight: 600, color: isVargottama ? 'var(--gold)' : 'var(--text-main)', whiteSpace: 'nowrap', textTransform: 'capitalize' }}>
                                <span style={{ marginRight: 5, color: isVargottama ? 'var(--gold)' : 'var(--text-secondary)' }}>{getPlanetGlyph(id)}</span>
                                {id}
                                {g.isRetrograde ? <span style={{ color: 'var(--amber)', marginLeft: 3 }}>R</span> : null}
                                {isVargottama ? <span style={{ color: 'var(--gold)', marginLeft: 3 }} title="Vargottama (same sign in D1 & D9)">★</span> : null}
                              </td>
                              <td className="mono-num" style={{ padding: '7px 6px', color: 'var(--text-main)', whiteSpace: 'nowrap', textTransform: 'capitalize' }}>
                                {String(g.sign).slice(0, 3)} {degToDms(g.degInSign)}
                              </td>
                              <td className="mono-num" style={{ padding: '7px 6px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                                {g.nakshatra ?? '—'}{g.pada ? ` · P${g.pada}` : ''}
                              </td>
                              <td className="mono-num" style={{ padding: '7px 4px', textAlign: 'center', color: 'var(--text-main)', fontWeight: 600 }}>
                                {houseNum ?? '—'}
                              </td>
                              <td style={{ padding: '7px 6px', whiteSpace: 'nowrap' }}>
                                <span style={{ fontSize: 10.5, padding: '2px 7px', borderRadius: 5, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)', color: digColor, textTransform: 'capitalize' }}>
                                  {g.dignity ?? 'neutral'}
                                </span>
                              </td>
                              <td className="mono-num" style={{ padding: '7px 6px', textAlign: 'right', color: sbRatio && sbRatio >= 1 ? 'var(--teal)' : 'var(--amber)', fontWeight: 600 }}>
                                {typeof sbRatio === 'number' ? `${sbRatio.toFixed(2)}x` : '—'}
                              </td>
                              <td className="mono-num" style={{ padding: '7px 4px', textAlign: 'right', color: 'var(--text-secondary)' }}>
                                {typeof savVal === 'number' ? savVal : '—'}
                              </td>
                              <td className="mono-num" style={{ padding: '7px 6px', textAlign: 'right', color: karaka === 'AK' ? 'var(--gold)' : 'var(--text-muted)', fontWeight: karaka ? 600 : 400 }}>
                                {karaka ?? '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {proRightTable === 'houses' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, overflowY: 'auto' }}>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => {
                      const sIdx = (lagnaSignIdx + h - 1) % 12;
                      const sav = ashtakvarga?.sarva?.[sIdx];
                      const lord = SIGN_LORDS[sIdx] ?? 'sun';
                      const active = selectedHouse === h;
                      return (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setSelectedHouse(h)}
                          style={{
                            textAlign: 'left',
                            padding: '9px 10px',
                            borderRadius: 8,
                            background: active ? 'var(--gold-soft)' : 'var(--bg-well)',
                            border: active ? '1px solid var(--gold-border)' : '1px solid var(--border-subtle)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 3,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span className="mono-num" style={{ fontSize: 11, fontWeight: 600, color: active ? 'var(--gold)' : 'var(--text-main)' }}>
                              H{h} · {SIGNS[sIdx]?.slice(0, 3)}
                            </span>
                            {typeof sav === 'number' && (
                              <span className="mono-num" style={{ fontSize: 10.5, color: sav >= 30 ? 'var(--teal)' : sav < 25 ? 'var(--amber)' : 'var(--text-muted)' }}>
                                {sav}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{HOUSE_THEMES[h]?.short}</div>
                          <div className="mono-num" style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                            Lord: {lord}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {proRightTable === 'chalit' && (
                  <div style={{ overflowY: 'auto', maxHeight: 330 }}>
                    {chalit ? <ChalitTable chalit={chalit} /> : <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>Bhava Chalit unavailable for unknown birth time.</div>}
                  </div>
                )}
              </section>
            </div>

            {/* Bottom Full-Width Synchronized Dasha + SAV Ribbon */}
            <div className="kundli-pro-bottom">
              {/* Bottom-Left: Vimshottari Multi-Tier Ribbon */}
              <section className="bento-panel" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span className="eyebrow" style={{ color: 'var(--text-main)' }}>
                    <span style={{ color: 'var(--gold)', marginRight: 6 }}>☽</span>
                    Vimshottari Dasha · 120-Year Arc
                  </span>
                  <button type="button" onClick={() => setKundliModule('dashas')} style={{ fontSize: 11.5, color: 'var(--gold)', fontWeight: 600 }}>
                    Full Vim · Yog · Chara →
                  </button>
                </div>

                {activeDashaRibbon ? (
                  <>
                    <div className="mono-num" style={{ padding: '8px 12px', borderRadius: 8, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)', fontSize: 11.5, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <span style={{ color: 'var(--text-secondary)' }}>MD: <strong style={{ color: 'var(--text-main)' }}>{activeDashaRibbon.mdLabel}</strong></span>
                      <span style={{ color: 'var(--text-dim)' }}>→</span>
                      <span style={{ color: 'var(--text-secondary)' }}>AD: <strong style={{ color: 'var(--teal)' }}>{activeDashaRibbon.adLabel}</strong></span>
                      <span style={{ color: 'var(--text-dim)' }}>→</span>
                      <span className="teal-badge" style={{ fontSize: 10.5 }}>● {activeDashaRibbon.pdLabel} · NOW</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div className="mono-num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: 'var(--text-muted)' }}>
                        <span>Antardasha Progress: {activeDashaRibbon.pct}% elapsed</span>
                        <span>Next Shift: {activeDashaRibbon.nextShift}</span>
                      </div>
                      <div style={{ height: 5, borderRadius: 99, background: 'var(--surface-elevated)', overflow: 'hidden' }}>
                        <div style={{ width: `${activeDashaRibbon.pct}%`, height: '100%', background: 'linear-gradient(90deg, var(--gold), var(--teal))' }} />
                      </div>
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Dasha tree ready in Dashas tab.</div>
                )}
              </section>

              {/* Bottom-Right: Sarvashtakavarga 12-House Mini Heatmap Bar Chart */}
              <section className="bento-panel" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <span className="eyebrow" style={{ color: 'var(--text-main)' }}>
                    Sarvashtakavarga · {ashtakvarga?.sarvaTotal ?? 337} Bindus
                  </span>
                  <div className="mono-num" style={{ display: 'flex', gap: 10, fontSize: 10, color: 'var(--text-muted)' }}>
                    <span style={{ color: 'var(--teal)' }}>● ≥30</span>
                    <span>● 28 (Base)</span>
                    <span style={{ color: 'var(--amber)' }}>● &lt;25</span>
                  </div>
                </div>

                {ashtakvarga?.sarva ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 5, alignItems: 'end', height: 74, paddingTop: 14 }}>
                    {Array.from({ length: 12 }, (_, idx) => {
                      const hNum = idx + 1;
                      const sIdx = (lagnaSignIdx + idx) % 12;
                      const val = ashtakvarga.sarva[sIdx] ?? 28;
                      const pct = Math.max(18, Math.min(100, Math.round((val / 44) * 100)));
                      const barColor = val >= 30 ? 'var(--teal)' : val < 25 ? 'var(--amber)' : 'rgba(163, 166, 183, 0.42)';
                      const isSel = selectedHouse === hNum;
                      return (
                        <button
                          key={hNum}
                          type="button"
                          onClick={() => setSelectedHouse(hNum)}
                          title={`House ${hNum} (${SIGNS[sIdx]}): ${val} SAV Bindus`}
                          style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, height: '100%', justifyContent: 'flex-end' }}
                        >
                          <span className="mono-num" style={{ fontSize: 9.5, color: isSel ? 'var(--gold)' : barColor, fontWeight: 600 }}>
                            {val}
                          </span>
                          <div
                            style={{
                              width: '100%',
                              maxWidth: 18,
                              height: `${pct}%`,
                              borderRadius: '3px 3px 0 0',
                              background: isSel ? 'var(--gold)' : barColor,
                              transition: 'background 0.14s ease',
                            }}
                          />
                          <span className="mono-num" style={{ fontSize: 9, color: isSel ? 'var(--gold)' : 'var(--text-muted)' }}>
                            H{hNum}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: 'var(--text-muted)' }}>
                  <span>Click any house bar to highlight on D1</span>
                  <button type="button" onClick={() => setKundliModule('strengths')} style={{ color: 'var(--gold)', fontWeight: 600, fontSize: 11.5 }}>
                    Deep SAV &amp; Shadbala →
                  </button>
                </div>
              </section>
            </div>
          </>
        )}

        {/* MODULE 2: DASHAS (Vimshottari · Yogini · Chara + Life Event Validator) */}
        {kundliModule === 'dashas' && (
          <TimingTab
            key={milestoneId}
            milestoneId={milestoneId}
            profileId={profileId ?? null}
            natalChart={natalChart}
            monthPeakSummary={monthPeakSummary}
            dashas={dashas ?? null}
            yoginiDashas={yoginiDashas ?? null}
            charaDashas={charaDashas ?? null}
          />
        )}

        {/* MODULE 3: STRENGTHS (Shadbala & Bhavabala · Ashtakvarga · Panchadha Maitri) */}
        {kundliModule === 'strengths' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div className="lens-switcher" style={{ padding: 2 }}>
                {(
                  [
                    { id: 'shadbala', label: 'Shadbala & Bhavabala' },
                    { id: 'ashtakvarga', label: 'Ashtakvarga (BAV / SAV / Prastara)' },
                    { id: 'maitri', label: 'Panchadha Maitri (5-Fold)' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setProStrengthTab(t.id)}
                    className={`lens-btn ${proStrengthTab === t.id ? 'active-detailed' : ''}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => openAskDrawer('Analyze my strongest and weakest planets in Shadbala and Sarvashtakavarga.')} className="btn btn-brass-soft">
                <AskStarIcon size={13} /> Ask AI about Planetary Power
              </button>
            </div>

            {proStrengthTab === 'shadbala' && shadbala && <ShadbalaTable shadbala={shadbala} />}
            {proStrengthTab === 'ashtakvarga' && ashtakvarga && (
              <AshtakvargaTable ashtakvarga={ashtakvarga} lagnaSignIndex={lagnaSignIdx} />
            )}
            {proStrengthTab === 'maitri' && <FriendshipMatrix planetSigns={sevenPlanetSigns} />}
          </div>
        )}

        {/* MODULE 4: YOGAS & DOSHAS (+ Soul Drivers / Vaisheshikamsa / Pushkara) */}
        {kundliModule === 'yogas' && (
          <StrengthsTab
            natalChart={natalChart}
            avakahada={avakahada}
            shadbala={shadbala ?? null}
            ashtakvarga={ashtakvarga ?? null}
            sevenPlanetSigns={sevenPlanetSigns}
            serverLevel1={serverLevel1}
            onOpenLlmDossier={onOpenLlmDossier ?? (() => {})}
          />
        )}

        {/* MODULE 5: TRANSITS & PANCHANG (Live Gochar · Calendar Heatmap · Dual Transit · 24 Horas/Kakshya) */}
        {kundliModule === 'transits' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div className="lens-switcher" style={{ padding: 2 }}>
                {(
                  [
                    { id: 'gochar', label: 'Dual Transit Overlay' },
                    { id: 'calendar', label: 'Month Heatmap & Year Gochar' },
                    { id: 'dual', label: 'Kakshya · Vedha · 24 Horas' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setProTransitTab(t.id)}
                    className={`lens-btn ${proTransitTab === t.id ? 'active-detailed' : ''}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={() => openQuantMatrix('radars')} className="btn btn-outline">
                  <Table2 size={12} style={{ color: 'var(--teal)' }} /> Kakshya &amp; Navatara
                </button>
                <button type="button" onClick={() => openQuantMatrix('horas')} className="btn btn-outline">
                  <Table2 size={12} style={{ color: 'var(--gold)' }} /> 24 Horas &amp; Ghatak
                </button>
              </div>
            </div>

            {proTransitTab === 'gochar' && (
              <DualKundliChart
                natalChart={natalChart}
                transits={currentTransits}
                selectedHouse={selectedHouse}
                onSelectHouse={setSelectedHouse}
                defaultChartStyle={chartStyle}
              />
            )}

            {proTransitTab === 'calendar' && (
              <CalendarExplorer profileId={profileId ?? null} natalChart={natalChart} />
            )}

            {proTransitTab === 'dual' && (
              <div className="bento-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="editorial-title" style={{ fontSize: 19, color: 'var(--text-main)' }}>
                  Precision Transit &amp; Muhurta Radars
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  Inspect Ashtakvarga 3°45&apos; Kakshya transits, Gochara Vedha obstructions, 27-star Navatara, 24 unequal planetary Horas, and personal Ghatak caution guardrails.
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => openQuantMatrix('radars')} className="btn btn-brass-soft">
                    Open Kakshya · Vedha · Navatara Matrix →
                  </button>
                  <button type="button" onClick={() => openQuantMatrix('horas')} className="btn btn-outline">
                    Open 24 Horas &amp; Ghatak Table →
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* MODULE 6: KP · JAIMINI · TAJIKA (KP Sub-Lords · Varshaphal & 36 Sahams · Chalit · Birth Avakahada) */}
        {kundliModule === 'systems' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div className="lens-switcher" style={{ padding: 2 }}>
                {(
                  [
                    { id: 'kp', label: 'KP Cuspal Sub-Lords' },
                    { id: 'varshaphal', label: 'Tajika Varshaphal, Arudhas & 36 Sahams' },
                    { id: 'chalit', label: 'Sripati Bhava Chalit' },
                    { id: 'birth', label: 'Birth Panchang & Avakahada' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setProSystemTab(t.id)}
                    className={`lens-btn ${proSystemTab === t.id ? 'active-detailed' : ''}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => openAskDrawer(`Synthesize what my ${proSystemTab.toUpperCase()} system shows for the current year.`)}
                className="btn btn-brass-soft"
              >
                <AskStarIcon size={13} /> Ask AI about this System
              </button>
            </div>

            {proSystemTab === 'kp' && <KpTable natal={natalChart} />}

            {proSystemTab === 'varshaphal' && (
              <SpecialLagnasAndVarshaphal profileId={profileId ?? null} natalChart={natalChart} />
            )}

            {proSystemTab === 'chalit' && (
              chalit ? <ChalitTable chalit={chalit} /> : <div className="bento-panel" style={{ color: 'var(--text-muted)' }}>Bhava Chalit requires a known birth time.</div>
            )}

            {proSystemTab === 'birth' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
                {avakahada && (
                  <div className="bento-panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <span className="eyebrow" style={{ color: 'var(--gold)' }}>Avakahada Chakra</span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                      {[
                        { k: 'Paya', v: avakahada.paya },
                        { k: 'Varna', v: avakahada.varna },
                        { k: 'Yoni', v: avakahada.yoni },
                        { k: 'Gana', v: avakahada.gana },
                        { k: 'Vasya', v: avakahada.vasya },
                        { k: 'Nadi', v: avakahada.nadi },
                      ].map((c) => (
                        <div key={c.k} style={{ padding: '9px 10px', borderRadius: 8, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
                          <div className="eyebrow" style={{ fontSize: 9.5 }}>{c.k}</div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-main)', marginTop: 3 }}>{c.v}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {panchang && (
                  <div className="bento-panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <span className="eyebrow" style={{ color: 'var(--teal)' }}>Birth Panchang (5 Limbs)</span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                      {[
                        { k: 'Vara', v: panchang.wara?.name ?? '—' },
                        { k: 'Tithi', v: panchang.tithi?.name ?? '—' },
                        { k: 'Nakshatra', v: panchang.nakshatra?.name ?? '—' },
                        { k: 'Yoga', v: panchang.yoga?.name ?? '—' },
                        { k: 'Karana', v: panchang.karana?.name ?? '—' },
                        { k: 'Julian Day (UT)', v: natalChart.time?.julianDayUt?.toFixed(4) ?? '—' },
                      ].map((c) => (
                        <div key={c.k} style={{ padding: '9px 10px', borderRadius: 8, background: 'var(--bg-well)', border: '1px solid var(--border-subtle)' }}>
                          <div className="eyebrow" style={{ fontSize: 9.5 }}>{c.k}</div>
                          <div className="mono-num" style={{ fontSize: 12.5, color: 'var(--text-main)', marginTop: 3 }}>{c.v}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
