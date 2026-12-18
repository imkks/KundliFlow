import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/site.css';
import { FreeKundliTool } from '../components/tools/FreeKundliTool.tsx';
import { KundliMilanTool } from '../components/tools/KundliMilanTool.tsx';
import { DailyPanchangTool } from '../components/tools/DailyPanchangTool.tsx';
import { MangalDoshaTool } from '../components/tools/MangalDoshaTool.tsx';
import { SadeSatiTool } from '../components/tools/SadeSatiTool.tsx';
import { DashaTool } from '../components/tools/DashaTool.tsx';
import { NakshatraFinderTool } from '../components/tools/NakshatraFinderTool.tsx';
import { DoshaAndYogaTool } from '../components/tools/DoshaAndYogaTool.tsx';
import { MoonSignTool } from '../components/tools/MoonSignTool.tsx';
import { DivisionalChartsTool } from '../components/tools/DivisionalChartsTool.tsx';
import { StrengthAndJaiminiTool } from '../components/tools/StrengthAndJaiminiTool.tsx';
import { KpCalculatorTool } from '../components/tools/KpCalculatorTool.tsx';
import { NumerologyTool } from '../components/tools/NumerologyTool.tsx';
import { AiPromptLauncher } from '../components/tools/AiPromptLauncher.tsx';
import { HoroscopeHubLive, HoroscopeSignLive } from '../components/tools/HoroscopeLiveView.tsx';

const BabyNamesTool: React.FC = () => React.createElement(NakshatraFinderTool, { focusMode: 'baby-names' });
const RahuKaalTool: React.FC<any> = (p) => React.createElement(DailyPanchangTool, { ...p, focusMode: 'rahu-kaal' });
const ChoghadiyaTool: React.FC<any> = (p) => React.createElement(DailyPanchangTool, { ...p, focusMode: 'choghadiya' });
const KaalSarpTool: React.FC = () => React.createElement(DoshaAndYogaTool, { focusMode: 'kaal-sarp' });
const YogaCheckerTool: React.FC = () => React.createElement(DoshaAndYogaTool, { focusMode: 'yogas' });
const AshtakavargaTool: React.FC = () => React.createElement(StrengthAndJaiminiTool, { focusMode: 'ashtakavarga' });
const JaiminiTool: React.FC = () => React.createElement(StrengthAndJaiminiTool, { focusMode: 'jaimini' });

const TOOL_MAP: Record<string, React.FC<any>> = {
  'free-kundli': FreeKundliTool,
  'kundli-milan': KundliMilanTool,
  panchang: DailyPanchangTool,
  'rahu-kaal': RahuKaalTool,
  choghadiya: ChoghadiyaTool,
  'mangal-dosha': MangalDoshaTool,
  'kaal-sarp-dosha': KaalSarpTool,
  'sade-sati': SadeSatiTool,
  'vimshottari-dasha': DashaTool,
  'nakshatra-finder': NakshatraFinderTool,
  'baby-names': BabyNamesTool,
  'moon-sign-calculator': MoonSignTool,
  'navamsha-chart': DivisionalChartsTool,
  'yoga-calculator': YogaCheckerTool,
  'ashtakavarga-calculator': AshtakavargaTool,
  'jaimini-karakas': JaiminiTool,
  'kp-astrology-calculator': KpCalculatorTool,
  'numerology-calculator': NumerologyTool,
  'ai-launcher': AiPromptLauncher,
  'horoscope-hub': HoroscopeHubLive,
  'horoscope-sign': HoroscopeSignLive,
};

function mountIslands() {
  const nodes = document.querySelectorAll<HTMLElement>('[data-tool], [data-widget]');
  nodes.forEach((el) => {
    const key = el.dataset.tool || el.dataset.widget || '';
    const Component = TOOL_MAP[key];
    if (!Component) return;
    let props: Record<string, any> = {};
    if (key === 'panchang' && el.dataset.cityName && el.dataset.lat && el.dataset.lon && el.dataset.tz) {
      props.initialCity = {
        cityName: el.dataset.cityName,
        lat: Number(el.dataset.lat),
        lon: Number(el.dataset.lon),
        tzId: el.dataset.tz,
      };
    }
    if (key === 'horoscope-hub' || key === 'horoscope-sign') {
      const seedEl = document.querySelector<HTMLScriptElement>(`script[data-horoscope-seed="${key}"]`);
      if (!seedEl?.textContent) return;
      try {
        props = JSON.parse(seedEl.textContent);
      } catch {
        return;
      }
    }
    el.innerHTML = '';
    createRoot(el).render(React.createElement(Component, props));
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountIslands);
  } else {
    mountIslands();
  }
}
