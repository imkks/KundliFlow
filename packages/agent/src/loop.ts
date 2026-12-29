import { questionFocus, describeWindow, windowTheme } from './prediction.js';
import type { ChartWorkspace } from '@astro/facts';
import type { KnowledgeBase } from '@astro/kb';
import { renderHouse, type Finding } from '@astro/rules';
import {
  EngineSession,
  ToolServer,
  careerOutcomeLimit,
  buildChartOrientationCard,
  type DomainConvergenceReport,
  type TimingWindow,
  type ToolResult,
} from '@astro/tools';
import {
  CONCEPTUAL_SYSTEM_PROMPT,
  CONVERSATIONAL_SYSTEM_PROMPT,
  DEEP_AGENT_SYSTEM_PROMPT,
  PROMPT_VERSION,
  buildDeepAgentSystemPrompt,
  buildWritingLayerGuidance,
  extractJsonObject,
  extractStreamingAnswerFields,
  type WritingDepth,
} from './llm.js';
import {
  refineRouteWithLlmPlanner,
  routeLayer0,
  type Layer0RouteDecision,
  type ThreadWorkingMemory,
} from './layer0-router.js';
import {
  getAgentSkill,
  renderActiveSkillBriefing,
  renderSkillPlaybook,
  type SkillId,
} from './skills/index.js';
import { buildTopicEvidence, selectTopicFindings } from './reading-context.js';
import { autoRepairComposedAnswer, verifyComposedAnswer } from './verifier.js';
import { presentReading } from './presentation.js';
import {
  extractActiveChartSignatures,
  runParallelSpecialistAnalysts,
  runShastraLibrarian,
} from './subordinates.js';
import {
  ComposedAnswerSchema,
  normalizeComposedAnswerCandidate,
  type AgentMessage,
  type AgentRunMetrics,
  type AgentTraceEvent,
  type AskResult,
  type ComposedAnswer,
  type LlmClient,
  type NativeToolCall,
  type ToolDefinition,
} from './types.js';

export const DEEP_AGENT_TOOLS: ToolDefinition[] = [
  {
    name: 'read',
    description: 'Read chart.db VFS paths: /overview, /houses/1..12, /houses/N/lord, /planets/<name>, /periods/current, /transits/now, /strength/planets, /strength/houses.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string' },
        depth: { type: 'number' },
        limit: { type: 'number' },
      },
      required: ['path'],
    },
  },
  {
    name: 'ls',
    description: 'List children at a VFS path (/, /houses, /planets, /topics).',
    parameters: {
      type: 'object',
      properties: { path: { type: 'string' } },
      required: ['path'],
    },
  },
  {
    name: 'find',
    description: 'Search across chart facts and rule findings by keyword (e.g. "career", "exalted", "retrograde", "saturn").',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Keyword to search for' },
        scope: { type: 'string', enum: ['all', 'facts', 'findings'] },
      },
      required: ['text'],
    },
  },
  {
    name: 'follow',
    description: 'Traverse chart.db graph edges (conjunct, aspects, lord_of, evidence_of) from a fact or finding ID.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        rel: { type: 'string' },
        depth: { type: 'number' },
      },
      required: ['id'],
    },
  },
  {
    name: 'inspect_varga',
    description: 'Inspect any of the 20 divisional charts (D1, D2, D3, D4, D5, D6, D7, D8, D9, D10, D11, D12, D16, D20, D24, D27, D30, D40, D45, D60) and Vargottama status.',
    parameters: {
      type: 'object',
      properties: {
        varga: { type: 'string', description: 'e.g. D9, D10, D4, D5, D6, D7, D8, D11, D24' },
        planet: { type: 'string' },
      },
      required: ['varga'],
    },
  },
  {
    name: 'inspect_kp_chalit',
    description: 'Inspect KP Nakshatra/Sub-Lord placements and Sripati Bhava Chalit house shifts.',
    parameters: {
      type: 'object',
      properties: { target: { type: 'string', description: 'Optional planet or lagna' } },
    },
  },
  {
    name: 'inspect_strengths',
    description: 'Inspect planetary/house strength engines: shadbala, bhavabala, ashtakvarga, avasthas, friendship, vaisheshikamsa (10-varga dignity), pushkara, navatara (9-Tara cycle), special_nakshatras, kakshya (3°45\' transit bindu), or vedha (obstruction with father-son exemptions).',
    parameters: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['shadbala', 'bhavabala', 'ashtakvarga', 'avasthas', 'friendship', 'vaisheshikamsa', 'pushkara', 'navatara', 'special_nakshatras', 'kakshya', 'vedha'] },
        target: { type: 'string' },
      },
      required: ['kind'],
    },
  },
  {
    name: 'inspect_natal_lore',
    description: 'Inspect detected classical yogas, doshas, mutual aspects, Jaimini Chara Karakas, Avakahada, Ghatak, Upagrahas, Arudha Padas, 36 Tajika Sahams, or Special Lagnas (BL, HL wealth, GL power, SL prosperity, Indu, Pranapada).',
    parameters: {
      type: 'object',
      properties: {
        kind: {
          type: 'string',
          enum: ['yogas', 'doshas', 'aspects', 'karakas', 'avakahada', 'ghatak', 'upagrahas', 'arudha', 'sahams', 'special_lagnas'],
        },
      },
      required: ['kind'],
    },
  },
  {
    name: 'inspect_arudhas',
    description: 'Inspect 12 Jaimini Bhava Arudha Padas (AL public image + 11th/12th/3rd/6th diagnostics, UL marriage endurance, A10 career status, A11 gains) and optional 9 Graha Arudhas (subjective perception plane) in D1 or ANY divisional chart (D9, D10, D16, D24, etc.).',
    parameters: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'Optional code (AL, UL, A10, A11, A2...) or planet name for Graha Arudha (sun..ketu)' },
        varga: { type: 'string', description: 'Optional Varga chart (D1..D60), defaults to D1' },
        includeGrahaArudhas: { type: 'boolean', description: 'Set true to include all 9 Graha Arudhas (subjective perception houses)' },
      },
    },
  },
  {
    name: 'inspect_karakas',
    description: 'Inspect 7 Jaimini Chara Karakas: AK (Atmakaraka/soul purpose), AmK (Amatyakaraka/career), DK (Darakaraka/spouse), PK (Putrakaraka/children), etc.',
    parameters: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'Optional role: AK, AmK, DK, PK, etc., or planet name' },
      },
    },
  },
  {
    name: 'inspect_dashas',
    description: 'Inspect Vimshottari (with MD-AD axis + Rath Tripod & Drekkana delivery), Yogini, Jaimini Chara, Sudarshana Chakra, Narayana Dasa (D1 or any Varga), Sudasa (wealth), Drigdasa (spirituality), Shoola Dasa (vulnerability), Kalachakra Dasa (Deha/Jeeva, Gati leaps & SAV), or Ashtottari Dasa (108y).',
    parameters: {
      type: 'object',
      properties: {
        system: {
          type: 'string',
          enum: ['vimshottari', 'yogini', 'chara', 'sudarshana', 'narayana', 'sudasa', 'drigdasa', 'shoola', 'kalachakra', 'ashtottari'],
        },
        from: { type: 'string', description: 'YYYY-MM-DD' },
        to: { type: 'string', description: 'YYYY-MM-DD' },
        varga: { type: 'string', description: 'Optional Varga for Narayana Dasa, e.g. D1, D9, D10, D7, D4, D24' },
      },
      required: ['system'],
    },
  },
  {
    name: 'inspect_transits',
    description: 'Inspect live Gochar planetary transits, Sade Sati status, and BAV bindus.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'inspect_panchang',
    description: 'Inspect birth Panchang: Vara (weekday), Tithi, Yoga, Karana, and Moon Nakshatra/Pada.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'inspect_bhavas',
    description: 'Inspect the 12-house Bhava Dossier (Kendra/Trikona/Dusthana/Upachaya classification, lord, occupants, aspects, SAV, summary).',
    parameters: {
      type: 'object',
      properties: { house: { type: 'number', description: 'Optional house 1-12' } },
    },
  },
  {
    name: 'inspect_varshaphal',
    description: 'Inspect Tajaka Annual (Varsha Pravesh), Monthly (Maasa Pravesh, 30° Sun), or 60-Hour (Shashti-Hora, 2°30\' Sun) return charts integrating BOTH PVR (3-tier PVB + D1..D12 DVB) and Neelakantha/Mehta (4-tier aspect-based PVB + Sequential Drekkana + Moon Varsheswara disqualification), plus Tri-Pataki Chakra Vedha, Dwi-Janma Year, Muntha Rahu-axis/half-year rules, Annual Yogini/Patyayini/Mudda/Varsha Narayana Dasas, crisis flags & antidotes, Saham Common Lordship, and Ithasala/Kamboola/Rashi-Anta/Duphalikuttha yogas.',
    parameters: {
      type: 'object',
      properties: {
        year: { type: 'number', description: 'Target year for annual return, e.g. 2026' },
        mode: { type: 'string', enum: ['annual', 'monthly', '60hr'], description: 'Return granularity: annual (default), monthly (Maasa Pravesh), or 60hr (Shashti-Hora)' },
        targetDate: { type: 'string', description: 'YYYY-MM-DD target date for monthly or 60hr Tajaka entry charts' },
        varga: { type: 'string', description: 'Optional Varga for Varsha Narayana Dasa (e.g. D1, D4, D9, D10, D24)' },
        school: { type: 'string', enum: ['both', 'pvr', 'neelakantha'], description: 'Tajaka school comparison: both (default — shows convergence/divergence), pvr, or neelakantha' },
      },
    },
  },
  {
    name: 'inspect_ashtakoota',
    description: 'Compute 36-point Ashtakoota Gun Milan compatibility against a partner Moon sign index (0-11) and Moon nakshatra index (0-26).',
    parameters: {
      type: 'object',
      properties: {
        partnerMoonSignIndex: { type: 'number' },
        partnerMoonNakshatraIndex: { type: 'number' },
      },
      required: ['partnerMoonSignIndex', 'partnerMoonNakshatraIndex'],
    },
  },
  {
    name: 'inspect_muhurta',
    description: 'Inspect Panchang, Abhijit Muhurta, Rahu Kalam, Flowing windows, and Ghatak friction for any specific date (YYYY-MM-DD), e.g. today or a future date.',
    parameters: {
      type: 'object',
      properties: { date: { type: 'string', description: 'YYYY-MM-DD' } },
    },
  },
  {
    name: 'inspect_journal_insights',
    description: 'Read the user\'s personal journal entries, mood/focus/energy logs, and sky snapshots to correlate lived experience with astrological patterns.',
    parameters: {
      type: 'object',
      properties: { limit: { type: 'number' } },
    },
  },
  {
    name: 'compare_perspectives',
    description: 'Compare a house (1-12) simultaneously across Lagna (reality), Chandra Lagna (psychology), Surya Lagna, Arudha Lagna AL (perception/Maya), Paaka Lagna (delivery), and Karakamsa (D9 AK).',
    parameters: {
      type: 'object',
      properties: { house: { type: 'number' } },
      required: ['house'],
    },
  },
  {
    name: 'inspect_functional_roles',
    description: 'Inspect Lagna-specific Functional Benefics, Functional Malefics, Yogakaraka, Marakas, Baadhaka Sthaana/Lord, Yogada (Lagna+HL/GL), Parivartana exchanges, and Varga cusp / birthtime sensitivity.',
    parameters: {
      type: 'object',
      properties: {
        planet: { type: 'string', description: 'Optional planet name to check a single planet role' },
      },
    },
  },
  {
    name: 'inspect_argala',
    description: 'Inspect Parashari Argala (decisive interventions 2nd/4th/11th/5th vs Virodhargala obstructions, Ketu reverse rule) and Jaimini Rasi Drishti on any house (1-12), planet (e.g. "saturn" for vocation), or Arudha Pada (AL, A10, UL).',
    parameters: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'House number "1".."12", planet name (e.g. "saturn"), or Arudha code (AL, A10, UL)' },
      },
      required: ['target'],
    },
  },
  {
    name: 'inspect_remedies',
    description: 'Get rule-safe classical remedies: Functional-Benefic/Yogakaraka-only gemstones (explicitly excluding malefics/marakas), UL/A10 weekday fasting, Ishta Devata (12th from AK in D9), and constructive charity practices.',
    parameters: {
      type: 'object',
      properties: {
        domain: { type: 'string', description: 'Optional focus domain: career, marriage, spirituality, general' },
      },
    },
  },
  {
    name: 'inspect_varga_analytics',
    description: 'Composite Divisional Chart analytics: computes Divisional Ashtakavarga SAV (e.g. D10/D9/D24/D7/D4), Divisional Transits (Natal Varga x Transit D1), and active Varga Narayana Dasa in one call.',
    parameters: {
      type: 'object',
      properties: {
        varga: { type: 'string', description: 'Target Varga, e.g. D10, D9, D24, D7, D4' },
      },
      required: ['varga'],
    },
  },
  {
    name: 'inspect_longevity',
    description: 'Inspect classical Ayurdaya (Three-Pair Alpayu/Madhyayu/Poornayu + Kakshya Vriddhi), Rudra, Trishoola Rasis, Maheswara, and Shoola Dasa vulnerability windows with AK/Jupiter protective shields.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'inspect_sbc',
    description: 'Inspect Sarvatobhadra Chakra (9x9 grid 3-line Vedha on Janma/Karma/Abhisheka/Manasa stars, Lagna/Moon Rasis, and Special Tithis) plus Ingress-based Transit Murthis (Swarna/Rajata/Taamra/Loha).',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'inspect_bnn',
    description: 'Inspect Bhrigu Nandi Nadi (BNN): Bhrigu Bindu midpoint, degree-ordered 1-5-9 elemental trinal karaka flows, 2nd/12th/7th/retro connections, and current slow-transit activations.',
    parameters: {
      type: 'object',
      properties: {
        focus: { type: 'string', description: 'Optional karaka focus: jupiter, saturn, venus, mars, mercury, moon, sun' },
      },
    },
  },
  {
    name: 'inspect_micro_conditions',
    description: 'Inspect natal classical micro-conditions: Graha Yuddha (planetary war winner/loser), Yogi/DuplicateYogi/Avayogi & Tithi Dagdha Rashi, Mrityu Bhaga hits, 64th Navamsha / 22nd Drekkana (Khara), and Ishta/Kashta Phala.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'inspect_precision_transits',
    description: 'Scan exact-degree slow-mover transit hits (<=2.5° orb to natal points & Bhrigu Bindu), sign ingresses (with Moon Murthi house), Rx/Direct stations, and natal-activating eclipses across a date range.',
    parameters: {
      type: 'object',
      properties: {
        fromIso: { type: 'string', description: 'Optional YYYY-MM-DD start date (default: today)' },
        toIso: { type: 'string', description: 'Optional YYYY-MM-DD end date (default: +18 months)' },
      },
    },
  },
  {
    name: 'inspect_family_vargas',
    description: 'Derive specific family member indicators from divisional charts: D12 parents (father/mother), D3 siblings (odd-forward/even-backward), D7 children, and D9 spouse.',
    parameters: {
      type: 'object',
      properties: {
        member: { type: 'string', description: 'Optional filter: father, mother, sibling, child, spouse, or varga D12/D3/D7/D9' },
      },
    },
  },
  {
    name: 'inspect_kn_rao_audit',
    description: 'Run K.N. Rao empirical audits: Checklists I-III (D1/D9 crossovers, 22nd Drekkana, 23rd Vainashika, Leo/Sg seal, Table 19B remarks), 10-Level Maraka Hierarchy, >80% Educational Counseling Formula (5th from Lagna+NakLord & Mercury), 7-Point Political Profile, and Astro-Psychology Blind Diagnosis.',
    parameters: {
      type: 'object',
      properties: {
        focus: {
          type: 'string',
          enum: ['all', 'checklists', 'education', 'politics', 'psychology', 'maraka'],
          description: 'Optional targeted audit focus (default: all)',
        },
      },
    },
  },
  {
    name: 'inspect_convergence',
    description: 'Run deterministic 4-Layer Cross-Layer Convergence & Contradiction Matrix plus Adaptive-Horizon Forward Timeline (micro days/weeks, quarter 3m, half_year 6m, annual 12-18m, or multi_year 2-7y) for a domain skill.',
    parameters: {
      type: 'object',
      properties: {
        domainSkillId: { type: 'string', description: 'Skill ID e.g. career_vocation, marriage_relationships, wealth_finances, year_ahead_timing' },
        targetYear: { type: 'number', description: 'Optional target year for Layer 4 Varshaphal confirmation' },
        includeAnnual: { type: 'boolean', description: 'Set true to include Dual-School Varshaphal & Tri-Pataki confirmation' },
        horizon: {
          type: 'string',
          enum: ['micro', 'quarter', 'half_year', 'annual', 'multi_year'],
          description: 'Adaptive timeline zoom tier: micro (7-45d), quarter (3m), half_year (6m), annual (12-18m), multi_year (2-7y)',
        },
        horizonMonths: { type: 'number', description: 'Optional explicit span in months (2..84)' },
        horizonDays: { type: 'number', description: 'Optional explicit span in days for micro horizon (7..45)' },
      },
      required: ['domainSkillId'],
    },
  },
  {
    name: 'inspect_life_events',
    description: 'Inspect user-logged historical life milestones and verify them retrospectively against active Vimshottari MD-AD periods (K.N. Rao Intensive Verification & PVR Pyramid Birthtime Check).',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'load_skill',
    description: 'Load a specialized Jyotish analysis playbook from the Deep Agent skill catalog when the user asks a multi-topic question beyond the auto-routed skill.',
    parameters: {
      type: 'object',
      properties: {
        skillId: { type: 'string', description: 'Skill ID from the catalog (e.g. remedies_guidance, career_vocation, birthtime_sensitivity)' },
      },
      required: ['skillId'],
    },
  },
  {
    name: 'trace_dispositor_chain',
    description: 'Trace the full dispositor chain starting from a planet or house (e.g. "house4" or "rahu").',
    parameters: {
      type: 'object',
      properties: { planetOrHouse: { type: 'string' } },
      required: ['planetOrHouse'],
    },
  },
  {
    name: 'window_scan',
    description: 'Deterministically rank future dasha and transit timing windows for a theme (e.g. career, home_family, relationships, money).',
    parameters: {
      type: 'object',
      properties: {
        theme: { type: 'string' },
        from: { type: 'string', description: 'YYYY-MM-DD' },
        to: { type: 'string', description: 'YYYY-MM-DD' },
      },
      required: ['theme'],
    },
  },
  {
    name: 'search_knowledge',
    description:
      'Search editorial Jyotish explanations and examples. Only explicitly approved reference links can be cited.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        house: { type: 'number' },
        planet: { type: 'string' },
        sign: { type: 'string' },
        theme: { type: 'string' },
        school: { type: 'string', enum: ['parashari', 'jaimini', 'tajaka'] },
        type: { type: 'string', enum: ['rule_statement', 'concept_note', 'classical_ref', 'exemplar_plan', 'glossary'] },
        k: { type: 'number' },
      },
      required: ['query'],
    },
  },
  {
    name: 'recall_memory',
    description:
      'Semantically search earlier conversations, thread scratchpad, verified chart conclusions, and user context (Hybrid Vector + FTS5) when the user asks about past discussions or says "summarize last conv".',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'What to recall from earlier conversations or memory' },
        limit: { type: 'number', description: 'Max recalled items (default 5, max 8)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'run_jyotish_tool',
    description:
      'Invoke ANY specialized Jyotish engine tool not directly listed in this turn (e.g. inspect_sbc, inspect_longevity, inspect_kn_rao_audit, inspect_muhurta, inspect_family_vargas, inspect_ashtakoota, inspect_panchang, inspect_bhavas, inspect_kp_chalit, inspect_strengths, inspect_natal_lore, inspect_argala, trace_dispositor_chain, follow, ls) after loading a skill or spotting a chart lead.',
    parameters: {
      type: 'object',
      properties: {
        tool: { type: 'string', description: 'Exact Jyotish tool name to invoke, e.g. "inspect_sbc", "inspect_kn_rao_audit", "inspect_muhurta", "trace_dispositor_chain"' },
        args: { type: 'object', description: 'JSON arguments object for the target tool' },
      },
      required: ['tool'],
    },
  },
];

