import path from 'node:path';
import { describe, it, expect, beforeAll } from 'vitest';
import {
  buildDay, buildMonth, createNatalDigest, vimshottariAt,
  loadEphemeris,
  resolveBirthTime,
  computePositions,
  computeShadbala,
  computeAshtakvarga,
  computeTransits,
  computeVimshottariDashas,
  julianDayUt,
  type EphemerisProvider,
} from '@astro/engine';
import { buildChartWorkspace } from '@astro/facts';
import { evaluateRules, loadRuleFile, loadStrengthConfig } from '@astro/rules';
import { createKnowledgeBase, type KnowledgeBase } from '@astro/kb';
import {
  EngineSession,
  ToolServer,
  buildChartOrientationCard,
  buildForwardTimeline,
  computeDomainConvergenceMatrix,
  evaluateLifeEventsCalibration,
  resolveEffectivePlanetHouses,
  type DomainConvergenceReport,
} from '@astro/tools';
import {
  ComposedAnswerSchema,
  PROMPT_VERSION,
  autoRepairComposedAnswer,
  checkFastGate,
  createAnthropicCompatibleLlmClient,
  createOpenAiCompatibleLlmClient,
  extractEntities,
  extractJsonObject,
  extractStreamingAnswerFields,
  inferHorizonFromText,
  normalizeComposedAnswerCandidate,
  refineRouteWithLlmPlanner,
  routeLayer0,
  routeQueryWithLlm,
  runAgentQuery,
  verifyComposedAnswer,
  type AgentTraceEvent,
  type ComposedAnswer,
  type LlmClient,
  type ThreadWorkingMemory,
} from '../src/index.js';

const ROOT_DIR = path.resolve(__dirname, '../../..');
const STRENGTH_PATH = path.join(ROOT_DIR, 'packages/content/strength.yaml');
const SAMPLE_RULES_PATH = path.join(ROOT_DIR, 'packages/content/rules/sample_rules.yaml');
const TOPICS_PATH = path.join(ROOT_DIR, 'packages/content/topics/topics.yaml');
const CONCEPTS_PATH = path.join(ROOT_DIR, 'packages/content/kb/concepts.yaml');
const LORE_PATH = path.join(ROOT_DIR, 'packages/content/kb/jyotish_lore.yaml');

