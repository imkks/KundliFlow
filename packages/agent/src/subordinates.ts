import { PLANET_IDS, SIGN_LORDS, type ChartWorkspace, type PlanetId } from '@astro/facts';
import type { KbItem, KbSearchFilters, KnowledgeBase } from '@astro/kb';
import type { Finding } from '@astro/rules';
import {
  getFunctionalRolesForLagna,
  type DomainConvergenceReport,
  type EngineSession,
} from '@astro/tools';
import type { Layer0RouteDecision } from './layer0-router.js';
import { extractJsonObject } from './llm.js';
import type { AgentTokenUsage, LlmClient } from './types.js';

export interface ChartSignatureQuery {
  code: string;
  query: string;
  filters?: KbSearchFilters;
  priority: number;
  isCriticalException?: boolean;
}

export interface ShastraLibrarianReport {
  rules: KbItem[];
  exemplar: KbItem | null;
  matchedSignatures: string[];
  ruleIds: string[];
  hasCriticalException: boolean;
  formattedBlock: string;
  criticExceptionSummary: string;
}

export interface SpecialistBrief {
  domain: string;
  skillId: string;
  verdict: string;
  engine: string;
  brake: string;
  appliedBookRule?: string;
  keyEvidenceIds: string[];
}

export interface SpecialistDelegationResult {
  briefs: SpecialistBrief[];
  formattedBlock: string;
  usage: AgentTokenUsage;
}

function capWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/);
  return words.length > maxWords ? `${words.slice(0, maxWords).join(' ')}…` : text.trim();
}

function wholeSignDistance(fromSignIndex: number, toSignIndex: number): number {
  return ((toSignIndex - fromSignIndex) % 12 + 12) % 12 + 1;
}

/**
 * Subordinate A (Compute Engine -> Chart Signature Extractor):
 * Deterministically inspects computed placements, active Dashas, Yogas/Doshas,
 * debilitations, and Varshaphala flags ($0, <5ms) so the Shastra Librarian can
 * retrieve exact cancellations (Bhanga) and Lagna/Dasha exceptions even when
 * the user's question never mentions technical Sanskrit terms.
 */
