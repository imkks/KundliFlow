import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/site.css';
import { FreeKundliTool } from '../components/tools/FreeKundliTool.tsx';
import { KundliMilanTool } from '../components/tools/KundliMilanTool.tsx';
import { DailyPanchangTool } from '../components/tools/DailyPanchangTool.tsx';
import { MangalDoshaTool } from '../components/tools/MangalDoshaTool.tsx';
import { SadeSatiTool } from '../components/tools/SadeSatiTool.tsx';

const TOOL_MAP: Record<string, React.FC> = {
  'free-kundli': FreeKundliTool,
  'kundli-milan': KundliMilanTool,
  panchang: DailyPanchangTool,
  'mangal-dosha': MangalDoshaTool,
  'sade-sati': SadeSatiTool,
};

function mountIslands() {
  const nodes = document.querySelectorAll<HTMLElement>('[data-tool], [data-widget]');
  nodes.forEach((el) => {
    const key = el.dataset.tool || el.dataset.widget || '';
    const Component = TOOL_MAP[key];
    if (!Component) return;
    el.innerHTML = '';
    createRoot(el).render(React.createElement(Component));
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountIslands);
  } else {
    mountIslands();
  }
}
