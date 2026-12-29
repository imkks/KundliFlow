import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { NatalChart, VargaType } from '@astro/engine';
import { API_BASE_URL } from '../config.ts';
import { authHeaders } from '../services/apiClient.ts';

export type MainTab = 'today' | 'ask' | 'kundli' | 'life' | 'journal';
export type LegacyTabAlias = MainTab | 'timing' | 'strengths';
export type KundliModuleId = 'charts' | 'dashas' | 'strengths' | 'yogas' | 'transits' | 'systems';
export type ReadingDepth = 'simple' | 'standard' | 'detailed';
export type LifeTopicId = 'career' | 'love' | 'wealth' | 'health' | 'year';

export interface LifeTopicMeta {
  id: LifeTopicId;
  icon: string;
  label: string;
  shortLabel: string;
  house: number;
  varga: VargaType;
  tagline: string;
  askPrompt: string;
}

export const LIFE_TOPICS: LifeTopicMeta[] = [
  {
    id: 'career',
    icon: 'briefcase',
    label: 'Career & Calling',
    shortLabel: 'Career',
    house: 10,
    varga: 'D10',
    tagline: 'Work, role & recognition',
    askPrompt: 'What does my 10th house, 10th lord, and D10 chart show about my career path and recognition?',
  },
  {
    id: 'love',
    icon: 'heart',
    label: 'Love & Marriage',
    shortLabel: 'Love & Marriage',
    house: 7,
    varga: 'D9',
    tagline: 'Partnerships & commitment',
    askPrompt: 'What does my 7th house, Venus/Jupiter, and D9 Navamsha reveal about love and marriage?',
  },
  {
    id: 'wealth',
    icon: 'wallet',
    label: 'Wealth & Assets',
    shortLabel: 'Wealth',
    house: 2,
    varga: 'D2',
    tagline: 'Savings, income & property',
    askPrompt: 'How do my 2nd house, 11th house, and D2 Hora indicate wealth and financial growth?',
  },
  {
    id: 'health',
    icon: 'home',
    label: 'Home & Inner Peace',
    shortLabel: 'Home & Peace',
    house: 4,
    varga: 'D9',
    tagline: 'Emotional roots & calm',
    askPrompt: 'What does my 4th house and Moon placement show for home, emotional peace, and resilience?',
  },
  {
    id: 'year',
    icon: 'compass',
    label: 'Vitality & Year Ahead',
    shortLabel: 'Vitality',
    house: 1,
    varga: 'D9',
    tagline: 'Lagna, Varshaphal & annual cycle',
    askPrompt: 'What does my Lagna, current Varshaphal year chart, and active Dasha emphasize for the year ahead?',
  },
];

export const LENS_META: Record<
  ReadingDepth,
  {
    id: ReadingDepth;
    shortLabel: string;
    title: string;
    subtitle: string;
  }
> = {
  simple: {
    id: 'simple',
    shortLabel: 'Basic',
    title: 'Basic Essentials',
    subtitle: 'Calm plain-English insights & daily guidance',
  },
  standard: {
    id: 'standard',
    shortLabel: 'Explorer',
    title: 'Chart Explorer',
    subtitle: 'Interactive houses, pattern tracing & meanings',
  },
  detailed: {
    id: 'detailed',
    shortLabel: 'Jyotish Pro',
    title: 'Jyotish Pro Observatory',
    subtitle: 'Full degrees, Vargas, Dashas, Shadbala, SAV, KP & Tajika',
  },
};

export type QuantMatrixTabId = 'degrees' | 'shadbala' | 'ashtakvarga' | 'radars' | 'horas';
export type ChartSystemTabId = 'dual' | 'bhavas' | 'kp' | 'varshaphal' | 'birth';

export type PatternTarget =
  | { kind: 'house'; house: number }
  | { kind: 'planet'; planet: string }
  | { kind: 'yoga'; yoga: any };

export interface GlossaryRequest {
  category?: string;
  term?: string;
}

export interface LifeEventPreset {
  title?: string;
  date?: string;
  category?: 'career' | 'relationship' | 'move' | 'health' | 'breakthrough';
}

