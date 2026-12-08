import crypto from 'node:crypto';
import { computeTransits, julianDayUt } from '@astro/engine';
import { buildChartWorkspace } from '@astro/facts';
import { evaluateRules } from '@astro/rules';
import { EngineSession } from '@astro/tools';
import {
  routeLayer0,
  runAgentQuery,
  type AskResult,
  type SkillId,
  type ThreadWorkingMemory,
} from '@astro/agent';
import type { AppRouter } from '../router/router.js';
import type { ServerContext } from '../types.js';

const MAX_QUESTION_CHARS = 2000;
const RATE_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 20;
const MAX_CONCURRENT_PER_CLIENT = 3;

function normalizeConceptualQuery(q: string): string {
  return q
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hashConceptualQuery(q: string): string {
  return crypto.createHash('sha256').update(normalizeConceptualQuery(q)).digest('hex');
}

function extractFirstSentenceOrSlice(text: string, maxChars: number = 240): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const sentenceEnd = clean.search(/[.!?]\s/);
  if (sentenceEnd >= 40 && sentenceEnd < maxChars) {
    return clean.slice(0, sentenceEnd + 1);
  }
  return `${clean.slice(0, maxChars - 1).trimEnd()}…`;
}

/**
 * Strictly whitelisted preference extraction — NEVER stores arbitrary prompt text.
 * Captures only explicit, stable user format/school preferences.
 */
function extractExplicitUserPreferences(
  question: string,
): Array<{ category: 'preference'; key: string; value: string }> {
  const out: Array<{ category: 'preference'; key: string; value: string }> = [];
  const q = question.toLowerCase();

  if (/\b(explain simply|simple language|beginner friendly|no sanskrit|plain english|avoid jargon)\b/i.test(q)) {
    out.push({ category: 'preference', key: 'tone_depth', value: 'beginner (plain English, minimal Sanskrit jargon)' });
  } else if (
    /\b(classical sanskrit|deep technical|advanced jyotish|full classical detail|use sanskrit terms)\b/i.test(q)
  ) {
    out.push({ category: 'preference', key: 'tone_depth', value: 'classical (full technical & Sanskrit rigor)' });
  } else if (/\b(keep it brief|short bullet points|concise answer|tldr)\b/i.test(q)) {
    out.push({ category: 'preference', key: 'tone_depth', value: 'concise (brief structured bullets)' });
  }

  if (/\b(prefer pvr|use pvr tajaka|pvr school only)\b/i.test(q)) {
    out.push({ category: 'preference', key: 'tajaka_school', value: 'pvr' });
  } else if (/\b(prefer neelakantha|mehta tajaka|neelakantha school only)\b/i.test(q)) {
    out.push({ category: 'preference', key: 'tajaka_school', value: 'neelakantha' });
  } else if (/\b(compare both tajaka|both tajaka schools)\b/i.test(q)) {
    out.push({ category: 'preference', key: 'tajaka_school', value: 'both' });
  }

  if (/\b(prefer yogini dasha|use yogini dasha)\b/i.test(q)) {
    out.push({ category: 'preference', key: 'dasha_preference', value: 'yogini' });
  } else if (/\b(prefer narayana dasha|use narayana dasha)\b/i.test(q)) {
    out.push({ category: 'preference', key: 'dasha_preference', value: 'narayana' });
  }

  return out;
}