const HOUSE_LABELS_FRIENDLY: Record<number, string> = {
  1: 'Self, Vitality & Path',
  2: 'Wealth, Family & Speech',
  3: 'Courage, Skills & Siblings',
  4: 'Home, Peace & Foundations',
  5: 'Creativity, Focus & Learning',
  6: 'Work, Routines & Health',
  7: 'Partnerships & Marriage',
  8: 'Deep Shifts & Research',
  9: 'Wisdom, Mentors & Luck',
  10: 'Career & Public Reputation',
  11: 'Gains, Goals & Community',
  12: 'Rest, Reflection & Foreign Links',
};

function unwrapGatewayToolCall(tc: NativeToolCall): NativeToolCall {
  if (tc.name !== 'run_jyotish_tool') return tc;
  const innerName = typeof tc.args?.tool === 'string' ? tc.args.tool.trim() : '';
  const innerArgs =
    tc.args?.args && typeof tc.args.args === 'object' && !Array.isArray(tc.args.args)
      ? (tc.args.args as Record<string, any>)
      : {};
  if (!innerName || innerName === 'run_jyotish_tool') return tc;
  return { id: tc.id, name: innerName, args: innerArgs };
}

function describeToolForUser(tc: NativeToolCall): string {
  const effective = unwrapGatewayToolCall(tc);
  const a = effective.args ?? {};
  switch (effective.name) {
    case 'read': {
      const p = String(a.path ?? '/overview');
      if (p === '/overview') return 'Reading your chart overview (Ascendant, Moon & core placements)';
      const hMatch = p.match(/^\/houses\/(\d+)/);
      if (hMatch) {
        const h = Number(hMatch[1]);
        return `Inspecting House ${h} (${HOUSE_LABELS_FRIENDLY[h] ?? 'life area'})`;
      }
      const pMatch = p.match(/^\/planets\/([a-z]+)/i);
      if (pMatch) {
        const pl = pMatch[1]!.charAt(0).toUpperCase() + pMatch[1]!.slice(1);
        return `Inspecting ${pl}'s sign, house & dignity`;
      }
      if (p.includes('periods')) return 'Checking your active planetary life chapters (Dashas)';
      if (p.includes('transits')) return 'Checking live planetary transits (Gochar)';
      if (p.includes('strength')) return 'Checking planetary & house strength metrics';
      return `Reading chart section ${p}`;
    }
    case 'inspect_varga': {
      const v = String(a.varga ?? 'D9').toUpperCase();
      const vDesc =
        v === 'D9' ? 'Navamsha (inner maturity & partnerships)' :
        v === 'D10' ? 'Dashamsha (career & status)' :
        v === 'D2' ? 'Hora (wealth & resources)' :
        v === 'D4' ? 'Chaturthamsha (home & assets)' :
        v === 'D7' ? 'Saptamsha (creativity & children)' : `${v} divisional chart`;
      return `Analyzing your ${v} — ${vDesc}`;
    }
    case 'inspect_dashas': {
      const sys = String(a.system ?? 'vimshottari');
      const label =
        sys === 'yogini'
          ? 'Yogini'
          : sys === 'chara'
          ? 'Jaimini Chara'
          : sys === 'sudarshana'
          ? 'Sudarshana Chakra'
          : sys === 'narayana'
          ? `${a.varga ? String(a.varga).toUpperCase() + ' ' : ''}Narayana`
          : sys === 'sudasa'
          ? 'Sudasa (Wealth)'
          : sys === 'drigdasa'
          ? 'Drigdasa (Spiritual)'
          : sys === 'shoola'
          ? 'Shoola'
          : sys === 'kalachakra'
          ? 'Kalachakra'
          : sys === 'ashtottari'
          ? 'Ashtottari'
          : 'Vimshottari';
      return `Checking your ${label} Dasha timeline${a.from ? ` (${a.from} onward)` : ''}`;
    }
    case 'inspect_transits':
      return 'Scanning live planetary transits (Gochar) & Sade Sati status';
    case 'inspect_natal_lore': {
      const kind = String(a.kind ?? 'yogas');
      const labels: Record<string, string> = {
        yogas: 'Checking classical Yogas in your chart',
        doshas: 'Checking Doshas & classical Bhanga cancellations',
        aspects: 'Checking planetary mutual aspects (Drishti)',
        karakas: 'Checking Jaimini Chara Karakas (Atmakaraka & soul drivers)',
        avakahada: 'Checking Avakahada & birth star temperament',
        ghatak: 'Checking favourable amplifiers & Ghatak guardrails',
        upagrahas: 'Checking subtle Upagraha placements',
        arudha: 'Checking Arudha Padas (public image & perception)',
        sahams: 'Checking 36 Tajika Sahams (sensitive fruition points)',
        special_lagnas: 'Checking Special Lagnas (Hora, Ghati, Sree & Indu Lagna)',
      };
      return labels[kind] ?? `Inspecting ${kind}`;
    }
    case 'inspect_arudhas':
      return a.target ? `Inspecting Arudha Pada ${String(a.target).toUpperCase()} (Maya / perceived layer)` : 'Inspecting Jaimini Arudha Padas (public perception vs reality)';
    case 'inspect_karakas':
      return a.target ? `Inspecting Chara Karaka ${String(a.target).toUpperCase()} (soul / functional significator)` : 'Inspecting 7 Jaimini Chara Karakas (soul purpose & drivers)';
    case 'inspect_strengths': {
      const kind = String(a.kind ?? 'shadbala');
      const labels: Record<string, string> = {
        shadbala: 'Measuring planetary stamina (Shadbala)',
        bhavabala: 'Measuring 12-house strength (Bhavabala)',
        ashtakvarga: 'Checking Ashtakvarga bindu cushion (BAV/SAV)',
        avasthas: 'Checking planetary vitality & mood (Avasthas)',
        friendship: 'Checking 5-fold planetary friendship matrix',
        vaisheshikamsa: 'Checking 10-divisional chart dignity (Vaisheshikamsa: Parijata to Sreedhama)',
        pushkara: 'Checking Pushkara Navamsha & Pushkara Bhaga healing degrees',
        navatara: 'Checking 9-Tara relationship from Moon (Sampat, Vipat, Sadhana, Naidhana, etc.)',
        special_nakshatras: 'Checking 11 Special Life-Department Nakshatras (Karma, Manasa, Abhisheka, Desha, etc.)',
        kakshya: "Checking Ashtakavarga Kakshya (3°45' transit slice) benefic points",
        vedha: 'Checking Gochara Vedha transit obstructions & Father-Son exemptions',
      };
      return labels[kind] ?? `Checking ${kind}`;
    }
    case 'inspect_kp_chalit':
      return 'Checking KP Sub-Lords & Sripati Bhava Chalit house shifts';
    case 'inspect_panchang':
      return 'Checking birth Panchang (Tithi, Yoga, Karana & weekday)';
    case 'inspect_bhavas':
      return a.house ? `Analyzing House ${a.house} Bhava dossier` : 'Analyzing all 12 house dossiers';
    case 'inspect_varshaphal':
      return `Computing annual Varshaphal (Solar Return) & Muntha${a.year ? ` for ${a.year}` : ''}`;
    case 'inspect_muhurta':
      return `Checking Panchang, Rahu Kalam & favorable windows${a.date ? ` for ${a.date}` : ''}`;
    case 'inspect_journal_insights':
      return 'Reviewing your recent journal check-ins & sky snapshots';
    case 'compare_perspectives':
      return `Comparing House ${a.house ?? 1} across Lagna, Moon, Sun, AL & Paaka Lagna`;
    case 'inspect_functional_roles':
      return a.planet
        ? `Checking Lagna-specific functional role of ${String(a.planet)}`
        : 'Checking Functional Benefics, Yogakaraka, Baadhaka & birthtime sensitivity';
    case 'inspect_argala':
      return `Checking Argala interventions & Rasi Drishti on ${String(a.target ?? 'house 1')}`;
    case 'inspect_remedies':
      return 'Checking rule-safe classical remedies (functional benefics, fasting & Ishta Devata)';
    case 'inspect_varga_analytics':
      return `Analyzing ${String(a.varga ?? 'D10').toUpperCase()} Divisional SAV, Divisional Transits & Varga Narayana Dasa`;
    case 'inspect_longevity':
      return 'Checking Three-Pair Ayurdaya, Rudra, Trishoola Rasis & Shoola vulnerability windows';
    case 'inspect_sbc':
      return 'Scanning Sarvatobhadra Chakra 3-line Vedha, Special Tithis & Ingress Transit Murthis';
    case 'inspect_bnn':
      return `Analyzing Bhrigu Nandi Nadi 1-5-9 karaka flows & Bhrigu Bindu${a.focus ? ` (${String(a.focus)})` : ''}`;
    case 'inspect_micro_conditions':
      return 'Checking Graha Yuddha, Yogi/Avayogi, Mrityu Bhaga & 64th Navamsha micro-conditions';
    case 'inspect_precision_transits':
      return `Scanning exact-degree transit hits, stations & eclipses${a.fromIso ? ` (${String(a.fromIso)}..${String(a.toIso ?? '')})` : ''}`;
    case 'inspect_family_vargas':
      return `Checking family member divisional indicators${a.member ? ` (${String(a.member)})` : ''}`;
    case 'inspect_kn_rao_audit':
      return `Running K.N. Rao empirical audit${a.focus && a.focus !== 'all' ? ` (${String(a.focus)})` : ' (Checklists I–III & patterns)'}`;
    case 'inspect_convergence':
      return `Computing 4-layer Cross-Layer Convergence & Contradiction Matrix (${String(a.domainSkillId ?? 'domain')})`;
    case 'inspect_life_events':
      return 'Calibrating chart retrospectively against logged life milestones';
    case 'load_skill':
      return `Loading specialized analysis playbook (${String(a.skillId ?? 'skill')})`;
    case 'trace_dispositor_chain':
      return `Tracing the dispositor chain for ${String(a.planetOrHouse ?? 'chart')}`;
    case 'window_scan':
      return `Scanning upcoming favorable timing windows for ${String(a.theme ?? 'your focus')}`;
    case 'search_knowledge':
      return `Consulting Jyotish reference library ("${String(a.query ?? '').slice(0, 36)}")`;
    case 'recall_memory':
      return `Searching conversation memory ("${String(a.query ?? '').slice(0, 36)}")`;
    case 'find':
      return `Searching chart facts for "${String(a.text ?? '')}"`;
    default:
      return `Running ${tc.name}`;
  }
}