export interface ReadingData {
  overview?: {
    coreNature: string;
    soulAndCareer: string;
    currentChapter: string;
    topStrengthAndWatch: string;
  };
  houses: any[];
  planets: any[];
  dashas: any[];
  transits?: {
    sadeSati: any;
    planets: any[];
  };
  yogas?: any[];
  strengths?: {
    planets: any[];
    savTopSigns: { sign: string; bindus: number }[];
  };
  specials?: {
    karakas: any[];
    vargas: any[];
    arudhas: any[];
    ghatak: any;
    upagrahas: any[];
  };
  panchang?: {
    natal: any;
    avakahada: any;
    todayMoon: any;
  };
  extendedDashas?: {
    yogini: any;
    chara: any;
  };
  kundliExtras?: {
    chalitShifts: any[];
    kpCusps: any[];
    varshaphal: any;
  };
}

interface ReadingContextValue {
  depth: ReadingDepth;
  setDepth: (d: ReadingDepth) => void;
  isGuided: boolean;
  isExplorer: boolean;
  isQuant: boolean;
  reading: ReadingData | null;
  readingLoading: boolean;
  apiOffline: boolean;
  retryReading: () => void;
  selectedHouse: number;
  setSelectedHouse: (h: number) => void;
  selectedPlanet: string;
  setSelectedPlanet: (p: string) => void;
  askOpen: boolean;
  setAskOpen: (open: boolean) => void;
  askPrefill: string;
  setAskPrefill: (q: string) => void;
  openAskDrawer: (prefill?: string) => void;
  activeTab: MainTab;
  setActiveTab: (t: LegacyTabAlias) => void;
  kundliModule: KundliModuleId;
  setKundliModule: (m: KundliModuleId) => void;
  openKundliModule: (m: KundliModuleId, forcePro?: boolean) => void;
  activeTopic: LifeTopicId | null;
  setActiveTopic: (t: LifeTopicId | null) => void;
  focusLifeTopic: (t: LifeTopicId) => void;
  patternTarget: PatternTarget | null;
  openPatternDecoder: (target: PatternTarget) => void;
  closePatternDecoder: () => void;
  lifeEventModalOpen: boolean;
  lifeEventPreset: LifeEventPreset | null;
  openLifeEventModal: (preset?: LifeEventPreset) => void;
  closeLifeEventModal: () => void;
  quantMatrixTab: QuantMatrixTabId | null;
  openQuantMatrix: (tab?: QuantMatrixTabId) => void;
  closeQuantMatrix: () => void;
  chartSystemsTab: ChartSystemTabId | null;
  openChartSystems: (tab?: ChartSystemTabId) => void;
  closeChartSystems: () => void;
  doshaAuditOpen: boolean;
  setDoshaAuditOpen: (open: boolean) => void;
  glossaryRequest: GlossaryRequest | null;
  openGlossaryModal: (req?: GlossaryRequest) => void;
  closeGlossaryModal: () => void;
}

const ReadingContext = createContext<ReadingContextValue | null>(null);

const DEPTH_STORAGE_KEY = 'astro_reading_depth_v1';