function extractUserGoalSnippet(question: string): string | null {
  const m = question.match(
    /\b(?:i(?:'m| am)\s+(?:planning|preparing|evaluating|thinking about|looking)\s+to\s+[^.?!]{6,90}|i\s+want\s+to\s+[^.?!]{6,90})/i,
  );
  if (!m) return null;
  return m[0].replace(/\s+/g, ' ').trim().slice(0, 110);
}

function formatSessionSummaryForPrompt(summary: Record<string, any> | null | undefined): string | undefined {
  if (!summary || typeof summary !== 'object') return undefined;
  const parts: string[] = [];
  if (Array.isArray(summary.discussedTopics) && summary.discussedTopics.length > 0) {
    parts.push(`Topics discussed so far: ${summary.discussedTopics.slice(-8).join(', ')}`);
  }
  if (Array.isArray(summary.userGoals) && summary.userGoals.length > 0) {
    parts.push(`User goals mentioned: ${summary.userGoals.slice(-4).join('; ')}`);
  }
  if (summary.lastTopicId) {
    parts.push(
      `Previous active thread: topic=${summary.lastTopicId}${
        summary.lastTargetYear ? `, targetYear=${summary.lastTargetYear}` : ''
      }`,
    );
  }
  return parts.length > 0 ? parts.join('\n') : undefined;
}

export function registerChatRoutes(router: AppRouter, ctx: ServerContext) {
  const { appDb, rules, rulesVersion, strengthConfig, kb, getLlmClient, getStrongLlmClient, canAccessProfile } = ctx;

  // Per-user/IP sliding-window rate limiter & in-flight concurrency guard
  const rateBuckets = new Map<string, number[]>();
  const activeInFlight = new Map<string, number>();

  const getClientKey = (c: { authUser: { sub: string } | null; req: { socket?: { remoteAddress?: string } } }) =>
    c.authUser?.sub ? `user:${c.authUser.sub}` : `ip:${c.req.socket?.remoteAddress || 'local'}`;

  // --- Q&A History ---
  router.get('/api/conversations/:id', (c) => {
    const profileId = c.params.id;
    const profile = appDb.getProfile(profileId);
    if (profile && !canAccessProfile(profile, c.authUser)) {
      c.error('Forbidden', 403);
      return;
    }
    c.json({ messages: appDb.getQaMessages(profileId) });
  });

  router.delete('/api/conversations/:id', (c) => {
    const profileId = c.params.id;
    const profile = appDb.getProfile(profileId);
    if (!profile) {
      c.error('Profile not found', 404);
      return;
    }
    if (!canAccessProfile(profile, c.authUser)) {
      c.error('Forbidden', 403);
      return;
    }
    const deletedCount = appDb.clearQaMessages(profileId);
    // Reset rolling episodic summary so stale thread context does not leak into a fresh conversation
    appDb.saveSessionMemory(profileId, {});
    c.json({ ok: true, deletedCount });
  });

  // --- Enterprise 4-Tier Memory Governance CRUD ---
  router.get('/api/memory/:profileId', (c) => {
    const profileId = c.params.profileId;
    const profile = appDb.getProfile(profileId);
    if (!profile) {
      c.error('Profile not found', 404);
      return;
    }
    if (!canAccessProfile(profile, c.authUser)) {
      c.error('Forbidden', 403);
      return;
    }
    c.json({
      sessionMemory: appDb.getSessionMemory(profileId),
      analyticalConclusions: appDb.getAnalyticalConclusions(profileId, 15),
      userFacts: appDb.getUserMemoryFacts(profileId),
      lifeEventsCount: appDb.getLifeEventsSince(profileId).length,
    });
  });

  router.put('/api/memory/:profileId', (c) => {
    const profileId = c.params.profileId;
    const profile = appDb.getProfile(profileId);
    if (!profile) {
      c.error('Profile not found', 404);
      return;
    }
    if (!canAccessProfile(profile, c.authUser)) {
      c.error('Forbidden', 403);
      return;
    }
    const categoryRaw = String(c.body?.category ?? 'context');
    if (categoryRaw !== 'preference' && categoryRaw !== 'context' && categoryRaw !== 'calibration') {
      c.error('Invalid category (must be preference, context, or calibration)', 400);
      return;
    }
    const key = String(c.body?.key ?? '').trim();
    const value = String(c.body?.value ?? '').trim();
    if (!key || !value) {
      c.error('Both key and value are required', 400);
      return;
    }
    const id = `fact_${crypto.randomUUID()}`;
    appDb.upsertUserMemoryFact({
      id,
      profileId,
      category: categoryRaw,
      key,
      value,
    });
    c.json({ ok: true, id, facts: appDb.getUserMemoryFacts(profileId) });
  });

  router.delete('/api/memory/:profileId/:factId', (c) => {
    const profileId = c.params.profileId;
    const factId = c.params.factId;
    const profile = appDb.getProfile(profileId);
    if (!profile) {
      c.error('Profile not found', 404);
      return;
    }
    if (!canAccessProfile(profile, c.authUser)) {
      c.error('Forbidden', 403);
      return;
    }
    const deleted = appDb.deleteUserMemoryFact(profileId, factId);
    c.json({ ok: true, deleted });
  });

  // --- AI Response Safety Report (Google Play AI-Generated Content Policy) ---
  router.post('/api/ask/report', (c) => {
    const body = c.body ?? {};
    const reason = String(body.reason ?? '').trim();
    if (!reason) {
      c.error('Report reason is required', 400);
      return;
    }
    const profileId = body.profileId ? String(body.profileId) : null;
    if (profileId) {
      const profile = appDb.getProfile(profileId);
      if (profile && !canAccessProfile(profile, c.authUser)) {
        c.error('Forbidden', 403);
        return;
      }
    }
    const id = `rep_${crypto.randomUUID()}`;
    appDb.recordAiReport({
      id,
      profileId,
      userId: c.authUser?.sub ?? null,
      messageId: body.messageId ? String(body.messageId) : null,
      reason,
      details: body.details ? String(body.details) : null,
      answerExcerpt: body.answerExcerpt ? String(body.answerExcerpt) : null,
    });
    c.json({ ok: true, id }, 200);
  });

  // --- Level 3 DeepAgent Ask Endpoint ---
  router.post('/api/ask', async (c) => {
    const wantsSse = (c.req.headers.accept ?? '').includes('text/event-stream');
    const clientKey = getClientKey(c);
    const requestId = `req_${crypto.randomUUID()}`;
    const reqStartedAt = Date.now();

    try {
      const body = c.body;
      const question = String(body.question ?? '').trim();
      if (!question) {
        c.error('Question is required', 400);
        return;
      }
      if (question.length > MAX_QUESTION_CHARS) {
        c.error(`Question exceeds maximum length (${MAX_QUESTION_CHARS} characters)`, 400);
        return;
      }

      // Enforce sliding-window rate limit & concurrency guard
      const now = Date.now();
      const recent = (rateBuckets.get(clientKey) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
      if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
        c.error('Too many AI requests. Please wait a minute before asking again.', 429);
        return;
      }
      const inFlight = activeInFlight.get(clientKey) ?? 0;
      if (inFlight >= MAX_CONCURRENT_PER_CLIENT) {
        c.error('Too many concurrent AI requests in progress. Please wait for an active answer to finish.', 429);
        return;
      }
      recent.push(now);
      rateBuckets.set(clientKey, recent);
      activeInFlight.set(clientKey, inFlight + 1);

      try {
        const profileId = body.profileId ? String(body.profileId) : null;
        if (profileId) {
          const prof = appDb.getProfile(profileId);
          if (prof && !canAccessProfile(prof, c.authUser)) {
            c.error('Forbidden: profile belongs to another account', 403);
            return;
          }
        }
        const snap = profileId ? appDb.getSnapshot(profileId) : null;

        const level1Data = snap?.level1 ?? {
          natal: body.natal,
          shadbala: body.shadbala ?? null,
          ashtakvarga: body.ashtakvarga ?? null,
          dashas: body.dashas ?? null,
          transits: body.transits ?? null,
          avasthas: body.avasthas ?? null,
        };

        if (!level1Data?.natal) {
          c.error('Missing chart data (pass profileId or natal)', 400);
          return;
        }

        // Load lightweight SQLite session memory for Layer-0 follow-up thread resolution
        const sessionMem = profileId ? appDb.getSessionMemory(profileId) : null;
        const storedHistory = profileId ? appDb.getQaMessages(profileId, 16) : [];

        // Build ThreadWorkingMemory from session summary (falling back to most recent assistant turn)
        let threadMemory: ThreadWorkingMemory | undefined;
        if (sessionMem?.summary && (sessionMem.summary.lastTopicId || sessionMem.summary.lastActiveSkills?.length)) {
          threadMemory = {
            lastTopicId: sessionMem.summary.lastTopicId,
            lastActiveSkills: Array.isArray(sessionMem.summary.lastActiveSkills)
              ? (sessionMem.summary.lastActiveSkills as SkillId[])
              : undefined,
            lastTimeframe: sessionMem.summary.lastTimeframe,
            lastTargetYear: typeof sessionMem.summary.lastTargetYear === 'number' ? sessionMem.summary.lastTargetYear : undefined,
          };
        } else {
          for (let i = storedHistory.length - 1; i >= 0; i--) {
            const msg = storedHistory[i];
            if (msg.role === 'assistant' && Array.isArray(msg.structured?.activeSkills) && msg.structured.activeSkills.length > 0) {
              threadMemory = {
                lastActiveSkills: msg.structured.activeSkills as SkillId[],
              };
              break;
            }
          }
        }

        // Layer-0 Confidence-Gated Routing BEFORE building SQLite ChartWorkspace or running 537 YAML rules
        const preRoute = routeLayer0(question, kb, threadMemory);

        // Fast-path 1: Greeting or Guardrail
        if (preRoute.lane === 'greeting' || preRoute.lane === 'guardrail' || preRoute.declineMessage) {
          if (wantsSse) {
            c.res.writeHead(200, {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              Connection: 'keep-alive',
              'Access-Control-Allow-Origin': '*',
              'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization',
            });
          }
          const fastResult = await runAgentQuery({
            question,
            ws: null as any,
            kb,
            findings: [],
            llm: getLlmClient(),
            requestId,
            threadMemory,
            onTrace: (ev) => {
              if (wantsSse && !c.res.writableEnded) {
                c.res.write(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
              }
            },
          });
          if (profileId) {
            appDb.appendQaMessage({
              id: `msg_u_${crypto.randomUUID()}`,
              profileId,
              role: 'user',
              content: question,
              evidenceIds: [],
            });
            appDb.appendQaMessage({
              id: `msg_a_${crypto.randomUUID()}`,
              profileId,
              role: 'assistant',
              content: fastResult.response.answer,
              responseType: fastResult.response.responseType,
              evidenceIds: [],
              structured: fastResult,
            });
          }
          appDb.recordAgentRun({
            id: requestId,
            profileId,
            userId: c.authUser?.sub ?? null,
            question,
            mode: fastResult.mode,
            promptVersion: fastResult.metrics?.promptVersion,
            lane: preRoute.lane,
            routeConfidence: preRoute.confidence,
            durationMs: fastResult.metrics?.durationMs ?? Date.now() - reqStartedAt,
          });
          if (wantsSse) {
            c.res.write(`event: result\ndata: ${JSON.stringify(fastResult)}\n\n`);
            c.res.end();
          } else {
            c.json(fastResult);
          }
          return;
        }

        // Fast-path 2: Pure Conceptual Query SQLite Cache Hit ($0, <2ms, 0 RAM bloat)
        const conceptualHash = preRoute.lane === 'conceptual' ? hashConceptualQuery(question) : null;
        if (conceptualHash) {
          const cachedConceptual = appDb.getConceptualCache(conceptualHash) as AskResult | null;
          if (cachedConceptual && cachedConceptual.response?.answer) {
            if (wantsSse) {
              c.res.writeHead(200, {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-cache',
                Connection: 'keep-alive',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization',
              });
              c.res.write(
                `event: trace\ndata: ${JSON.stringify({ type: 'trace', message: 'Served verified conceptual explanation from SQLite cache' })}\n\n`,
              );
            }
            const cachedResult: AskResult = {
              ...cachedConceptual,
              trace: [...(cachedConceptual.trace ?? []), 'Served from SQLite conceptual cache'],
              metrics: {
                ...(cachedConceptual.metrics ?? {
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
                  durationMs: 0,
                }),
                requestId,
                lane: 'conceptual_cached',
                routeConfidence: preRoute.confidence,
                turns: 0,
                inputTokens: 0,
                outputTokens: 0,
                durationMs: Date.now() - reqStartedAt,
              },
            };
            if (profileId) {
              appDb.appendQaMessage({
                id: `msg_u_${crypto.randomUUID()}`,
                profileId,
                role: 'user',
                content: question,
                evidenceIds: [],
              });
              appDb.appendQaMessage({
                id: `msg_a_${crypto.randomUUID()}`,
                profileId,
                role: 'assistant',
                content: cachedResult.response.answer,
                responseType: cachedResult.response.responseType,
                evidenceIds: cachedResult.observedEvidenceIds ?? [],
                structured: cachedResult,
              });
            }
            appDb.recordAgentRun({
              id: requestId,
              profileId,
              userId: c.authUser?.sub ?? null,
              question,
              mode: cachedResult.mode,
              promptVersion: cachedResult.metrics?.promptVersion,
              lane: 'conceptual_cached',
              routeConfidence: preRoute.confidence,
              durationMs: Date.now() - reqStartedAt,
            });
            if (wantsSse) {
              c.res.write(`event: result\ndata: ${JSON.stringify(cachedResult)}\n\n`);
              c.res.end();
            } else {
              c.json(cachedResult);
            }
            return;
          }
        }

        // Preserve structured activeSkills & timing windows from prior assistant turns for follow-up re-seeding
        const history = storedHistory.map((m) => ({
          role: m.role,
          content: m.content,
          evidenceIds: m.evidenceIds,
          activeSkills: Array.isArray(m.structured?.activeSkills) ? (m.structured.activeSkills as string[]) : undefined,
          timing: Array.isArray(m.structured?.response?.timing) ? m.structured.response.timing : undefined,
        }));

        // Load SQLite 4-tier analytical & autobiographical memory (zero persistent RAM overhead)
        const analyticalConclusions = profileId
          ? appDb
              .getAnalyticalConclusions(profileId, 6)
              .map((r) => `[${r.topic} | ${r.confidence}] ${r.verdict} (IDs: ${r.evidenceIds.join(', ')})`)
          : [];
        const userMemoryFacts = profileId ? appDb.getUserMemoryFacts(profileId) : [];
        const sessionSummary = formatSessionSummaryForPrompt(sessionMem?.summary);

        // Always recompute live transits for current UTC instant (never trust stale snapshot transits)
        let liveEphemeris: Awaited<ReturnType<typeof ctx.getServerEphemeris>> | undefined;
        let liveTransits = level1Data.transits ?? null;
        try {
          liveEphemeris = await ctx.getServerEphemeris();
          const nowUtc = new Date();
          const nowJd = julianDayUt(
            nowUtc.getUTCFullYear(),
            nowUtc.getUTCMonth() + 1,
            nowUtc.getUTCDate(),
            nowUtc.getUTCHours(),
            nowUtc.getUTCMinutes(),
            nowUtc.getUTCSeconds(),
          );
          liveTransits = computeTransits(
            liveEphemeris,
            nowJd,
            level1Data.natal.lagna?.signIndex ?? 0,
            level1Data.natal.grahas.moon.signIndex,
            level1Data.ashtakvarga?.bhinna,
            level1Data.ashtakvarga?.prastara,
            { ayanamsa: level1Data.natal.ayanamsa?.id ?? 'lahiri' },
          );
        } catch {
          // Fallback to snapshot transits only if ephemeris fails
        }

        const ws = buildChartWorkspace({
          natal: level1Data.natal,
          shadbala: level1Data.shadbala ?? null,
          ashtakvarga: level1Data.ashtakvarga ?? null,
          dashas: level1Data.dashas ?? null,
          transits: liveTransits,
          avasthas: level1Data.avasthas ?? null,
        });

        const journalEntries = profileId ? appDb.getJournalEntries(profileId) : [];
        const lifeEvents = profileId ? appDb.getLifeEventsSince(profileId) : [];

        const engineSession = new EngineSession({
          natal: level1Data.natal,
          shadbala: level1Data.shadbala ?? null,
          ashtakvarga: level1Data.ashtakvarga ?? null,
          dashas: level1Data.dashas ?? null,
          transits: liveTransits,
          avasthas: level1Data.avasthas ?? null,
          ephemeris: liveEphemeris,
          journalEntries,
          lifeEvents,
        });

        const abortController = new AbortController();
        const onSocketClose = () => {
          if (!c.res.writableEnded) abortController.abort(new Error('Client closed connection'));
        };
        c.res.on('close', onSocketClose);

        let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

        try {
          const findings = evaluateRules(ws, rules, {
            strengthConfig,
            contentVersion: rulesVersion,
            persistToDb: true,
          });

          if (wantsSse) {
            c.res.writeHead(200, {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              Connection: 'keep-alive',
              'Access-Control-Allow-Origin': '*',
              'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization',
            });
            heartbeatTimer = setInterval(() => {
              if (!c.res.writableEnded) {
                c.res.write(': ping\n\n');
              }
            }, 15_000);
          }

          const result: AskResult = await runAgentQuery({
            question,
            history,
            threadMemory,
            sessionSummary,
            analyticalConclusions,
            userMemoryFacts,
            ws,
            kb,
            findings,
            llm: getLlmClient(),
            strongLlm: getStrongLlmClient?.(),
            engineSession,
            deep: Boolean(body.deep ?? body.deepMode),
            enablePrefetch: true,
            enablePlanner: true,
            enableCritic: true,
            signal: abortController.signal,
            requestId,
            onTrace: (ev) => {
              if (wantsSse && !c.res.writableEnded) {
                c.res.write(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
              }
            },
          });

          if (abortController.signal.aborted) {
            return;
          }

          if (profileId) {
            appDb.appendQaMessage({
              id: `msg_u_${crypto.randomUUID()}`,
              profileId,
              role: 'user',
              content: question,
              evidenceIds: [],
            });
            appDb.appendQaMessage({
              id: `msg_a_${crypto.randomUUID()}`,
              profileId,
              role: 'assistant',
              content: result.response.answer,
              responseType: result.response.responseType,
              evidenceIds: result.observedEvidenceIds,
              structured: result,
            });

            // Persist compact Episodic Working/Session Memory in SQLite (optimistic versioning)
            const prevSummary = sessionMem?.summary ?? {};
            const discussedSet = new Set<string>(Array.isArray(prevSummary.discussedTopics) ? prevSummary.discussedTopics : []);
            const activeTopic = result.activeSkills?.[0] ?? preRoute.topicId;
            if (activeTopic && activeTopic !== 'conceptual') {
              discussedSet.add(activeTopic);
            }
            const userGoals: string[] = Array.isArray(prevSummary.userGoals) ? [...prevSummary.userGoals] : [];
            const detectedGoal = extractUserGoalSnippet(question);
            if (detectedGoal && !userGoals.includes(detectedGoal)) {
              userGoals.push(detectedGoal);
            }

            const nextSessionSummary = {
              lastTopicId: preRoute.lane === 'conceptual' ? prevSummary.lastTopicId : preRoute.topicId,
              lastActiveSkills:
                preRoute.lane === 'conceptual'
                  ? prevSummary.lastActiveSkills
                  : result.activeSkills ?? [preRoute.primarySkill.id],
              lastTimeframe: preRoute.lane === 'conceptual' ? prevSummary.lastTimeframe : preRoute.timeframe,
              lastTargetYear:
                preRoute.entities.years[0] ??
                (preRoute.lane === 'conceptual' ? prevSummary.lastTargetYear : threadMemory?.lastTargetYear),
              discussedTopics: Array.from(discussedSet).slice(-10),
              userGoals: userGoals.slice(-6),
              turnCount: Number(prevSummary.turnCount ?? 0) + 1,
            };
            appDb.saveSessionMemory(profileId, nextSessionSummary, sessionMem?.version);

            // Persist verified analytical conclusions (prevents cross-turn self-contradiction)
            if (result.mode === 'level3_verified' && result.observedEvidenceIds.length > 0) {
              const confidenceLabel = result.metrics?.criticRevised
                ? 'High (Critic-Audited)'
                : result.response.because.length >= 2
                  ? 'High'
                  : 'Moderate';
              appDb.appendAnalyticalConclusion({
                id: `conc_${crypto.randomUUID()}`,
                profileId,
                topic: activeTopic,
                verdict: extractFirstSentenceOrSlice(result.response.answer, 260),
                confidence: confidenceLabel,
                evidenceIds: result.observedEvidenceIds.slice(0, 6),
              });
            }

            // Persist strictly whitelisted user preferences (depth/school/dasha)
            for (const pref of extractExplicitUserPreferences(question)) {
              appDb.upsertUserMemoryFact({
                id: `pref_${crypto.randomUUID()}`,
                profileId,
                category: pref.category,
                key: pref.key,
                value: pref.value,
              });
            }
          }

          // Cache verified conceptual definitions in SQLite for instant $0 repeat lookups
          if (conceptualHash && result.mode === 'conceptual' && result.response?.answer) {
            appDb.setConceptualCache(conceptualHash, question, result, 7);
          }

          appDb.recordAgentRun({
            id: requestId,
            profileId,
            userId: c.authUser?.sub ?? null,
            question,
            mode: result.mode,
            promptVersion: result.metrics?.promptVersion,
            lane: result.metrics?.lane ?? preRoute.lane,
            routeConfidence: result.metrics?.routeConfidence ?? preRoute.confidence,
            plannerUsed: result.metrics?.plannerUsed,
            criticTriggered: result.metrics?.criticTriggered,
            criticRevised: result.metrics?.criticRevised,
            prefetchedTools: result.metrics?.prefetchedTools,
            activeSkills: result.activeSkills,
            turns: result.metrics?.turns,
            toolCalls: result.metrics?.toolCalls,
            dedupedCalls: result.metrics?.dedupedCalls,
            verifierRetries: result.metrics?.verifierRetries,
            forcedSynthesisUsed: result.metrics?.forcedSynthesisUsed,
            inputTokens: result.metrics?.inputTokens,
            outputTokens: result.metrics?.outputTokens,
            cacheReadTokens: result.metrics?.cacheReadTokens,
            durationMs: result.metrics?.durationMs ?? Date.now() - reqStartedAt,
            error: result.verifierErrors?.length ? result.verifierErrors.slice(0, 3).join(' | ') : null,
          });

          if (wantsSse) {
            if (!c.res.writableEnded) {
              c.res.write(`event: result\ndata: ${JSON.stringify(result)}\n\n`);
              c.res.end();
            }
          } else {
            c.json(result);
          }
        } finally {
          if (heartbeatTimer) clearInterval(heartbeatTimer);
          c.res.off('close', onSocketClose);
          ws.close();
        }
      } finally {
        const cur = activeInFlight.get(clientKey) ?? 1;
        if (cur <= 1) activeInFlight.delete(clientKey);
        else activeInFlight.set(clientKey, cur - 1);
      }
    } catch (err: any) {
      if (!c.res.headersSent) {
        c.error(err?.message ?? 'Ask query failed', 500);
      } else if (!c.res.writableEnded) {
        c.res.write(`event: error\ndata: ${JSON.stringify({ error: err?.message ?? 'Error' })}\n\n`);
        c.res.end();
      }
    }
  });
}