export function extractActiveChartSignatures(opts: {
  ws?: ChartWorkspace | null;
  engineSession?: EngineSession;
  findings: Finding[];
  convergenceReports: DomainConvergenceReport[];
  routeDecision: Layer0RouteDecision;
  referenceDateIso: string;
}): ChartSignatureQuery[] {
  const { ws, engineSession, findings, convergenceReports, routeDecision, referenceDateIso } = opts;
  const sigs: ChartSignatureQuery[] = [];
  const seenCodes = new Set<string>();

  const pushSig = (sig: ChartSignatureQuery) => {
    if (seenCodes.has(sig.code)) return;
    seenCodes.add(sig.code);
    sigs.push(sig);
  };

  const lagnaSign = String(
    ws?.getFact?.('lagna.sign')?.args?.sign ?? engineSession?.natal.lagna?.sign ?? '',
  ).toLowerCase();
  const lagnaIdx = Number(
    ws?.getFact?.('lagna.sign')?.args?.signIndex ?? engineSession?.natal.lagna?.signIndex ?? 0,
  );

  // 1. Detected Yogas & Doshas -> fetch exact Bhanga / cancellation & grading rules
  const yogaTextCorpus: string[] = [];
  if (engineSession) {
    for (const y of engineSession.getYogas()) {
      if (y.presence || y.strength === 'cancelled') {
        yogaTextCorpus.push(`${y.id} ${y.name} ${y.category ?? ''} ${y.cancellationNote ?? ''}`.toLowerCase());
      }
    }
  }
  for (const f of findings) {
    yogaTextCorpus.push(`${f.id} ${f.ruleId} ${f.theme ?? ''}`.toLowerCase());
  }
  const combinedYogaText = yogaTextCorpus.join(' | ');

  const YOGA_CHECKS: Array<{ re: RegExp; code: string; query: string; critical?: boolean }> = [
    { re: /\bkemadruma\b/, code: 'yoga:kemadruma', query: 'kemadruma cancellation bhanga moon kendra', critical: true },
    { re: /\b(kuja|manglik|mangal\s+dosha)\b/, code: 'dosha:kuja', query: 'kuja manglik dosha cancellation exception', critical: true },
    { re: /\bshakata\b/, code: 'yoga:shakata', query: 'shakata yoga cancellation jupiter moon', critical: true },
    { re: /\bvipare?eta\b/, code: 'yoga:vipareeta', query: 'vipareeta raja yoga dusthana cancellation', critical: true },
    { re: /\bneecha\s*bhanga\b/, code: 'yoga:neecha_bhanga', query: 'neecha bhanga raja yoga debilitation cancellation', critical: true },
    { re: /\bdaridra\b/, code: 'yoga:daridra', query: 'daridra yoga poverty exception', critical: true },
    { re: /\bgaja\s*kesari\b/, code: 'yoga:gaja_kesari', query: 'gaja kesari yoga grading exception' },
    { re: /\bparivartana\b/, code: 'yoga:parivartana', query: 'parivartana yoga exchange' },
    { re: /\bkaal\s*sarp|kala\s*sarpa\b/, code: 'dosha:kaal_sarp', query: 'rahu ketu axis cancellation' },
  ];
  for (const yc of YOGA_CHECKS) {
    if (yc.re.test(combinedYogaText)) {
      pushSig({
        code: yc.code,
        query: yc.query,
        filters: { excludeType: 'exemplar_plan' },
        priority: yc.critical ? 10 : 7,
        isCriticalException: yc.critical,
      });
    }
  }

  // 2. Active Vimshottari MD & AD quirks (K.N. Rao / Laghu & Madhya Parashari)
  if (engineSession) {
    try {
      const vim = engineSession.getVimshottari();
      const md = vim.periods.find((p) => referenceDateIso >= p.startDateIso.slice(0, 10) && referenceDateIso < p.endDateIso.slice(0, 10));
      const ad = md?.subPeriods?.find((a) => referenceDateIso >= a.startDateIso.slice(0, 10) && referenceDateIso < a.endDateIso.slice(0, 10));
      if (md && ad) {
        const mdLord = md.lord.toLowerCase() as PlanetId;
        const adLord = ad.lord.toLowerCase() as PlanetId;

        if (mdLord === adLord) {
          pushSig({
            code: `dasha:own_ad_${mdLord}`,
            query: 'own antardasha laghu parashari dasha quirk',
            filters: { excludeType: 'exemplar_plan' },
            priority: 9,
            isCriticalException: true,
          });
        }

        const pair = [mdLord, adLord].sort().join('_');
        if (pair === 'saturn_venus' || pair === 'rahu_venus') {
          pushSig({
            code: `dasha:${pair}_quirk`,
            query: `${mdLord} ${adLord} dasha quirk vimshottari`,
            filters: { excludeType: 'exemplar_plan' },
            priority: 10,
            isCriticalException: true,
          });
        }

        const mdG = engineSession.natal.grahas[mdLord];
        const adG = engineSession.natal.grahas[adLord];
        if (mdG && adG) {
          const dist = wholeSignDistance(mdG.signIndex, adG.signIndex);
          if (dist === 6 || dist === 8) {
            pushSig({
              code: 'dasha:md_ad_6_8',
              query: '6/8 dasha md ad relationship stress psychology',
              filters: { excludeType: 'exemplar_plan' },
              priority: 9,
              isCriticalException: true,
            });
          } else if (dist === 2 || dist === 12) {
            pushSig({
              code: 'dasha:md_ad_2_12',
              query: '2/12 dasha md ad antardasha',
              filters: { excludeType: 'exemplar_plan' },
              priority: 7,
            });
          }
        }

        // Check Yogakaraka AD inside Malefic MD
        const roles = getFunctionalRolesForLagna(lagnaIdx);
        const mdRoleInfo = roles.find((r) => r.planet === mdLord);
        const adRoleInfo = roles.find((r) => r.planet === adLord);
        if (adRoleInfo?.role === 'yogakaraka' && (mdRoleInfo?.role === 'functional_malefic' || mdRoleInfo?.isMaraka)) {
          pushSig({
            code: 'dasha:yogakaraka_ad_in_malefic_md',
            query: 'yogakaraka antardasha malefic mahadasha exception',
            filters: { excludeType: 'exemplar_plan' },
            priority: 10,
            isCriticalException: true,
          });
        }
      }
    } catch {
      // non-fatal if dashas unavailable
    }

    // 3. Debilitated planets -> Neecha-Bhanga + K.N. Rao Debilitated 3/6/8 Raja Yoga
    for (const p of PLANET_IDS) {
      const g = engineSession.natal.grahas[p];
      if (!g) continue;
      if (String(ws?.getFact(`dignity.${p}`)?.value ?? g.dignity ?? '').toLowerCase() === 'debilitated') {
        const h = g.houses.houseFromLagna;
        if (h === 3 || h === 6 || h === 8) {
          pushSig({
            code: `debil:${p}_dusthana_h${h}`,
            query: 'debilitated 3rd 6th 8th raja yoga cancellation neecha bhanga',
            filters: { excludeType: 'exemplar_plan' },
            priority: 9,
            isCriticalException: true,
          });
        } else {
          pushSig({
            code: `debil:${p}_h${h}`,
            query: `neecha bhanga debilitation cancellation ${p}`,
            filters: { excludeType: 'exemplar_plan' },
            priority: 8,
            isCriticalException: true,
          });
        }
      }
    }

    // 4. Domain-specific Dusthana house-lord placements (10th lord for career, 7th lord for marriage)
    const activeSkillIds = new Set([
      routeDecision.primarySkill.id,
      ...routeDecision.secondarySkills.map((s) => s.id),
    ]);
    if (activeSkillIds.has('career_vocation')) {
      const tenthSignIdx = (lagnaIdx + 9) % 12;
      const tenthLord = SIGN_LORDS[tenthSignIdx]!;
      const tenthLordHouse = engineSession.natal.grahas[tenthLord]?.houses.houseFromLagna;
      if (tenthLordHouse === 6 || tenthLordHouse === 8 || tenthLordHouse === 12) {
        pushSig({
          code: `bhava:10th_lord_in_${tenthLordHouse}`,
          query: `10th lord dusthana ${tenthLordHouse}th house career`,
          filters: { house: 10, excludeType: 'exemplar_plan' },
          priority: 8,
        });
      }
    }
    if (activeSkillIds.has('marriage_relationships')) {
      const seventhSignIdx = (lagnaIdx + 6) % 12;
      const seventhLord = SIGN_LORDS[seventhSignIdx]!;
      const seventhLordHouse = engineSession.natal.grahas[seventhLord]?.houses.houseFromLagna;
      if (seventhLordHouse === 6 || seventhLordHouse === 8 || seventhLordHouse === 12) {
        pushSig({
          code: `bhava:7th_lord_in_${seventhLordHouse}`,
          query: `7th lord dusthana ${seventhLordHouse}th house marriage`,
          filters: { house: 7, excludeType: 'exemplar_plan' },
          priority: 8,
        });
      }
    }
  }

  // 5. Lagna-specific Madhya Parashari / K.N. Rao caveats
  if (lagnaSign) {
    pushSig({
      code: `lagna:${lagnaSign}`,
      query: `${lagnaSign} lagna ${routeDecision.primarySkill.title} exception`,
      filters: { sign: lagnaSign, excludeType: 'exemplar_plan' },
      priority: 7,
    });
  }

  // 6. Varshaphala / Tajaka convergence flags (Dwi-Janma, Tri-Pataki, Ithasala, Muntha)
  const convBlob = convergenceReports
    .map((r) => [r.annualConfirmation?.summary ?? '', ...r.mustDisclose.map((m) => `${m.code} ${m.summary}`)].join(' '))
    .join(' ')
    .toLowerCase();
  if (/\bdwi[- ]?janma\b/.test(convBlob)) {
    pushSig({
      code: 'tajaka:dwi_janma',
      query: 'dwi janma year annual lagna buffer',
      filters: { school: 'tajaka', excludeType: 'exemplar_plan' },
      priority: 10,
      isCriticalException: true,
    });
  }
  if (/\btri[- ]?pataki\b/.test(convBlob)) {
    pushSig({
      code: 'tajaka:tri_pataki',
      query: 'tri pataki chakra vedha annual',
      filters: { school: 'tajaka', excludeType: 'exemplar_plan' },
      priority: 8,
    });
  }
  if (/\bithasala|manahoo|radda\b/.test(convBlob)) {
    pushSig({
      code: 'tajaka:ithasala',
      query: 'ithasala cancellation manahoo radda tajaka',
      filters: { school: 'tajaka', excludeType: 'exemplar_plan' },
      priority: 8,
      isCriticalException: true,
    });
  }

  return sigs.sort((a, b) => b.priority - a.priority);
}