function parseHashLocation(): { tab: MainTab; module?: KundliModuleId; prompt?: string } {
  try {
    const params = new URLSearchParams(window.location.search);
    const qTab = (params.get('tab') || '').toLowerCase();
    const qPrompt = params.get('prompt') || undefined;
    if (qTab === 'today' || qTab === 'ask' || qTab === 'kundli' || qTab === 'life' || qTab === 'journal') {
      return { tab: qTab, ...(qPrompt ? { prompt: qPrompt } : {}) };
    }
    const raw = window.location.hash.replace(/^#\/?/, '').toLowerCase();
    if (raw === 'today' || raw === 'ask' || raw === 'kundli' || raw === 'life' || raw === 'journal') {
      return { tab: raw, ...(qPrompt ? { prompt: qPrompt } : {}) };
    }
    if (raw === 'timing' || qTab === 'timing') return { tab: 'life', ...(qPrompt ? { prompt: qPrompt } : {}) };
    if (raw === 'strengths') return { tab: 'kundli', module: 'strengths', ...(qPrompt ? { prompt: qPrompt } : {}) };
    if (qPrompt) return { tab: 'today', prompt: qPrompt };
  } catch {
    // ignore
  }
  return { tab: 'today' };
}

interface ReadingProviderProps {
  apiBaseUrl?: string;
  profileId: string | null;
  natalChart: NatalChart | null;
  shadbala: any;
  ashtakvarga: any;
  dashas: any;
  transits: any;
  serverLevel2?: any;
  children: React.ReactNode;
}

export const ReadingProvider: React.FC<ReadingProviderProps> = ({
  apiBaseUrl = API_BASE_URL,
  profileId,
  natalChart,
  shadbala,
  ashtakvarga,
  dashas,
  transits,
  serverLevel2,
  children,
}) => {
  const [depth, setDepthState] = useState<ReadingDepth>(() => {
    try {
      const saved = localStorage.getItem(DEPTH_STORAGE_KEY);
      if (saved === 'simple' || saved === 'standard' || saved === 'detailed') return saved;
    } catch {
      // ignore
    }
    return 'simple';
  });

  const initialLoc = parseHashLocation();
  const [activeTab, setActiveTabState] = useState<MainTab>(initialLoc.tab);
  const [kundliModule, setKundliModule] = useState<KundliModuleId>(initialLoc.module ?? 'charts');
  const [reading, setReading] = useState<ReadingData | null>(null);
  const [readingLoading, setReadingLoading] = useState(false);
  const [apiOffline, setApiOffline] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  const [selectedHouse, setSelectedHouse] = useState<number>(10);
  const [selectedPlanet, setSelectedPlanet] = useState<string>('moon');
  const [activeTopic, setActiveTopic] = useState<LifeTopicId | null>('career');
  const [askOpen, setAskOpenState] = useState(false);
  const [askPrefill, setAskPrefill] = useState(() => initialLoc.prompt ?? '');

  // Shared Modals State
  const [patternTarget, setPatternTarget] = useState<PatternTarget | null>(null);
  const [lifeEventModalOpen, setLifeEventModalOpen] = useState(false);
  const [lifeEventPreset, setLifeEventPreset] = useState<LifeEventPreset | null>(null);
  const [quantMatrixTab, setQuantMatrixTab] = useState<QuantMatrixTabId | null>(null);
  const [chartSystemsTab, setChartSystemsTab] = useState<ChartSystemTabId | null>(null);
  const [doshaAuditOpen, setDoshaAuditOpen] = useState(false);
  const [glossaryRequest, setGlossaryRequest] = useState<GlossaryRequest | null>(null);

  const setDepth = useCallback((d: ReadingDepth) => {
    setDepthState(d);
    try {
      localStorage.setItem(DEPTH_STORAGE_KEY, d);
    } catch {
      // ignore
    }
  }, []);

  const setActiveTab = useCallback((rawTab: LegacyTabAlias) => {
    let targetTab: MainTab;
    if (rawTab === 'timing') {
      targetTab = 'life';
    } else if (rawTab === 'strengths') {
      targetTab = 'kundli';
      setKundliModule('strengths');
    } else {
      targetTab = rawTab;
    }
    setActiveTabState(targetTab);
    try {
      if (window.location.hash !== `#/${targetTab}`) {
        window.location.hash = `#/${targetTab}`;
      }
    } catch {
      // ignore
    }
  }, []);

  const openKundliModule = useCallback(
    (m: KundliModuleId, forcePro = false) => {
      if (forcePro) setDepth('detailed');
      setKundliModule(m);
      setActiveTab('kundli');
    },
    [setActiveTab, setDepth],
  );

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashLocation();
      setActiveTabState(parsed.tab);
      if (parsed.module) setKundliModule(parsed.module);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Promoting Ask AI from a drawer to a first-class Split-Pane Pillar
  const setAskOpen = useCallback(
    (open: boolean) => {
      setAskOpenState(open);
      if (open) {
        setActiveTab('ask');
      }
    },
    [setActiveTab],
  );

  const openAskDrawer = useCallback(
    (prefill?: string) => {
      if (prefill) setAskPrefill(prefill);
      // Close overlays cleanly when jumping to Ask AI Studio
      setPatternTarget(null);
      setLifeEventModalOpen(false);
      setQuantMatrixTab(null);
      setChartSystemsTab(null);
      setGlossaryRequest(null);
      setActiveTab('ask');
    },
    [setActiveTab],
  );

  const focusLifeTopic = useCallback(
    (topicId: LifeTopicId) => {
      const meta = LIFE_TOPICS.find((t) => t.id === topicId);
      setActiveTopic(topicId);
      if (meta) setSelectedHouse(meta.house);
      setKundliModule('charts');
      setActiveTab('kundli');
    },
    [setActiveTab],
  );

  const retryReading = useCallback(() => {
    setRetryTick((n) => n + 1);
  }, []);

  const openPatternDecoder = useCallback((target: PatternTarget) => setPatternTarget(target), []);
  const closePatternDecoder = useCallback(() => setPatternTarget(null), []);

  const openLifeEventModal = useCallback((preset?: LifeEventPreset) => {
    setLifeEventPreset(preset ?? null);
    setLifeEventModalOpen(true);
  }, []);
  const closeLifeEventModal = useCallback(() => {
    setLifeEventModalOpen(false);
    setLifeEventPreset(null);
  }, []);

  const openQuantMatrix = useCallback((tab: QuantMatrixTabId = 'degrees') => setQuantMatrixTab(tab), []);
  const closeQuantMatrix = useCallback(() => setQuantMatrixTab(null), []);

  const openChartSystems = useCallback((tab: ChartSystemTabId = 'dual') => setChartSystemsTab(tab), []);
  const closeChartSystems = useCallback(() => setChartSystemsTab(null), []);

  const openGlossaryModal = useCallback((req?: GlossaryRequest) => {
    setGlossaryRequest(req ?? {});
  }, []);
  const closeGlossaryModal = useCallback(() => setGlossaryRequest(null), []);

  useEffect(() => {
    if (serverLevel2 && serverLevel2[depth] && Array.isArray(serverLevel2[depth].houses)) {
      setReading(serverLevel2[depth]);
      setReadingLoading(false);
      setApiOffline(false);
      return;
    }

    if (!natalChart) return;
    let cancelled = false;
    setReadingLoading(true);

    fetch(`${apiBaseUrl}/api/reading`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(
        profileId
          ? { profileId, level: depth }
          : {
              natal: natalChart,
              shadbala,
              ashtakvarga,
              dashas,
              transits,
              level: depth,
            },
      ),
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => {
        if (!cancelled && Array.isArray(data?.houses)) {
          setReading(data);
          setApiOffline(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setApiOffline(true);
        }
      })
      .finally(() => {
        if (!cancelled) setReadingLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl, profileId, natalChart, shadbala, ashtakvarga, dashas, transits, depth, retryTick, serverLevel2]);

  return (
    <ReadingContext.Provider
      value={{
        depth,
        setDepth,
        isGuided: depth === 'simple',
        isExplorer: depth === 'standard',
        isQuant: depth === 'detailed',
        reading,
        readingLoading,
        apiOffline,
        retryReading,
        selectedHouse,
        setSelectedHouse,
        selectedPlanet,
        setSelectedPlanet,
        askOpen,
        setAskOpen,
        askPrefill,
        setAskPrefill,
        openAskDrawer,
        activeTab,
        setActiveTab,
        kundliModule,
        setKundliModule,
        openKundliModule,
        activeTopic,
        setActiveTopic,
        focusLifeTopic,
        patternTarget,
        openPatternDecoder,
        closePatternDecoder,
        lifeEventModalOpen,
        lifeEventPreset,
        openLifeEventModal,
        closeLifeEventModal,
        quantMatrixTab,
        openQuantMatrix,
        closeQuantMatrix,
        chartSystemsTab,
        openChartSystems,
        closeChartSystems,
        doshaAuditOpen,
        setDoshaAuditOpen,
        glossaryRequest,
        openGlossaryModal,
        closeGlossaryModal,
      }}
    >
      {children}
    </ReadingContext.Provider>
  );
};

export function useReading() {
  const ctx = useContext(ReadingContext);
  if (!ctx) throw new Error('useReading must be used inside ReadingProvider');
  return ctx;
}