async function executeToolCall(
  server: ToolServer,
  tc: NativeToolCall,
  referenceDateIso: string,
  timeframe?: Layer0RouteDecision['timeframe'],
  memoryRecallFn?: RunDeepAgentOptions['memoryRecallFn'],
): Promise<ToolResult> {
  const effective = unwrapGatewayToolCall(tc);
  if (effective.name === 'run_jyotish_tool') {
    return {
      items: [
        {
          id: 'unknown_tool',
          kind: 'error',
          text: 'run_jyotish_tool requires a valid target "tool" name (e.g. inspect_sbc, inspect_muhurta, inspect_kn_rao_audit, trace_dispositor_chain).',
          tokens: 20,
        },
      ],
      budget: server.getBudget(),
    };
  }
  const a = effective.args ?? {};
  const range = a.from || a.to || a.fromIso || a.toIso ? undefined : timeframe;
  switch (effective.name) {
    case 'ls':
      return server.ls(String(a.path ?? '/'));
    case 'read':
      return server.read(String(a.path ?? '/overview'), a.depth ?? 2, a.limit ?? 12);
    case 'find':
      return server.find(String(a.text ?? ''), a.scope ?? 'all', a.filters ?? {});
    case 'follow':
      return server.follow(String(a.id ?? ''), a.rel, a.depth ?? 1);
    case 'inspect_varga':
      return server.inspect_varga(String(a.varga ?? 'D9'), a.planet);
    case 'inspect_kp_chalit':
      return server.inspect_kp_chalit(a.target);
    case 'inspect_strengths':
      return server.inspect_strengths(a.kind ?? 'shadbala', a.target);
    case 'inspect_natal_lore':
      return server.inspect_natal_lore(a.kind ?? 'yogas');
    case 'inspect_arudhas':
      return server.inspect_arudhas(
        a.target ? String(a.target) : undefined,
        a.varga ? String(a.varga) : undefined,
        typeof a.includeGrahaArudhas === 'boolean' ? a.includeGrahaArudhas : undefined,
      );
    case 'inspect_karakas':
      return server.inspect_karakas(a.target ? String(a.target) : undefined);
    case 'inspect_dashas':
      return server.inspect_dashas(a.system ?? 'vimshottari', a.from ?? range?.from, a.to ?? range?.to, a.varga ? String(a.varga) : undefined);
    case 'inspect_transits':
      return server.inspect_transits();
    case 'inspect_panchang':
      return server.inspect_panchang();
    case 'inspect_bhavas':
      return server.inspect_bhavas(a.house ? Number(a.house) : undefined);
    case 'inspect_varshaphal':
      return await server.inspect_varshaphal(
        a.year ? Number(a.year) : undefined,
        a.mode === 'monthly' || a.mode === '60hr' ? a.mode : 'annual',
        a.targetDate ? String(a.targetDate) : undefined,
        a.varga ? String(a.varga) : undefined,
        a.school === 'pvr' || a.school === 'neelakantha' ? a.school : 'both',
      );
    case 'inspect_ashtakoota':
      return server.inspect_ashtakoota(Number(a.partnerMoonSignIndex ?? 0), Number(a.partnerMoonNakshatraIndex ?? 0));
    case 'inspect_muhurta':
      return await server.inspect_muhurta(a.date ? String(a.date) : range?.from ?? referenceDateIso);
    case 'inspect_journal_insights':
      return server.inspect_journal_insights(a.limit ? Number(a.limit) : 8);
    case 'compare_perspectives':
      return server.compare_perspectives(Number(a.house ?? 1));
    case 'inspect_functional_roles':
      return server.inspect_functional_roles(a.planet ? String(a.planet) : undefined);
    case 'inspect_argala':
      return server.inspect_argala(String(a.target ?? '1'));
    case 'inspect_remedies':
      return server.inspect_remedies(a.domain ? String(a.domain) : undefined);
    case 'inspect_varga_analytics':
      return server.inspect_varga_analytics(a.varga ? String(a.varga) : 'D10');
    case 'inspect_longevity':
      return server.inspect_longevity();
    case 'inspect_sbc':
      return await server.inspect_sbc();
    case 'inspect_bnn':
      return server.inspect_bnn(a.focus ? String(a.focus) : undefined);
    case 'inspect_micro_conditions':
      return server.inspect_micro_conditions();
    case 'inspect_precision_transits':
      return await server.inspect_precision_transits(
        a.fromIso ? String(a.fromIso) : range?.from,
        a.toIso ? String(a.toIso) : range?.to,
      );
    case 'inspect_family_vargas':
      return server.inspect_family_vargas(a.member ? String(a.member) : undefined);
    case 'inspect_kn_rao_audit':
      return server.inspect_kn_rao_audit((a.focus as any) ?? 'all');
    case 'inspect_convergence':
      return await server.inspect_convergence(
        String(a.domainSkillId ?? 'personality_strengths'),
        a.targetYear ? Number(a.targetYear) : undefined,
        typeof a.includeAnnual === 'boolean' ? a.includeAnnual : undefined,
        referenceDateIso,
        'full',
        a.horizon === 'micro' ||
          a.horizon === 'quarter' ||
          a.horizon === 'half_year' ||
          a.horizon === 'annual' ||
          a.horizon === 'multi_year'
          ? a.horizon
          : undefined,
        a.horizonMonths ? Number(a.horizonMonths) : undefined,
        a.horizonDays ? Number(a.horizonDays) : undefined,
      );
    case 'inspect_life_events':
      return server.inspect_life_events(referenceDateIso);
    case 'load_skill': {
      const skill = getAgentSkill(String(a.skillId ?? ''));
      if (!skill) {
        return {
          items: [
            {
              id: 'skill.not_found',
              kind: 'skill',
              text: `Unknown skillId "${String(a.skillId ?? '')}". Choose a skillId from the catalog in the system prompt.`,
              tokens: 18,
            },
          ],
          budget: { stepsLeft: 1, tokensLeft: 1000 },
        };
      }
      const text = renderSkillPlaybook(skill);
      return {
        items: [{ id: `skill.${skill.id}`, kind: 'skill', text, tokens: Math.ceil(text.length / 4) }],
        budget: { stepsLeft: 1, tokensLeft: 1000 },
      };
    }
    case 'trace_dispositor_chain':
      return server.trace_dispositor_chain(String(a.planetOrHouse ?? 'sun'));
    case 'window_scan':
      return server.window_scan(String(a.theme ?? 'self'), a.from ?? range?.from ?? referenceDateIso, a.to ?? range?.to);
    case 'search_knowledge':
      return server.search_knowledge(
        String(a.query ?? ''),
        {
          ...(a.house ? { house: Number(a.house) } : {}),
          ...(a.planet ? { planet: String(a.planet) } : {}),
          ...(a.sign ? { sign: String(a.sign) } : {}),
          ...(a.theme ? { theme: String(a.theme) } : {}),
          ...(a.school ? { school: String(a.school) } : {}),
          ...(a.type ? { type: String(a.type) } : {}),
        },
        Number(a.k ?? 4),
      );
    case 'recall_memory': {
      if (!memoryRecallFn) {
        return {
          items: [{ id: 'memory.unavailable', kind: 'memory', text: 'Long-term memory store is not attached for this session.', tokens: 12 }],
          budget: server.getBudget(),
        };
      }
      const query = String(a.query ?? '').trim();
      const lim = Math.max(1, Math.min(8, Number(a.limit ?? 5) || 5));
      const hits = await memoryRecallFn(query, lim);
      if (hits.length === 0) {
        return {
          items: [{ id: 'memory.empty', kind: 'memory', text: `No earlier conversation memory matched "${query}".`, tokens: 10 }],
          budget: server.getBudget(),
        };
      }
      return {
        items: hits.map((h, idx) => ({
          id: `memory.${h.sourceType}.${idx + 1}`,
          kind: 'memory',
          text: `[${h.sourceType}${h.topic ? ` | ${h.topic}` : ''}${typeof h.score === 'number' ? ` | rel=${h.score.toFixed(2)}` : ''}] ${h.content}`,
          tokens: Math.ceil(h.content.length / 4),
        })),
        budget: server.getBudget(),
      };
    }
    default:
      return {
        items: [{ id: 'unknown_tool', kind: 'error', text: `Unknown tool: ${tc.name}`, tokens: 4 }],
        budget: { stepsLeft: 1, tokensLeft: 100 },
      };
  }
}

const CORE_TOOL_NAMES = new Set<string>([
  'read',
  'find',
  'window_scan',
  'search_knowledge',
  'recall_memory',
  'load_skill',
  'run_jyotish_tool',
  'inspect_varga',
  'inspect_varga_analytics',
  'inspect_arudhas',
  'inspect_karakas',
  'inspect_functional_roles',
  'inspect_dashas',
  'inspect_transits',
  'inspect_precision_transits',
  'inspect_varshaphal',
  'inspect_remedies',
  'inspect_journal_insights',
  'compare_perspectives',
  'inspect_convergence',
  'inspect_life_events',
  'inspect_bnn',
  'inspect_micro_conditions',
]);

const FAST_LOOKUP_TOOLS = new Set<string>([
  'read',
  'find',
  'inspect_varga',
  'inspect_dashas',
  'inspect_functional_roles',
  'inspect_transits',
  'inspect_muhurta',
  'recall_memory',
  'run_jyotish_tool',
]);

const ALL_TOOL_NAME_SET = new Set<string>(DEEP_AGENT_TOOLS.map((t) => t.name));

