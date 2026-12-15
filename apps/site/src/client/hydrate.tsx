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

const BabyNamesTool: React.FC = () => React.createElement(NakshatraFinderTool, { focusMode: 'baby-names' });

const TOOL_MAP: Record<string, React.FC<any>> = {
  'free-kundli': FreeKundliTool,
  'kundli-milan': KundliMilanTool,
  panchang: DailyPanchangTool,
  'mangal-dosha': MangalDoshaTool,
  'sade-sati': SadeSatiTool,
  'vimshottari-dasha': DashaTool,
  'nakshatra-finder': NakshatraFinderTool,
  'baby-names': BabyNamesTool,
};

function mountIslands() {
  const nodes = document.querySelectorAll<HTMLElement>('[data-tool], [data-widget]');
  nodes.forEach((el) => {
    const key = el.dataset.tool || el.dataset.widget || '';
    const Component = TOOL_MAP[key];
    if (!Component) return;
    const props: Record<string, any> = {};
    if (key === 'panchang' && el.dataset.cityName && el.dataset.lat && el.dataset.lon && el.dataset.tz) {
      props.initialCity = {
        cityName: el.dataset.cityName,
        lat: Number(el.dataset.lat),
        lon: Number(el.dataset.lon),
        tzId: el.dataset.tz,
      };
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