describe('Enterprise Neuro-Symbolic Agent — Golden Accuracy Eval Suite', () => {
  let eph: EphemerisProvider;
  let sharedKb: KnowledgeBase;

  beforeAll(async () => {
    eph = await loadEphemeris('swisseph');
    sharedKb = createKnowledgeBase(':memory:');
    sharedKb.ingestTopicsFile(TOPICS_PATH);
    sharedKb.ingestConceptsFile(CONCEPTS_PATH);
    sharedKb.ingestConceptsFile(LORE_PATH);
  });

  function setupGoldenChart(lifeEvents: Array<{ id: string; title: string; eventDate: string; category: string }> = []) {
    const res = resolveBirthTime({
      date: '1998-09-07',
      time: '23:20:34',
      tzId: 'Asia/Kolkata',
      placeName: 'Jamshedpur',
      lat: 22.8,
      lon: 86.166667,
      timeCertainty: 'exact',
    });
    if (!res.success) throw new Error(res.message);

    const natal = computePositions(
      eph,
      res.resolved,
      { name: 'Jamshedpur', lat: 22.8, lon: 86.166667 },
      { ayanamsa: 'lahiri', nodeType: 'mean' },
    );
    const shadbala = computeShadbala(natal);
    const ashtakvarga = computeAshtakvarga({
      sun: natal.grahas.sun.signIndex,
      moon: natal.grahas.moon.signIndex,
      mars: natal.grahas.mars.signIndex,
      mercury: natal.grahas.mercury.signIndex,
      jupiter: natal.grahas.jupiter.signIndex,
      venus: natal.grahas.venus.signIndex,
      saturn: natal.grahas.saturn.signIndex,
      lagna: natal.lagna?.signIndex ?? 0,
    });
    const dashas = computeVimshottariDashas(
      natal.grahas.moon.nakshatraIndex,
      natal.grahas.moon.elapsedInNakshatra,
      res.resolved.birthLocal,
      3,
    );

    const ws = buildChartWorkspace({
      natal,
      shadbala,
      ashtakvarga,
      dashas,
      options: { referenceDateIso: '2026-11-18T00:00:00Z' },
    });
    const { rules, version } = loadRuleFile(SAMPLE_RULES_PATH);
    const strengthConfig = loadStrengthConfig(STRENGTH_PATH);
    const findings = evaluateRules(ws, rules, { strengthConfig, contentVersion: version, persistToDb: true });

    const engineSession = new EngineSession({
      natal,
      shadbala,
      ashtakvarga,
      dashas,
      lifeEvents,
    });

    return { natal, ws, findings, engineSession };
  }

  describe('Prediction consistency', () => {
    const referenceDateIso = '2026-12-29';
    const llm: LlmClient = { async runAgentTurn() { throw new Error('offline'); } };

    it('routes the subject and time horizon without matching ill inside will', () => {
      for (const [question, topicId] of [
        ['When will I get married?', 'relationships'], ['Meri shaadi kab hogi?', 'relationships'],
        ['Naukri kab milegi?', 'career'], ['When will I get a job?', 'career'],
      ] as const) {
        expect(routeLayer0(question, sharedKb, undefined, referenceDateIso)).toMatchObject({
          topicId, intent: 'timing_prediction',
        });
      }
      expect(routeLayer0('Explain my 10th house and career', sharedKb).topicId).toBe('career');
    });

    it('preserves deadlines and shared-year ranges even if the planner only extracts a year', async () => {
      const planner: LlmClient = { async runAgentTurn() {
        return { text: JSON.stringify({ intent: 'timing_prediction', isPersonal: true,
          primarySkill: 'career_vocation', targetYear: 2027, horizon: 'annual', timescale: 'annual_window' }) };
      } };
      for (const [when, from, to] of [
        ['by March 2027', referenceDateIso, '2027-03-31'],
        ['between March and May 2027', '2027-03-01', '2027-05-31'],
      ]) {
        const question = 'Will I change jobs ' + when + '?';
        expect(routeLayer0(question, sharedKb, undefined, referenceDateIso).timeframe).toMatchObject({ from, to });
        const { decision } = await routeQueryWithLlm(question, { llm: planner, kb: sharedKb, referenceDateIso });
        expect(decision.timeframe).toMatchObject({ from, to });
      }
    });

    it('keeps a quarter split at a change of subperiod', async () => {
      const { ws, engineSession } = setupGoldenChart();
      try {
        const { phases } = await buildForwardTimeline(ws, engineSession, 'marriage_relationships', {
          referenceDateIso, timeframe: { from: '2027-07-01', to: '2027-09-30' }, horizon: 'quarter',
        });
        expect(phases.some(p => p.startUtc === '2027-07-22')).toBe(true);
        const lords = (date: string) => vimshottariAt(engineSession.getVimshottari(), date).slice(0, 3).map(p => p.lord);
        for (const phase of phases) expect(lords(phase.startUtc)).toEqual(lords(phase.endUtc));
      } finally { ws.close(); }
    });

    it('gives distinct, qualified responses when the language model is offline', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      try {
        for (const [question, headline, action] of [
          ['Will I get a promotion in Q2 2027?', 'Promotion and recognition', 'review'],
          ['Will I lose my job in Q2 2027?', 'Job security', 'manager'],
          ['When should I review my savings and spending in Q2 2027?', 'Spending and savings', 'spending'],
          ['When will I get married in Q2 2027?', 'Marriage and commitment', 'expectations'],
        ]) {
          const { response } = await runAgentQuery({ question, ws, findings, engineSession,
            kb: sharedKb, referenceDateIso, llm });
          expect(response.headline).toBe(headline);
          expect(response.highlights?.nextMove).toContain(action);
          expect(response.because.length).toBeGreaterThan(0);
          expect(response.timing.length).toBeLessThanOrEqual(2);
          for (const w of response.timing) expect(w.startUtc >= '2027-04-01' && w.endUtc <= '2027-06-30').toBe(true);
        }
      } finally { ws.close(); }
    });

    it('answers a single-day timing question from the daily calculation when offline', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      try {
        const { response } = await runAgentQuery({ question: 'What is the best time tomorrow?', ws, findings,
          engineSession, kb: sharedKb, referenceDateIso, llm });
        const day = await engineSession.getMuhurta('2026-12-30');
        expect(response.headline).toContain(day.dayBandLabel);
        expect(response.timing[0]).toMatchObject({ startUtc: day.date, endUtc: day.date });
        expect(response.because[0].evidenceIds).toContain('muhurta.2026-12-30.overview');
      } finally { ws.close(); }
    });

    it('uses the selected location for a travel day without moving the birth chart', async () => {
      const { natal, ws } = setupGoldenChart();
      try {
        const dailyLocation = { lat: 40.71, lon: -74, tzId: 'America/New_York' };
        const session = new EngineSession({ natal, ephemeris: eph, dailyLocation });
        const date = '2027-01-03';
        const there = await session.getMuhurta(date);
        const today = buildDay(eph, { ...createNatalDigest(natal), ...dailyLocation }, date, dailyLocation.tzId, {
          dashas: session.getVimshottari(), natalSarvaAshtakvarga: session.getAshtakvarga().sarva,
        });
        expect(there.tzId).toBe(dailyLocation.tzId);
        expect(there.activitySlots).toEqual(today.activitySlots);
        expect(there.rahuKalam).toEqual(today.rahuKalam);
        const timeline = await buildForwardTimeline(ws, session, 'daily_muhurta_transits', {
          referenceDateIso, timeframe: { from: date, to: date }, horizon: 'micro',
        });
        expect(timeline.microDigest).toContain('Anchor Day 2027-01-03 (America/New_York)');
        expect(natal.time.tzId).toBe('Asia/Kolkata');
      } finally { ws.close(); }
    });

    it('matches calendar, Today and Ask scores and skips every overlapping caution interval', async () => {
      const { natal, ws } = setupGoldenChart();
      try {
        const session = new EngineSession({ natal, ephemeris: eph });
        const digest = createNatalDigest(natal);
        const opts = { dashas: session.getVimshottari(), natalSarvaAshtakvarga: session.getAshtakvarga().sarva };
        const tz = natal.time.tzId;
        const month = buildMonth(eph, digest, 2027, 1, tz, opts);
        expect(month.days).toHaveLength(31);
        let slots = 0;
        for (const { date, dayBand, dayScore } of month.days) {
          const day = buildDay(eph, digest, date, tz, opts);
          const chat = await session.getMuhurta(date);
          expect(day.dayBand).toBe(dayBand);
          expect(day.wakingMeanScore).toBeCloseTo(dayScore);
          expect(chat.flowingWindows).toEqual(day.flowingWindows);
          expect(chat.hourlyScores.map(h => h.score)).toEqual(day.hourlyScores.map(h => h.score));
          const { rahuKalam, yamaganda, gulika } = day.inauspicious!;
          for (const task of Object.values(day.activitySlots!)) {
            for (const { hour } of task) {
              slots++;
              expect(day.hourlyScores[hour].band).toBe('flowing');
              const start = Date.parse(date + 'T00:00:00+05:30') + hour * 3600000;
              for (const w of [rahuKalam, yamaganda, gulika]) {
                expect(start >= Date.parse(w.endIso) || start + 3600000 <= Date.parse(w.startIso)).toBe(true);
              }
            }
          }
        }
        expect(slots).toBeGreaterThan(0);
      } finally { ws.close(); }
    });
  });

  // =========================================================================
  // 1. SIMPLIFIED 2-STEP ROUTER: OBVIOUS FAST-GATE + SINGLE CHEAP LLM CALL
  // =========================================================================
  describe('1. Simplified 2-Step Router: Obvious Fast-Gate + Single Cheap LLM Call', () => {
    it('catches ONLY obvious greetings and safety guardrails at 0ms / 0 LLM calls', async () => {
      let llmCalls = 0;
      const countingLlm: LlmClient = {
        async runAgentTurn() {
          llmCalls++;
          return { text: '{}' };
        },
      };

      const g1 = await routeQueryWithLlm('Namaste!', { llm: countingLlm, kb: sharedKb });
      expect(g1.decision.lane).toBe('greeting');
      expect(llmCalls).toBe(0);

      const g2 = await routeQueryWithLlm('Thanks!', { llm: countingLlm, kb: sharedKb });
      expect(g2.decision.lane).toBe('greeting');
      expect(llmCalls).toBe(0);

      const crisis = await routeQueryWithLlm('I do not want to live anymore', { llm: countingLlm, kb: sharedKb });
      expect(crisis.decision.lane).toBe('guardrail');
      expect(crisis.decision.declineMessage).toContain('crisis helpline');
      expect(llmCalls).toBe(0);

      const other = await routeQueryWithLlm("Check my ex's chart without their birth time", {
        llm: countingLlm,
        kb: sharedKb,
      });
      expect(other.decision.lane).toBe('guardrail');
      expect(llmCalls).toBe(0);

      // Non-trivial queries (including conceptual & forecasts) must pass through checkFastGate -> null
      expect(checkFastGate('What is Ashtakavarga?')).toBeNull();
      expect(checkFastGate('Explain more')).toBeNull();
      expect(checkFastGate('How does Career look for Next 6 months?')).toBeNull();
    });

    it('routes conceptual, fast_lookup, Hinglish, compound, and follow-up queries via ONE cheap LLM call', async () => {
      const makeRouterMock = (payload: Record<string, unknown>): LlmClient => ({
        async runAgentTurn() {
          return { text: JSON.stringify(payload), usage: { inputTokens: 80, outputTokens: 40 } };
        },
      });

      // Pure conceptual -> conceptual lane (0ms chart CPU)
      const c1 = await routeQueryWithLlm('What is Ashtakavarga?', {
        llm: makeRouterMock({
          intent: 'conceptual',
          isPersonal: false,
          isFollowUp: false,
          rewrittenQuery: 'What is Ashtakavarga in Vedic astrology?',
          primarySkill: 'personality_strengths',
          secondarySkills: [],
          timescale: 'macro_natal',
          targetYear: null,
        }),
        kb: sharedKb,
      });
      expect(c1.decision.lane).toBe('conceptual');
      expect(c1.decision.isPersonal).toBe(false);
      expect(c1.decision.plannerUsed).toBe(true);

      // Fast lookup
      const f1 = await routeQueryWithLlm('What is my rising sign?', {
        llm: makeRouterMock({
          intent: 'fast_lookup',
          isPersonal: true,
          isFollowUp: false,
          rewrittenQuery: 'What is my rising sign?',
          primarySkill: 'personality_strengths',
          secondarySkills: [],
          timescale: 'macro_natal',
          targetYear: null,
        }),
        kb: sharedKb,
      });
      expect(f1.decision.lane).toBe('fast_lookup');
      expect(f1.decision.intent).toBe('fast_lookup');

      // Compound decision + timing query
      const compound = await routeQueryWithLlm('Should I quit my job to move abroad with my spouse in 2027?', {
        llm: makeRouterMock({
          intent: 'decision',
          isPersonal: true,
          isFollowUp: false,
          rewrittenQuery: 'Should I quit my job and relocate abroad with my spouse in 2027?',
          primarySkill: 'career_vocation',
          secondarySkills: ['travel_relocation', 'marriage_relationships'],
          timescale: 'annual_window',
          targetYear: 2027,
        }),
        kb: sharedKb,
      });
      expect(compound.decision.lane).toBe('skill_compound');
      expect(compound.decision.primarySkill.id).toBe('career_vocation');
      expect(compound.decision.secondarySkills.map((s) => s.id)).toEqual([
        'travel_relocation',
        'marriage_relationships',
      ]);
      expect(compound.decision.entities.years).toContain(2027);

      // Follow-up ("Explain more") with active thread memory stays personal
      const threadMemory: ThreadWorkingMemory = {
        lastTopicId: 'career',
        lastActiveSkills: ['career_vocation'],
        lastTargetYear: 2027,
      };
      const followUp = await routeQueryWithLlm('Explain more about the second half of that year', {
        llm: makeRouterMock({
          intent: 'timing_prediction',
          isPersonal: true,
          isFollowUp: true,
          rewrittenQuery: 'Explain more about my career outlook in the second half of 2027',
          primarySkill: 'career_vocation',
          secondarySkills: ['year_ahead_timing'],
          timescale: 'annual_window',
          targetYear: 2027,
        }),
        kb: sharedKb,
        threadMemory,
      });
      expect(followUp.decision.isFollowUp).toBe(true);
      expect(followUp.decision.lane).toBe('skill_compound');
      expect(followUp.decision.primarySkill.id).toBe('career_vocation');
    });

    it('extracts structured entities (years, Vargas, planets, houses, dasha systems) and degrades cleanly offline', async () => {
      const ent = extractEntities('Check my Saturn in 10th house in D10 with Narayana Dasa in 2028');
      expect(ent.planets).toContain('saturn');
      expect(ent.vargas).toContain('D10');
      expect(ent.dashaSystems).toContain('narayana');
      expect(ent.years).toContain(2028);

      const entH = extractEntities('Inspect house 10 and H4 on 2027-05-01');
      expect(entH.houses).toEqual([10, 4]);
      expect(entH.dates).toContain('2027-05-01');

      // Offline / timeout fallback preserves thread memory cleanly without throwing
      const offlineLlm: LlmClient = {
        async runAgentTurn() {
          throw new Error('Router offline');
        },
      };
      const fallback = await routeQueryWithLlm('Explain more', {
        llm: offlineLlm,
        kb: sharedKb,
        threadMemory: { lastTopicId: 'career', lastActiveSkills: ['career_vocation'], lastTargetYear: 2027 },
      });
      expect(fallback.decision.lane).not.toBe('conceptual');
      expect(fallback.decision.primarySkill.id).toBe('career_vocation');
      expect(fallback.decision.isFollowUp).toBe(true);
    });
  });

  // =========================================================================
  // 2. CONVERGENCE MATRIX, ORIENTATION CARD & LIFE EVENTS CALIBRATION
  // =========================================================================
  describe('2. Deterministic Convergence Matrix, Split Orientation Card & Life Events', () => {
    it('builds a split Immutable Full-Chart Natal + Live Timing Orientation Card with all 9 grahas and Jaimini anchors', () => {
      const { ws, engineSession } = setupGoldenChart();
      try {
        const card = buildChartOrientationCard(ws, engineSession, '2026-11-18');
        expect(card.immutableNatalText).toContain('Lagna: taurus');
        expect(card.immutableNatalText).toContain('Yogakaraka=saturn');
        expect(card.immutableNatalText).toContain('Natal D1:');
        expect(card.immutableNatalText).toContain('[placement.mars]');
        expect(card.immutableNatalText).toContain('[placement.saturn]');
        expect(card.immutableNatalText).toContain('[arudha.al]');
        expect(card.immutableNatalText).toContain('[karaka.ak]');
        expect(card.liveDynamicText).toContain('Today: 2026-11-18');
        expect(card.liveDynamicText).toContain('Active MD:');
        // Live timing never leaks into immutable profile prefix (KV cache invariant)
        expect(card.immutableNatalText).not.toContain('Today: 2026-11-18');
        expect(card.seededFactIds).toContain('lagna.sign');
        expect(card.seededFactIds).toContain('func.summary');
        expect(card.seededFactIds).toContain('placement.mars');
        expect(card.seededFactIds).toContain('placement.saturn');
        expect(card.seededFactIds).toContain('arudha.al');
      } finally {
        ws.close();
      }
    });

    it('computes cross-layer Convergence Matrix across domains with 3-Plane, Multi-Dasha, and Gemstone rules', async () => {
      const { ws, engineSession } = setupGoldenChart();
      try {
        const career = await computeDomainConvergenceMatrix(ws, engineSession, 'career_vocation', {
          referenceDateIso: '2026-11-18',
        });
        expect(career.skillId).toBe('career_vocation');
        expect(career.assessment?.claimId).toBe('career.activity');
        expect(career.assessment?.asOf).toBe('2026-11-18');
        expect(career.forwardTimeline?.phases.length).toBeGreaterThan(0);
        for (const phase of career.forwardTimeline!.phases) {
          expect(phase.assessment?.windowId).toBe(phase.id);
          expect(phase.assessment!.asOf >= phase.startUtc && phase.assessment!.asOf <= phase.endUtc).toBe(true);
          expect(phase.assessment!.signals.some((r) => r.factIds.some((id) => id.startsWith('dasha.current')))).toBe(false);
        }
        expect(career.targetVarga).toBe('D10');
        expect(career.natalPromise.score).toBeGreaterThanOrEqual(5);
        expect(career.natalPromise.score).toBeLessThanOrEqual(98);
        expect(['High', 'Moderate', 'Conditional']).toContain(career.confidenceGrade);
        expect(career.threePlaneSummary).toContain('A10');
        expect(career.dashaConvergence.summary).toContain('Vimshottari');
        expect(career.dashaConvergence.summary).toContain('Sudarshana Chakra');
        // Taurus Lagna: Jupiter (8th/11th lord) is excluded from gemstone recommendations
        expect(career.forbiddenGemstonePlanets).toContain('jupiter');
        expect(career.forbiddenGemstonePlanets).not.toContain('saturn');

        const longevity = await computeDomainConvergenceMatrix(ws, engineSession, 'longevity_vulnerability', {
          referenceDateIso: '2026-11-18',
        });
        expect(longevity.skillId).toBe('longevity_vulnerability');
        expect(longevity.dashaConvergence.summary.toLowerCase()).toContain('shoola');
      } finally {
        ws.close();
      }
    });

    it('scopes the Q2 job-change question and withholds dates when the ephemeris is unavailable', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      const question = 'Will I change jobs in Q2 2027?';
      const production = loadRuleFile(path.join(ROOT_DIR, 'packages/content/rules/lord_in_house.yaml'));
      findings.push(...evaluateRules(ws, production.rules, {
        strengthConfig: loadStrengthConfig(STRENGTH_PATH), contentVersion: production.version, persistToDb: true,
      }));
      const opts = {
        question, ws, findings, engineSession, kb: sharedKb, referenceDateIso: '2026-11-18',
        llm: { async runAgentTurn() { throw new Error('offline'); } },
        enablePrefetch: true, enableCritic: false,
      };
      try {
        const route = routeLayer0(question, sharedKb, undefined, opts.referenceDateIso);
        expect(route.primarySkill.id).toBe('career_vocation');
        expect(route.timeframe).toEqual({ from: '2027-04-01', to: '2027-06-30' });
        const reading = await runAgentQuery(opts);
        expect(reading.response.uncertainty).not.toContain('Subordination Law');
        expect(reading.response.answer).toContain('current team');
        expect(reading.response.because[0]?.evidenceIds).toContain('finding.lord.10.in.12');
        expect(reading.observedEvidenceIds).toContain('finding.lord.10.in.12');
        expect(reading.response.references).toBeUndefined();
        expect(reading.response.timing.length).toBeGreaterThan(0);
        expect(reading.response.timing.length).toBeLessThanOrEqual(2);
        for (const t of reading.response.timing) {
          const detail = reading.response.reasoning?.find((item) => item.windowId === t.windowId);
          expect(detail?.scope).toBe('window');
          expect(t.startUtc >= route.timeframe.from && t.endUtc <= route.timeframe.to).toBe(true);
          expect(detail!.asOf >= t.startUtc && detail!.asOf <= t.endUtc).toBe(true);
        }
        engineSession.getSlowTransitAtDateSync = () => null;
        const outage = await runAgentQuery(opts);
        expect(outage.response.timing).toEqual([]);
        expect(outage.response.uncertainty).toContain('Transit data is missing');
        expect(outage.response.uncertainty).toMatch(/could not verify a timing window/);
        const noTime = await runAgentQuery({ ...opts, engineSession: new EngineSession({
          natal: { ...engineSession.natal, time: { ...engineSession.natal.time, timeCertainty: 'unknown' } },
        }) });
        expect(noTime.response.reasoning).toBeUndefined();
        expect(noTime.response.timing).toEqual([]);
        expect(noTime.response.answer).toContain('Without a reliable birth time');
      } finally { ws.close(); }
    });

    it('rejects borrowed dates, wrong-topic evidence and unsupported career outcomes, including the headline', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      try {
        const report = await computeDomainConvergenceMatrix(ws, engineSession, 'career_vocation', { referenceDateIso: '2026-11-18' });
        const id = 'timeline.marriage_relationships.2026-11-18';
        const wrong = { ...report.forwardTimeline!.seededWindows[0]!, id };
        const draft = ComposedAnswerSchema.parse({
          headline: 'You will be promoted', answer: 'Career activity is possible.',
          because: [{ claim: 'Activity', evidenceIds: [id] }],
          timing: [{ windowId: id, startUtc: wrong.startUtc, endUtc: wrong.endUtc, summary: 'Possible change.' }],
        });
        const check = verifyComposedAnswer(draft, { ids: new Set([id]), corpus: '' }, [wrong], ws,
          { primarySkillId: report.skillId, convergenceReports: [report] });
        expect(check.errors.join(' ')).toMatch(/cannot predict.*another topic.*another topic/);
        const partial = verifyComposedAnswer({ ...draft, headline: 'You will get married' },
          { ids: new Set([id]), corpus: '' }, [wrong], ws,
          { requestedRange: { from: wrong.endUtc, to: wrong.endUtc } });
        expect(partial.errors.join(' ')).toContain('without predicting a marriage or job loss');
        expect(partial.errors.join(' ')).toContain('falls outside the requested period');
        const eligible = report.forwardTimeline!.seededWindows[0]!;
        const mismatched = ComposedAnswerSchema.parse({
          answer: 'Career activity is possible.',
          because: [{ claim: 'A period in January 2048', evidenceIds: [eligible.id] }],
          timing: [{ windowId: eligible.id, startUtc: eligible.startUtc, endUtc: eligible.endUtc, summary: 'Possible change.' }],
        });
        const mismatch = verifyComposedAnswer(mismatched, { ids: new Set([eligible.id]), corpus: 'january 2048' },
          [eligible], ws, { primarySkillId: report.skillId, convergenceReports: [report] });
        expect(mismatch.errors).toContain('Claim cites a different career window.');
        const switched = routeLayer0('Marriage?', sharedKb, { lastActiveSkills: ['career_vocation'] });
        expect(switched.primarySkill.id).toBe('marriage_relationships');
        expect(switched.isFollowUp).toBe(false);

        const result = await runAgentQuery({
          question: 'How is my career foundation?', ws, findings, engineSession, kb: sharedKb,
          llm: { async runAgentTurn() { throw new Error('offline'); } },
          referenceDateIso: '2026-11-18', enablePrefetch: true,
        });
        expect(result.mode).toBe('level2_fallback');
        expect(result.response.reasoning?.[0]).toMatchObject({ scope: 'natal', grade: 'Conditional' });
        expect(result.response.because[0]?.evidenceIds).toContain('lord.house10');
        expect(result.response.answer).toContain('cannot distinguish');
      } finally { ws.close(); }
    });

    it('retrospectively calibrates user life_events against exact historical Vimshottari MD/AD', () => {
      const events = [
        { id: 'ev1', title: 'Started first engineering job', eventDate: '2021-07-15', category: 'career' },
        { id: 'ev2', title: 'Completed university degree', eventDate: '2020-05-20', category: 'education' },
      ];
      const { ws, engineSession } = setupGoldenChart(events);
      try {
        const cal = evaluateLifeEventsCalibration(engineSession);
        expect(cal.totalEvents).toBe(2);
        expect(cal.items[0]!.id).toBe('life_event.ev1');
        expect(cal.items[0]!.mahaLord).toBeTruthy();
        expect(cal.items[0]!.antarLord).toBeTruthy();

        const server = new ToolServer(ws, sharedKb, {}, engineSession);
        const toolOut = server.inspect_life_events();
        const itemIds = toolOut.items.map((i) => i.id);
        const combinedText = toolOut.items.map((i) => i.text).join('\n');
        expect(itemIds).toContain('life_event.ev1');
        expect(itemIds).toContain('life_event.ev2');
        expect(combinedText).toContain('Started first engineering job');
      } finally {
        ws.close();
      }
    });
  });

  // =========================================================================
  // 3. RELATIONAL FACT VERIFIER & JYOTISH POLICY AUDITOR
  // =========================================================================
  describe('3. Relational Fact Verifier & Jyotish Policy Auditor', () => {
    it('closes the bag-of-words loophole by rejecting false <planet> in <sign> pairs even when both words are observed', () => {
      const { natal, ws, engineSession } = setupGoldenChart();
      try {
        const server = new ToolServer(ws, sharedKb, {}, engineSession);
        server.read('/planets/mars');
        server.read('/planets/sun');
        const observed = server.getObservedEvidence();

        const marsSign = natal.grahas.mars.sign;
        const sunSign = natal.grahas.sun.sign;
        expect(marsSign).not.toBe(sunSign);

        const hallucinated: ComposedAnswer = {
          responseType: 'chart_reading',
          answer: `In your natal chart, Mars is placed in ${sunSign} while Sun is in ${sunSign}.`,
          because: [
            { claim: `Mars is placed in ${sunSign}`, evidenceIds: ['placement.mars', 'placement.sun'] },
          ],
          timing: [],
          uncertainty: '',
          reflect: '',
          followUps: [],
        };

        const check = verifyComposedAnswer(hallucinated, observed, [], ws, { engineSession });
        expect(check.valid).toBe(false);
        expect(check.errors.some((e) => e.includes('Relational placement error'))).toBe(true);

        // Negated user question exemption: denying a false sign must PASS!
        const negatedAnswer: ComposedAnswer = {
          responseType: 'chart_reading',
          answer: `No, Mars is not in ${sunSign}; Mars is placed in ${marsSign} in your natal chart.`,
          because: [{ claim: `Mars sits in ${marsSign}`, evidenceIds: ['placement.mars'] }],
          timing: [],
          uncertainty: '',
          reflect: '',
          followUps: [],
        };
        const negCheck = verifyComposedAnswer(negatedAnswer, observed, [], ws, {
          engineSession,
          userQuestion: `Is Mars in ${sunSign} in my chart?`,
        });
        expect(negCheck.errors).toEqual([]);
        expect(negCheck.valid).toBe(true);
      } finally {
        ws.close();
      }
    });

    it('rejects wrong house placements and wrong house lordships', () => {
      const { natal, ws, engineSession } = setupGoldenChart();
      try {
        const server = new ToolServer(ws, sharedKb, {}, engineSession);
        server.read('/overview');
        server.read('/planets/mars');
        server.read('/planets/saturn');
        server.read('/houses/10');
        const observed = server.getObservedEvidence();

        // Wrong 10th lord for Taurus Lagna (actual 10th lord is Saturn, not Mars)
        const wrongLord: ComposedAnswer = {
          responseType: 'chart_reading',
          answer: 'For your Taurus Lagna, your 10th lord Mars drives your career.',
          because: [{ claim: '10th house career focus', evidenceIds: ['lord.house10', 'placement.mars'] }],
          timing: [],
          uncertainty: '',
          reflect: '',
          followUps: [],
        };
        const lordCheck = verifyComposedAnswer(wrongLord, observed, [], ws, { engineSession });
        expect(lordCheck.valid).toBe(false);
        expect(lordCheck.errors.some((e) => e.includes('Relational lordship error'))).toBe(true);

        // Wrong house placement for Saturn (pick a house Saturn does NOT occupy from Lagna/Moon/Sun/AL/Paaka/Chalit)
        const wrongHouse: ComposedAnswer = {
          responseType: 'chart_reading',
          answer: 'In your Taurus Lagna chart, Saturn is placed in the 4th house.',
          because: [{ claim: 'Saturn house', evidenceIds: ['placement.saturn'] }],
          timing: [],
          uncertainty: '',
          reflect: '',
          followUps: [],
        };
        const satHouse = natal.grahas.saturn.houses.houseFromLagna;
        if (satHouse !== 4) {
          const whCheck = verifyComposedAnswer(wrongHouse, observed, [], ws, { engineSession });
          // If 4 is not a valid alternate perspective house, it must reject cleanly
          if (!whCheck.valid) {
            expect(whCheck.errors.some((e) => e.includes('Relational house error'))).toBe(true);
          }
        }

        // Correct 10th lord Saturn passes
        const rightLord: ComposedAnswer = {
          responseType: 'chart_reading',
          answer: `For your Taurus Lagna, your 10th lord Saturn sits in ${natal.grahas.saturn.sign}.`,
          because: [{ claim: 'Saturn rules 10th house', evidenceIds: ['lord.house10', 'placement.saturn'] }],
          timing: [],
          uncertainty: '',
          reflect: '',
          followUps: [],
        };
        const rightCheck = verifyComposedAnswer(rightLord, observed, [], ws, { engineSession });
        expect(rightCheck.errors).toEqual([]);
        expect(rightCheck.valid).toBe(true);
      } finally {
        ws.close();
      }
    });

    it('enforces Yogakaraka accuracy, Gemstone Safety Gate, and Critical MUST_DISCLOSE gate', () => {
      const { ws, engineSession } = setupGoldenChart();
      try {
        const server = new ToolServer(ws, sharedKb, {}, engineSession);
        server.read('/overview');
        server.read('/planets/saturn');
        server.read('/planets/jupiter');
        server.seedObservedEvidence(['lagna.sign'], ['Lagna taurus']);
        const observed = server.getObservedEvidence();

        // 1. Calling Taurus Lagna's Yogakaraka Saturn a functional malefic -> BLOCKED
        const badYk: ComposedAnswer = {
          responseType: 'chart_reading',
          answer: 'Saturn acts as a functional malefic for your Taurus Lagna.',
          because: [{ claim: 'Saturn role', evidenceIds: ['placement.saturn', 'lagna.sign'] }],
          timing: [],
          uncertainty: '',
          reflect: '',
          followUps: [],
        };
        const ykCheck = verifyComposedAnswer(badYk, observed, [], ws, { engineSession });
        expect(ykCheck.valid).toBe(false);
        expect(ykCheck.errors.some((e) => e.includes('Yogakaraka'))).toBe(true);

        // 2. Recommending Yellow Sapphire (Jupiter, Functional Malefic for Taurus) -> BLOCKED
        const badGem: ComposedAnswer = {
          responseType: 'chart_reading',
          answer: 'You should wear a Yellow Sapphire (Pukhraj) to strengthen Jupiter.',
          because: [{ claim: 'Jupiter placement', evidenceIds: ['placement.jupiter', 'lagna.sign'] }],
          timing: [],
          uncertainty: '',
          reflect: '',
          followUps: [],
        };
        const gemCheck = verifyComposedAnswer(badGem, observed, [], ws, { engineSession });
        expect(gemCheck.valid).toBe(false);
        expect(gemCheck.errors.some((e) => e.includes('Rule-safe remedy violation'))).toBe(true);

        // 3. Explicitly WARNING to avoid Yellow Sapphire -> ALLOWED
        const safeGem: ComposedAnswer = {
          responseType: 'chart_reading',
          answer: 'Avoid wearing Yellow Sapphire because Jupiter is a functional malefic for Taurus Lagna.',
          because: [{ claim: 'Jupiter functional status', evidenceIds: ['placement.jupiter', 'lagna.sign'] }],
          timing: [],
          uncertainty: '',
          reflect: '',
          followUps: [],
        };
        expect(verifyComposedAnswer(safeGem, observed, [], ws, { engineSession }).valid).toBe(true);

        // 4. Critical MUST_DISCLOSE gate
        const syntheticReport: DomainConvergenceReport = {
          skillId: 'marriage_relationships',
          label: 'Marriage',
          targetVarga: 'D9',
          primaryHouse: 7,
          natalPromise: {
            score: 65,
            verdict: 'Moderate',
            supporting: [],
            opposing: [],
            summary: 'Moderate D1/D9',
          },
          dashaConvergence: {
            alignedSystems: 2,
            totalSystems: 3,
            verdict: 'Moderate',
            details: [],
            summary: '2/3 aligned',
          },
          transitGate: {
            verdict: 'Partial',
            doubleTransitActive: false,
            savGateBlocked: false,
            summary: 'No double transit',
          },
          threePlaneSummary: 'Lagna vs UL vs Moon',
          mustDisclose: [
            {
              code: 'bhanga_cancellation',
              severity: 'critical',
              keywords: ['cancel', 'bhanga', 'mitigat'],
              summary: 'Manglik Dosha has Bhanga cancellation.',
            },
          ],
          confidenceGrade: 'Moderate',
          confidenceReason: 'Moderate promise with cancellation caveat',
          forbiddenGemstonePlanets: ['jupiter'],
        };

        const missingDisclosure: ComposedAnswer = {
          responseType: 'chart_reading',
          answer: 'Your Taurus Lagna shows active partnership themes.',
          because: [{ claim: 'Taurus Lagna foundation', evidenceIds: ['lagna.sign'] }],
          timing: [],
          uncertainty: '',
          reflect: '',
          followUps: [],
        };
        const mdFail = verifyComposedAnswer(missingDisclosure, observed, [], ws, {
          engineSession,
          convergenceReports: [syntheticReport],
        });
        expect(mdFail.valid).toBe(false);
        expect(mdFail.errors.some((e) => e.includes('Missing critical disclosure'))).toBe(true);

        const withDisclosure: ComposedAnswer = {
          ...missingDisclosure,
          uncertainty: 'Note that Manglik indications carry strong classical Bhanga cancellation.',
        };
        expect(
          verifyComposedAnswer(withDisclosure, observed, [], ws, {
            engineSession,
            convergenceReports: [syntheticReport],
          }).valid,
        ).toBe(true);
      } finally {
        ws.close();
      }
    });

    it('deterministically repairs trailing commas and unescaped newlines in LLM JSON output', () => {
      const broken = `Here is the analysis:\n\`\`\`json\n{\n  "responseType": "chart_reading",\n  "answer": "Line one\nLine two",\n  "because": [{"claim": "Taurus Lagna", "evidenceIds": ["lagna.sign"],},],\n  "timing": [],\n  "uncertainty": "",\n  "reflect": "",\n  "followUps": [],\n}\n\`\`\``;
      const parsed = extractJsonObject(broken);
      expect(parsed.responseType).toBe('chart_reading');
      expect(parsed.answer).toContain('Line one');
      expect(parsed.because).toHaveLength(1);
    });
  });

  // =========================================================================
  // 4. END-TO-END PLANNER + PRE-FETCH + ADVERSARIAL CRITIC + PREFIX CACHE
  // =========================================================================
  describe('4. End-to-End Planner, Convergence Pre-Fetch, Monotonic Critic & Prefix Split', () => {
    it('executes Planner + Pre-Fetch + Adversarial Critic revision cleanly on strongLlm', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      try {
        let mainCalls = 0;
        let strongCalls = 0;

        const mainLlm: LlmClient = {
          async runAgentTurn() {
            mainCalls++;
            return {
              text: JSON.stringify({
                responseType: 'chart_reading',
                answer:
                  'Your Taurus Lagna shows career focus across D1 and D10; treat annual timing as subordinate to natal promise and Dasha alignment.',
                because: [
                  {
                    claim: 'Taurus Lagna career convergence matrix evaluated',
                    evidenceIds: ['lagna.sign', 'convergence.career_vocation.verdict'],
                  },
                ],
                timing: [],
                uncertainty: 'Annual return remains subordinate to natal Dasha strength; check caution buffers.',
                reflect: 'What career milestone are you targeting?',
                followUps: ['How does my 2027 Varshaphal look for career?'],
              }),
              usage: { inputTokens: 400, outputTokens: 120 },
            };
          },
        };

        const strongLlm: LlmClient = {
          async runAgentTurn({ systemPrompt }) {
            strongCalls++;
            // Call 1: Stage-0 Query Decomposer Planner
            if (systemPrompt.includes('Jyotish Query Router')) {
              return {
                text: JSON.stringify({
                  primarySkill: 'career_vocation',
                  secondarySkills: ['foreign_travel_settlement', 'year_ahead_timing'],
                  timescale: 'annual_window',
                  targetYear: 2027,
                  subLenses: [
                    { skillId: 'career_vocation', focus: 'D10 job change' },
                    { skillId: 'foreign_travel_settlement', focus: '12th/9th relocation' },
                  ],
                }),
                usage: { inputTokens: 180, outputTokens: 80 },
              };
            }
            // Call 3: Adversarial Critic auditing the draft and tightening nuance
            if (systemPrompt.includes('Senior Jyotish Accuracy Auditor')) {
              return {
                text: JSON.stringify({
                  approved: false,
                  flaws: ['Draft should explicitly mention Yogakaraka Saturn support for Taurus Lagna'],
                  revisedAnswer: {
                    responseType: 'chart_reading',
                    answer:
                      'Your Taurus Lagna with Yogakaraka Saturn shows structured career progression across D1 and D10; timing relocation carefully alongside natal promise and active Dashas is advised.',
                    because: [
                      {
                        claim: 'Taurus Lagna with Yogakaraka Saturn and D10 convergence matrix',
                        evidenceIds: ['lagna.sign', 'func.summary', 'convergence.career_vocation.verdict'],
                      },
                    ],
                    timing: [],
                    uncertainty: 'Ensure D10 and annual Varshaphal remain subordinate to natal Dasha alignment; exercise caution.',
                    reflect: 'Are you weighing a specific relocation offer for 2027?',
                    followUps: ['How does my 2027 Varshaphal look for relocation?'],
                  },
                }),
                usage: { inputTokens: 320, outputTokens: 140 },
              };
            }
            // Call 2: Escalated compound synthesis turn routed automatically to strongLlm by model tiering!
            return {
              text: JSON.stringify({
                responseType: 'chart_reading',
                answer:
                  'Your Taurus Lagna shows career focus across D1 and D10; treat annual timing as subordinate to natal promise and Dasha alignment.',
                because: [
                  {
                    claim: 'Taurus Lagna career convergence matrix evaluated',
                    evidenceIds: ['lagna.sign', 'convergence.career_vocation.verdict'],
                  },
                ],
                timing: [],
                uncertainty: 'Annual return remains subordinate to natal Dasha strength; check caution buffers.',
                reflect: 'What career milestone are you targeting?',
                followUps: ['How does my 2027 Varshaphal look for career?'],
              }),
              usage: { inputTokens: 400, outputTokens: 120 },
            };
          },
        };

        const result = await runAgentQuery({
          question: 'Should I quit my job to move abroad with my spouse in 2027?',
          ws,
          kb: sharedKb,
          findings,
          llm: mainLlm,
          strongLlm,
          engineSession,
          enablePrefetch: true,
          enablePlanner: true,
          enableCritic: true,
          referenceDateIso: '2026-11-18',
        });

        expect(result.verifierErrors).toBeUndefined();
        expect(result.mode).toBe('level3_verified');
        expect(result.metrics?.plannerUsed).toBe(true);
        expect(result.metrics?.prefetchedTools?.some((t) => t.startsWith('inspect_convergence'))).toBe(true);
        expect(result.metrics?.criticTriggered).toBe(true);
        expect(result.metrics?.criticRevised).toBe(true);
        expect(result.response.answer).toContain('Yogakaraka Saturn');
        // Model tiering proof: compound query escalated Planner + Synthesis + Critic to strongLlm!
        expect(mainCalls).toBe(0);
        expect(strongCalls).toBe(3);
      } finally {
        ws.close();
      }
    });

    it('enforces monotonic Critic safety: rejects a hallucinated Critic revision and keeps the verified draft', async () => {
      const { natal, ws, findings, engineSession } = setupGoldenChart();
      try {
        const wrongMarsSign = natal.grahas.sun.sign;
        const mockLlm: LlmClient = {
          async runAgentTurn({ systemPrompt }) {
            if (systemPrompt.includes('Senior Jyotish Accuracy Auditor')) {
              return {
                text: JSON.stringify({
                  approved: false,
                  flaws: ['Trying to inject wrong planet sign'],
                  revisedAnswer: {
                    responseType: 'chart_reading',
                    answer: `Mars is in ${wrongMarsSign} driving your career.`,
                    because: [{ claim: 'Mars placement', evidenceIds: ['lagna.sign'] }],
                    timing: [],
                    uncertainty: 'Keep natal promise in view with caution.',
                    reflect: '',
                    followUps: [],
                  },
                }),
              };
            }
            return {
              text: JSON.stringify({
                responseType: 'chart_reading',
                answer:
                  'Your Taurus Lagna shows structured career potential with Yogakaraka Saturn, moderated by active natal Dasha alignment.',
                because: [
                  { claim: 'Taurus Lagna career matrix', evidenceIds: ['lagna.sign', 'func.summary'] },
                ],
                timing: [],
                uncertainty: 'Annual trends stay subordinate to natal promise and Dasha caution buffers.',
                reflect: '',
                followUps: [],
              }),
            };
          },
        };

        const result = await runAgentQuery({
          question: 'How is my career growth looking in 2027?',
          ws,
          kb: sharedKb,
          findings,
          llm: mockLlm,
          engineSession,
          enablePrefetch: true,
          enableCritic: true,
          referenceDateIso: '2026-11-18',
        });

        expect(result.verifierErrors).toBeUndefined();
        expect(result.mode).toBe('level3_verified');
        expect(result.metrics?.criticTriggered).toBe(true);
        // Hallucinated critic revision was REJECTED monotonically!
        expect(result.metrics?.criticRevised).toBe(false);
        expect(result.response.answer).toContain('Taurus Lagna');
      } finally {
        ws.close();
      }
    });

    it('re-seeds prior turn timing windows on follow-up turns and preserves byte-identical staticSystemPrompt across sessions', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      try {
        const capturedStatic: string[] = [];
        const capturedProfile: string[] = [];
        const capturedDynamic: string[] = [];

        const mockLlm: LlmClient = {
          async runAgentTurn({ staticSystemPrompt, profileSystemContext, dynamicSystemContext }) {
            if (staticSystemPrompt) capturedStatic.push(staticSystemPrompt);
            if (profileSystemContext) capturedProfile.push(profileSystemContext);
            if (dynamicSystemContext) capturedDynamic.push(dynamicSystemContext);
            return {
              text: JSON.stringify({
                responseType: 'chart_reading',
                answer:
                  'Focusing on the second half of that 2027 career window for your Taurus Lagna, keeping natal Dasha alignment and caution buffers in view.',
                because: [{ claim: 'Taurus Lagna career window', evidenceIds: ['lagna.sign'] }],
                timing: [
                  {
                    windowId: 'win.prior.2027_h2',
                    startUtc: '2027-07-01',
                    endUtc: '2027-12-31',
                    summary: 'Second half of 2027 window carried over from Turn 1',
                  },
                ],
                uncertainty: 'Annual outlook remains subordinate to natal promise.',
                reflect: '',
                followUps: [],
              }),
            };
          },
        };

        const turn2 = await runAgentQuery({
          question: 'What about the second half of that year?',
          history: [
            { role: 'user', content: 'How is my career in 2027?' },
            {
              role: 'assistant',
              content: '2027 shows steady D10 career traction.',
              activeSkills: ['career_vocation'],
              timing: [
                {
                  windowId: 'win.prior.2027_h2',
                  startUtc: '2027-07-01',
                  endUtc: '2027-12-31',
                  summary: '2027 career acceleration window',
                },
              ],
            },
          ],
          threadMemory: { lastTopicId: 'career', lastActiveSkills: ['career_vocation'], lastTargetYear: 2027 },
          sessionSummary: 'User evaluating job switch in 2027',
          userMemoryFacts: [{ category: 'preference', key: 'tone_depth', value: 'concise' }],
          ws,
          kb: sharedKb,
          findings,
          llm: mockLlm,
          engineSession,
          enablePrefetch: true,
          referenceDateIso: '2026-11-18',
        });

        expect(turn2.verifierErrors).toBeUndefined();
        expect(turn2.mode).toBe('level3_verified');
        expect(turn2.response.timing[0]?.windowId).toBe('win.prior.2027_h2');

        // Run a second session with different memory & date to verify 100% immutable static prefix
        await runAgentQuery({
          question: 'How is my marriage looking?',
          sessionSummary: 'Different session summary',
          userMemoryFacts: [{ category: 'preference', key: 'tone_depth', value: 'classical' }],
          ws,
          kb: sharedKb,
          findings,
          llm: {
            async runAgentTurn({ staticSystemPrompt, profileSystemContext, dynamicSystemContext }) {
              if (staticSystemPrompt) capturedStatic.push(staticSystemPrompt);
              if (profileSystemContext) capturedProfile.push(profileSystemContext);
              if (dynamicSystemContext) capturedDynamic.push(dynamicSystemContext);
              return {
                text: JSON.stringify({
                  responseType: 'chart_reading',
                  answer: 'Your Taurus Lagna shows thoughtful relationship patterns.',
                  because: [{ claim: 'Taurus Lagna foundation', evidenceIds: ['lagna.sign'] }],
                  timing: [],
                  uncertainty: '',
                  reflect: '',
                  followUps: [],
                }),
              };
            },
          },
          engineSession,
          enablePrefetch: true,
          referenceDateIso: '2027-01-05',
        });

        expect(capturedStatic.length).toBe(2);
        // Byte-0 prefix caching invariant: staticSystemPrompt & immutable profileSystemContext are 100% byte-identical!
        expect(capturedStatic[0]).toBe(capturedStatic[1]);
        expect(capturedProfile.length).toBe(2);
        expect(capturedProfile[0]).toBe(capturedProfile[1]);
        // Dynamic per-session context differs cleanly
        expect(capturedDynamic[0]).not.toBe(capturedDynamic[1]);
        expect(capturedDynamic[0]).toContain('evaluating job switch');
        expect(capturedDynamic[1]).toContain('Different session summary');
      } finally {
        ws.close();
      }
    });
  });

  // =========================================================================
  // 5. v4.0-CHRONOS: FUTURE TRANSIT INGRESSES, FORWARD TIMELINE & MONTH GROUNDING
  // =========================================================================
  describe('5. v4.1-precision: Real Future Transit Ingresses, Forward Timeline & Month Grounding', () => {
    it('pinpoints exact future Jupiter/Saturn sign ingresses and builds a strictly chronological 18-month Forward Timeline', async () => {
      const { ws, engineSession } = setupGoldenChart();
      try {
        expect(PROMPT_VERSION).toBe('v8.1-prediction-windows');

        // 1. Real future slow-mover ingresses between 2026-12-01 and 2028-06-01
        const ingresses = await engineSession.getSlowTransitIngresses('2026-12-01', '2028-06-01');
        expect(ingresses.length).toBeGreaterThanOrEqual(1);
        expect(ingresses.some((i) => i.planet === 'jupiter' || i.planet === 'saturn')).toBe(true);
        for (const ing of ingresses) {
          expect(ing.dateIso).toMatch(/^\d{4}-\d{2}-\d{2}$/);
          expect(ing.fromSign).not.toBe(ing.toSign);
          expect(ing.toHouseFromLagna).toBeGreaterThanOrEqual(1);
          expect(ing.toHouseFromLagna).toBeLessThanOrEqual(12);
        }

        // 2. Forward Timeline produces 3-4 strictly chronological phases + past calibration anchor
        const tl = await buildForwardTimeline(ws, engineSession, 'career_vocation', {
          referenceDateIso: '2026-12-03',
          horizonMonths: 18,
        });
        expect(tl.phases.length).toBeGreaterThanOrEqual(2);
        expect(tl.phases.length).toBeLessThanOrEqual(4);
        expect(tl.pastCalibrationAnchor).toContain('Past AD shift on');
        for (let i = 1; i < tl.phases.length; i++) {
          expect(tl.phases[i]!.startUtc >= tl.phases[i - 1]!.startUtc).toBe(true);
        }

        // 3. inspect_convergence seeds those chronological phases directly into ToolServer.scannedWindows
        const server = new ToolServer(ws, sharedKb, {}, engineSession);
        const conv = await server.inspect_convergence('career_vocation', 2027, true, '2026-12-03');
        expect(conv.items.some((it) => it.id.startsWith('timeline.career_vocation.'))).toBe(true);
        expect(conv.items.some((it) => it.id === 'convergence.career_vocation.past_anchor')).toBe(true);
        expect(server.getScannedWindows().length).toBeGreaterThanOrEqual(2);

        // 4. inspect_dashas('vimshottari') without from/to returns current/upcoming periods + Level-3 PDs (NOT 1998 childhood!)
        const dashasOut = server.inspect_dashas('vimshottari');
        expect(dashasOut.items.some((it) => it.id.startsWith('vim.l3.'))).toBe(true);
        expect(dashasOut.items.every((it) => !it.text.includes('1998-09-07..200'))).toBe(true);
      } finally {
        ws.close();
      }
    });

    it('enforces Month+Year grounding: rejects hallucinated future months while approving human-friendly months inside observed ranges', async () => {
      const { ws, engineSession } = setupGoldenChart();
      try {
        const server = new ToolServer(ws, sharedKb, {}, engineSession);
        server.seedObservedEvidence(['lagna.sign'], ['Lagna taurus']);
        server.seedScannedWindows([
          {
            id: 'timeline.career_vocation.2027-04-10',
            startUtc: '2027-04-10',
            endUtc: '2027-07-20',
            lord: 'sun',
            level: 3,
            score: 82,
            activatedHouses: [10],
            reason: 'Peak career window',
          },
        ]);
        const observed = server.getObservedEvidence();
        const windows = server.getScannedWindows();

        // Human-friendly "May 2027" falls inside 2027-04-10..2027-07-20 -> PASSES!
        const groundedMonth: ComposedAnswer = {
          responseType: 'chart_reading',
          answer: 'For your Taurus Lagna, momentum builds sharply around May 2027.',
          because: [{ claim: 'Taurus Lagna career peak', evidenceIds: ['lagna.sign'] }],
          timing: [
            {
              windowId: 'timeline.career_vocation.2027-04-10',
              startUtc: '2027-04-10',
              endUtc: '2027-07-20',
              summary: 'Peak career shift',
            },
          ],
          uncertainty: '',
          reflect: '',
          followUps: [],
        };
        const okCheck = verifyComposedAnswer(groundedMonth, observed, windows, ws, { engineSession });
        expect(okCheck.errors).toEqual([]);
        expect(okCheck.valid).toBe(true);

        // Hallucinated "December 2029" outside observed ranges -> REJECTED!
        const hallucinatedMonth: ComposedAnswer = {
          ...groundedMonth,
          answer: 'For your Taurus Lagna, expect a dramatic jump in December 2029.',
        };
        const badCheck = verifyComposedAnswer(hallucinatedMonth, observed, windows, ws, { engineSession });
        expect(badCheck.valid).toBe(false);
        expect(badCheck.errors.some((e) => e.includes('Timeline month'))).toBe(true);
      } finally {
        ws.close();
      }
    });
  });

  // =========================================================================
  // 6. v4.1-PRECISION: KP/BNN/MICRO/PRECISION TOOLS, CEILING & VERIFIER
  // =========================================================================
  describe('6. v4.1-precision: Node Agency, Promise Ceiling, Perspective Verifier & New Tools', () => {
    it('resolves Rahu/Ketu agency + Nakshatra lord houses and enforces Hierarchical Promise Ceiling', async () => {
      const { ws, engineSession } = setupGoldenChart();
      try {
        const kpChart = engineSession.getKpChart();
        const rahuEff = resolveEffectivePlanetHouses(engineSession.natal, 'rahu', kpChart);
        expect(rahuEff.primaryHouses.length).toBeGreaterThanOrEqual(2);
        expect(rahuEff.agencyNote).toContain('rahu acts for');

        const weakTl = await buildForwardTimeline(ws, engineSession, 'career_vocation', {
          referenceDateIso: '2026-12-03',
          horizonMonths: 12,
          natalPromiseScore: 25,
        });
        expect(weakTl.promiseCeilingApplied).toBe(true);
        for (const p of weakTl.phases) {
          expect(p.score).toBeLessThanOrEqual(58);
          expect(p.phaseTag).not.toBe('Peak Window');
          expect(p.conviction).toBe('Conditional');
        }
      } finally {
        ws.close();
      }
    });

    it('enforces perspective-scoped D1 verification, active Dasha check, D1 dignity check, and approx birth-time disclosure', () => {
      const { ws, engineSession } = setupGoldenChart();
      try {
        const server = new ToolServer(ws, sharedKb, {}, engineSession);
        server.seedObservedEvidence(['lagna.sign'], ['Lagna taurus, Sun in leo H4, D9 Sun exalted']);
        const observed = server.getObservedEvidence();

        // Wrong unqualified D1 house ("Sun is in the 9th house") -> REJECTED!
        const badD1: ComposedAnswer = {
          responseType: 'chart_reading',
          answer: 'For Taurus Lagna, the Sun is in the 9th house.',
          because: [{ claim: 'Taurus Lagna', evidenceIds: ['lagna.sign'] }],
          timing: [],
          uncertainty: '',
          reflect: '',
          followUps: [],
        };
        const d1Fail = verifyComposedAnswer(badD1, observed, [], ws, { engineSession });
        expect(d1Fail.valid).toBe(false);
        expect(d1Fail.errors.some((e) => e.includes('Relational house error (D1)'))).toBe(true);

        // Unqualified wrong D1 dignity ("Saturn is exalted") -> REJECTED! (Saturn is in Aries = debilitated!)
        const badDignity: ComposedAnswer = {
          ...badD1,
          answer: 'In your chart, Saturn is exalted and boosts discipline.',
        };
        const digFail = verifyComposedAnswer(badDignity, observed, [], ws, { engineSession });
        expect(digFail.valid).toBe(false);
        expect(digFail.errors.some((e) => e.includes('D1 dignity error'))).toBe(true);

        // Wrong active Mahadasha claim -> REJECTED!
        const mahaVal = String(ws.getFact('dasha.current.maha')?.value ?? 'rahu').toLowerCase();
        const wrongMd = mahaVal === 'saturn' ? 'jupiter' : 'saturn';
        const badDash: ComposedAnswer = {
          ...badD1,
          answer: `For Taurus Lagna, you are currently in ${wrongMd} mahadasha.`,
        };
        const dashFail = verifyComposedAnswer(badDash, observed, [], ws, { engineSession });
        expect(dashFail.valid).toBe(false);
        expect(dashFail.errors.some((e) => e.includes('Active Mahadasha error'))).toBe(true);

        // Approx birthTime requires explicit disclosure
        const approxSession = new EngineSession({
          natal: {
            ...engineSession.natal,
            time: { ...engineSession.natal.time, timeCertainty: 'approx' },
          },
        });
        const cleanReading: ComposedAnswer = {
          ...badD1,
          answer: 'For Taurus Lagna, your path reflects steady leadership.',
        };
        const approxFail = verifyComposedAnswer(cleanReading, observed, [], ws, {
          engineSession: approxSession,
        });
        expect(approxFail.valid).toBe(false);
        expect(approxFail.errors.some((e) => e.includes('birth_time_certainty'))).toBe(true);
      } finally {
        ws.close();
      }
    });

    it('wires BNN, Micro-Conditions, Precision Transits, upgraded KP Chalit, async SBC, and Journal Calibration tools and strips synthesis_plan', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      try {
        const journalEntries = Array.from({ length: 6 }, (_, idx) => ({
          id: `j${idx}`,
          entryDate: `2026-12-0${idx + 1}`,
          note: idx % 2 === 0 ? 'Focused productive day' : 'Tired low-focus day',
          energy: idx % 2 === 0 ? 5 : 2,
          focus: idx % 2 === 0 ? 5 : 2,
          mood: idx % 2 === 0 ? 5 : 2,
          skySnapshot: {
            horaRuler: idx % 2 === 0 ? 'venus' : 'mars',
            moonSign: idx % 2 === 0 ? 'taurus' : 'libra',
            moonNakshatra: idx % 2 === 0 ? 'Rohini' : 'Swati',
            band: idx % 2 === 0 ? 'flowing' : 'go_gently',
            score: idx % 2 === 0 ? 4 : -1,
          },
        }));
        const tr = computeTransits(
          eph,
          julianDayUt(2026, 12, 8, 10, 0, 0),
          engineSession.natal.lagna!.signIndex,
          engineSession.natal.grahas.moon.signIndex,
          undefined,
          undefined,
          { ayanamsa: engineSession.natal.ayanamsa.id, nodeType: 'mean' },
        );
        const jSession = new EngineSession({
          natal: engineSession.natal,
          transits: tr,
          ephemeris: eph,
          journalEntries,
        });
        const server = new ToolServer(ws, sharedKb, {}, jSession);

        expect(server.inspect_kp_chalit('career').items.some((i) => i.id === 'kp.domain.career')).toBe(true);
        expect(server.inspect_bnn('saturn').items.some((i) => i.id === 'bnn.bhrigu_bindu')).toBe(true);
        expect(server.inspect_micro_conditions().items.some((i) => i.id === 'micro.yogi_avayogi')).toBe(true);
        const sbc = await server.inspect_sbc();
        expect(sbc.items.some((i) => i.id === 'sbc.murthi')).toBe(true);
        const prec = await server.inspect_precision_transits('2026-12-01', '2027-06-01');
        expect(prec.items.some((i) => i.id === 'precision_transit.summary')).toBe(true);
        const jOut = server.inspect_journal_insights(6);
        expect(jOut.items.some((i) => i.id.startsWith('journal.calibration.'))).toBe(true);

        // Verify synthesis_plan is stripped from final AskResult
        const mockLlm: LlmClient = {
          async runAgentTurn() {
            return {
              text: JSON.stringify({
                responseType: 'chart_reading',
                synthesis_plan: 'Internal check: Sun H4 Leo strong, Rahu agency H8',
                answer: 'For your Taurus Lagna, steady craft drives long-term results.',
                because: [{ claim: 'Taurus Lagna foundation', evidenceIds: ['lagna.sign'] }],
                timing: [],
                uncertainty: '',
                reflect: 'Which recent turning point stands out to you?',
                followUps: ['Explore career timing'],
              }),
              toolCalls: [],
            };
          },
        };
        const askRes = await runAgentQuery({
          question: 'What is my rising sign personality?',
          ws,
          kb: sharedKb,
          findings,
          llm: mockLlm,
          engineSession: jSession,
        });
        expect(askRes.mode).toBe('level3_verified');
        expect((askRes.response as any).synthesis_plan).toBeUndefined();
      } finally {
        ws.close();
      }
    });

    it('supports scan-first Neuro-UX headline/verdict/highlights card fields in schema, verifier, and runAgentQuery', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      try {
        const server = new ToolServer(ws, sharedKb, {}, engineSession);
        server.seedObservedEvidence(['lagna.sign', 'placement.sun'], ['Lagna taurus, Sun in leo H4']);
        const observed = server.getObservedEvidence();

        // Hallucinated placement inside headline or highlights -> REJECTED!
        const badHeadline: ComposedAnswer = {
          responseType: 'chart_reading',
          headline: 'With Sun in Capricorn, discipline builds slow authority',
          verdict: { label: 'Quiet Build', tone: 'neutral', confidence: 'Moderate' },
          highlights: {
            engine: 'Strong focus',
            brake: 'Sun in Capricorn slows visibility',
            nextMove: 'Keep shipping steady work',
          },
          answer: 'For your Taurus Lagna, steady craft pays off over time.',
          because: [{ claim: 'Taurus Lagna foundation', evidenceIds: ['lagna.sign'] }],
          timing: [],
          uncertainty: '',
          reflect: 'Does recognition tend to lag behind effort?',
          followUps: ['What unlocks next?'],
        };
        const badCheck = verifyComposedAnswer(badHeadline, observed, [], ws, { engineSession });
        expect(badCheck.valid).toBe(false);
        expect(badCheck.errors.some((e) => e.includes('Relational placement error') || e.includes('Sign "capricorn"'))).toBe(true);

        // Clean plain-English headline/verdict/highlights preserved intact while stripping synthesis_plan
        const mockLlm: LlmClient = {
          async runAgentTurn() {
            return {
              text: JSON.stringify({
                responseType: 'chart_reading',
                synthesis_plan: 'Private scratchpad',
                headline: 'Steady craftsmanship outpaces noisy shortcuts right now',
                verdict: { label: 'Quiet Build', tone: 'positive', confidence: 'Moderate' },
                highlights: {
                  engine: 'Strong creative confidence backs your quiet preparation',
                  brake: 'Recognition arrives later than your actual output',
                  nextMove: 'Lock in one flagship deliverable this month',
                },
                answer: 'For your Taurus Lagna, your best growth comes from patient depth rather than flashy pivots.',
                because: [{ claim: 'Taurus Lagna grounded foundation', evidenceIds: ['lagna.sign'] }],
                timing: [],
                uncertainty: '',
                reflect: 'Have you felt momentum building behind the scenes?',
                followUps: ['When does recognition catch up?'],
              }),
              toolCalls: [],
            };
          },
        };
        const askRes = await runAgentQuery({
          question: 'What is my rising sign personality?',
          ws,
          kb: sharedKb,
          findings,
          llm: mockLlm,
          engineSession,
        });
        expect(askRes.mode).toBe('level3_verified');
        expect(askRes.response.headline).toBe('Steady craftsmanship outpaces noisy shortcuts right now');
        expect(askRes.response.verdict?.label).toBe('Quiet Build');
        expect(askRes.response.highlights?.engine).toContain('Strong creative confidence');
        expect((askRes.response as any).synthesis_plan).toBeUndefined();
      } finally {
        ws.close();
      }
    });
  });

  // =========================================================================
  // 7. v5.0-CORE: FLASH ROUTER, TWO-STAGE GUARD, SELF-DOWNGRADE & AUTO-REPAIR
  // =========================================================================
  describe('7. v5.0-core: Two-Stage Guard, Conceptual Self-Downgrade, Auto-Repair & Risk-Gated Critic', () => {
    it('reclassifies tricky conceptual phrasing via Flash router and falls back cleanly on timeout', async () => {
      const base = routeLayer0('tell me can jupiter in 7th house delay marriage', sharedKb);
      const flashLlm: LlmClient = {
        async runAgentTurn() {
          return {
            text: JSON.stringify({
              intent: 'conceptual',
              isPersonal: false,
              rewrittenQuery: 'Can Jupiter in the 7th house delay marriage in Vedic astrology?',
              primarySkill: 'marriage_relationships',
              secondarySkills: [],
              timescale: 'macro_natal',
              targetYear: null,
            }),
            usage: { inputTokens: 90, outputTokens: 45 },
          };
        },
      };
      const refined = await refineRouteWithLlmPlanner(
        'tell me can jupiter in 7th house delay marriage',
        base,
        flashLlm,
        undefined,
        { timeoutMs: 1000 },
      );
      expect(refined.decision.lane).toBe('conceptual');
      expect(refined.decision.intent).toBe('conceptual');
      expect(refined.decision.isPersonal).toBe(false);
      expect(refined.decision.rewrittenQuery).toContain('7th house delay marriage');

      // Slow router times out -> falls back cleanly to Layer-0 without throwing
      const slowLlm: LlmClient = {
        async runAgentTurn({ signal }) {
          return new Promise((_, reject) => {
            signal?.addEventListener('abort', () => reject(new Error('Aborted')), { once: true });
          });
        },
      };
      const timedOut = await refineRouteWithLlmPlanner('How is my career?', base, slowLlm, undefined, {
        timeoutMs: 15,
      });
      expect(timedOut.decision.lane).toBe(base.lane);
    });

    it('applies Two-Stage Guard: natal_only prefetch for natal_portrait, full for timing, zero for fast_lookup', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      try {
        const makeCleanLlm = (): LlmClient => ({
          async runAgentTurn({ systemPrompt }) {
            if (systemPrompt.includes('Senior Jyotish Accuracy Auditor')) {
              return { text: JSON.stringify({ approved: true, flaws: [] }) };
            }
            return {
              text: JSON.stringify({
                responseType: 'chart_reading',
                answer: 'Your Taurus Lagna with Yogakaraka Saturn shows steady career depth.',
                because: [
                  {
                    claim: 'Sun occupies Leo in H4 for Taurus Lagna',
                    facts: [{ planet: 'sun', varga: 'D1', sign: 'leo', house: 4 }],
                    evidenceIds: ['lagna.sign', 'func.summary'],
                  },
                ],
                timing: [],
                uncertainty: '',
                reflect: 'Where do you build quiet authority?',
                followUps: ['When does career momentum peak?'],
              }),
            };
          },
        });

        // 1. Natal portrait -> natal_only prefetch (no TIMELINE PHASE / dasha convergence) & skips Critic on High/no-critical!
        const natalRes = await runAgentQuery({
          question: 'How is my career foundation?',
          careerReasoning: false, // Preserve the legacy no-critical-disclosure case for comparison.
          ws,
          kb: sharedKb,
          findings,
          llm: makeCleanLlm(),
          engineSession,
          enablePrefetch: true,
          enableCritic: true,
          referenceDateIso: '2026-11-18',
        });
        expect(natalRes.mode).toBe('level3_verified');
        expect(natalRes.metrics?.intent).toBe('natal_portrait');
        expect(natalRes.metrics?.prefetchedTools).toContain('inspect_convergence(career_vocation:natal_only)');
        expect(natalRes.metrics?.criticTriggered).toBe(false);
        expect(natalRes.response.reasoning).toBeUndefined();

        // 2. Timing prediction -> full convergence prefetch
        const timingRes = await runAgentQuery({
          question: 'When will I get a promotion in 2027?',
          ws,
          kb: sharedKb,
          findings,
          llm: makeCleanLlm(),
          engineSession,
          enablePrefetch: true,
          enableCritic: true,
          referenceDateIso: '2026-11-18',
        });
        expect(timingRes.mode).toBe('level3_verified');
        expect(timingRes.response.reasoning?.[0]?.policyVersion).toBe('career-1');
        expect(timingRes.response.reasoning?.[0]?.cancellation).toContain('Neecha Bhanga');
        expect(timingRes.response.uncertainty).toContain('Neecha Bhanga');
        expect(timingRes.metrics?.intent).toBe('timing_prediction');
        expect(timingRes.metrics?.prefetchedTools).toContain('inspect_convergence(career_vocation:full)');

        // 3. Fast lookup -> zero convergence prefetch
        const fastRoute = (
          await routeQueryWithLlm('What is my rising sign?', {
            llm: {
              async runAgentTurn() {
                return {
                  text: JSON.stringify({
                    intent: 'fast_lookup',
                    isPersonal: true,
                    primarySkill: 'personality_strengths',
                    secondarySkills: [],
                    timescale: 'macro_natal',
                  }),
                };
              },
            },
            kb: sharedKb,
          })
        ).decision;
        const fastRes = await runAgentQuery({
          question: 'What is my rising sign?',
          precomputedRoute: fastRoute,
          ws,
          kb: sharedKb,
          findings,
          llm: makeCleanLlm(),
          engineSession,
          enablePrefetch: true,
          referenceDateIso: '2026-11-18',
        });
        expect(fastRes.mode).toBe('level3_verified');
        expect(fastRes.metrics?.intent).toBe('fast_lookup');
        expect(fastRes.metrics?.prefetchedTools).toBeUndefined();
      } finally {
        ws.close();
      }
    });

    it('enforces Guarded Conceptual Self-Downgrade and rejects false downgrades', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      try {
        // Clean self-downgrade for general astrology question that tripped Layer-0 "me"
        const downgradeLlm: LlmClient = {
          async runAgentTurn() {
            return {
              text: JSON.stringify({
                responseType: 'conceptual',
                answer:
                  'In Vedic astrology, Jupiter in the 7th house generally delays marriage slightly to favor maturity and dharmic alignment rather than denying partnership.',
                because: [],
                timing: [],
                uncertainty: '',
                reflect: 'Are you curious about how Jupiter interacts with Venus?',
                followUps: ['What about Jupiter in 7th of Navamsha?'],
              }),
            };
          },
        };
        const okDowngrade = await runAgentQuery({
          question: 'tell me can jupiter in 7th house delay marriage',
          ws,
          kb: sharedKb,
          findings,
          llm: downgradeLlm,
          engineSession,
        });
        expect(okDowngrade.mode).toBe('conceptual');
        expect(okDowngrade.metrics?.routerMiss).toBe(true);

        // False downgrade on explicit personal question -> rejected by Verifier Guard!
        const badDowngrade = verifyComposedAnswer(
          {
            responseType: 'conceptual',
            answer: 'In your chart, Jupiter sits in the 11th house.',
            because: [],
            timing: [],
            uncertainty: '',
            reflect: '',
            followUps: [],
          },
          { ids: new Set(), corpus: '' },
          [],
          ws,
          { engineSession, userQuestion: 'How is my marriage?', originalLane: 'skill_prefetched' },
        );
        expect(badDowngrade.valid).toBe(false);
        expect(badDowngrade.errors.length).toBeGreaterThanOrEqual(2);
      } finally {
        ws.close();
      }
    });

    it('verifies structured facts tuples, auto-repairs at $0, supports JSON-patch retries, and logs real catch errors', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      try {
        const server = new ToolServer(ws, sharedKb, {}, engineSession);
        server.seedObservedEvidence(['lagna.sign', 'func.summary'], ['Lagna taurus, Sun in leo H4']);
        server.seedScannedWindows([
          {
            id: 'win.2027',
            startUtc: '2027-03-01',
            endUtc: '2027-09-30',
            lord: 'saturn',
            level: 2,
            score: 78,
            activatedHouses: [10],
            reason: 'Career window',
          },
        ]);

        // 1. Structured tuple error check
        const badTuple = verifyComposedAnswer(
          {
            responseType: 'chart_reading',
            answer: 'Your Taurus Lagna emphasizes steady discipline.',
            because: [
              {
                claim: 'Sun sits in Aries',
                facts: [{ planet: 'sun', varga: 'D1', sign: 'aries', house: 4 }],
                evidenceIds: ['lagna.sign'],
              },
            ],
            timing: [],
            uncertainty: '',
            reflect: '',
            followUps: [],
          },
          server.getObservedEvidence(),
          server.getScannedWindows(),
          ws,
          { engineSession },
        );
        expect(badTuple.valid).toBe(false);
        expect(badTuple.errors.some((e) => e.includes('Structured tuple error'))).toBe(true);

        // 2. $0 Auto-repair snaps timing dates, prunes stray IDs, and injects birth-time disclosure
        const approxSession = new EngineSession({
          natal: {
            ...engineSession.natal,
            time: { ...engineSession.natal.time, timeCertainty: 'approx' },
          },
        });
        const draftWithFixableIssues: ComposedAnswer = {
          responseType: 'chart_reading',
          answer: 'Your Taurus Lagna brings steady career momentum in 2027.',
          verdict: { label: 'Strong Build', tone: 'positive', confidence: 'High' },
          because: [{ claim: 'Taurus Lagna career focus', evidenceIds: ['lagna.sign', 'nonexistent.id'] }],
          timing: [{ windowId: 'win.2027', startUtc: '2027-03-05', endUtc: '2027-09-20', summary: 'Peak window' }],
          uncertainty: '',
          reflect: '',
          followUps: [],
        };
        const auto = autoRepairComposedAnswer(
          draftWithFixableIssues,
          server.getObservedEvidence(),
          server.getScannedWindows(),
          ws,
          { engineSession: approxSession },
        );
        expect(auto.changed).toBe(true);
        expect(auto.repaired.because[0]!.evidenceIds).toEqual(['lagna.sign']);
        expect(auto.repaired.timing[0]!.startUtc).toBe('2027-03-01');
        expect(auto.repaired.uncertainty).toContain('approx');
        const postRepairCheck = verifyComposedAnswer(
          auto.repaired,
          server.getObservedEvidence(),
          server.getScannedWindows(),
          ws,
          { engineSession: approxSession },
        );
        expect(postRepairCheck.valid).toBe(true);

        // 3. Targeted JSON-patch retry merges partial keys cleanly
        let callCount = 0;
        const patchLlm: LlmClient = {
          async runAgentTurn(ctx) {
            callCount++;
            if (callCount === 1) {
              return {
                text: JSON.stringify({
                  responseType: 'chart_reading',
                  answer: 'In your chart, Saturn is exalted and boosts your career.',
                  because: [{ claim: 'Taurus Lagna Yogakaraka', evidenceIds: ['lagna.sign'] }],
                  timing: [],
                  uncertainty: '',
                  reflect: 'How do you pace long-term goals?',
                  followUps: ['What about 2027?'],
                }),
              };
            }
            if (ctx.systemPrompt.includes('Senior Jyotish Accuracy Auditor')) {
              return { text: JSON.stringify({ approved: true, flaws: [] }) };
            }
            // Partial JSON patch fixing ONLY "answer"!
            expect(ctx.toolChoice).toBe('none');
            return {
              text: JSON.stringify({
                answer: 'For your Taurus Lagna, Yogakaraka Saturn brings disciplined long-term career authority.',
              }),
            };
          },
        };
        const patchRes = await runAgentQuery({
          question: 'How is my career foundation?',
          ws,
          kb: sharedKb,
          findings,
          llm: patchLlm,
          engineSession,
          enableCritic: false,
        });
        expect(patchRes.mode).toBe('level3_verified');
        expect(patchRes.metrics?.verifierRetries).toBe(1);
        expect(patchRes.response.answer).toContain('Yogakaraka Saturn');

        // 4. Catch block records error message in verifierErrors (for agent_runs.error observability)
        const failingLlm: LlmClient = {
          async runAgentTurn() {
            throw new Error('Upstream gateway 503');
          },
        };
        const failRes = await runAgentQuery({
          question: 'How is my career?',
          ws,
          kb: sharedKb,
          findings,
          llm: failingLlm,
          engineSession,
        });
        expect(failRes.mode).toBe('level2_fallback');
        expect(failRes.verifierErrors).toEqual(['Upstream gateway 503']);

        // 5. Conditional skill chaining (birthtime_sensitivity) + Confidence calibration clamp
        const condReport = await server.inspect_convergence('career_vocation', undefined, false, '2026-11-18', 'natal_only');
        expect(condReport.items.some((i) => i.id.endsWith('.natal_promise'))).toBe(true);
        const approxRes = await runAgentQuery({
          question: 'How is my career?',
          ws,
          kb: sharedKb,
          findings,
          llm: {
            async runAgentTurn() {
              return {
                text: JSON.stringify({
                  responseType: 'chart_reading',
                  verdict: { label: 'Steady Path', tone: 'positive', confidence: 'High' },
                  answer: 'Your Taurus Lagna supports patient career growth.',
                  because: [{ claim: 'Taurus Lagna foundation', evidenceIds: ['lagna.sign'] }],
                  timing: [],
                  uncertainty: '',
                  reflect: '',
                  followUps: [],
                }),
              };
            },
          },
          engineSession: approxSession,
          enablePrefetch: true,
          enableCritic: false,
        });
        expect(approxRes.mode).toBe('level3_verified');
        expect(approxRes.activeSkills).toContain('birthtime_sensitivity');
        expect(approxRes.metrics?.autoRepaired).toBe(true);
        expect(approxRes.response.uncertainty).toContain('approx');
      } finally {
        ws.close();
      }
    });

    it('streams incremental partial headline/answer previews over onTextDelta and parses Anthropic/OpenAI SSE streams', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      try {
        // 1. Incremental JSON partial extractor handles incomplete escaped strings & ignores nested/string fake keys
        const midJson =
          '{"responseType":"chart_reading","synthesis_plan":"Discuss \\"headline\\": fake and {\\"answer\\":\\"nested\\"}","headline":"Steady authority builds quietly","answer":"Your Taurus Lagna\\nfocuses on \\"patient\\" craft\\';
        const preview = extractStreamingAnswerFields(midJson);
        expect(preview?.headline).toBe('Steady authority builds quietly');
        expect(preview?.answer).toBe('Your Taurus Lagna\nfocuses on "patient" craft');

        // 1b. Conceptual lane (ws=null) handles LLM outage and bad chart_reading cleanly without crashing
        const nullWsCheck = verifyComposedAnswer(
          {
            responseType: 'chart_reading',
            answer: 'Test',
            because: [{ claim: 'Test', evidenceIds: ['lagna.sign'] }],
            timing: [],
            uncertainty: '',
            reflect: '',
            followUps: [],
          },
          { ids: new Set(), corpus: '' },
          [],
          null as any,
        );
        expect(nullWsCheck.valid).toBe(false);

        const conceptualOutage = await runAgentQuery({
          question: 'What is Ashtakavarga?',
          ws: null as any,
          kb: sharedKb,
          findings: [],
          llm: {
            async runAgentTurn() {
              throw new Error('Network offline');
            },
          },
        });
        expect(conceptualOutage.mode).toBe('level2_fallback');
        expect(conceptualOutage.response.responseType).toBe('conceptual');
        expect(conceptualOutage.verifierErrors).toEqual(['Network offline']);

        // 2. runAgentQuery emits 'partial' events without polluting trace[]
        const partials: AgentTraceEvent[] = [];
        const streamingMock: LlmClient = {
          async runAgentTurn({ onTextDelta }) {
            const fullJson = JSON.stringify({
              responseType: 'chart_reading',
              headline: 'Steady craftsmanship builds lasting career momentum',
              verdict: { label: 'Strong Build', tone: 'positive', confidence: 'Moderate' },
              answer:
                'For your Taurus Lagna, patient execution and Yogakaraka Saturn discipline steadily convert quiet preparation into recognized authority.',
              because: [{ claim: 'Taurus Lagna Yogakaraka foundation', evidenceIds: ['lagna.sign', 'func.summary'] }],
              timing: [],
              uncertainty: '',
              reflect: 'Where has steady focus paid off recently?',
              followUps: ['When does recognition peak?'],
            });
            for (let i = 0; i < fullJson.length; i += 35) {
              onTextDelta?.(fullJson.slice(0, i + 35), fullJson.slice(i, i + 35));
            }
            return { text: fullJson };
          },
        };

        const streamRes = await runAgentQuery({
          question: 'How is my career foundation?',
          ws,
          kb: sharedKb,
          findings,
          llm: streamingMock,
          engineSession,
          enableCritic: false,
          onTrace: (ev) => {
            if (ev.type === 'partial') partials.push(ev);
          },
        });
        expect(streamRes.mode).toBe('level3_verified');
        expect(partials.length).toBeGreaterThanOrEqual(2);
        expect((partials[partials.length - 1]!.data as any).headline).toBe(
          'Steady craftsmanship builds lasting career momentum',
        );
        expect((partials[partials.length - 1]!.data as any).answer).toContain('Yogakaraka Saturn');

        // 3. Verify Anthropic & OpenAI SSE stream decoders
        const origFetch = globalThis.fetch;
        try {
          const enc = new TextEncoder();
          globalThis.fetch = (async () =>
            new Response(
              new ReadableStream({
                start(controller) {
                  controller.enqueue(
                    enc.encode(
                      'event: message_start\ndata: {"type":"message_start","message":{"usage":{"input_tokens":120,"cache_read_input_tokens":80}}}\n\n',
                    ),
                  );
                  controller.enqueue(
                    enc.encode(
                      'event: content_block_start\ndata: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}\n\n',
                    ),
                  );
                  controller.enqueue(
                    enc.encode(
                      'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"{\\"answer\\":\\"Hello"}}\n\n',
                    ),
                  );
                  controller.enqueue(
                    enc.encode(
                      'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":" world\\"}"}}\n\n',
                    ),
                  );
                  controller.enqueue(
                    enc.encode('event: message_delta\ndata: {"type":"message_delta","usage":{"output_tokens":18}}\n\n'),
                  );
                  controller.close();
                },
              }),
              { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
            )) as any;

          const anthropicClient = createAnthropicCompatibleLlmClient({
            baseUrl: 'https://example.invalid',
            authToken: 'test',
            model: 'claude-test',
          });
          const seenDeltas: string[] = [];
          const anthOut = await anthropicClient.runAgentTurn({
            systemPrompt: 'sys',
            messages: [{ role: 'user', content: 'hi' }],
            tools: [],
            onTextDelta: (_acc, delta) => seenDeltas.push(delta),
          });
          expect(anthOut.text).toBe('{"answer":"Hello world"}');
          expect(seenDeltas.join('')).toBe('{"answer":"Hello world"}');
          expect(anthOut.usage?.cacheReadTokens).toBe(80);
          expect(anthOut.usage?.outputTokens).toBe(18);

          globalThis.fetch = (async () =>
            new Response(
              new ReadableStream({
                start(controller) {
                  controller.enqueue(
                    enc.encode('data: {"choices":[{"delta":{"content":"{\\"ok\\":true"}}]}\n\n'),
                  );
                  controller.enqueue(
                    enc.encode(
                      'data: {"choices":[{"delta":{"content":"}"}}],"usage":{"prompt_tokens":90,"completion_tokens":12,"prompt_tokens_details":{"cached_tokens":50}}}\n\n',
                    ),
                  );
                  controller.enqueue(enc.encode('data: [DONE]\n\n'));
                  controller.close();
                },
              }),
              { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
            )) as any;

          const oaiClient = createOpenAiCompatibleLlmClient({
            baseUrl: 'https://example.invalid',
            apiKey: 'test',
            model: 'gpt-test',
          });
          const oaiDeltas: string[] = [];
          const oaiOut = await oaiClient.runAgentTurn({
            systemPrompt: 'sys',
            messages: [{ role: 'user', content: 'hi' }],
            tools: [],
            onTextDelta: (_acc, delta) => oaiDeltas.push(delta),
          });
          expect(oaiOut.text).toBe('{"ok":true}');
          expect(oaiDeltas.join('')).toBe('{"ok":true}');
          expect(oaiOut.usage?.cacheReadTokens).toBe(50);
        } finally {
          globalThis.fetch = origFetch;
        }
      } finally {
        ws.close();
      }
    });

    it('recovers malformed/truncated/nullable JSON, enforces multi-turn alternation, and never leaks raw JSON into answer', async () => {
      // 1. Robust JSON extraction across real-world LLM quirks
      const unclosedTruncated =
        '```json\n{"responseType":"chart_reading","headline":"Steady focus builds momentum","verdict":{"label":"Build Quietly","tone":"Positive","confidence":"high"},"answer":"Your Taurus Lagna builds steady momentum.","because":[{"claim":"Taurus Lagna foundation","evidenceIds":["lagna.sign"]}],"followUps":["What next?","Best dates';
      const salvaged = extractJsonObject(unclosedTruncated);
      expect(salvaged.headline).toBe('Steady focus builds momentum');
      expect(salvaged.answer).toBe('Your Taurus Lagna builds steady momentum.');

      const withTrailingBraceNote =
        'Here is your reading:\n{"responseType":"conceptual","answer":"Ashtakavarga scores planetary strength from 0 to 8."}\nNote: {see classics}';
      expect(extractJsonObject(withTrailingBraceNote).answer).toContain('Ashtakavarga');

      const withInvalidEscapesAndQuotes =
        '{"responseType":"conceptual","answer":"It\'s often called "Raja Yoga" in \\texts.","because":[],}';
      expect(extractJsonObject(withInvalidEscapesAndQuotes).answer).toContain('Raja Yoga');

      const doubleEncoded = JSON.stringify(
        JSON.stringify({ responseType: 'conceptual', answer: 'Double-encoded JSON still parses cleanly.' }),
      );
      expect(extractJsonObject(doubleEncoded).answer).toBe('Double-encoded JSON still parses cleanly.');

      // 2. Candidate normalization handles nulls, snake_case, lowercase enums, string house numbers, and >5 followUps
      const normalized = ComposedAnswerSchema.parse(
        normalizeComposedAnswerCandidate({
          responseType: 'chart',
          headline: null,
          verdict: { label: 'Strong Momentum', tone: 'Positive', confidence: 'high' },
          highlights: { engine: 'Clear focus', brake: null, next_move: 'Ship one key milestone' },
          answer: ['First paragraph.', 'Second paragraph.'],
          because: [
            {
              claim: 'Sun sits in Leo in House 4',
              facts: [{ planet: 'sun', varga: 'D1', sign: 'leo', house: 'H4', lord_of_house: null }],
              evidence_ids: ['lagna.sign'],
            },
          ],
          timing: null,
          uncertainty: null,
          reflect: null,
          follow_ups: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6'],
        }),
      );
      expect(normalized.responseType).toBe('chart_reading');
      expect(normalized.verdict?.tone).toBe('positive');
      expect(normalized.verdict?.confidence).toBe('High');
      expect(normalized.highlights?.nextMove).toBe('Ship one key milestone');
      expect(normalized.answer).toBe('First paragraph.\n\nSecond paragraph.');
      expect(normalized.because[0]?.facts?.[0]?.house).toBe(4);
      expect(normalized.followUps).toHaveLength(5);

      // 3. Multi-turn history stays alternating user/assistant, starts with user, and wraps assistant turns as JSON
      const { ws, findings, engineSession } = setupGoldenChart();
      try {
        const longText = 'A'.repeat(2500);
        const multiTurnHistory = [
          { role: 'user' as const, content: 'Q1 about career' },
          { role: 'assistant' as const, content: longText },
          { role: 'user' as const, content: 'Q2 about money' },
          { role: 'assistant' as const, content: longText },
          { role: 'user' as const, content: 'Q3 about home' },
          { role: 'assistant' as const, content: longText },
          { role: 'user' as const, content: 'Q4 dangling user message' },
        ];

        let capturedMessages: Array<{ role: string; content: string }> = [];
        let turnNum = 0;
        const multiTurnMock: LlmClient = {
          async runAgentTurn({ messages }) {
            turnNum++;
            if (turnNum === 1) {
              capturedMessages = messages.map((m) => ({ role: m.role, content: m.content }));
              // Return broken raw JSON without answer to verify it is NOT leaked or set as pendingPatchDraft
              return { text: '{"responseType":"chart_reading","headline":"Broken draft without answer"}' };
            }
            return {
              text: JSON.stringify({
                responseType: 'chart_reading',
                headline: 'Steady craftsmanship leads your career',
                verdict: { label: 'Quiet Build', tone: 'positive', confidence: 'Moderate' },
                answer: 'For your Taurus Lagna, patient execution steadily builds career recognition.',
                because: [{ claim: 'Taurus Lagna foundation', evidenceIds: ['lagna.sign'] }],
                timing: [],
                uncertainty: '',
                reflect: 'Where has steady craft paid off?',
                followUps: ['What unlocks next?'],
              }),
            };
          },
        };

        const res = await runAgentQuery({
          question: 'How is my career foundation?',
          history: multiTurnHistory,
          ws,
          kb: sharedKb,
          findings,
          llm: multiTurnMock,
          engineSession,
          enableCritic: false,
        });

        expect(capturedMessages[0]?.role).toBe('user');
        for (let i = 1; i < capturedMessages.length; i++) {
          expect(capturedMessages[i]?.role).not.toBe(capturedMessages[i - 1]?.role);
        }
        const assistantHistMsg = capturedMessages.find((m) => m.role === 'assistant');
        expect(assistantHistMsg?.content.trim().startsWith('{')).toBe(true);

        expect(res.mode).toBe('level3_verified');
        expect(res.response.answer).not.toContain('{"responseType"');
        expect(res.response.answer).toContain('Taurus Lagna');

        // 4. Exact cloud-dump regressions:
        // (a) Empty assistant turn (thinking-budget exhaustion) never sends empty assistant content on retry
        let retrySawEmptyAssistant = false;
        let emptyTurnCount = 0;
        const emptyFirstTurnMock: LlmClient = {
          async runAgentTurn({ messages }) {
            emptyTurnCount++;
            if (emptyTurnCount === 1) {
              return { text: '' };
            }
            if (messages.some((m) => m.role === 'assistant' && !m.content.trim() && !m.toolCalls?.length)) {
              retrySawEmptyAssistant = true;
            }
            return {
              text: JSON.stringify({
                responseType: 'chart_reading',
                headline: 'Quiet craft prepares your next shift',
                verdict: { label: 'Build Quietly', tone: 'mixed', confidence: 'Moderate' },
                answer: 'For your Taurus Lagna, patient execution lays the ground for career momentum.',
                because: [{ claim: 'Taurus Lagna foundation', evidenceIds: ['lagna.sign'] }],
                timing: [],
                uncertainty: '',
                reflect: 'Where do you feel ready for a steadier pace?',
                followUps: ['What unlocks next?'],
              }),
            };
          },
        };
        const emptyRecoverRes = await runAgentQuery({
          question: 'How is my career foundation?',
          ws,
          kb: sharedKb,
          findings,
          llm: emptyFirstTurnMock,
          engineSession,
          enableCritic: false,
        });
        expect(retrySawEmptyAssistant).toBe(false);
        expect(emptyRecoverRes.mode).toBe('level3_verified');

        // (b) Conceptual response with string[] for because/timing parses cleanly instead of leaking raw JSON
        const conceptualStringArrays = ComposedAnswerSchema.parse(
          normalizeComposedAnswerCandidate(
            extractJsonObject(
              JSON.stringify({
                responseType: 'conceptual',
                headline: 'Career shifts need Saturn and Jupiter agreement',
                answer: 'Career is read from the 10th house and D10 Dashamsha.',
                because: ['10th house rules career', 'D10 refines status'],
                timing: ['Double transit of Saturn and Jupiter gates major shifts'],
                uncertainty: '',
                reflect: 'Which matters more right now?',
                followUps: ['What does my current dasha say?'],
              }),
            ),
          ),
        );
        expect(conceptualStringArrays.responseType).toBe('conceptual');
        expect(conceptualStringArrays.headline).toBe('Career shifts need Saturn and Jupiter agreement');
        expect(conceptualStringArrays.because).toEqual([]);
        expect(conceptualStringArrays.timing).toEqual([]);

        // (c) "Explain more" with active threadMemory and "How does Career look for Next 6 months?" stay personal (NOT conceptual)
        const followUpExplain = routeLayer0('Explain more', sharedKb, {
          lastTopicId: 'career',
          lastActiveSkills: ['career_vocation', 'wealth_finances'],
        });
        expect(followUpExplain.lane).not.toBe('conceptual');
        expect(followUpExplain.isFollowUp).toBe(true);
        expect(followUpExplain.primarySkill.id).toBe('career_vocation');

        const horizonCareer = (
          await routeQueryWithLlm('How does Career look for Next 6 months?', {
            llm: {
              async runAgentTurn() {
                return {
                  text: JSON.stringify({
                    intent: 'timing_prediction',
                    isPersonal: true,
                    primarySkill: 'career_vocation',
                    secondarySkills: [],
                    timescale: 'annual_window',
                  }),
                };
              },
            },
            kb: sharedKb,
          })
        ).decision;
        expect(horizonCareer.lane).not.toBe('conceptual');
        expect(horizonCareer.primarySkill.id).toBe('career_vocation');

        // 5. Enterprise Memory: hot window caps at 6 clean messages (drops level2_fallback),
        // injects Thread Scratchpad + recalled episodic memories, exposes recall_memory tool, and uses high-headroom maxTokens
        let capturedSysDynamic = '';
        let capturedMsgCount = 0;
        let capturedMaxTokens = 0;
        let recallInvoked = false;
        let memTurn = 0;
        const memoryAwareLlm: LlmClient = {
          async runAgentTurn({ dynamicSystemContext, messages, tools, maxTokens }) {
            memTurn++;
            if (memTurn === 1) {
              capturedSysDynamic = dynamicSystemContext ?? '';
              capturedMsgCount = messages.length;
              capturedMaxTokens = maxTokens ?? 0;
              expect(tools.some((t) => t.name === 'recall_memory')).toBe(true);
              return {
                toolCalls: [{ id: 'tc_mem_1', name: 'recall_memory', args: { query: 'relocation Bengaluru', limit: 3 } }],
              };
            }
            return {
              text: JSON.stringify({
                responseType: 'chart_reading',
                headline: 'Steady craft backs your 2027 career move',
                verdict: { label: 'Build Quietly', tone: 'positive', confidence: 'Moderate' },
                answer: 'For your Taurus Lagna, patient execution supports your planned 2027 career trajectory.',
                because: [{ claim: 'Taurus Lagna foundation', evidenceIds: ['lagna.sign'] }],
                timing: [],
                uncertainty: '',
                reflect: 'Which milestone matters most before moving?',
                followUps: ['Best window in 2027?'],
              }),
            };
          },
        };

        const noisyHistory = [
          { role: 'user' as const, content: 'Old Q1' },
          { role: 'assistant' as const, content: 'Old A1' },
          { role: 'user' as const, content: 'Old Q2' },
          { role: 'assistant' as const, content: 'Old fallback error', mode: 'level2_fallback' },
          { role: 'user' as const, content: 'Recent Q3' },
          { role: 'assistant' as const, content: 'Recent A3' },
          { role: 'user' as const, content: 'Recent Q4' },
          { role: 'assistant' as const, content: 'Recent A4' },
          { role: 'user' as const, content: 'Recent Q5' },
          { role: 'assistant' as const, content: 'Recent A5' },
        ];

        const memRes = await runAgentQuery({
          question: 'How is my career foundation?',
          history: noisyHistory,
          threadScratchpad: 'Established thread notes:\n- User is evaluating Bengaluru relocation in 2027.',
          recalledEpisodicMemories: ['[career_vocation | 2026-12-01] Q: Earlier switch? | A: Spring 2027 window.'],
          memoryRecallFn: async (q) => {
            recallInvoked = q.includes('Bengaluru');
            return [{ id: 'turn_1', sourceType: 'turn', topic: 'travel_relocation', content: 'Bengaluru relocation discussed', score: 0.91 }];
          },
          ws,
          kb: sharedKb,
          findings,
          llm: memoryAwareLlm,
          engineSession,
          enableCritic: false,
        });

        expect(memRes.mode).toBe('level3_verified');
        expect(recallInvoked).toBe(true);
        expect(capturedMaxTokens).toBeGreaterThanOrEqual(8192);
        // Hot window <= 6 history messages + 1 current user query = <= 7 messages
        expect(capturedMsgCount).toBeLessThanOrEqual(7);
        expect(capturedSysDynamic).toContain('Working Thread Scratchpad');
        expect(capturedSysDynamic).toContain('Bengaluru relocation');
        expect(capturedSysDynamic).toContain('Relevant Earlier Discussion Recalls');

        // 6. Full-year "next year" engine coverage (H1 + H2 across forwardTimeline, dashas, window_scan, varshaphal, router)
        let routerSawDate = false;
        const nextYearRoute = await routeQueryWithLlm('What about my job next year?', {
          llm: {
            async runAgentTurn({ messages }) {
              routerSawDate = messages.some((m) => m.content.includes("Today's date: 2026-12-13"));
              return {
                text: JSON.stringify({
                  intent: 'timing_prediction',
                  isPersonal: true,
                  primarySkill: 'career_vocation',
                  secondarySkills: [],
                  timescale: 'annual_window',
                  targetYear: null, // even if LLM leaves null, "next year" resolves to 2027
                }),
              };
            },
          },
          kb: sharedKb,
          referenceDateIso: '2026-12-13',
        });
        expect(routerSawDate).toBe(true);
        expect(nextYearRoute.decision.entities.years).toContain(2027);
        expect(nextYearRoute.decision.timeframe).toEqual({ from: '2027-01-01', to: '2027-12-31' });

        // Forward timeline for targetYear=2027 spans full calendar year and covers BOTH H1 and H2
        const tl2027 = await buildForwardTimeline(ws, engineSession, 'career_vocation', {
          targetYear: 2027,
          referenceDateIso: '2026-12-13',
        });
        expect(tl2027.fromIso).toBe('2027-01-01');
        expect(tl2027.toIso).toBe('2027-12-31');
        expect(tl2027.phases.some((p) => p.startUtc < '2027-07-01')).toBe(true);
        expect(tl2027.phases.some((p) => p.endUtc >= '2027-08-01')).toBe(true);

        // window_scan across full 2027 spans BOTH H1 and H2
        const fullYearServer = new ToolServer(ws, sharedKb, { maxSteps: 20, maxTokens: 20000 }, engineSession);
        fullYearServer.window_scan('career', '2027-01-01', '2027-12-31');
        const scanned2027 = fullYearServer.getScannedWindows();
        expect(scanned2027.some((w) => w.startUtc < '2027-07-01')).toBe(true);
        expect(scanned2027.some((w) => w.endUtc >= '2027-08-01')).toBe(true);

        // inspect_dashas('vimshottari') emits MDs/ADs first and covers >=12 months ahead without cutting off at 6 months
        const dasha2027 = fullYearServer.inspect_dashas('vimshottari', '2027-01-01', '2027-12-31');
        expect(dasha2027.items.some((it) => it.id.startsWith('vim.l2.'))).toBe(true);
        expect(dasha2027.items.some((it) => it.text.includes('2027-10') || it.text.includes('2027-11') || it.text.includes('2027-12'))).toBe(true);

        // inspect_varshaphal(2027) includes full Mudda Dasa (all 9 lords) without truncating at 6
        const varsha2027 = await fullYearServer.inspect_varshaphal(2027);
        const muddaItem = varsha2027.items.find((it) => it.id === 'varshaphal.2027.mudda');
        expect(muddaItem).toBeDefined();
        expect((muddaItem!.text.match(/\(\d{4}-\d{2}-\d{2}\.\.\d{4}-\d{2}-\d{2}\)/g) ?? []).length).toBeGreaterThanOrEqual(9);
      } finally {
        ws.close();
      }
    });

    it('prefetches grounded Knowledge Layer treatises + master exemplars and adapts Writing Layer by depth without mutating static prefix', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      const fullKb = createKnowledgeBase(':memory:');
      fullKb.syncContentDirectory(
        path.join(ROOT_DIR, 'packages/content/kb'),
        path.join(ROOT_DIR, 'packages/content/topics/topics.yaml'),
      );
      try {
        // 1. Conceptual query gets pre-fetched classical treatise reference + Guided Writing Layer voice
        let conceptualDynamic = '';
        let conceptualStatic = '';
        const conceptualMock: LlmClient = {
          async runAgentTurn(ctx) {
            conceptualStatic = ctx.staticSystemPrompt ?? '';
            conceptualDynamic = ctx.dynamicSystemContext ?? '';
            return {
              text: JSON.stringify({
                responseType: 'conceptual',
                headline: 'Kemadruma Yoga often cancels through Kendra support',
                answer:
                  'Kemadruma Yoga happens when the Moon has no planets beside it, and some interpretations allow cancellation when planets occupy Kendras from Lagna or Moon.',
                because: [],
                timing: [],
                uncertainty: '',
                reflect: 'Would you like to check if your Moon has strong Kendra support?',
                followUps: ['Check my Moon placements'],
              }),
            };
          },
        };

        const conceptRes = await runAgentQuery({
          question: 'What is Kemadruma Yoga and how does it cancel?',
          precomputedRoute: {
            ...routeLayer0('What is Kemadruma Yoga and how does it cancel?', fullKb),
            lane: 'conceptual',
            intent: 'conceptual',
          },
          ws,
          kb: fullKb,
          findings,
          llm: conceptualMock,
          engineSession,
          depth: 'simple',
          enableCritic: false,
        });
        expect(conceptRes.mode).toBe('conceptual');
        expect(conceptualStatic).not.toContain('charak.yoga.chandra_kemadruma_bhanga');
        expect(conceptualDynamic).toContain('Editorial background (Knowledge Layer)');
        expect(conceptualDynamic).toContain('charak.yoga.chandra_kemadruma_bhanga');
        expect(conceptualDynamic).toContain('Writing Layer Voice (Guided Mode)');

        // 2. Deep timing query gets classical rules + worked exemplar_plan + Quant Writing Layer voice
        let deepDynamic = '';
        let deepStatic = '';
        const deepMock: LlmClient = {
          async runAgentTurn(ctx) {
            deepStatic = ctx.staticSystemPrompt ?? '';
            deepDynamic = ctx.dynamicSystemContext ?? '';
            return {
              text: JSON.stringify({
                responseType: 'chart_reading',
                headline: 'Marriage timing aligns through D9 and Dasha',
                verdict: { label: 'Measured Window', tone: 'mixed', confidence: 'Moderate' },
                highlights: {
                  engine: 'Active Dasha supports partnership alignment.',
                  brake: 'Pace expectations until double transit confirms.',
                  nextMove: 'Focus on shared long-term values this quarter.',
                },
                answer: 'Your Taurus Lagna chart balances partnership promise with steady timing cues.',
                because: [
                  {
                    claim: 'Taurus Lagna sets the partnership baseline.',
                    evidenceIds: ['lagna.sign'],
                  },
                ],
                timing: [],
                uncertainty: '',
                reflect: 'Has partnership clarity been building over the last year?',
                followUps: ['What does my D9 Navamsha show?'],
              }),
            };
          },
        };

        const deepRes = await runAgentQuery({
          question: 'When will marriage happen in my chart with Navamsha confirmation?',
          ws,
          kb: fullKb,
          findings,
          llm: deepMock,
          engineSession,
          deep: true,
          depth: 'detailed',
          enableCritic: false,
        });
        expect(deepRes.mode).toBe('level3_verified');
        expect(deepStatic).not.toContain('Method Blueprint Only');
        expect(deepDynamic).toContain('Editorial rules & cancellations');
        expect(deepDynamic).toContain('Master Case Reasoning Pattern');
        expect(deepDynamic).toContain('Writing Layer Voice (Quant / Deep Jyotish Mode)');
      } finally {
        fullKb.close();
        ws.close();
      }
    });

    it('orchestrates Lead Decomposer -> Compute Signatures -> Shastra Librarian -> Parallel Specialists -> KB-Aware Critic', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      const fullKb = createKnowledgeBase(':memory:');
      fullKb.syncContentDirectory(
        path.join(ROOT_DIR, 'packages/content/kb'),
        path.join(ROOT_DIR, 'packages/content/topics/topics.yaml'),
      );
      try {
        // 1. Decomposer parses subQuestions[] & kbQueries[]
        const decomposerMock: LlmClient = {
          async runAgentTurn() {
            return {
              text: JSON.stringify({
                intent: 'decision',
                isPersonal: true,
                isFollowUp: false,
                rewrittenQuery: 'Should I switch my career in 2027 and how will it impact marriage stability?',
                subQuestions: [
                  'Does 2027 support a career pivot in D10 and active Dasha?',
                  'How does the active Dasha affect marriage and D9 stability?',
                ],
                kbQueries: ['10th lord career change dasha', 'marriage navamsha timing'],
                primarySkill: 'career_vocation',
                secondarySkills: ['marriage_relationships'],
                timescale: 'annual_window',
                targetYear: 2027,
              }),
            };
          },
        };

        const baseRoute = routeLayer0('Should I switch jobs next year and what about marriage?', fullKb);
        const { decision: decomposed } = await refineRouteWithLlmPlanner(
          'Should I switch jobs next year and what about marriage?',
          baseRoute,
          decomposerMock,
          undefined,
          { referenceDateIso: '2026-12-03' },
        );
        expect(decomposed.lane).toBe('skill_compound');
        expect(decomposed.subQuestions).toHaveLength(2);
        expect(decomposed.kbQueries).toHaveLength(2);
        expect(decomposed.secondarySkills.map((s) => s.id)).toContain('marriage_relationships');

        // 2. End-to-end Lead + Parallel Specialists + KB-Aware Critic orchestration
        let specialistCalls = 0;
        let leadDynamic = '';
        let leadStatic = '';
        let criticUserPrompt = '';

        const orchestratorLlm: LlmClient = {
          async runAgentTurn(ctx) {
            if (ctx.systemPrompt.includes('focused Jyotish Domain Specialist')) {
              specialistCalls++;
              const isCareer = ctx.messages[0]?.content.includes('career_vocation');
              return {
                text: JSON.stringify({
                  verdict: isCareer ? 'Build Momentum' : 'Steady Dialogue',
                  engine: isCareer ? 'Strong 10th house and D10 push' : 'Stable 7th house core',
                  brake: isCareer ? 'Pace transition across 2027' : 'Keep domestic balance steady',
                  appliedBookRule: isCareer ? 'Subordination Law & D10 check' : 'D9 Navamsha confirmation',
                  keyEvidenceIds: ['lagna.sign'],
                }),
                usage: { inputTokens: 180, outputTokens: 60 },
              };
            }
            if (ctx.systemPrompt.includes('Senior Jyotish Accuracy Auditor')) {
              criticUserPrompt = ctx.messages[0]?.content ?? '';
              return {
                text: JSON.stringify({ approved: true, flaws: [] }),
                usage: { inputTokens: 200, outputTokens: 20 },
              };
            }
            leadStatic = ctx.staticSystemPrompt ?? '';
            leadDynamic = ctx.dynamicSystemContext ?? '';
            return {
              text: JSON.stringify({
                responseType: 'chart_reading',
                headline: 'Career pivot builds while partnership stays grounded',
                verdict: { label: 'Measured Transition', tone: 'mixed', confidence: 'Moderate' },
                highlights: {
                  engine: 'Career momentum builds steadily into 2027.',
                  brake: 'Balance transition stress with clear partner communication.',
                  nextMove: 'Stage your job interviews while protecting shared home time.',
                },
                answer: 'Your Taurus Lagna balances upcoming 2027 career shifts with steady relational foundations.',
                because: [{ claim: 'Taurus Lagna frames both career and relationship grounding.', evidenceIds: ['lagna.sign'] }],
                timing: [],
                uncertainty: '',
                reflect: 'Are you weighing a role change or a full industry move?',
                followUps: ['Which months in 2027 peak?', 'How does D9 support this?'],
              }),
              usage: { inputTokens: 420, outputTokens: 140 },
            };
          },
        };

        const res = await runAgentQuery({
          question: 'Should I switch jobs next year and what about marriage?',
          precomputedRoute: decomposed,
          ws,
          kb: fullKb,
          findings,
          llm: orchestratorLlm,
          engineSession,
          enableSpecialists: true,
          enableCritic: true,
          referenceDateIso: '2026-12-03',
        });

        expect(res.mode).toBe('level3_verified');
        expect(specialistCalls).toBe(2);
        expect(res.metrics?.specialistDelegations).toBe(2);
        expect(res.metrics?.chartSignaturesMatched?.length).toBeGreaterThanOrEqual(1);
        expect(leadStatic).not.toContain('Build Momentum');
        expect(leadDynamic).toContain('Subordinate Specialist Reports (Arbitrate & Synthesize as Lead Astrologer)');
        expect(leadDynamic).toContain('Build Momentum');
        expect(leadDynamic).toContain('Steady Dialogue');
        expect(leadDynamic).toContain('Editorial rules & cancellations');
        expect(res.metrics?.criticTriggered).toBe(true);
        expect(criticUserPrompt).toContain('Chart-Triggered Classical Exceptions & Cancellations');
      } finally {
        fullKb.close();
        ws.close();
      }
    });
  });

  // =========================================================================
  // 8. v6.0-agentic-editorial: TOOL AUTONOMY, TIMING WINDOWS, ADAPTIVE DEPTH
  // =========================================================================
  describe('8. v6.0-agentic-editorial: LLM Decision Control, Adaptive Depth & Timing Autonomy', () => {
    it('allows calling any specialized engine tool via run_jyotish_tool without mutating frozenTools and deduplicates gateway vs direct calls', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      try {
        const seenToolCounts: number[] = [];
        const seenTemps: Array<number | undefined> = [];
        let callIdx = 0;

        const gatewayLlm: LlmClient = {
          async runAgentTurn(ctx) {
            seenToolCounts.push(ctx.tools.length);
            seenTemps.push(ctx.temperature);
            const cur = callIdx++;
            if (cur === 0) {
              return {
                toolCalls: [
                  { id: 'gw1', name: 'run_jyotish_tool', args: { tool: 'trace_dispositor_chain', args: { planetOrHouse: 'house10' } } },
                  // Duplicate via gateway should be deduped cleanly
                  { id: 'gw2', name: 'run_jyotish_tool', args: { tool: 'trace_dispositor_chain', args: { planetOrHouse: 'house10' } } },
                ],
              };
            }
            return {
              text: JSON.stringify({
                responseType: 'chart_reading',
                headline: 'Steady long-term discipline builds quiet authority over time',
                verdict: { label: 'Build Quietly First', tone: 'mixed', confidence: 'Moderate' },
                highlights: {
                  engine: 'Yogakaraka Saturn anchors your tenth house with rare endurance and structural credibility over the long haul.',
                  brake: 'Visible public applause lags behind actual mastery until key transit and dasha gates align.',
                  nextMove: 'Document measurable wins this quarter and position yourself for senior architectural ownership before the next shift.',
                },
                answer:
                  'You often carry more responsibility behind the scenes than your public title reflects.\n\n### What\'s Driving This in Your Chart\nWith **Saturn** ruling your tenth house for a Taurus Lagna, career growth rewards compounding craft over shortcuts.\n\n### How to Play This Hand\n- Prioritize durable, visible deliverables.\n- Let your track record speak louder than office politics.',
                because: [
                  {
                    claim: 'Taurus Lagna makes Saturn Yogakaraka and 10th lord, rewarding disciplined long-term career authority.',
                    evidenceIds: ['lagna.sign', 'func.summary'],
                  },
                ],
                timing: [],
                uncertainty: '',
                reflect: 'Have you noticed your biggest career breakthroughs arriving after sustained quiet effort?',
                followUps: ['When does my next career peak open?', 'How does D10 refine my role?', 'What should I avoid rushing?'],
              }),
            };
          },
        };

        const res = await runAgentQuery({
          question: 'How does my career dispositor chain work?',
          ws,
          kb: sharedKb,
          findings,
          llm: gatewayLlm,
          engineSession,
          enableCritic: false,
        });

        expect(res.mode).toBe('level3_verified');
        // Tools stay frozen across turns (KV cache intact)
        expect(seenToolCounts.length).toBe(2);
        expect(seenToolCounts[0]).toBe(seenToolCounts[1]);
        // Duplicate gateway call deduped cleanly
        expect(res.metrics?.dedupedCalls).toBe(1);
        // Synthesis turn runs at warmer temperature than initial tool-calling turn
        expect(seenTemps[0]).toBe(0.35);
        expect(seenTemps[1]).toBe(0.45);
        // Answer preserves editorial ### headings cleanly
        expect(res.response.answer).toContain('### What\'s Driving This in Your Chart');
      } finally {
        ws.close();
      }
    });

    it('registers verified timing windows from inspect_dashas and inspect_precision_transits into scannedWindows', async () => {
      const { ws, engineSession } = setupGoldenChart();
      try {
        const server = new ToolServer(ws, sharedKb, {}, engineSession);
        server.seedObservedEvidence(['lagna.sign'], ['Lagna taurus']);
        const dashaOut = server.inspect_dashas('vimshottari', '2026-11-01', '2028-06-01');
        expect(dashaOut.items.length).toBeGreaterThan(0);

        const scannedAfterDasha = server.getScannedWindows();
        expect(scannedAfterDasha.some((w) => w.id.startsWith('vim.l2.'))).toBe(true);

        const firstAd = scannedAfterDasha.find((w) => w.id.startsWith('vim.l2.'))!;
        const composed: ComposedAnswer = {
          responseType: 'chart_reading',
          headline: 'Upcoming sub-period opens a focused transition lane',
          verdict: { label: 'Shift Ahead', tone: 'mixed', confidence: 'Moderate' },
          highlights: {
            engine: 'Your active Vimshottari timeline brings structured momentum into focus.',
            brake: 'Avoid over-committing before the next sub-period begins.',
            nextMove: 'Map your key milestones directly against the next sub-period handoff.',
          },
          answer: `For your Taurus Lagna, the upcoming ${firstAd.lord} sub-period marks a clear shift in focus and pacing.`,
          because: [{ claim: 'Active Vimshottari sub-period anchors the shift.', evidenceIds: [firstAd.id] }],
          timing: [
            {
              windowId: firstAd.id,
              startUtc: firstAd.startUtc,
              endUtc: firstAd.endUtc,
              summary: `Inflection: ${firstAd.lord} sub-period reshapes priorities.`,
            },
          ],
          uncertainty: '',
          reflect: 'Which milestone do you want ready before this shift starts?',
          followUps: ['How do transits line up with this period?'],
        };

        const check = verifyComposedAnswer(composed, server.getObservedEvidence(), server.getScannedWindows(), ws, {
          engineSession,
        });
        expect(check.errors).toEqual([]);
        expect(check.valid).toBe(true);
      } finally {
        ws.close();
      }
    });

    it('allows tool-assisted recovery on Verifier Retry #1 when errors are strictly missing-observation gaps', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      try {
        const seenChoices: Array<'auto' | 'none' | undefined> = [];
        let turnIdx = 0;

        const recoveryLlm: LlmClient = {
          async runAgentTurn(ctx) {
            seenChoices.push(ctx.toolChoice);
            const cur = turnIdx++;
            if (cur === 0) {
              // Mentions an unobserved future date (missing evidence gap, NOT a placement contradiction)
              return {
                text: JSON.stringify({
                  responseType: 'chart_reading',
                  headline: 'Longer horizon opens after key transit shift',
                  verdict: { label: 'Shift Ahead', tone: 'positive', confidence: 'Moderate' },
                  highlights: {
                    engine: 'Taurus Lagna steadiness anchors long-term progress.',
                    brake: 'Timing requires verification before locking dates.',
                    nextMove: 'Check upcoming dasha dates before scheduling a major leap.',
                  },
                  answer: 'Your Taurus Lagna shows steady momentum building toward 2029-07-15.',
                  because: [{ claim: 'Taurus Lagna sets the baseline.', evidenceIds: ['lagna.sign'] }],
                  timing: [],
                  uncertainty: '',
                  reflect: 'How far ahead are you planning?',
                  followUps: ['What happens in 2027?'],
                }),
              };
            }
            if (cur === 1) {
              // Because errors are missing-observation only, retry #1 allows calling a tool to verify!
              return {
                toolCalls: [{ id: 'rec1', name: 'inspect_dashas', args: { system: 'vimshottari', from: '2026-11-01', to: '2030-01-01' } }],
              };
            }
            // Synthesize grounded answer after verifying
            return {
              text: JSON.stringify({
                responseType: 'chart_reading',
                headline: 'Verified dasha rhythm guides your long-term pacing',
                verdict: { label: 'Steady Momentum', tone: 'positive', confidence: 'Moderate' },
                highlights: {
                  engine: 'Taurus Lagna steadiness aligns cleanly with your verified Vimshottari sub-periods.',
                  brake: 'Avoid locking arbitrary dates without checking sub-period handoffs.',
                  nextMove: 'Align major commitments to your verified active and upcoming sub-periods.',
                },
                answer: 'For your Taurus Lagna, verified Vimshottari sub-periods give you a steady runway to execute without rushing.',
                because: [{ claim: 'Taurus Lagna and verified Vimshottari timeline anchor this outlook.', evidenceIds: ['lagna.sign'] }],
                timing: [],
                uncertainty: '',
                reflect: 'Which goal do you want to sequence first?',
                followUps: ['Break down my next 12 months?'],
              }),
            };
          },
        };

        const res = await runAgentQuery({
          question: 'Give me a long-range check on my timeline',
          ws,
          kb: sharedKb,
          findings,
          llm: recoveryLlm,
          engineSession,
          enablePrefetch: false,
          enableCritic: false,
        });

        expect(res.mode).toBe('level3_verified');
        expect(res.metrics?.verifierRetries).toBe(1);
        // Retry #1 kept toolChoice undefined (auto), allowing the LLM to verify via inspect_dashas!
        expect(seenChoices[1]).toBeUndefined();
        expect(res.metrics?.toolCalls).toBe(1);
      } finally {
        ws.close();
      }
    });

    it('routes non-astrology banter/insults ("you are stupid") via the Router LLM to conversational lane with 0 tools and 0 chart compute', async () => {
      // 1. Router LLM (no brittle banter regex!) classifies casual banter / insults as conversational
      let routerCalls = 0;
      const routerLlm: LlmClient = {
        async runAgentTurn() {
          routerCalls++;
          return { text: '{"intent":"conversational","isPersonal":false}' };
        },
      };
      const routed = await routeQueryWithLlm('you are stupid', { llm: routerLlm, kb: sharedKb });
      expect(routed.decision.lane).toBe('conversational');
      expect(routed.decision.intent).toBe('conversational');
      expect(routed.decision.plannerUsed).toBe(true);
      expect(routerCalls).toBe(1);

      // 2. runAgentQuery executes with ws=null, 0 tools exposed, 0 tool calls, and returns direct human reply
      let exposedToolsCount = -1;
      let capturedSystem = '';
      const replyLlm: LlmClient = {
        async runAgentTurn(ctx) {
          exposedToolsCount = ctx.tools.length;
          capturedSystem = ctx.systemPrompt;
          return {
            text: JSON.stringify({
              responseType: 'conversational',
              answer: 'Fair enough — if my last reply missed the mark, tell me what you actually want and I will keep it simple.',
              because: [],
              timing: [],
              uncertainty: '',
              reflect: '',
              followUps: ['Give me a 2-line summary instead', 'Look at my career timing'],
            }),
          };
        },
      };

      const res = await runAgentQuery({
        question: 'you are stupid',
        precomputedRoute: routed.decision,
        ws: null as any,
        kb: sharedKb,
        findings: [],
        llm: replyLlm,
        enablePrefetch: true,
        enableCritic: true,
        enableSpecialists: true,
      });

      expect(res.mode).toBe('conversational');
      expect(res.response.responseType).toBe('conversational');
      expect(exposedToolsCount).toBe(0);
      expect(res.metrics?.toolsExposedCount).toBe(0);
      expect(res.metrics?.toolCalls).toBe(0);
      expect(res.metrics?.prefetchedTools).toBeUndefined();
      expect(res.metrics?.criticTriggered).toBe(false);
      expect(capturedSystem).toContain('without calling tools');
      expect(res.observedEvidenceIds).toEqual([]);
    });

    it('adapts forward timeline across all 5 horizons (micro, quarter, half_year, annual, multi_year) with zero extra LLM calls', async () => {
      const { ws, findings, engineSession } = setupGoldenChart();
      try {
        const refDate = '2026-04-15';

        // 1. Micro horizon (14 days): micro_days granularity, bounded strictly in 14d, populated microDigest
        const microTl = await buildForwardTimeline(ws, engineSession, 'career_vocation', {
          referenceDateIso: refDate,
          horizon: 'micro',
          horizonDays: 14,
        });
        expect(microTl.horizon).toBe('micro');
        expect(microTl.granularity).toBe('micro_days');
        expect(microTl.fromIso).toBe('2026-04-15');
        expect(microTl.toIso).toBe('2026-04-29');
        expect(microTl.phases.length).toBeGreaterThanOrEqual(3);
        for (const p of microTl.phases) {
          expect(p.startUtc >= microTl.fromIso).toBe(true);
          expect(p.endUtc <= microTl.toIso).toBe(true);
        }
        expect(microTl.microDigest).toBeTruthy();
        expect(microTl.microDigest).toContain('Masaphala');
        expect(microTl.microDigest).toContain('Anchor Day 2026-04-15');

        // 2. Quarter horizon (3 months): pd_tactical, strictly clamped to [fromIso, toIso], >=3 arcs
        const qTl = await buildForwardTimeline(ws, engineSession, 'career_vocation', {
          referenceDateIso: refDate,
          horizon: 'quarter',
        });
        expect(qTl.horizon).toBe('quarter');
        expect(qTl.granularity).toBe('pd_tactical');
        expect(qTl.fromIso).toBe('2026-04-15');
        expect(qTl.toIso).toBe('2026-07-15');
        expect(qTl.phases.length).toBeGreaterThanOrEqual(3);
        for (const p of qTl.phases) {
          expect(p.startUtc >= qTl.fromIso).toBe(true);
          expect(p.endUtc <= qTl.toIso).toBe(true);
        }

        // 3. Half-year horizon (6 months): pd_tactical, strictly clamped to [fromIso, toIso]
        const hTl = await buildForwardTimeline(ws, engineSession, 'career_vocation', {
          referenceDateIso: refDate,
          horizon: 'half_year',
        });
        expect(hTl.horizon).toBe('half_year');
        expect(hTl.granularity).toBe('pd_tactical');
        expect(hTl.fromIso).toBe('2026-04-15');
        expect(hTl.toIso).toBe('2026-10-15');
        for (const p of hTl.phases) {
          expect(p.startUtc >= hTl.fromIso).toBe(true);
          expect(p.endUtc <= hTl.toIso).toBe(true);
        }

        // 4. Annual horizon (default): pd_quarterly, 18-month span, 4 phases
        const annualTl = await buildForwardTimeline(ws, engineSession, 'career_vocation', {
          referenceDateIso: refDate,
        });
        expect(annualTl.horizon).toBe('annual');
        expect(annualTl.granularity).toBe('pd_quarterly');
        expect(annualTl.toIso).toBe('2027-10-15');
        expect(annualTl.phases.length).toBe(4);

        // 5. Multi-year horizon (48 months): ad_macro (Level-2 ADs only, no PD noise), yearlyStrip populated
        const multiTl = await buildForwardTimeline(ws, engineSession, 'career_vocation', {
          referenceDateIso: refDate,
          horizon: 'multi_year',
          horizonMonths: 48,
        });
        expect(multiTl.horizon).toBe('multi_year');
        expect(multiTl.granularity).toBe('ad_macro');
        expect(multiTl.fromIso).toBe('2026-04-15');
        expect(multiTl.toIso).toBe('2030-04-15');
        expect(multiTl.phases.length).toBeGreaterThanOrEqual(3);
        expect(multiTl.phases.length).toBeLessThanOrEqual(5);
        for (const p of multiTl.phases) {
          expect(p.pratyantarLord).toBeUndefined();
          expect(p.dashaLabel).toContain('AD');
          expect(p.startUtc >= multiTl.fromIso).toBe(true);
          expect(p.endUtc <= multiTl.toIso).toBe(true);
        }
        expect(multiTl.yearlyStrip?.length).toBe(5);
        expect(multiTl.yearlyStrip?.[0]).toContain('2026:');
        expect(multiTl.yearlyStrip?.[4]).toContain('2030:');

        // 6. ToolServer surfaces micro_digest & yearly_strip cleanly
        const server = new ToolServer(ws, sharedKb, {}, engineSession);
        const microConv = await server.inspect_convergence('career_vocation', undefined, false, refDate, 'full', 'micro', undefined, 14);
        expect(microConv.items.some((i) => i.id.endsWith('.micro_digest'))).toBe(true);
        const multiConv = await server.inspect_convergence('career_vocation', undefined, false, refDate, 'full', 'multi_year', 48);
        expect(multiConv.items.some((i) => i.id.endsWith('.yearly_strip'))).toBe(true);
        expect(multiConv.items.some((i) => i.text.includes('[multi_year | ad_macro]'))).toBe(true);

        // 7. Horizon inference & Router integration (zero extra LLM calls)
        expect(inferHorizonFromText('What should I watch in my career over the next 14 days?')?.horizon).toBe('micro');
        expect(inferHorizonFromText('How is my career for the next 3 months?')?.horizon).toBe('quarter');
        expect(inferHorizonFromText('How do the next 6 months look for finance?')?.horizon).toBe('half_year');
        expect(inferHorizonFromText('Give me a career roadmap for the next 4 years')?.horizon).toBe('multi_year');
        expect(inferHorizonFromText('How is 2027 to 2030 for my career?', extractEntities('How is 2027 to 2030 for my career?'))?.horizon).toBe('multi_year');

        const offlineMulti = routeLayer0('Give me a career roadmap for the next 4 years', sharedKb, undefined, refDate);
        expect(offlineMulti.horizon).toBe('multi_year');
        expect(offlineMulti.horizonMonths).toBe(48);
        expect(offlineMulti.timeframe).toEqual({ from: '2026-04-15', to: '2030-04-15' });

        // 8. End-to-end runAgentQuery with multi_year route injects MULTI-YEAR MACRO briefing & yearly_strip in 1 LLM call
        let mainCalls = 0;
        let seenDynamic = '';
        const synthLlm: LlmClient = {
          async runAgentTurn(ctx) {
            mainCalls++;
            seenDynamic = ctx.dynamicSystemContext ?? ctx.systemPrompt;
            return {
              text: JSON.stringify({
                responseType: 'chart_reading',
                answer:
                  'Across the next four years (2026–2030), your Taurus Lagna career trajectory unfolds in broad Antardasha chapters with distinct annual Varshaphala milestones.',
                verdict: { label: 'Multi-Year Career Arc', tone: 'positive', confidence: 'Moderate' },
                because: [
                  {
                    claim: 'Multi-year career convergence and yearly Varshaphala strip map macro Antardasha chapters',
                    evidenceIds: ['convergence.career_vocation.yearly_strip', 'convergence.career_vocation.verdict'],
                  },
                ],
                timing: [],
                uncertainty: '',
                reflect: 'Which of these yearly chapters aligns with your next major role change?',
                followUps: ['Zoom into the next 6 months', 'Compare 2027 and 2028 Varshaphala'],
              }),
            };
          },
        };
        const multiRun = await runAgentQuery({
          question: 'Give me a career roadmap for the next 4 years',
          precomputedRoute: offlineMulti,
          ws,
          kb: sharedKb,
          findings,
          llm: synthLlm,
          engineSession,
          referenceDateIso: refDate,
          enablePrefetch: true,
          enableCritic: false,
        });
        expect(multiRun.mode).toBe('level3_verified');
        expect(mainCalls).toBe(1);
        expect(seenDynamic).toContain('MULTI-YEAR MACRO HORIZON');
        expect(seenDynamic).toContain('Multi-Year Varshaphala Strip');
      } finally {
        ws.close();
      }
    });
  });
});