/**
 * Subordinate B (Shastra / Book Librarian):
 * Combines Decomposer `kbQueries[]` (question-driven) with Subordinate A's
 * Active Chart Signatures (chart-driven cancellations & caveats), plus a worked
 * master case blueprint (`exemplar_plan`) on deep/timing/compound queries.
 */
export function runShastraLibrarian(opts: {
  kb: KnowledgeBase;
  question: string;
  routeDecision: Layer0RouteDecision;
  chartSignatures: ChartSignatureQuery[];
  deep?: boolean;
}): ShastraLibrarianReport {
  const { kb, question, routeDecision, chartSignatures, deep } = opts;

  const pickedRules: KbItem[] = [];
  const seenIds = new Set<string>();
  const matchedSignatures: string[] = [];
  const criticalRules: KbItem[] = [];

  const addRule = (item: KbItem, sigCode?: string, isCritical?: boolean) => {
    if (seenIds.has(item.id)) return;
    seenIds.add(item.id);
    pickedRules.push(item);
    if (sigCode && !matchedSignatures.includes(sigCode)) matchedSignatures.push(sigCode);
    if (isCritical) {
      criticalRules.push(item);
    }
  };

  // Conceptual lane: purely question + Decomposer kbQueries driven (up to 3 items)
  if (routeDecision.lane === 'conceptual') {
    const queryList = [
      ...(routeDecision.kbQueries ?? []),
      routeDecision.rewrittenQuery ?? question,
    ].filter(Boolean);

    for (const q of queryList) {
      if (pickedRules.length >= 3) break;
      const hits = kb.searchKnowledge(q, { excludeType: 'exemplar_plan' }, 3);
      for (const h of hits) {
        if (pickedRules.length >= 3) break;
        addRule(h);
      }
    }

    const lines = pickedRules.map(
      (item) => `[${item.id}] ${capWords(item.text, 125)}${item.source ? ` [Source: ${item.source}]` : ''}`,
    );
    return {
      rules: pickedRules,
      exemplar: null,
      matchedSignatures: [],
      ruleIds: pickedRules.map((r) => r.id),
      hasCriticalException: false,
      formattedBlock: lines.length ? `## Classical Treatise Reference (Knowledge Layer)\n${lines.join('\n')}` : '',
      criticExceptionSummary: '',
    };
  }

  // Chart lane:
  // 1) Up to 2 Chart-Signature-triggered rules (Bhanga cancellations, active MD-AD quirks, Lagna caveats)
  let chartTriggeredCount = 0;
  for (const sig of chartSignatures) {
    if (chartTriggeredCount >= 2) break;
    const hits = kb.searchKnowledge(sig.query, sig.filters ?? { excludeType: 'exemplar_plan' }, 1);
    if (hits.length > 0 && !seenIds.has(hits[0]!.id)) {
      addRule(hits[0]!, sig.code, sig.isCriticalException);
      chartTriggeredCount++;
    }
  }

  // 2) Up to 1-2 Decomposer / Question-driven rules (total capped at 3 rules to keep prompt laser-focused)
  const questionQueries = [
    ...(routeDecision.kbQueries ?? []),
    [routeDecision.rewrittenQuery ?? question, routeDecision.primarySkill.title].filter(Boolean).join(' '),
  ].filter(Boolean);

  for (const q of questionQueries) {
    if (pickedRules.length >= 3) break;
    const hits = kb.searchKnowledge(q, { excludeType: 'exemplar_plan' }, 2);
    for (const h of hits) {
      if (pickedRules.length >= 3) break;
      addRule(h);
    }
  }

  // 3) Worked master case reasoning pattern (`exemplar_plan`) for deep / compound / timing / decision
  const wantExemplar =
    Boolean(deep) ||
    routeDecision.lane === 'skill_compound' ||
    routeDecision.intent === 'timing_prediction' ||
    routeDecision.intent === 'decision';

  let exemplar: KbItem | null = null;
  if (wantExemplar) {
    const exQuery = [
      routeDecision.kbQueries?.[0] ?? '',
      routeDecision.rewrittenQuery ?? question,
      routeDecision.primarySkill.title,
    ]
      .filter(Boolean)
      .join(' ');
    const exHits = kb.searchKnowledge(exQuery, { type: 'exemplar_plan' }, 1);
    if (exHits.length > 0) exemplar = exHits[0]!;
  }

  const sections: string[] = [];
  if (pickedRules.length > 0) {
    const ruleLines = pickedRules.map((item, idx) => {
      const sigTag = idx < chartTriggeredCount && matchedSignatures[idx] ? ` (Chart-Triggered: ${matchedSignatures[idx]})` : '';
      return `[${item.id}]${sigTag} ${capWords(item.text, 105)}${item.source ? ` [Source: ${item.source}]` : ''}`;
    });
    sections.push(
      `## Classical Treatise Rules & Cancellations (Knowledge Layer — Apply to Chart Evidence Above)\n${ruleLines.join('\n')}`,
    );
  }
  if (exemplar) {
    sections.push(
      `## Master Case Reasoning Pattern (Method Blueprint Only — Do NOT Reuse Example Planets/Dates)\n${capWords(exemplar.text, 130)}${
        exemplar.source ? ` [Source: ${exemplar.source}]` : ''
      }`,
    );
  }

  const criticSourceRules = criticalRules.length > 0 ? criticalRules : pickedRules.slice(0, 2);
  const criticExceptionSummary = criticSourceRules
    .slice(0, 3)
    .map((r) => `[${r.id}] ${capWords(r.text, 55)}${r.source ? ` (${r.source})` : ''}`)
    .join('\n');

  return {
    rules: pickedRules,
    exemplar,
    matchedSignatures,
    ruleIds: pickedRules.map((r) => r.id),
    hasCriticalException: criticalRules.length > 0 && chartTriggeredCount > 0,
    formattedBlock: sections.join('\n\n'),
    criticExceptionSummary,
  };
}