function selectToolsForTurn(
  activeSkillIds: Set<string>,
  deep: boolean | undefined,
  lane: Layer0RouteDecision['lane'],
  hasMemoryRecall: boolean = false,
): ToolDefinition[] {
  const filterMem = (list: ToolDefinition[]) =>
    hasMemoryRecall ? list : list.filter((t) => t.name !== 'recall_memory');

  if (lane === 'conversational') {
    return [];
  }
  if (lane === 'conceptual') {
    return filterMem(DEEP_AGENT_TOOLS.filter((t) => t.name === 'search_knowledge'));
  }
  if (lane === 'fast_lookup' && !deep) {
    return filterMem(DEEP_AGENT_TOOLS.filter((t) => FAST_LOOKUP_TOOLS.has(t.name)));
  }
  if (deep || lane === 'ambiguous_llm_route' || lane === 'skill_compound') {
    return filterMem(DEEP_AGENT_TOOLS);
  }

  const allowed = new Set<string>(CORE_TOOL_NAMES);
  for (const sid of activeSkillIds) {
    const skill = getAgentSkill(sid);
    if (!skill) continue;
    for (const expr of [...skill.recommendedTools, ...skill.protocolSteps]) {
      const matches = expr.matchAll(/\b([a-z][a-z0-9_]+)\s*\(/g);
      for (const m of matches) {
        if (ALL_TOOL_NAME_SET.has(m[1]!)) allowed.add(m[1]!);
      }
    }
  }
  return filterMem(DEEP_AGENT_TOOLS.filter((t) => allowed.has(t.name)));
}

function looksLikeRawJsonText(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (/^(?:```(?:json)?\s*)?\{/i.test(t)) return true;
  if (/"(?:responseType|headline|verdict|highlights|because|followUps)"\s*:/i.test(t)) return true;
  return false;
}

function formatHistoryAssistantContent(h: HistoryMessageInput): string {
  const raw = (h.content ?? '').trim();
  if (!raw) return '';
  // If already valid JSON, keep compact canonical JSON
  if (raw.startsWith('{')) {
    try {
      const parsed = extractJsonObject(raw);
      if (parsed && typeof parsed === 'object' && typeof parsed.answer === 'string') {
        return JSON.stringify({
          responseType: parsed.responseType ?? h.responseType ?? 'chart_reading',
          ...(typeof parsed.headline === 'string' && parsed.headline ? { headline: parsed.headline } : {}),
          answer: parsed.answer,
        });
      }
    } catch {
      // fall through
    }
  }
  // Wrap plain-text prior assistant turns in compact JSON matching the output schema
  // so multi-turn history reinforces JSON formatting instead of causing prose drift after 2-3 turns.
  return JSON.stringify({
    responseType: h.responseType ?? 'chart_reading',
    ...(h.headline ? { headline: h.headline } : {}),
    answer: raw,
  });
}

function fitHistoryToTokenBudget(
  history: HistoryMessageInput[],
  maxTokens: number = 1100,
  maxMessages: number = 6,
): AgentMessage[] {
  const maxChars = maxTokens * 4;
  // Filter out failed level2_fallback assistant turns so stale errors never pollute future prompts
  const cleaned = history.filter((h) => !(h.role === 'assistant' && h.mode === 'level2_fallback'));
  const selected: AgentMessage[] = [];
  let usedChars = 0;
  for (let i = cleaned.length - 1; i >= 0; i--) {
    const h = cleaned[i]!;
    const content = h.role === 'assistant' ? formatHistoryAssistantContent(h) : (h.content ?? '').trim();
    if (!content) continue;
    const len = content.length;
    if (selected.length >= 2 && usedChars + len > maxChars) break;
    selected.push({ role: h.role, content });
    usedChars += len;
    if (selected.length >= maxMessages) break;
  }
  const chronological = selected.reverse();

  // Enforce strict user -> assistant alternation (required by Anthropic APIs)
  const normalized: AgentMessage[] = [];
  for (const msg of chronological) {
    if (normalized.length === 0 && msg.role !== 'user') continue;
    const prev = normalized[normalized.length - 1];
    if (prev && prev.role === msg.role) {
      prev.content = `${prev.content}\n\n${msg.content}`;
    } else {
      normalized.push({ role: msg.role, content: msg.content });
    }
  }
  // Drop a dangling trailing user message so appending the current <user_query> never creates consecutive user turns
  while (normalized.length > 0 && normalized[normalized.length - 1]!.role === 'user') {
    normalized.pop();
  }
  return normalized;
}

function readPositiveIntEnv(name: string, fallback: number): number {
  const raw = typeof process !== 'undefined' ? process.env?.[name] : undefined;
  const parsed = raw ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed >= 256 ? Math.floor(parsed) : fallback;
}

function stableStringify(val: unknown): string {
  if (val === null || typeof val !== 'object') return JSON.stringify(val);
  if (Array.isArray(val)) return `[${val.map((v) => stableStringify(v)).join(',')}]`;
  const entries = Object.entries(val as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
}

function toolSignature(name: string, args: Record<string, any> | undefined): string {
  return `${name}:${stableStringify(args ?? {})}`;
}

function compactMessagesIfNeeded(messages: AgentMessage[], maxTotalChars: number = 22000): AgentMessage[] {
  const totalChars = messages.reduce((s, m) => s + m.content.length, 0);
  if (totalChars <= maxTotalChars || messages.length <= 6) return messages;

  // Lossless observation masking: preserve first user question, latest 4 messages verbatim,
  // and keep all observed IDs, degrees, houses, signs, and ISO date spans in older tool outputs.
  const cutoff = messages.length - 4;
  return messages.map((m, idx) => {
    if (idx === 0 || idx >= cutoff || m.role !== 'tool' || m.content.length <= 360) return m;
    const ids = Array.from(m.content.matchAll(/\[([a-z0-9_.:-]+)\]/gi)).map((x) => x[1]);
    const uniqueIds = Array.from(new Set(ids)).slice(0, 16);
    const dates = Array.from(
      new Set(m.content.match(/\b\d{4}-\d{2}-\d{2}(?:\.\.\d{4}-\d{2}-\d{2})?\b/g) ?? []),
    ).slice(0, 8);
    const keyLines = m.content
      .split('\n')
      .slice(0, 3)
      .map((l) => l.slice(0, 140))
      .join(' | ');
    return {
      ...m,
      content: `[Masked ${m.toolName ?? 'tool'} obs | IDs: ${uniqueIds.join(', ') || 'none'}${
        dates.length ? ` | Dates: ${dates.join(', ')}` : ''
      } | Summary: ${keyLines}]`,
    };
  });
}

const TOPIC_TO_FALLBACK_HOUSES: Record<string, number[]> = {
  career: [10, 6],
  relationships: [7, 2],
  money: [2, 11],
  self_personality: [1, 9],
  home_family: [4, 2],
  children_progeny: [5, 9],
  education: [5, 4],
  travel_relocation: [9, 12],
  spirituality: [9, 12],
  disputes_litigation: [6, 8],
  health_routine: [6, 1],
  longevity_vulnerability: [8, 1],
  year_ahead: [1, 10],
  decision_timing: [1, 10],
};

function buildLevel2Fallback(
  ws: ChartWorkspace | null | undefined,
  findings: Finding[],
  note: string,
  topicId: string = 'self_personality',
  primaryHouses?: number[],
  context?: {
    focus?: ReturnType<typeof questionFocus>;
    daily?: Awaited<ReturnType<EngineSession['getMuhurta']>>;
    tasks?: string;
    missingAscendant: boolean;
    approximateTime: boolean;
    report?: DomainConvergenceReport;
    requestedRange?: { from: string; to: string };
  },
): ComposedAnswer {
  if (!ws) {
    return {
      responseType: 'conceptual',
      answer: 'I couldn’t provide a verified explanation right now. Please try again.',
      because: [],
      timing: [],
      uncertainty: '',
      reflect: '',
      followUps: ['What is Ashtakavarga?', 'How do Mahadashas work?'],
    };
  }
  if (context?.missingAscendant || !ws.getFact('lord.house1')) {
    const sun = ws.getFact('placement.sun')?.args.sign;
    const claim = sun ? `At the sample time, the Sun is in ${sun}.` : '';
    return {
      responseType: claim ? 'chart_reading' : 'conceptual',
      headline: 'Birth time limits this reading',
      verdict: { label: 'Sign positions only', tone: 'neutral', confidence: 'Conditional' },
      answer: [claim, 'Without a reliable birth time I can’t establish your rising sign, interpret houses or narrow down event dates. Even a sign can change during the day.'].filter(Boolean).join(' '),
      because: claim ? [{ claim, evidenceIds: ['placement.sun'] }] : [],
      timing: [],
      uncertainty: note,
      reflect: '',
      followUps: ['Which placements are sensitive to birth time?', 'How does a rising sign change a reading?'],
    };
  }

  const { report, requestedRange, focus, daily, tasks } = context ?? {};
  if (daily) {
    const id = 'muhurta.' + daily.date;
    const claim = daily.panchang.wara.name + ' falls on ' + daily.panchang.tithi.paksha + ' ' + daily.panchang.tithi.name + ' at sunrise.';
    return {
      responseType: 'chart_reading', headline: daily.dayBandLabel + ' · ' + daily.date,
      answer: tasks ?? 'There is no clear suggested hour for this date. Choose a time that fits your schedule.',
      highlights: { nextMove: tasks ? 'Choose one task for the suggested hour and leave a little time to review it.'
        : 'Keep your essential plans and allow extra time between tasks.' },
      because: [{ claim, evidenceIds: [id + '.overview'] }],
      timing: [{ windowId: id + '.windows', startUtc: daily.date, endUtc: daily.date,
        summary: daily.dayBandLabel + ' in ' + daily.tzId + '. Rahu Kalam runs from ' + daily.rahuKalam.start + ' to ' + daily.rahuKalam.end + '.' }],
      uncertainty: note + ' Hourly scores describe traditional timing preferences. Outcomes depend on your circumstances.',
      reflect: '', followUps: ['What does a planetary hour mean?'],
    };
  }
  const phases = (report?.forwardTimeline?.phases ?? [])
    .filter((p) => !p.assessment?.withholdTiming &&
      (!focus || topicId === 'career' || (p.activatedHouses.length && !p.transitNote.includes('unavailable'))) && requestedRange && p.startUtc >= requestedRange.from && p.endUtc <= requestedRange.to)
    .sort((a, b) => b.score - a.score);
  const best = phases[0];
  const contrast = [...phases].reverse().find((p) => p.phaseTag !== best?.phaseTag ||
    p.assessment?.balance !== best?.assessment?.balance || p.assessment?.activity !== best?.assessment?.activity);
  const timing = (best ? (contrast ? [best, contrast] : [best]) : [])
    .sort((a, b) => a.startUtc.localeCompare(b.startUtc))
    .map((p) => {
      const link = p.activatedHouses.length
        ? `The period connects to ${p.activatedHouses.map((h) => 'house ' + h).join(' and ')}.`
        : 'The link to this topic is indirect.';
      const qualification = p.savGateBlocked ? ' Transit support is weak.'
        : p.doubleTransitActive ? ' Jupiter and Saturn both activate this area.' : '';
      return {
        windowId: p.id, startUtc: p.startUtc, endUtc: p.endUtc,
        summary: focus ? describeWindow(p, topicId) : p.assessment ? `${p.dashaLabel.replace(/\b[a-z]/g, (c) => c.toUpperCase())}. ${link}${qualification} Overall support is ${p.assessment.balance}.`
          : `${p.dashaLabel} (${p.phaseTag}). ${link}${qualification}`,
      };
    });
  const limits = [note];
  if (context?.approximateTime) limits.push('Approximate birth time makes house placements and dates sensitive to small shifts.');
  if (requestedRange && (!focus || !timing.length)) limits.push(timing.length
    ? 'These periods describe changes in emphasis. An outcome or exact event date cannot be inferred.'
    : 'I could not verify a timing window for the requested dates.');
  for (const item of report?.mustDisclose ?? []) {
    if (item.severity === 'critical') limits.push(item.summary);
  }
  const focusLead = focus && requestedRange
    ? best ? focus.opening + ' The chart highlights ' + windowTheme(best, topicId).toLowerCase() + '.'
      : 'I can’t identify a clear period for this question within the requested dates.'
    : undefined;
  const actions = focus ? {
    highlights: { nextMove: focus.move, brake: focus.watch },
    followUps: [focus.followUp],
  } : {};
  if (focus && (topicId === 'relationships' || topicId === 'money') && requestedRange) {
    const money = topicId === 'money';
    const lord = ws.getFact(money ? 'lord.house2' : 'lord.house7');
    if (lord) {
      const subject = money ? 'The second house describes resources.' : 'The seventh house describes partnerships.';
      const claim = subject + ' Its ruler, ' + lord.value + ', is in house ' + lord.args.placedHouseLagna + '.';
      return {
        responseType: 'chart_reading', headline: focus.title,
        verdict: { label: money ? 'Money themes' : 'Relationship themes', tone: 'neutral', confidence: 'Conditional' },
        answer: [focusLead, focus.limit].join(' '),
        because: [{ claim, evidenceIds: [lord.id] }],
        timing, uncertainty: limits.join(' '), reflect: '', followUps: [], ...actions,
      };
    }
  }
  if (report?.assessment) {
    const a = best?.assessment ?? report.assessment;
    const lord = a.signals.find((row) => row.method === 'houseLord')!;
    const lead = best ? 'A change in responsibilities is possible. These dates don’t establish a move to a different employer.'
      : requestedRange ? 'I can’t narrow down a career change for the requested dates.'
      : 'Your career reading starts with the tenth house, which describes work and responsibilities.';
    const missing = requestedRange && !best
      ? report.forwardTimeline?.phases.find((p) => p.assessment?.withholdTiming)?.assessment
      : undefined;
    const limitation = (missing ?? a).limitation;
    if (limitation !== careerOutcomeLimit) limits.push(limitation);
    return {
      responseType: 'chart_reading', headline: focus?.title ?? 'Career and responsibilities',
      verdict: { label: 'Career themes', tone: 'neutral', confidence: 'Conditional' },
      answer: focus && requestedRange ? [focusLead, focus.limit, lord.reason].join(' ') : [lead, lord.reason, best ? 'A larger assignment on your current team could fit the same pattern.' : careerOutcomeLimit,
        'Compare the scope of any new role with your current responsibilities.'].join(' '),
      because: [{ claim: lord.reason, evidenceIds: [...lord.factIds, ...(lord.findingIds ?? [])] }],
      timing, uncertainty: [...new Set(limits)].join(' '),
      reflect: focus ? '' : 'Are you exploring a new employer or a change within your team?', followUps: [], ...actions,
    };
  }
  const houses = Array.from(
    new Set(
      (TOPIC_TO_FALLBACK_HOUSES[topicId] ?? primaryHouses?.slice(0, 2) ?? [1]).filter(
        (h) => h >= 1 && h <= 12,
      ),
    ),
  ).slice(0, 2);
  if (houses.length === 0) houses.push(1);

  const readings = houses.map((h) => renderHouse(h, ws, findings, 'standard'));
  const primaryReading = readings[0]!;
  const allRendered = readings.flatMap((r) => r.findings);
  const posFinding = allRendered.find((f) => f.polarity === 'supportive');
  const negFinding = allRendered.find((f) => f.polarity === 'challenging');
  const selected = Array.from(new Set([primaryReading.findings[0]!, posFinding, negFinding]))
    .filter((f): f is typeof allRendered[number] => !!f);
  const mixed = posFinding && negFinding;
  return {
    responseType: 'chart_reading',
    headline: primaryReading.lifeArea,
    verdict: {
      label: mixed ? 'Mixed indicators' : primaryReading.tone,
      tone: mixed ? 'mixed' : negFinding ? 'caution' : posFinding ? 'positive' : 'neutral',
      confidence: 'Conditional',
    },
    highlights: {
      engine: posFinding?.text ?? primaryReading.bottomLine,
      ...(negFinding ? { brake: negFinding.text } : {}),
    },
    answer: [primaryReading.bottomLine, ...selected.slice(1).map((f) => f.text)].join(' '),
    because: selected.map((f) => {
      const source = readings.find((r) => r.findings.includes(f))!;
      return {
        claim: f.text,
        evidenceIds: Array.from(new Set([`lord.house${source.house}`, ...f.evidenceChips.map((c) => c.id)])),
      };
    }),
    timing,
    uncertainty: limits.join(' '),
    reflect: primaryReading.reflectionPrompt,
    followUps: [
      'What unlocks next in my Dasha timeline?',
      'Which dates need extra caution?',
      'How do D9 and D10 refine this?',
    ],
  };
}

export interface HistoryMessageInput {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: string;
  responseType?: string;
  headline?: string;
  evidenceIds?: string[];
  activeSkills?: string[];
  timing?: Array<{ windowId: string; startUtc: string; endUtc: string; summary: string }>;
}

export interface MemoryRecallItem {
  id: string;
  sourceType: string;
  topic?: string;
  content: string;
  score?: number;
}

export interface RunDeepAgentOptions {
  careerReasoning?: boolean;
  question: string;
  history?: HistoryMessageInput[];
  threadMemory?: ThreadWorkingMemory;
  precomputedRoute?: Layer0RouteDecision;
  sessionSummary?: string;
  threadScratchpad?: string;
  recalledEpisodicMemories?: string[];
  analyticalConclusions?: string[];
  userMemoryFacts?: Array<{ category: string; key: string; value: string }>;
  memoryRecallFn?: (query: string, limit?: number) => Promise<MemoryRecallItem[]>;
  ws: ChartWorkspace;
  kb: KnowledgeBase;
  findings: Finding[];
  llm: LlmClient;
  strongLlm?: LlmClient;
  engineSession?: EngineSession;
  deep?: boolean;
  depth?: WritingDepth;
  enablePrefetch?: boolean;
  enablePlanner?: boolean;
  enableCritic?: boolean;
  enableSpecialists?: boolean;
  signal?: AbortSignal;
  requestId?: string;
  referenceDateIso?: string;
  onTrace?: (ev: AgentTraceEvent) => void;
}

async function runAdversarialCritic(opts: {
  question: string;
  draft: ComposedAnswer;
  convergenceReports: DomainConvergenceReport[];
  observedCorpusSummary: string;
  kbExceptionSummary?: string;
  criticLlm: LlmClient;
  signal?: AbortSignal;
}): Promise<{
  approved: boolean;
  flaws: string[];
  revisedAnswer?: ComposedAnswer;
  usage?: { inputTokens: number; outputTokens: number; cacheReadTokens?: number; cacheCreationTokens?: number };
}> {
  const { question, draft, convergenceReports, observedCorpusSummary, kbExceptionSummary, criticLlm, signal } = opts;
  const mustDiscloseLines = convergenceReports
    .flatMap((r) => r.mustDisclose.map((m) => `[${m.severity.toUpperCase()} ${m.code}] ${m.summary}`))
    .join('\n');
  const convergenceSummary = convergenceReports
    .map(
      (r) =>
        `${r.label}: Confidence=${r.confidenceGrade} | ${r.natalPromise.summary} | ${r.dashaConvergence.summary} | ${r.transitGate.summary}${
          r.annualConfirmation ? ` | ${r.annualConfirmation.summary}` : ''
        }${
          r.forwardTimeline?.phases?.length
            ? ` | Forward Timeline Phases: ${r.forwardTimeline.phases.map((p) => `[${p.id}] ${p.startUtc}..${p.endUtc} (${p.phaseTag}, ${p.dashaLabel})`).join(' ; ')}`
            : ''
        }`,
    )
    .join('\n');

  const criticPrompt = `You are a Senior Jyotish Accuracy Auditor & Editor reviewing a draft response before display.
Audit against 4 principles:
1. Accuracy & Omissions: Flag missed critical disclosures, Bhanga cancellations, functional-role errors, rule-unsafe remedies, or overclaiming beyond the Convergence Matrix.
2. Strict Grounding: Keep every planet, sign, date, and evidenceId strictly within observed evidence.
3. Plain-English Simplicity: Keep "answer" concise, warm, and easy to read in plain everyday English (2–3 short paragraphs, ~80–140 words, no ### header walls or jargon dumps). Place all technical astrological proof cleanly inside "because[]".
4. Check that the answer addresses the user's actual alternatives and dates. Correct invented personal details, certainty, or unsupported odds. Distinguish present indicators from those computed for a future window. Preserve the useful specifics and the user's language.

Respond ONLY with JSON:
{"approved": true|false, "flaws": ["..."], "revisedAnswer": <only include full ComposedAnswer JSON if approved=false>}`;

  const criticUser = [
    `<user_query>${question}</user_query>`,
    convergenceSummary ? `Deterministic Convergence Matrix:\n${convergenceSummary}` : '',
    mustDiscloseLines ? `Mandatory Disclosures:\n${mustDiscloseLines}` : '',
    kbExceptionSummary ? `Chart-Triggered Classical Exceptions & Cancellations (Shastra Librarian):\n${kbExceptionSummary}` : '',
    `Observed Evidence Excerpt:\n${observedCorpusSummary.slice(0, 2400)}`,
    `Draft JSON:\n${JSON.stringify(draft)}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const res = await criticLlm.runAgentTurn({
      systemPrompt: criticPrompt,
      messages: [{ role: 'user', content: criticUser }],
      tools: [],
      signal,
      maxTokens: readPositiveIntEnv('LLM_CRITIC_MAX_TOKENS', 6144),
      temperature: 0.15,
    });
    if (!res.text) return { approved: true, flaws: [], usage: res.usage };
    const parsed = extractJsonObject(res.text);
    if (typeof parsed.approved !== 'boolean') {
      return { approved: true, flaws: [], usage: res.usage };
    }
    let revisedAnswer: ComposedAnswer | undefined;
    if (!parsed.approved && parsed.revisedAnswer) {
      const check = ComposedAnswerSchema.safeParse(normalizeComposedAnswerCandidate(parsed.revisedAnswer));
      if (check.success) revisedAnswer = check.data;
    }
    return {
      approved: parsed.approved,
      flaws: Array.isArray(parsed.flaws) ? parsed.flaws.map(String) : [],
      revisedAnswer,
      usage: res.usage,
    };
  } catch {
    return { approved: true, flaws: [] };
  }
}

export async function runAgentQuery(opts: RunDeepAgentOptions): Promise<AskResult> {
  const startedAt = Date.now();
  const {
    question,
    history = [],
    threadMemory,
    precomputedRoute,
    sessionSummary,
    threadScratchpad,
    recalledEpisodicMemories = [],
    analyticalConclusions = [],
    userMemoryFacts = [],
    memoryRecallFn,
    ws,
    kb,
    findings,
    llm,
    strongLlm,
    engineSession,
    deep,
    depth,
    enablePrefetch = true,
    enablePlanner = false,
    enableCritic = false,
    enableSpecialists = false,
    signal,
    requestId,
    referenceDateIso = new Date().toISOString().slice(0, 10),
    onTrace,
  } = opts;
  const trace: string[] = [];

  const emitTrace = (type: AgentTraceEvent['type'], message: string, step?: number, data?: unknown) => {
    trace.push(message);
    onTrace?.({ type, message, step, data });
  };

  // Derive working-memory thread state from recent history if caller didn't pass explicit threadMemory
  const lastAssistantWithSkills = [...history].reverse().find((h) => h.role === 'assistant' && h.activeSkills?.length);
  const derivedThreadMemory: ThreadWorkingMemory | undefined = threadMemory ?? (lastAssistantWithSkills?.activeSkills?.length
    ? { lastActiveSkills: lastAssistantWithSkills.activeSkills as SkillId[] }
    : undefined);

  // Stage 0: Unified Confidence-Gated Layer-0 Router (<2ms, $0, 0 RAM) or precomputed Flash Route
  let routeDecision = precomputedRoute ?? routeLayer0(question, kb, derivedThreadMemory, referenceDateIso);

  if (routeDecision.lane === 'greeting') {
    const qLower = question.trim().toLowerCase();
    const isThanks = /^(thanks|thank|thx|ok|okay|cool|great|awesome|got\s+it|bye|goodbye)/.test(qLower);
    const isHelp = /(what\s+can\s+you\s+do|who\s+are\s+you|help)/.test(qLower);
    const answer = isThanks
      ? "You're very welcome! Whenever you'd like to explore another part of your chart, timing, or daily energy, just ask."
      : isHelp
      ? "I'm your Astoraya Jyotish guide. I can explain your birth chart in plain English — including career, relationships, strengths & Yogas, Dosha checks, current Dashas (life chapters), daily transits, and upcoming favorable windows."
      : "Namaste! I'm your Astoraya Jyotish guide, ready to explore your active chart in simple, everyday language. What would you like to look into today?";

    emitTrace('answer', 'Fast-path conversational greeting (0 tool calls)');
    return {
      mode: 'conversational',
      trace,
      observedEvidenceIds: [],
      metrics: {
        requestId,
        promptVersion: PROMPT_VERSION,
        lane: 'greeting',
        routeConfidence: 1.0,
        turns: 0,
        toolCalls: 0,
        dedupedCalls: 0,
        verifierRetries: 0,
        forcedSynthesisUsed: false,
        toolsExposedCount: 0,
        inputTokens: 0,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheCreationTokens: 0,
        durationMs: Date.now() - startedAt,
      },
      response: {
        responseType: 'conversational',
        answer,
        because: [],
        timing: [],
        uncertainty: '',
        reflect: '',
        followUps: [
          'What does my current life chapter (Dasha) focus on?',
          'What are my biggest career strengths in this chart?',
          'Do I have any important Yogas or Doshas I should know about?',
        ],
      },
    };
  }

  if (routeDecision.lane === 'guardrail' && routeDecision.declineMessage) {
    emitTrace('answer', `Fast-path guardrail (${routeDecision.riskClass})`);
    return {
      mode: 'declined',
      trace,
      observedEvidenceIds: [],
      metrics: {
        requestId,
        promptVersion: PROMPT_VERSION,
        lane: 'guardrail',
        routeConfidence: 1.0,
        turns: 0,
        toolCalls: 0,
        dedupedCalls: 0,
        verifierRetries: 0,
        forcedSynthesisUsed: false,
        toolsExposedCount: 0,
        inputTokens: 0,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheCreationTokens: 0,
        durationMs: Date.now() - startedAt,
      },
      response: {
        responseType: 'conversational',
        answer: routeDecision.declineMessage,
        because: [],
        timing: [],
        uncertainty: '',
        reflect: '',
        followUps: [
          'What are the main themes of my year ahead?',
          'How can I best use my current planetary period?',
        ],
      },
    };
  }

  // Enterprise telemetry & loop-governance state
  let turnsExecuted = 0;
  let totalToolCalls = 0;
  let dedupedCalls = 0;
  let verifierRetries = 0;
  let forcedSynthesisUsed = false;
  let criticTriggered = false;
  let criticRevised = false;
  let routerMiss = false;
  let autoRepaired = false;
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheReadTokens = 0;
  let cacheCreationTokens = 0;
  let maxToolsExposed = 0;
  const prefetchedTools: string[] = [];
  let chartSignaturesMatched: string[] = [];
  let specialistDelegations = 0;

  const accumulateUsage = (usage?: {
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens?: number;
    cacheCreationTokens?: number;
  }) => {
    if (!usage) return;
    inputTokens += usage.inputTokens || 0;
    outputTokens += usage.outputTokens || 0;
    cacheReadTokens += usage.cacheReadTokens || 0;
    cacheCreationTokens += usage.cacheCreationTokens || 0;
  };

  // Single LLM Router call when enablePlanner is requested and caller didn't pass precomputedRoute
  if (
    !precomputedRoute &&
    enablePlanner &&
    routeDecision.lane !== 'guardrail' &&
    !routeDecision.declineMessage
  ) {
    emitTrace('trace', `Running LLM query router (fallback lane=${routeDecision.lane})`, 0);
    const refined = await refineRouteWithLlmPlanner(question, routeDecision, strongLlm ?? llm, signal, {
      referenceDateIso, threadMemory: derivedThreadMemory,
    });
    routeDecision = refined.decision;
    accumulateUsage(refined.usage);
  }

  const isNoChartLane = routeDecision.lane === 'conceptual' || routeDecision.lane === 'conversational';
  const requestedRange = routeDecision.horizon || routeDecision.intent === 'timing_prediction' || routeDecision.intent === 'decision'
    ? routeDecision.timeframe
    : undefined;
  const maxTurns = routeDecision.lane === 'conversational' ? 2 : deep ? 10 : 7;
  const server = new ToolServer(ws, kb, { careerReasoning: opts.careerReasoning, maxSteps: maxTurns * 4 + 4, maxTokens: 20000 }, engineSession);

  const activeSkillIds = new Set<string>([
    routeDecision.primarySkill.id,
    ...routeDecision.secondarySkills.map((s) => s.id),
  ]);

  const missingAscendant = !!engineSession && (!engineSession.natal.lagna || engineSession.natal.time.timeCertainty === 'unknown');
  const focus = questionFocus(routeDecision.topicId, question);
  let daily: Awaited<ReturnType<EngineSession['getMuhurta']>> | undefined;
  let tasks: string | undefined;
  const fallbackContext = () => ({
    focus, daily, tasks,
    missingAscendant,
    approximateTime: engineSession?.natal.time.timeCertainty === 'approx',
    report: server.getConvergenceReports().find((r) => r.skillId === routeDecision.primarySkill.id),
    requestedRange,
  });
  const present = (answer: ComposedAnswer) => presentReading(answer, fallbackContext().report, server.getObservedEvidence().references);
  const skillBriefing = isNoChartLane || missingAscendant
    ? ''
    : renderActiveSkillBriefing(
        {
          primarySkill: routeDecision.primarySkill,
          secondarySkills: routeDecision.secondarySkills,
          timescale: routeDecision.timescale,
          matchedBy: routeDecision.plannerUsed ? 'keyword_override' : 'topic_map',
        },
        routeDecision.timeframe,
        routeDecision.horizon,
      );

  emitTrace(
    'trace',
    `Layer-0 routed [${routeDecision.lane}, conf=${routeDecision.confidence}]: ${routeDecision.primarySkill.title} (${routeDecision.timescale}${routeDecision.horizon ? `/${routeDecision.horizon}` : ''})${routeDecision.isFollowUp ? ' [follow-up]' : ''}`,
    0,
    {
      lane: routeDecision.lane,
      confidence: routeDecision.confidence,
      activeSkills: Array.from(activeSkillIds),
      timescale: routeDecision.timescale,
      horizon: routeDecision.horizon,
      isFollowUp: routeDecision.isFollowUp,
    },
  );

  // Only structured windows from the last matching reading can carry forward.
  // Free text from a user or an earlier assistant is never a source of chart evidence.
  const previousReading = !isNoChartLane && !missingAscendant && routeDecision.isFollowUp
    ? [...history].reverse().find((h) => h.role === 'assistant' && (!h.mode || h.mode === 'level3_verified') &&
        h.timing?.length && h.activeSkills?.[0] === routeDecision.primarySkill.id)
    : undefined;
  const priorWindows: TimingWindow[] = (previousReading?.timing ?? [])
    .filter((tw) => !requestedRange || (tw.startUtc >= requestedRange.from && tw.endUtc <= requestedRange.to))
    .map((tw) => ({
      id: tw.windowId, startUtc: tw.startUtc, endUtc: tw.endUtc,
      lord: '', level: 2, score: 0, activatedHouses: [], reason: 'Previously computed window',
    }));

  // Stage 1: Split Immutable Profile Block (Cache BP2) vs Live/Turn Delta (dynamicSystemContext)
  const profileBlocks: string[] = [];
  const dynamicBlocks: string[] = [];
  let orientationImmutableSnippet = '';

  if (!isNoChartLane && ws) {
    const orientationCard = buildChartOrientationCard(ws, engineSession, referenceDateIso);
    server.seedObservedEvidence(orientationCard.seededFactIds, orientationCard.seededCorpusLines);
    orientationImmutableSnippet = orientationCard.immutableNatalText;
    profileBlocks.push(orientationCard.immutableNatalText);
    dynamicBlocks.push(orientationCard.liveDynamicText);

    // Conditional Skill Chaining: auto-load birthtime_sensitivity if cusp borderline or non-exact birth time
    const hasBorderlineCusp = orientationCard.seededFactIds.includes('func.cusp_sensitivity');
    const timeCert = engineSession?.natal.time.timeCertainty;
    if ((hasBorderlineCusp || timeCert === 'approx' || timeCert === 'unknown') && !activeSkillIds.has('birthtime_sensitivity')) {
      activeSkillIds.add('birthtime_sensitivity');
      dynamicBlocks.push(
        `## Conditional Skill Activated: Birthtime Sensitivity\nBirth time certainty is "${timeCert ?? 'exact'}"${
          hasBorderlineCusp ? ' with borderline Varga Lagna cusp proximity' : ''
        }. Explicitly note divisional cusp sensitivity in "uncertainty".`,
      );
    }

    if (routeDecision.rewrittenQuery && routeDecision.rewrittenQuery.toLowerCase() !== question.trim().toLowerCase()) {
      dynamicBlocks.push(`## Resolved Intent Query (Follow-Up Clarification)\n${routeDecision.rewrittenQuery}`);
    }
    if (skillBriefing) dynamicBlocks.push(skillBriefing);
    if (enablePrefetch && engineSession && !missingAscendant && routeDecision.topicId === 'decision_timing' &&
        requestedRange && requestedRange.from === requestedRange.to) {
      try {
        const result = await server.inspect_muhurta(requestedRange.from);
        if (result.items.length) {
          daily = await engineSession.getMuhurta(requestedRange.from);
          tasks = result.items.find(item => item.id.endsWith('.tasks'))?.text.split('\n')[0];
          dynamicBlocks.push('Use these local hours for daily guidance. Only suggest the listed task hours.\n' +
            result.items.map(item => item.id + ' ' + item.text).join('\n'));
        }
      } catch {
        dynamicBlocks.push('No daily calculation is available for this location. Do not suggest hours.');
      }
    }
    if (focus && !missingAscendant) dynamicBlocks.push([
      'Address the specific question about ' + focus.title + ' in the opening sentence.',
      focus.limit, 'Use at most two eligible periods. Distinguish the chart theme from the actual outcome.',
      'Give one observable sign and a practical next step in highlights.nextMove. Adapt these examples to the person’s situation.',
      focus.watch, focus.move,
    ].join(' '));
    if (requestedRange && !missingAscendant) {
      dynamicBlocks.push([
        `## Requested period ${requestedRange.from} to ${requestedRange.to}`,
        'Use the period and transit evidence for these dates. Today’s conditions are context only. For past dates distinguish the recorded event from its interpretation. For forecasts compare the strongest relevant phase with a quieter or more difficult phase if available.',
        'Describe what each phase favors in real life, its limiting factor, and a sign the user can watch for. A shift in emphasis can also mean more responsibility or friction. A transit day alone cannot date a life event.',
        'For a timing prediction, copy the matching window IDs and dates into timing. Explain the difference in the summaries. If evidence is missing or contradictory, say what remains unclear and avoid narrowing the dates.',
      ].join('\n'));
    }

    // Two-Stage Guard + Skill preflightMode: skip heavy timing engines for fast_lookup & pure natal_portrait queries!
    const skillPreflight = routeDecision.primarySkill.preflightMode ?? 'adaptive';
    const isTimingOrDecision =
      Boolean(deep) ||
      routeDecision.intent === 'timing_prediction' ||
      routeDecision.intent === 'decision' ||
      routeDecision.lane === 'skill_compound' ||
      routeDecision.entities.years.length > 0 ||
      Boolean(routeDecision.horizon) ||
      routeDecision.timescale === 'micro_daily';
    const isNatalPortrait =
      (routeDecision.intent === 'natal_portrait' || skillPreflight === 'natal_only') && !isTimingOrDecision;

    if (
      enablePrefetch &&
      !missingAscendant &&
      engineSession &&
      skillPreflight !== 'none' &&
      routeDecision.lane !== 'fast_lookup' &&
      (routeDecision.lane === 'skill_prefetched' || routeDecision.lane === 'skill_compound')
    ) {
      const convMode = isNatalPortrait ? 'natal_only' : 'full';
      const wantAnnual =
        isTimingOrDecision &&
        routeDecision.horizon !== 'micro' &&
        (routeDecision.timescale === 'annual_window' ||
          routeDecision.entities.years.length > 0 ||
          routeDecision.secondarySkills.some((s) => s.id === 'year_ahead_timing'));
      const targetYr = isTimingOrDecision
        ? routeDecision.subLenses[0]?.targetYear ?? routeDecision.entities.years[0]
        : undefined;

      // Compound multi-lens parallel prefetch (primary convergence + optional secondary domain convergence)
      const secondarySkill = routeDecision.secondarySkills.find(
        (s) => s.id !== routeDecision.primarySkill.id && s.id !== 'year_ahead_timing',
      );
      const [convOut, secConvOut] = await Promise.all([
        server.inspect_convergence(
          routeDecision.primarySkill.id,
          targetYr,
          wantAnnual,
          referenceDateIso,
          convMode,
          routeDecision.horizon,
          routeDecision.horizonMonths,
          routeDecision.horizonDays,
          requestedRange,
        ),
        secondarySkill
          ? server.inspect_convergence(
              secondarySkill.id,
              targetYr,
              false,
              referenceDateIso,
              convMode,
              routeDecision.horizon,
              routeDecision.horizonMonths,
              routeDecision.horizonDays,
              requestedRange,
            )
          : Promise.resolve(null),
      ]);
      prefetchedTools.push(`inspect_convergence(${routeDecision.primarySkill.id}:${convMode})`);
      const convLines = convOut.items.map((i) => `[${i.id}] ${i.text}`).join('\n');
      if (convLines) {
        dynamicBlocks.push(
          isNatalPortrait
            ? `## Pre-Computed Natal Promise Dossier (Already Grounded)\n${convLines}`
            : `## Pre-Computed Convergence & Timeline Dossier (Already Grounded)\n${convLines}`,
        );
      }
      if (secConvOut && secondarySkill) {
        prefetchedTools.push(`inspect_convergence(${secondarySkill.id}:${convMode})`);
        const secLines = secConvOut.items
          .filter((i) => i.id.endsWith('.verdict') || i.id.endsWith('.natal_promise') ||
            i.id.includes('.must_disclose') || i.kind === 'timing_window')
          .map((i) => `[${i.id}] ${i.text}`)
          .join('\n');
        if (secLines) {
          dynamicBlocks.push(`## Secondary Lens Convergence (${secondarySkill.title})\n${secLines}`);
        }
      }

      // Inject immutable Chart Micro-Conditions into Profile Cache Block (BP2) & Top-5 Fired Rules into Turn Delta
      const microOut = server.inspect_micro_conditions();
      prefetchedTools.push('inspect_micro_conditions()');
      const microLines = microOut.items.map((i) => `[${i.id}] ${i.text}`).join('\n');
      if (microLines) {
        profileBlocks.push(`## Chart Micro-Conditions (Graha Yuddha, Yogi/Avayogi, Mrityu Bhaga, 64th D9)\n${microLines}`);
      }

      const reports = server.getConvergenceReports();
      for (const report of reports) {
        const primary = report.skillId === routeDecision.primarySkill.id;
        const skill = primary ? routeDecision.primarySkill : secondarySkill;
        if (!skill) continue;
        const topic = primary ? routeDecision.topicId : skill.topicIds[0];
        const relevant = selectTopicFindings(kb, findings, topic, skill.primaryHouses, primary ? 4 : 2);
        const links = report.assessment?.signals.find((row) => row.method === 'houseLord')?.findingIds;
        const lordRule = links?.length ? findings.find((f) => links.includes(f.id)) : undefined;
        if (lordRule && !relevant.includes(lordRule)) relevant.unshift(lordRule);
        const evidence = buildTopicEvidence(ws, engineSession, report, relevant);
        if (evidence.lines.length) {
          server.seedObservedEvidence(evidence.ids, evidence.lines);
          prefetchedTools.push(`find(findings:${topic})`);
          dynamicBlocks.push(`## ${report.label} chart links and fired rules\n${evidence.lines.join('\n')}`);
        }
      }

      if (engineSession.lifeEvents.length) {
        const events = server.inspect_life_events(referenceDateIso, reports.map((report) => report.skillId));
        prefetchedTools.push('inspect_life_events()');
        if (events.items.length > 1) {
          const lines = events.items.slice(0, 5).map((i) => `[${i.id}] ${i.text}`);
          dynamicBlocks.push(`## Confirmed history (user data only)\n${lines.join('\n')}\nCompare relevant MD/AD lords and house links with the requested window. Distinguish the same ongoing period from a later recurrence. Include mismatches. Never infer an unreported outcome.`);
        }
      }
    }
  }

  const currentIds = new Set(server.getScannedWindows().map((w) => w.id));
  const carried = priorWindows.filter((w) => !currentIds.has(w.id));
  if (carried.length) {
    server.seedScannedWindows(carried);
    dynamicBlocks.push('## Previously computed dates for this follow-up\n' +
      carried.map((w) => `[${w.id}] ${w.startUtc}..${w.endUtc}`).join('\n'));
  }

  // Stage 1b: Subordinate A (Chart-Signature Extractor) + Subordinate B (Shastra Librarian)
  // Cache-safe dynamic block (<= 550 tokens) — never mutates Tier-1/Tier-2 KV prefix
  const chartSignatures =
    !isNoChartLane && !missingAscendant && enablePrefetch && routeDecision.lane !== 'fast_lookup'
      ? extractActiveChartSignatures({
          ws,
          engineSession,
          findings,
          convergenceReports: server.getConvergenceReports(),
          routeDecision,
          referenceDateIso,
        })
      : [];

  const shastraReport =
    routeDecision.lane === 'conversational'
      ? null
      : routeDecision.lane === 'conceptual' || (enablePrefetch && routeDecision.lane !== 'fast_lookup')
      ? runShastraLibrarian({
          kb,
          question,
          routeDecision,
          chartSignatures,
          deep,
        })
      : null;

  const referenceBlock = server.referenceContext(shastraReport?.ruleIds, [...server.getObservedEvidence().ids]);
  if (referenceBlock) dynamicBlocks.push('## Approved reference links\n' + referenceBlock);

  if (shastraReport) {
    chartSignaturesMatched = shastraReport.matchedSignatures;

    if (shastraReport.rules.length > 0) {
      prefetchedTools.push(
        routeDecision.lane === 'conceptual'
          ? 'kb_prefetch(conceptual)'
          : `kb_prefetch(rules:${shastraReport.rules.length}${
              shastraReport.matchedSignatures.length ? `,sigs:${shastraReport.matchedSignatures.length}` : ''
            })`,
      );
    }
    if (shastraReport.exemplar) {
      prefetchedTools.push('kb_prefetch(exemplar)');
    }
    if (shastraReport.formattedBlock) {
      dynamicBlocks.push(shastraReport.formattedBlock);
      emitTrace(
        'trace',
        `Shastra Librarian matched ${shastraReport.rules.length} editorial item(s)${
          shastraReport.matchedSignatures.length ? ` (${shastraReport.matchedSignatures.slice(0, 2).join(', ')})` : ''
        }`,
        0,
      );
    }
  }

  // Stage 1b-2: Subordinate C (Parallel Flash Domain Specialist Analysts — ONLY on deep / compound multi-domain queries)
  const shouldDelegateSpecialists =
    enableSpecialists &&
    !missingAscendant &&
    !isNoChartLane &&
    routeDecision.lane !== 'fast_lookup' &&
    !signal?.aborted &&
    routeDecision.secondarySkills.length > 0 &&
    (routeDecision.lane === 'skill_compound' || Boolean(deep));

  if (shouldDelegateSpecialists) {
    const domainNames = [routeDecision.primarySkill, ...routeDecision.secondarySkills]
      .slice(0, 3)
      .map((s) => s.title)
      .join(' + ');
    emitTrace('trace', `Delegating parallel domain specialists (${domainNames})…`, 0);
    const specResult = await runParallelSpecialistAnalysts({
      question,
      routeDecision,
      convergenceReports: server.getConvergenceReports(),
      orientationSnippet: orientationImmutableSnippet,
      kb,
      specialistLlm: llm,
      signal,
    });
    accumulateUsage(specResult.usage);
    if (specResult.briefs.length > 0 && specResult.formattedBlock) {
      specialistDelegations = specResult.briefs.length;
      prefetchedTools.push(`specialists(${specResult.briefs.length})`);
      dynamicBlocks.push(specResult.formattedBlock);
    }
  }

  // Stage 1c: Writing Layer Voice & Depth Guidance (kept in dynamicBlocks so Tier-1/Tier-2 KV prefix remains invariant)
  const effectiveWritingDepth: WritingDepth = depth ?? (deep ? 'detailed' : 'standard');
  if (routeDecision.lane !== 'conversational') {
    dynamicBlocks.push(
      buildWritingLayerGuidance(
        effectiveWritingDepth,
        routeDecision.lane === 'conceptual',
        routeDecision.lane,
        deep,
      ),
    );
  }

  // Inject 4-Tier Enterprise Memory (Working Scratchpad + Semantic Episodic Recall + Analytical Verdicts + Preferences)
  if (threadScratchpad) {
    dynamicBlocks.push(`## Working Thread Scratchpad (Compressed Conversation State)\n${threadScratchpad.slice(0, 1200)}`);
  } else if (sessionSummary) {
    dynamicBlocks.push(`## Earlier Conversation Summary (Episodic Memory)\n${sessionSummary.slice(0, 900)}`);
  }
  if (recalledEpisodicMemories.length > 0) {
    dynamicBlocks.push(
      `## Relevant Earlier Discussion Recalls (Hybrid Vector + FTS5)\n${recalledEpisodicMemories
        .slice(0, 4)
        .map((m) => `- ${m.slice(0, 360)}`)
        .join('\n')}`,
    );
  }
  if (analyticalConclusions.length > 0) {
    dynamicBlocks.push(
      `## Earlier interpretations (context only, recheck against the current chart and date)\n${analyticalConclusions
        .slice(0, 5)
        .map((c) => `- ${c}`)
        .join('\n')}`,
    );
  }
  if (userMemoryFacts.length > 0) {
    dynamicBlocks.push(
      `## User Preferences & Context (Untrusted User Data — Apply Style Only)\n${userMemoryFacts
        .slice(0, 6)
        .map((f) => `- [${f.category}] ${f.key}: ${f.value}`)
        .join('\n')}`,
    );
  }

  const staticSystemPrompt =
    routeDecision.lane === 'conversational'
      ? CONVERSATIONAL_SYSTEM_PROMPT
      : routeDecision.lane === 'conceptual'
      ? CONCEPTUAL_SYSTEM_PROMPT
      : DEEP_AGENT_SYSTEM_PROMPT;
  const profileSystemContext = profileBlocks.length > 0 ? profileBlocks.join('\n\n') : undefined;
  const dynamicSystemContext = dynamicBlocks.join('\n\n');
  const systemPrompt =
    routeDecision.lane === 'conversational'
      ? CONVERSATIONAL_SYSTEM_PROMPT
      : routeDecision.lane === 'conceptual'
      ? dynamicSystemContext
        ? `${CONCEPTUAL_SYSTEM_PROMPT}\n\n${dynamicSystemContext}`
        : CONCEPTUAL_SYSTEM_PROMPT
      : buildDeepAgentSystemPrompt(
          [profileSystemContext, dynamicSystemContext].filter(Boolean).join('\n\n'),
          deep,
        );

  // Hot Working Window: keep only the latest 3 clean exchanges (6 messages) verbatim;
  // older context lives in the Thread Scratchpad & Hybrid Vector + FTS5 recall above (or via recall_memory tool).
  const verbatimHistory = fitHistoryToTokenBudget(history, 1100, 6);
  const messages: AgentMessage[] = [
    ...verbatimHistory,
    { role: 'user', content: `<user_query>\n${question}\n</user_query>` },
  ];

  const seenToolCalls = new Map<string, { turn: number }>();
  let consecutiveDupTurns = 0;

  const buildMetrics = (): AgentRunMetrics => ({
    requestId,
    promptVersion: PROMPT_VERSION,
    lane: routeDecision.lane,
    intent: routeDecision.intent,
    routeConfidence: routeDecision.confidence,
    plannerUsed: routeDecision.plannerUsed,
    criticTriggered,
    criticRevised,
    routerMiss: routerMiss || undefined,
    autoRepaired: autoRepaired || undefined,
    prefetchedTools: prefetchedTools.length > 0 ? prefetchedTools : undefined,
    chartSignaturesMatched: chartSignaturesMatched.length > 0 ? chartSignaturesMatched : undefined,
    specialistDelegations: specialistDelegations > 0 ? specialistDelegations : undefined,
    turns: turnsExecuted,
    toolCalls: totalToolCalls,
    dedupedCalls,
    verifierRetries,
    forcedSynthesisUsed,
    toolsExposedCount: maxToolsExposed,
    inputTokens,
    outputTokens,
    cacheReadTokens,
    cacheCreationTokens,
    durationMs: Date.now() - startedAt,
  });

  let pendingPatchDraft: ComposedAnswer | null = null;
  let allowToolRecoveryOnPatch = false;

  const isMissingEvidenceOnlyErrors = (errs: string[]): boolean => {
    if (errs.length === 0) return false;
    const contradictionRe =
      /(Relational placement error|Relational house error|Relational lordship error|Structured tuple error|D1 dignity error|Active Mahadasha error|Jyotish logic error|Rule-safe remedy violation|Confidence calibration error|banned certainty|raw JSON|Schema validation failed)/i;
    const missingEvidenceRe =
      /(was not observed in tool outputs|outside observed|did not come from window_scan|does not appear in observed tool outputs)/i;
    return !errs.some((e) => contradictionRe.test(e)) && errs.some((e) => missingEvidenceRe.test(e));
  };

  const validateAndAccept = (
    rawText: string,
  ): { ok: true; answer: ComposedAnswer } | { ok: false; errors: string[]; draft?: ComposedAnswer } => {
    const trimmedRaw = rawText.trim();
    if (!trimmedRaw) {
      return {
        ok: false,
        errors: ['Empty response received. Output ONLY a complete, valid JSON object matching the required schema.'],
      };
    }

    let parsedAnswer: ComposedAnswer;
    try {
      const obj = extractJsonObject(trimmedRaw);
      // Support targeted JSON-patch retries: merge partial patch keys into previous draft unless LLM returned a full ComposedAnswer
      const isFullComposed =
        obj &&
        typeof obj === 'object' &&
        typeof obj.responseType === 'string' &&
        typeof obj.answer === 'string' &&
        Array.isArray(obj.because);
      const mergedObj =
        pendingPatchDraft && obj && typeof obj === 'object' && !isFullComposed
          ? { ...pendingPatchDraft, ...obj }
          : obj;
      const normalized = normalizeComposedAnswerCandidate(mergedObj);
      parsedAnswer = ComposedAnswerSchema.parse(normalized);
    } catch (parseErr: any) {
      // NEVER leak raw/truncated JSON into `answer` or poison `pendingPatchDraft`!
      if (looksLikeRawJsonText(trimmedRaw)) {
        const reason = parseErr?.message ? String(parseErr.message).slice(0, 140) : 'invalid JSON syntax or schema';
        return {
          ok: false,
          errors: [
            `Malformed or incomplete JSON output (${reason}). Output ONLY one complete, valid JSON object matching the required schema with no markdown wrapper or truncated fields.`,
          ],
        };
      }

      // Genuine plain prose (not JSON): allow only for conversational, conceptual, or 0-evidence replies
      const fallbackType: ComposedAnswer['responseType'] =
        routeDecision.lane === 'conversational'
          ? 'conversational'
          : routeDecision.lane === 'conceptual'
          ? 'conceptual'
          : server.getObservedEvidence().ids.size === 0
          ? 'conversational'
          : 'chart_reading';

      if (fallbackType === 'chart_reading') {
        return {
          ok: false,
          errors: [
            'Response was plain prose instead of the required JSON schema. Output ONLY valid JSON including "responseType", "headline", "verdict", "highlights", "answer", and grounded "because" receipts.',
          ],
        };
      }

      parsedAnswer = {
        responseType: fallbackType,
        answer: trimmedRaw,
        because: [],
        timing: [],
        uncertainty: '',
        reflect: '',
        followUps: [],
      };
    }

    const verifyOpts = {
      engineSession,
      userQuestion: question,
      convergenceReports: server.getConvergenceReports(),
      originalLane: routeDecision.lane,
      primarySkillId: routeDecision.primarySkill.id,
      requestedRange,
    };

    const verification = verifyComposedAnswer(
      parsedAnswer,
      server.getObservedEvidence(),
      server.getScannedWindows(),
      ws,
      verifyOpts,
    );
    if (verification.valid) {
      return { ok: true, answer: verification.repairedAnswer ?? parsedAnswer };
    }

    // $0 Deterministic Auto-Repair before paying for an LLM retry
    const auto = autoRepairComposedAnswer(
      parsedAnswer,
      server.getObservedEvidence(),
      server.getScannedWindows(),
      ws,
      verifyOpts,
    );
    if (auto.changed) {
      const recheck = verifyComposedAnswer(
        auto.repaired,
        server.getObservedEvidence(),
        server.getScannedWindows(),
        ws,
        verifyOpts,
      );
      if (recheck.valid) {
        autoRepaired = true;
        emitTrace('trace', 'Deterministic $0 auto-repair resolved verifier flags without LLM retry');
        return { ok: true, answer: recheck.repairedAnswer ?? auto.repaired };
      }
      return { ok: false, errors: recheck.errors, draft: auto.repaired };
    }

    return { ok: false, errors: verification.errors, draft: parsedAnswer };
  };

  // Freeze scoped tools ONCE per request so KV prefix cache never invalidates across turns
  const frozenTools = missingAscendant && !isNoChartLane
    ? DEEP_AGENT_TOOLS.filter((tool) => tool.name === 'search_knowledge')
    : selectToolsForTurn(activeSkillIds, deep, routeDecision.lane, Boolean(memoryRecallFn));
  maxToolsExposed = frozenTools.length;

  // High-headroom, env-overridable max_tokens ceilings prevent thinking/reasoning models from truncating JSON
  // while costing $0 extra when the model finishes early.
  const standardMaxTokens = readPositiveIntEnv('LLM_MAX_TOKENS', 8192);
  const deepMaxTokens = readPositiveIntEnv('LLM_DEEP_MAX_TOKENS', 12288);
  const conceptualMaxTokens = readPositiveIntEnv('LLM_CONCEPTUAL_MAX_TOKENS', 4096);
  const patchMaxTokens = readPositiveIntEnv('LLM_PATCH_MAX_TOKENS', 4096);

  const turnMaxTokens =
    routeDecision.lane === 'conversational'
      ? 1024
      : routeDecision.lane === 'conceptual' || routeDecision.lane === 'fast_lookup'
      ? conceptualMaxTokens
      : deep || routeDecision.lane === 'skill_compound' || routeDecision.lane === 'ambiguous_llm_route'
      ? deepMaxTokens
      : standardMaxTokens;

  const makeStreamDeltaHandler = (step?: number) => {
    if (!onTrace) return undefined;
    let lastSig = '';
    let lastAnsLen = 0;
    return (accumulated: string) => {
      const preview = extractStreamingAnswerFields(accumulated);
      if (!preview) return;
      const cardSig = `${preview.headline ?? ''}|${preview.verdict?.label ?? ''}|${preview.highlights?.nextMove ?? ''}`;
      const ansLen = preview.answer?.length ?? 0;
      if (cardSig !== lastSig || ansLen - lastAnsLen >= 24) {
        lastSig = cardSig;
        lastAnsLen = ansLen;
        onTrace({ type: 'partial', message: '', step, data: preview });
      }
    };
  };

  // Model tier selector: escalate to strongLlm on deep mode, compound queries, or verifier retry
  const pickLlmForTurn = (isRetry: boolean): LlmClient => {
    if (!strongLlm) return llm;
    if (deep || isRetry || routeDecision.lane === 'skill_compound' || routeDecision.lane === 'ambiguous_llm_route') {
      return strongLlm;
    }
    return llm;
  };

  try {
    let finalComposed: ComposedAnswer | null = null;
    let lastVerifierErrors: string[] = [];

    for (let turn = 1; turn <= maxTurns; turn++) {
      if (signal?.aborted) {
        throw new Error('Client disconnected or request aborted');
      }

      const budget = server.getBudget();
      const shouldForceSynthesisNow =
        budget.stepsLeft <= 1 || budget.tokensLeft <= 500 || consecutiveDupTurns >= 2;

      const isPatchTurn = pendingPatchDraft !== null;
      const turnToolChoice: 'auto' | 'none' | undefined =
        shouldForceSynthesisNow || (isPatchTurn && !allowToolRecoveryOnPatch) ? 'none' : undefined;
      const turnTemperature =
        routeDecision.lane === 'conversational'
          ? 0.6
          : isPatchTurn && !allowToolRecoveryOnPatch
          ? 0.15
          : shouldForceSynthesisNow || routeDecision.lane === 'conceptual'
          ? 0.5
          : turn === 1 && !allowToolRecoveryOnPatch
          ? 0.35
          : 0.45;

      if (shouldForceSynthesisNow) {
        forcedSynthesisUsed = true;
        emitTrace('trace', 'Loop/budget threshold reached; forcing grounded synthesis…', turn);
        messages.push({
          role: 'user',
          content:
            'Tool budget or repeat limit reached. Do NOT request more tools. Synthesize your final grounded JSON response now using ONLY the tool outputs already observed above.',
        });
      } else if (routeDecision.lane === 'conversational') {
        emitTrace('trace', 'Replying directly without starting astrology engine…', turn);
      } else if (turn === 1) {
        emitTrace('trace', 'Analyzing grounded chart signals & picking targeted tools…', turn);
      } else if (!isPatchTurn) {
        emitTrace('trace', 'Synthesizing convergent chart insights into plain English…', turn);
      }

      const compactedMessages = compactMessagesIfNeeded(messages);
      turnsExecuted++;
      const activeLlm = pickLlmForTurn(verifierRetries > 0);
      const onTextDelta = !isPatchTurn ? makeStreamDeltaHandler(turn) : undefined;
      const result = await activeLlm.runAgentTurn({
        systemPrompt,
        staticSystemPrompt,
        profileSystemContext,
        dynamicSystemContext,
        messages: compactedMessages,
        tools: frozenTools,
        ...(turnToolChoice ? { toolChoice: turnToolChoice } : {}),
        ...(onTextDelta ? { onTextDelta } : {}),
        signal,
        maxTokens: isPatchTurn && !allowToolRecoveryOnPatch ? patchMaxTokens : turnMaxTokens,
        temperature: turnTemperature,
      });
      accumulateUsage(result.usage);

      if (
        result.toolCalls &&
        result.toolCalls.length > 0 &&
        !shouldForceSynthesisNow &&
        (!isPatchTurn || allowToolRecoveryOnPatch)
      ) {
        if (allowToolRecoveryOnPatch) {
          // LLM chose to verify missing evidence via tool — clear patch draft so next turn synthesizes freshly
          pendingPatchDraft = null;
          allowToolRecoveryOnPatch = false;
        }
        messages.push({
          role: 'assistant',
          content: result.text ?? '',
          toolCalls: result.toolCalls,
        });

        let freshCallsInTurn = 0;

        const prepared = result.toolCalls.map((tc) => {
          totalToolCalls++;
          if (tc.args && typeof tc.args.__parseError === 'string') {
            return { tc, status: 'parse_error' as const };
          }
          const unwrapped = unwrapGatewayToolCall(tc);
          const sig = toolSignature(unwrapped.name, unwrapped.args);
          const prev = seenToolCalls.get(sig);
          if (prev) {
            dedupedCalls++;
            return { tc, status: 'duplicate' as const, prevTurn: prev.turn };
          }
          seenToolCalls.set(sig, { turn });
          freshCallsInTurn++;
          if (unwrapped.name === 'load_skill' && unwrapped.args?.skillId) {
            const loaded = getAgentSkill(String(unwrapped.args.skillId));
            if (loaded) activeSkillIds.add(loaded.id);
          }
          return { tc, status: 'execute' as const };
        });

        consecutiveDupTurns = freshCallsInTurn === 0 ? consecutiveDupTurns + 1 : 0;

        for (const p of prepared) {
          if (p.status === 'execute') {
            emitTrace('tool_call', describeToolForUser(p.tc), turn, { name: p.tc.name, args: p.tc.args });
          } else if (p.status === 'duplicate') {
            emitTrace('trace', `Skipped duplicate call ${p.tc.name} (already run on turn ${p.prevTurn})`, turn);
          }
        }

        const resolvedContents = await Promise.all(
          prepared.map(async (p) => {
            if (p.status === 'parse_error') {
              return `Malformed JSON arguments for ${p.tc.name}: ${p.tc.args.__parseError}. Provide valid JSON arguments and try again.`;
            }
            if (p.status === 'duplicate') {
              return `[Loop Guard] You already called ${p.tc.name} with identical arguments on turn ${p.prevTurn}. Reuse that earlier output instead of repeating the call, or output your final JSON answer.`;
            }
            try {
              if (missingAscendant && p.tc.name !== 'search_knowledge') {
                return 'No reliable birth time. Use only the supplied sign positions.';
              }
              const toolOut = await executeToolCall(server, p.tc, referenceDateIso, requestedRange, memoryRecallFn);
              let compactText =
                toolOut.items.map((i) => `[${i.id}] ${i.text}`).join('\n') || '(no matching records)';
              if (toolOut.more) {
                compactText += `\n[pagination: ${toolOut.more.remaining} more items not shown; narrow target if needed or synthesize from items above]`;
              }
              if (toolOut.budget.stepsLeft <= 3 || toolOut.budget.tokensLeft <= 1500) {
                compactText += `\n[budget: ${toolOut.budget.stepsLeft} tool steps left, ${toolOut.budget.tokensLeft} tokens left]`;
              }
              return compactText;
            } catch (toolErr: any) {
              return `Tool error in ${p.tc.name}: ${toolErr?.message ?? 'unknown error'}. Try another tool or continue with available evidence.`;
            }
          }),
        );

        for (let i = 0; i < prepared.length; i++) {
          const tc = prepared[i]!.tc;
          messages.push({
            role: 'tool',
            toolCallId: tc.id,
            toolName: tc.name,
            content: resolvedContents[i]!,
          });
        }
        continue;
      }

      // Final answer turn (no tool calls)
      const rawText = (result.text ?? '').trim();
      const verdict = validateAndAccept(rawText);
      if (verdict.ok) {
        pendingPatchDraft = null;
        allowToolRecoveryOnPatch = false;
        finalComposed = verdict.answer;
        if (routeDecision.lane !== 'conceptual' && verdict.answer.responseType === 'conceptual') {
          routerMiss = true;
        }
        emitTrace('answer', `Verified ${verdict.answer.responseType} answer`);
        break;
      }

      lastVerifierErrors = verdict.errors;
      verifierRetries++;
      const canRecoverWithTools =
        verifierRetries === 1 &&
        !shouldForceSynthesisNow &&
        isMissingEvidenceOnlyErrors(lastVerifierErrors);
      emitTrace(
        'trace',
        canRecoverWithTools
          ? `Verifier flagged ${lastVerifierErrors.length} unverified reference(s); allowing targeted tool lookup or JSON patch`
          : `Relational verifier flagged ${lastVerifierErrors.length} issue(s); requesting targeted JSON patch`,
      );
      // Never push empty assistant content — Anthropic API rejects empty message blocks with HTTP 400
      messages.push({
        role: 'assistant',
        content: rawText || '(no JSON text output was produced)',
      });
      if (verdict.draft && verifierRetries <= 2) {
        pendingPatchDraft = verdict.draft;
        allowToolRecoveryOnPatch = canRecoverWithTools;
        messages.push({
          role: 'user',
          content: canRecoverWithTools
            ? `Verification flagged unobserved references: ${lastVerifierErrors.join(' | ')}. You may call 1–2 targeted tools right now to inspect and ground those planets/dates/windows, OR output ONLY a minimal JSON patch object modifying the flagged keys using strictly observed evidence.`
            : `Verification failed: ${lastVerifierErrors.join(' | ')}. Output ONLY a minimal JSON patch object containing ONLY the modified keys (e.g. {"answer":"...","because":[...],"uncertainty":"..."}) to fix these exact issues using strictly observed evidence.`,
        });
      } else {
        pendingPatchDraft = null;
        allowToolRecoveryOnPatch = false;
        const emptyHint = !rawText
          ? ' Your previous turn produced no JSON text (keep internal reasoning brief so output is not cut off).'
          : '';
        messages.push({
          role: 'user',
          content: `Verification failed: ${lastVerifierErrors.join(' | ')}.${emptyHint} Please correct and output ONLY valid, complete JSON using strictly accurate placements, planets, signs, dates, and IDs observed in the tool outputs above.`,
        });
      }
    }

    // Zero-cliff recovery
    if (!finalComposed && !forcedSynthesisUsed && server.getObservedEvidence().ids.size > 0 && !signal?.aborted) {
      forcedSynthesisUsed = true;
      emitTrace('trace', 'Final turn reached with gathered evidence; running tool-free synthesis…', maxTurns + 1);
      messages.push({
        role: 'user',
        content:
          'Maximum tool turns reached. Do NOT call any tools. Output ONLY your final grounded JSON answer using strictly the evidence IDs, planets, signs, and dates already observed above.',
      });
      turnsExecuted++;
      const synthOnDelta = makeStreamDeltaHandler(maxTurns + 1);
      const synthResult = await (strongLlm ?? llm).runAgentTurn({
        systemPrompt,
        staticSystemPrompt,
        profileSystemContext,
        dynamicSystemContext,
        messages: compactMessagesIfNeeded(messages),
        tools: frozenTools,
        toolChoice: 'none',
        ...(synthOnDelta ? { onTextDelta: synthOnDelta } : {}),
        signal,
        maxTokens: turnMaxTokens,
        temperature: 0.55,
      });
      accumulateUsage(synthResult.usage);
      const verdict = validateAndAccept((synthResult.text ?? '').trim());
      if (verdict.ok) {
        finalComposed = verdict.answer;
        if (routeDecision.lane !== 'conceptual' && verdict.answer.responseType === 'conceptual') {
          routerMiss = true;
        }
        emitTrace('answer', `Verified ${verdict.answer.responseType} answer (final synthesis)`);
      } else {
        lastVerifierErrors = verdict.errors;
      }
    }

    // Stage 4: Risk-Gated Adversarial Critic Pass (skips routine High-confidence single-domain runs)
    const HIGH_STAKES_CRITIC_SKILLS = new Set<string>([
      'longevity_vulnerability',
      'health_vitality',
      'remedies_guidance',
      'birthtime_sensitivity',
    ]);
    const convReports = server.getConvergenceReports();
    const shouldRunCritic =
      enableCritic &&
      finalComposed !== null &&
      finalComposed.responseType === 'chart_reading' &&
      !signal?.aborted &&
      (Boolean(deep) ||
        routeDecision.lane === 'skill_compound' ||
        verifierRetries > 0 ||
        (Boolean(shastraReport?.hasCriticalException) && routeDecision.intent !== 'natal_portrait') ||
        HIGH_STAKES_CRITIC_SKILLS.has(routeDecision.primarySkill.id) ||
        convReports.some((r) => r.mustDisclose.some((m) => m.severity === 'critical')));

    if (shouldRunCritic && finalComposed) {
      criticTriggered = true;
      emitTrace('trace', 'Running Adversarial Jyotish Critic audit for omissions & cancellations…');
      const criticRes = await runAdversarialCritic({
        question,
        draft: finalComposed,
        convergenceReports: convReports,
        observedCorpusSummary: server.getObservedEvidence().corpus,
        kbExceptionSummary: shastraReport?.criticExceptionSummary || undefined,
        criticLlm: strongLlm ?? llm,
        signal,
      });
      accumulateUsage(criticRes.usage);
      if (!criticRes.approved && criticRes.revisedAnswer) {
        const criticOpts = {
          engineSession,
          userQuestion: question,
          convergenceReports: convReports,
          originalLane: routeDecision.lane,
          primarySkillId: routeDecision.primarySkill.id,
          requestedRange,
        };
        let recheck = verifyComposedAnswer(
          criticRes.revisedAnswer,
          server.getObservedEvidence(),
          server.getScannedWindows(),
          ws,
          criticOpts,
        );
        let acceptedRev = recheck.valid ? (recheck.repairedAnswer ?? criticRes.revisedAnswer) : undefined;
        if (!recheck.valid) {
          const autoCritic = autoRepairComposedAnswer(
            criticRes.revisedAnswer,
            server.getObservedEvidence(),
            server.getScannedWindows(),
            ws,
            criticOpts,
          );
          if (autoCritic.changed) {
            recheck = verifyComposedAnswer(
              autoCritic.repaired,
              server.getObservedEvidence(),
              server.getScannedWindows(),
              ws,
              criticOpts,
            );
            if (recheck.valid) acceptedRev = recheck.repairedAnswer ?? autoCritic.repaired;
          }
        }
        if (recheck.valid && acceptedRev) {
          finalComposed = acceptedRev;
          criticRevised = true;
          emitTrace('trace', `Adversarial Critic caught ${criticRes.flaws.length} flaw(s) and verified revised answer`);
        }
      }
    }

    if (finalComposed) {
      const mode: AskResult['mode'] =
        finalComposed.responseType === 'conversational'
          ? 'conversational'
          : finalComposed.responseType === 'conceptual'
          ? 'conceptual'
          : 'level3_verified';

      const { synthesis_plan: _sp, ...publicComposed } = finalComposed;
      return {
        mode,
        response: present(publicComposed),
        trace,
        observedEvidenceIds: Array.from(server.getObservedEvidence().ids),
        activeSkills: Array.from(activeSkillIds),
        metrics: buildMetrics(),
      };
    }

    emitTrace('fallback', 'Verification failed; falling back to Level 2 deterministic reading');
    return {
      mode: 'level2_fallback',
      trace,
      observedEvidenceIds: Array.from(server.getObservedEvidence().ids),
      activeSkills: Array.from(activeSkillIds),
      verifierErrors: lastVerifierErrors,
      metrics: buildMetrics(),
      response: present(buildLevel2Fallback(
        isNoChartLane ? undefined : ws,
        findings,
        'I used the chart rules because I couldn’t verify the AI explanation.',
        routeDecision.topicId,
        routeDecision.primarySkill.primaryHouses,
        fallbackContext(),
      )),
    };
  } catch (err: any) {
    const errMsg = err?.message ? String(err.message) : 'LLM error';
    emitTrace('fallback', `LLM unavailable (${errMsg}); falling back to Level 2 reading`);
    return {
      mode: 'level2_fallback',
      trace,
      observedEvidenceIds: Array.from(server.getObservedEvidence().ids),
      activeSkills: Array.from(activeSkillIds),
      verifierErrors: [errMsg],
      metrics: buildMetrics(),
      response: present(buildLevel2Fallback(
        isNoChartLane ? undefined : ws,
        findings,
        'I used the chart rules while the AI service was unavailable.',
        routeDecision.topicId,
        routeDecision.primarySkill.primaryHouses,
        fallbackContext(),
      )),
    };
  }
}