const SPECIALIST_SYSTEM_PROMPT = `You are a focused Jyotish Domain Specialist reporting to the Lead Master Astrologer.
Analyze ONLY your assigned domain using the deterministic chart excerpt and book rules provided.
NEVER invent planets, signs, houses, or dates outside the excerpt.
Respond ONLY with compact JSON:
{"verdict":"2-4 word domain verdict","engine":"<=12 words primary strength/driver","brake":"<=12 words key friction/cancellation","appliedBookRule":"exact book rule or cancellation applied (or none)","keyEvidenceIds":["exact_id_1","exact_id_2"]}`;

/**
 * Subordinate C (Parallel Domain Specialist Analysts):
 * Invoked ONLY on `skill_compound` or multi-domain `deep` queries.
 * Runs 2-3 lightweight Flash analysts in parallel, each strictly capped to <=320 output tokens,
 * returning structured dossiers for the Lead Master Astrologer to arbitrate.
 */
export async function runParallelSpecialistAnalysts(opts: {
  question: string;
  routeDecision: Layer0RouteDecision;
  convergenceReports: DomainConvergenceReport[];
  orientationSnippet: string;
  kb: KnowledgeBase;
  specialistLlm: LlmClient;
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<SpecialistDelegationResult> {
  const {
    question,
    routeDecision,
    convergenceReports,
    orientationSnippet,
    kb,
    specialistLlm,
    signal,
    timeoutMs = 8000,
  } = opts;

  const totalUsage: AgentTokenUsage = {
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
  };

  // Build up to 3 distinct domain assignments
  const skills = [routeDecision.primarySkill, ...routeDecision.secondarySkills].slice(0, 3);
  if (skills.length < 2) {
    return { briefs: [], formattedBlock: '', usage: totalUsage };
  }

  const subQuestions = routeDecision.subQuestions ?? [];
  const tasks = skills.map((skill, idx) => {
    const focusQ = subQuestions[idx] ?? `${skill.title} aspect of: ${routeDecision.rewrittenQuery ?? question}`;
    const matchedReport =
      convergenceReports.find((r) => r.skillId === skill.id) ??
      (idx === 0 ? convergenceReports[0] : undefined);
    const domainKb = kb.searchKnowledge(
      `${focusQ} ${skill.title}`,
      { excludeType: 'exemplar_plan' },
      2,
    );
    const reportSummary = matchedReport
      ? [
          `Convergence (${matchedReport.label}): Confidence=${matchedReport.confidenceGrade}`,
          matchedReport.natalPromise.summary,
          matchedReport.dashaConvergence.summary,
          matchedReport.transitGate.summary,
          ...(matchedReport.forwardTimeline?.phases.map((p) =>
            `${p.startUtc}..${p.endUtc} ${p.dashaLabel} ${p.phaseTag} (${p.conviction}). ${p.engineNote}. ${p.brakeNote}.`) ?? []),
          matchedReport.annualConfirmation?.summary ?? '',
          ...matchedReport.mustDisclose.slice(0, 2).map((m) => `MUST_DISCLOSE [${m.code}]: ${m.summary}`),
        ]
          .filter(Boolean)
          .join('\n')
      : 'Use chart orientation and domain indicators.';
    const kbSummary = domainKb
      .map((r) => `[${r.id}] ${capWords(r.text, 75)}${r.source ? ` (${r.source})` : ''}`)
      .join('\n');

    return { skill, focusQ, reportSummary, kbSummary };
  });

  const runOne = async (t: (typeof tasks)[number]): Promise<SpecialistBrief | null> => {
    const ctrl = new AbortController();
    const onParentAbort = () => ctrl.abort(signal?.reason);
    signal?.addEventListener('abort', onParentAbort, { once: true });
    const timer = timeoutMs > 0 ? setTimeout(() => ctrl.abort(new Error('Specialist timeout')), timeoutMs) : null;

    try {
      const userPrompt = [
        `Domain: ${t.skill.title} (${t.skill.id})`,
        `Sub-Question: ${t.focusQ}`,
        `Chart Snapshot:\n${orientationSnippet.slice(0, 1200)}`,
        `Computed Domain Convergence:\n${t.reportSummary}`,
        t.kbSummary ? `Relevant Classical Book Rules:\n${t.kbSummary.slice(0, 750)}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const res = await specialistLlm.runAgentTurn({
        systemPrompt: SPECIALIST_SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userPrompt }],
        tools: [],
        signal: ctrl.signal,
        maxTokens: 320,
      });

      if (res.usage) {
        totalUsage.inputTokens += res.usage.inputTokens || 0;
        totalUsage.outputTokens += res.usage.outputTokens || 0;
        totalUsage.cacheReadTokens = (totalUsage.cacheReadTokens ?? 0) + (res.usage.cacheReadTokens ?? 0);
        totalUsage.cacheCreationTokens = (totalUsage.cacheCreationTokens ?? 0) + (res.usage.cacheCreationTokens ?? 0);
      }

      if (!res.text) return null;
      const obj = extractJsonObject(res.text);
      const verdict = typeof obj.verdict === 'string' && obj.verdict.trim() ? obj.verdict.trim().slice(0, 60) : '';
      const engine = typeof obj.engine === 'string' && obj.engine.trim() ? obj.engine.trim().slice(0, 120) : '';
      const brake = typeof obj.brake === 'string' && obj.brake.trim() ? obj.brake.trim().slice(0, 120) : '';
      if (!verdict && !engine) return null;

      return {
        domain: t.skill.title,
        skillId: t.skill.id,
        verdict: verdict || 'Nuanced',
        engine: engine || 'Moderate natal support',
        brake: brake || 'Timing alignment required',
        appliedBookRule:
          typeof obj.appliedBookRule === 'string' && obj.appliedBookRule.trim() && obj.appliedBookRule.toLowerCase() !== 'none'
            ? obj.appliedBookRule.trim().slice(0, 110)
            : undefined,
        keyEvidenceIds: Array.isArray(obj.keyEvidenceIds)
          ? obj.keyEvidenceIds.map(String).filter(Boolean).slice(0, 4)
          : [],
      };
    } catch {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
      signal?.removeEventListener('abort', onParentAbort);
    }
  };

  const results = await Promise.all(tasks.map(runOne));
  const briefs = results.filter((b): b is SpecialistBrief => Boolean(b));
  if (briefs.length === 0) {
    return { briefs: [], formattedBlock: '', usage: totalUsage };
  }

  const lines = briefs.map(
    (b) =>
      `- [${b.domain}] Verdict: ${b.verdict} | Engine: ${b.engine} | Brake: ${b.brake}${
        b.appliedBookRule ? ` | Book Rule: ${b.appliedBookRule}` : ''
      }${b.keyEvidenceIds.length ? ` | IDs: ${b.keyEvidenceIds.join(', ')}` : ''}`,
  );

  return {
    briefs,
    formattedBlock: `## Subordinate Specialist Reports (Arbitrate & Synthesize as Lead Astrologer)\n${lines.join('\n')}`,
    usage: totalUsage,
  };
}
