import crypto from 'node:crypto';
import { computeTransits, julianDayUt } from '@astro/engine';
import { buildChartWorkspace, type ChartWorkspace } from '@astro/facts';
import { evaluateRules, type Finding } from '@astro/rules';
import { EngineSession } from '@astro/tools';
import {
  routeQueryWithLlm,
  PROMPT_VERSION,
  runAgentQuery,
  type AskResult,
  type SkillId,
  type ThreadWorkingMemory,
} from '@astro/agent';
import type { AppRouter } from '../router/router.js';
import type { ServerContext } from '../types.js';
import { emptyThreadScratchpad, type ThreadScratchpad } from '../db.js';
import { schedulePostTurnMemoryExtraction } from '../memoryWorker.js';
import { refreshSavedReferences } from '../savedReferences.js';
import { getClientIp } from '../utils/clientIp.js';
import { currentDateInTz } from '../utils/currentDate.js';

const MAX_QUESTION_CHARS = 2000;
const RATE_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 20;
const MAX_CONCURRENT_PER_CLIENT = 3;
const TRANSIT_BUCKET_MS = 15 * 60_000;
const MAX_WORKSPACE_LRU = 100;

interface CachedWorkspaceEntry {
  ws: ChartWorkspace;
  findings: Finding[];
}

function normalizeConceptualQuery(q: string): string {
  return q
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isPoisonedConceptualAnswer(answer: unknown): boolean {
  if (typeof answer !== 'string') return true;
  const t = answer.trim();
  if (!t) return true;
  return /^(?:```(?:json)?\s*)?\{\s*"(?:responseType|headline|verdict|answer)"\s*:/i.test(t);
}

function hashConceptualQuery(q: string): string {
  return crypto.createHash('sha256').update(normalizeConceptualQuery(q)).digest('hex');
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

function formatScratchpadForPrompt(sp: ThreadScratchpad | null | undefined): string | undefined {
  if (!sp) return undefined;
  const lines: string[] = [];
  if (sp.activeTopics.length > 0) {
    lines.push(`Active topics: ${sp.activeTopics.join(', ')}`);
  }
  if (sp.userSituation.length > 0) {
    lines.push(`User situation:\n${sp.userSituation.map((s) => `- ${s}`).join('\n')}`);
  }
  if (sp.runningSummary.length > 0) {
    lines.push(`Established thread notes:\n${sp.runningSummary.map((s) => `- ${s}`).join('\n')}`);
  }
  if (sp.keyChartFindings.length > 0) {
    lines.push(`Verified findings so far:\n${sp.keyChartFindings.map((s) => `- ${s}`).join('\n')}`);
  }
  if (sp.openQuestions.length > 0) {
    lines.push(`Open threads / follow-ups:\n${sp.openQuestions.map((s) => `- ${s}`).join('\n')}`);
  }
  return lines.length > 0 ? lines.join('\n') : undefined;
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

function beginSseStream(res: {
  writeHead: (status: number, headers: Record<string, string>) => void;
  flushHeaders?: () => void;
  write: (chunk: string) => void;
}) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, If-None-Match',
  });
  res.flushHeaders?.();
  res.write(': connected\n\n');
}

export function registerChatRoutes(router: AppRouter, ctx: ServerContext) {
  const { appDb, rules, rulesVersion, strengthConfig, kb, getLlmClient, getRouterLlmClient, getStrongLlmClient, canAccessProfile } = ctx;

  // Per-user/IP sliding-window rate limiter, in-flight guard, 15-min transit cache & Profile LRU cache
  const rateBuckets = new Map<string, number[]>();
  const activeInFlight = new Map<string, number>();
  const transitBucketCache = new Map<string, any>();
  const workspaceLru = new Map<string, CachedWorkspaceEntry>();

  const getCachedWorkspace = (key: string): CachedWorkspaceEntry | undefined => {
    const hit = workspaceLru.get(key);
    if (!hit) return undefined;
    // Refresh LRU order
    workspaceLru.delete(key);
    workspaceLru.set(key, hit);
    return hit;
  };

  const setCachedWorkspace = (key: string, entry: CachedWorkspaceEntry) => {
    if (workspaceLru.has(key)) {
      const old = workspaceLru.get(key)!;
      workspaceLru.delete(key);
      if (old.ws !== entry.ws) {
        try { old.ws.close(); } catch { /* ignore */ }
      }
    } else if (workspaceLru.size >= MAX_WORKSPACE_LRU) {
      const oldestKey = workspaceLru.keys().next().value;
      if (oldestKey !== undefined) {
        const evicted = workspaceLru.get(oldestKey);
        workspaceLru.delete(oldestKey);
        if (evicted) {
          try { evicted.ws.close(); } catch { /* ignore */ }
        }
      }
    }
    workspaceLru.set(key, entry);
  };

  const getClientKey = (c: { authUser: { sub: string } | null; req: any }) =>
    c.authUser?.sub ? `user:${c.authUser.sub}` : `ip:${getClientIp(c.req)}`;

  // --- Threads & Q&A History (Backward-Compatible) ---
  router.get('/api/threads/:profileId', (c) => {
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
    appDb.getOrCreateDefaultThread(profileId);
    c.json({ threads: appDb.listThreads(profileId) });
  });

  router.post('/api/threads/:profileId', (c) => {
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
    const title = String(c.body?.title ?? 'New Topic').trim() || 'New Topic';
    const thread = appDb.createThread(profileId, title);
    c.json({ thread }, 201);
  });

  router.get('/api/conversations/:id', (c) => {
    const profileId = c.params.id;
    const profile = appDb.getProfile(profileId);
    if (profile && !canAccessProfile(profile, c.authUser)) {
      c.error('Forbidden', 403);
      return;
    }
    const threadId = c.query?.threadId ? String(c.query.threadId) : undefined;
    c.res.setHeader('Cache-Control', 'private, no-store');
    c.json({ messages: refreshSavedReferences(appDb.getQaMessages(profileId, 40, threadId), kb) });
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
    const threadId = c.query?.threadId ? String(c.query.threadId) : undefined;
    const deletedCount = appDb.clearQaMessages(profileId, threadId);
    if (threadId) {
      appDb.saveThreadSummary(threadId, {});
      appDb.saveThreadScratchpad(threadId, emptyThreadScratchpad());
    } else {
      const def = appDb.getOrCreateDefaultThread(profileId);
      appDb.saveThreadSummary(def.id, {});
      appDb.saveThreadScratchpad(def.id, emptyThreadScratchpad());
      appDb.saveSessionMemory(profileId, {});
    }
    c.json({ ok: true, deletedCount });
  });

  // --- Enterprise 5-Tier Memory Governance CRUD ---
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
    const threads = appDb.listThreads(profileId);
    const defaultThread = threads.find((t) => t.isDefault) ?? threads[0] ?? null;
    c.json({
      sessionMemory: appDb.getSessionMemory(profileId),
      scratchpad: defaultThread?.scratchpad ?? emptyThreadScratchpad(),
      vectorMemory: {
        modelId: appDb.vectorStore.modelId,
        dimensions: appDb.vectorStore.dimensions,
        indexedChunks: appDb.vectorStore.countByProfile(profileId),
      },
      threads,
      analyticalConclusions: appDb.getAnalyticalConclusions(profileId, 15, {
        bundleVersion: profile.bundleVersion ?? 1,
      }),
      userFacts: appDb.getUserMemoryFacts(profileId),
      lifeEventsCount: appDb.getConfirmedLifeEvents(profileId).length,
      pendingLifeEvents: appDb.getPendingLifeEventCandidates(profileId),
    });
  });

  router.post('/api/memory/:profileId/events/:eventId/confirm', (c) => {
    const { profileId, eventId } = c.params;
    const profile = appDb.getProfile(profileId);
    if (!profile) {
      c.error('Profile not found', 404);
      return;
    }
    if (!canAccessProfile(profile, c.authUser)) {
      c.error('Forbidden', 403);
      return;
    }
    const confirmed = appDb.confirmLifeEvent(profileId, eventId);
    c.json({ ok: confirmed, confirmedEvents: appDb.getConfirmedLifeEvents(profileId) });
  });

  router.delete('/api/memory/:profileId/events/:eventId', (c) => {
    const { profileId, eventId } = c.params;
    const profile = appDb.getProfile(profileId);
    if (!profile) {
      c.error('Profile not found', 404);
      return;
    }
    if (!canAccessProfile(profile, c.authUser)) {
      c.error('Forbidden', 403);
      return;
    }
    const info = appDb.db
      .prepare('UPDATE life_events SET deleted = 1, updated_at = ? WHERE id = ? AND profile_id = ?')
      .run(new Date().toISOString(), eventId, profileId);
    c.json({ ok: info.changes > 0 });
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
    if (process.env.REQUIRE_AUTH_FOR_ASK !== 'false' && !c.authUser) {
      c.error('Sign in required to use AI Kundli.', 401);
      return;
    }
    const wantsSse = (c.req.headers.accept ?? '').includes('text/event-stream');
    const clientKey = getClientKey(c);
    const requestId = `req_${crypto.randomUUID()}`;
    const reqStartedAt = Date.now();

    try {
      const body = c.body;
      const dailyLocation = body.dailyLocation;
      if (dailyLocation != null) {
        const { lat, lon, tzId } = dailyLocation;
        if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180 ||
            typeof tzId !== 'string' || !tzId.trim()) return c.error('Invalid daily location', 400);
        try { new Intl.DateTimeFormat('en', { timeZone: tzId }); }
        catch { return c.error('Invalid daily time zone', 400); }
      }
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
        let profileBundleVersion = 1;
        let profileExists = false;
        if (profileId) {
          const prof = appDb.getProfile(profileId);
          if (prof && !canAccessProfile(prof, c.authUser)) {
            c.error('Forbidden: profile belongs to another account', 403);
            return;
          }
          profileExists = Boolean(prof);
          profileBundleVersion = prof?.bundleVersion ?? 1;
        }
        const persistProfileId = profileId && profileExists ? profileId : null;
        const snap = persistProfileId ? appDb.getSnapshot(persistProfileId) : null;

        const level1Data = snap?.level1 ?? {
          natal: body.natal,
          shadbala: body.shadbala ?? null,
          ashtakvarga: body.ashtakvarga ?? null,
          dashas: body.dashas ?? null,
          transits: body.transits ?? null,
          avasthas: body.avasthas ?? null,
        };

        // Backward-compatible thread resolution (defaults to profile's main thread if omitted)
        const requestedThreadId = body.threadId ? String(body.threadId) : null;
        let activeThread = null as ReturnType<typeof appDb.getThread>;
        if (persistProfileId) {
          if (requestedThreadId) {
            const candidateThread = appDb.getThread(requestedThreadId);
            if (candidateThread && candidateThread.profileId === persistProfileId) {
              activeThread = candidateThread;
            }
          }
          if (!activeThread) {
            activeThread = appDb.getOrCreateDefaultThread(persistProfileId);
          }
        }
        const activeThreadId = activeThread?.id ?? null;

        // Load lightweight SQLite thread/session memory for Layer-0 follow-up resolution
        const sessionMem = persistProfileId ? appDb.getSessionMemory(persistProfileId) : null;
        const activeSummary =
          activeThread && Object.keys(activeThread.summary ?? {}).length > 0
            ? activeThread.summary
            : sessionMem?.summary;
        // Hot working window: load only latest 8 messages (last 3 clean exchanges fit verbatim;
        // older turns are recalled semantically via Hybrid Vector + FTS5 RRF & Thread Scratchpad).
        const storedHistory = persistProfileId ? appDb.getQaMessages(persistProfileId, 8, activeThreadId) : [];

        // Build ThreadWorkingMemory from active thread summary (falling back to most recent assistant turn)
        let threadMemory: ThreadWorkingMemory | undefined;
        if (activeSummary && (activeSummary.lastTopicId || activeSummary.lastActiveSkills?.length)) {
          threadMemory = {
            lastTopicId: activeSummary.lastTopicId,
            lastActiveSkills: Array.isArray(activeSummary.lastActiveSkills)
              ? (activeSummary.lastActiveSkills as SkillId[])
              : undefined,
            lastTimeframe: activeSummary.lastTimeframe,
            lastTargetYear: typeof activeSummary.lastTargetYear === 'number' ? activeSummary.lastTargetYear : undefined,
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

        const abortController = new AbortController();
        const onSocketClose = () => {
          if (!c.res.writableEnded) abortController.abort(new Error('Client closed connection'));
        };
        c.res.on('close', onSocketClose);

        let ws: ChartWorkspace = null as any;
        let wsFromCache = false;
        let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

        try {
          const primaryLlm = getLlmClient();

        const requestedDepth =
          body.depth === 'simple' || body.depth === 'standard' || body.depth === 'detailed'
            ? body.depth
            : undefined;
        const effectiveDepthKey = requestedDepth ?? (Boolean(body.deep ?? body.deepMode) ? 'detailed' : 'standard');
        const revision = `${PROMPT_VERSION}:${kb.contentRevision}`;
        const hashConceptualForDepth = (text: string) =>
          hashConceptualQuery(`${revision}:${effectiveDepthKey}:${text}`);

        // Fast-path 0: Exact SQLite Conceptual Cache Check BEFORE spending tokens on Flash router!
        const earlyConceptualHash = hashConceptualForDepth(question);
        const earlyCachedConceptual = appDb.getConceptualCache(earlyConceptualHash) as AskResult | null;
        if (
          earlyCachedConceptual &&
          earlyCachedConceptual.response?.answer &&
          !isPoisonedConceptualAnswer(earlyCachedConceptual.response.answer) &&
          !/^\s*(explain\s+more|elaborate|tell\s+me\s+more|more\s+details|why|how\s+about)\b/i.test(question)
        ) {
          c.res.off('close', onSocketClose);
          const cachedResult: AskResult = {
            ...earlyCachedConceptual,
            trace: [...(earlyCachedConceptual.trace ?? []), 'Served from SQLite conceptual cache'],
            metrics: {
              ...(earlyCachedConceptual.metrics ?? {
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
              routeConfidence: 1.0,
              turns: 0,
              inputTokens: 0,
              outputTokens: 0,
              durationMs: Date.now() - reqStartedAt,
            },
          };
          if (wantsSse) {
            beginSseStream(c.res);
            c.res.write(
              `event: trace\ndata: ${JSON.stringify({ type: 'trace', message: 'Served verified conceptual explanation from SQLite cache' })}\n\n`,
            );
          }
          if (persistProfileId) {
            appDb.appendQaMessage({
              id: `msg_u_${crypto.randomUUID()}`,
              profileId: persistProfileId,
              threadId: activeThreadId,
              role: 'user',
              content: question,
              evidenceIds: [],
            });
            appDb.appendQaMessage({
              id: `msg_a_${crypto.randomUUID()}`,
              profileId: persistProfileId,
              threadId: activeThreadId,
              role: 'assistant',
              content: cachedResult.response.answer,
              responseType: cachedResult.response.responseType,
              evidenceIds: cachedResult.observedEvidenceIds ?? [],
              structured: cachedResult,
            });
          }
          appDb.recordAgentRun({
            id: requestId,
            profileId: persistProfileId,
            userId: c.authUser?.sub ?? null,
            question,
            mode: cachedResult.mode,
            promptVersion: cachedResult.metrics?.promptVersion,
            lane: 'conceptual_cached',
            routeConfidence: 1.0,
            durationMs: Date.now() - reqStartedAt,
          });
          if (wantsSse) {
            c.res.write(`event: result\ndata: ${JSON.stringify({ ...cachedResult, threadId: activeThreadId })}\n\n`);
            c.res.end();
          } else {
            c.json({ ...cachedResult, threadId: activeThreadId });
          }
          return;
        }

        // Simplified 2-Step Routing BEFORE ephemeris / ChartWorkspace / 537 YAML rules:
        // 1) Obvious 3-regex fast-gate (greetings, crisis guardrail, other-person guardrail -> 0ms, $0)
        // 2) ONE cheap LLM router call for everything else (uses ANTHROPIC_ROUTER_MODEL / LLM_ROUTER_MODEL if set)
        const routerLlm = getRouterLlmClient ? getRouterLlmClient() : primaryLlm;
        // Resolve relative dates in the same zone used by EngineSession.getMuhurta.
        const referenceDateIso = currentDateInTz(dailyLocation?.tzId ?? level1Data.natal?.time?.tzId, new Date(reqStartedAt));
        const historySnippet = storedHistory
          .slice(-4)
          .map((m) => `${m.role === 'user' ? 'U' : 'A'}: ${m.content.slice(0, 140)}`)
          .join('\n');
        const routed = await routeQueryWithLlm(question, {
          llm: routerLlm,
          referenceDateIso,
          kb,
          threadMemory,
          historySnippet: historySnippet || undefined,
          signal: abortController.signal,
          timeoutMs: 3000,
        });
        if (abortController.signal.aborted) return;
        const preRoute = routed.decision;
        const routerUsageTokens = routed.usage;

        // Fast-path 1: Greeting or Guardrail
        if (preRoute.lane === 'greeting' || preRoute.lane === 'guardrail' || preRoute.declineMessage) {
          if (wantsSse) {
            beginSseStream(c.res);
          }
          const fastResult = await runAgentQuery({
            question,
            ws: null as any,
            kb,
            findings: [],
            llm: primaryLlm,
            requestId,
            threadMemory,
            onTrace: (ev) => {
              if (wantsSse && !c.res.writableEnded) {
                c.res.write(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
              }
            },
          });
          if (persistProfileId) {
            appDb.appendQaMessage({
              id: `msg_u_${crypto.randomUUID()}`,
              profileId: persistProfileId,
              threadId: activeThreadId,
              role: 'user',
              content: question,
              evidenceIds: [],
            });
            appDb.appendQaMessage({
              id: `msg_a_${crypto.randomUUID()}`,
              profileId: persistProfileId,
              threadId: activeThreadId,
              role: 'assistant',
              content: fastResult.response.answer,
              responseType: fastResult.response.responseType,
              evidenceIds: [],
              structured: fastResult,
            });
          }
          appDb.recordAgentRun({
            id: requestId,
            profileId: persistProfileId,
            userId: c.authUser?.sub ?? null,
            question,
            mode: fastResult.mode,
            promptVersion: fastResult.metrics?.promptVersion,
            lane: preRoute.lane,
            routeConfidence: preRoute.confidence,
            durationMs: fastResult.metrics?.durationMs ?? Date.now() - reqStartedAt,
          });
          if (wantsSse) {
            c.res.write(`event: result\ndata: ${JSON.stringify({ ...fastResult, threadId: activeThreadId })}\n\n`);
            c.res.end();
          } else {
            c.json({ ...fastResult, threadId: activeThreadId });
          }
          return;
        }

        // Fast-path 2: Pure Conceptual Query SQLite Cache Hit ($0, <2ms, 0 RAM bloat)
        const conceptualLookupText = preRoute.rewrittenQuery ?? question;
        const conceptualHash = preRoute.lane === 'conceptual' ? hashConceptualForDepth(conceptualLookupText) : null;
        if (conceptualHash) {
          const cachedConceptual = appDb.getConceptualCache(conceptualHash) as AskResult | null;
          if (
            cachedConceptual &&
            cachedConceptual.response?.answer &&
            !isPoisonedConceptualAnswer(cachedConceptual.response.answer)
          ) {
            if (wantsSse) {
              beginSseStream(c.res);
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
            if (persistProfileId) {
              appDb.appendQaMessage({
                id: `msg_u_${crypto.randomUUID()}`,
                profileId: persistProfileId,
                threadId: activeThreadId,
                role: 'user',
                content: question,
                evidenceIds: [],
              });
              appDb.appendQaMessage({
                id: `msg_a_${crypto.randomUUID()}`,
                profileId: persistProfileId,
                threadId: activeThreadId,
                role: 'assistant',
                content: cachedResult.response.answer,
                responseType: cachedResult.response.responseType,
                evidenceIds: cachedResult.observedEvidenceIds ?? [],
                structured: cachedResult,
              });
            }
            appDb.recordAgentRun({
              id: requestId,
              profileId: persistProfileId,
              userId: c.authUser?.sub ?? null,
              question,
              mode: cachedResult.mode,
              promptVersion: cachedResult.metrics?.promptVersion,
              lane: 'conceptual_cached',
              routeConfidence: preRoute.confidence,
              durationMs: Date.now() - reqStartedAt,
            });
            if (wantsSse) {
              c.res.write(`event: result\ndata: ${JSON.stringify({ ...cachedResult, threadId: activeThreadId })}\n\n`);
              c.res.end();
            } else {
              c.json({ ...cachedResult, threadId: activeThreadId });
            }
            return;
          }
        }

        // Preserve structured activeSkills & timing windows from prior assistant turns for follow-up re-seeding
        const history = storedHistory.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          mode: typeof m.structured?.mode === 'string' ? m.structured.mode : undefined,
          responseType: m.responseType,
          headline: typeof m.structured?.response?.headline === 'string' ? m.structured.response.headline : undefined,
          evidenceIds: m.evidenceIds,
          activeSkills: Array.isArray(m.structured?.activeSkills) ? (m.structured.activeSkills as string[]) : undefined,
          timing: m.structured?.bundleVersion === profileBundleVersion &&
            m.structured?.mode === 'level3_verified' && Array.isArray(m.structured?.response?.timing)
            ? m.structured.response.timing : undefined,
        }));

        // Skip analytical memory & chart compute completely on pure conceptual or conversational lanes!
        const isNoChartLane = preRoute.lane === 'conceptual' || preRoute.lane === 'conversational';
        if (!isNoChartLane && !level1Data?.natal) {
          c.error('Missing chart data (pass profileId or natal)', 400);
          return;
        }
        // Exclude messages already present in the hot verbatim window from episodic vector recall
        const hotTurnIds = new Set<string>(
          storedHistory.flatMap((m) => [m.id, `turn_${m.id}`]),
        );
        // Enterprise Hybrid Vector + FTS5 RRF memory retrieval (versioned by bundleVersion & TTL-filtered, <=650 tokens)
        const retrievedMemory =
          !isNoChartLane && persistProfileId
            ? await appDb.retrieveHybridMemory(persistProfileId, preRoute.rewrittenQuery ?? question, {
                topic: preRoute.topicId,
                bundleVersion: profileBundleVersion,
                maxTokens: 650,
                excludeTurnIds: hotTurnIds,
              })
            : { conclusions: [], userFacts: [], episodicTurns: [], usedTokens: 0 };
        const analyticalConclusions = retrievedMemory.conclusions.map(
          (r) => `[${r.topic} | ${r.confidence}] ${r.verdict} (IDs: ${r.evidenceIds.join(', ')})`,
        );
        const userMemoryFacts = retrievedMemory.userFacts;
        const recalledEpisodicMemories = retrievedMemory.episodicTurns.map(
          (t) => `[${t.topic || 'past'} | ${t.createdAt.slice(0, 10)}] ${t.content}`,
        );
        const threadScratchpad = !isNoChartLane
          ? formatScratchpadForPrompt(activeThread?.scratchpad)
          : undefined;
        const sessionSummary = !isNoChartLane ? formatSessionSummaryForPrompt(activeSummary) : undefined;
        const memoryRecallFn =
          !isNoChartLane && persistProfileId
            ? async (recallQuery: string, limit: number = 5) => {
                const hits = await appDb.vectorStore.search(persistProfileId, recallQuery, {
                  bundleVersion: profileBundleVersion,
                  limit,
                  minScore: 0.06,
                });
                return hits.map((h) => ({
                  id: h.id,
                  sourceType: h.sourceType,
                  topic: h.topic,
                  content: h.content,
                  score: h.score,
                }));
              }
            : undefined;

        let liveEphemeris: Awaited<ReturnType<typeof ctx.getServerEphemeris>> | undefined;
        let findings: Finding[] = [];
        let engineSession: EngineSession | undefined;

        if (!isNoChartLane) {
          // 15-minute Profile-Scoped Live Transit Bucket Cache (never mixes houseFromLagna/Moon/BAV across profiles!)
          const ayanamsaId = level1Data.natal.ayanamsa?.id ?? 'lahiri';
          const lagnaIdx = level1Data.natal.lagna?.signIndex ?? 0;
          const moonIdx = level1Data.natal.grahas.moon.signIndex;
          const transitBucket = Math.floor(Date.now() / TRANSIT_BUCKET_MS);
          const transitCacheKey = persistProfileId
            ? `${persistProfileId}:${profileBundleVersion}:${lagnaIdx}:${moonIdx}:${ayanamsaId}:${transitBucket}`
            : null;
          let liveTransits = null;
          try {
            liveEphemeris = await ctx.getServerEphemeris();
            const cachedTr = transitCacheKey ? transitBucketCache.get(transitCacheKey) : undefined;
            if (cachedTr) {
              liveTransits = cachedTr;
            } else {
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
                lagnaIdx,
                moonIdx,
                level1Data.ashtakvarga?.bhinna,
                level1Data.ashtakvarga?.prastara,
                { ayanamsa: ayanamsaId },
              );
              if (transitCacheKey) {
                if (transitBucketCache.size >= MAX_WORKSPACE_LRU) transitBucketCache.clear();
                transitBucketCache.set(transitCacheKey, liveTransits);
              }
            }
          } catch {
            // The profile snapshot can be years old. Leave live transit facts absent.
          }

          // Profile LRU Cache keyed by (persistProfileId, bundleVersion, transitBucket)
          const wsCacheKey = persistProfileId && liveTransits
            ? `${persistProfileId}:${profileBundleVersion}:${referenceDateIso}:${transitBucket}`
            : null;
          const cachedWs = wsCacheKey ? getCachedWorkspace(wsCacheKey) : undefined;
          if (cachedWs) {
            ws = cachedWs.ws;
            findings = cachedWs.findings;
            wsFromCache = true;
          } else {
            ws = buildChartWorkspace({
              natal: level1Data.natal,
              shadbala: level1Data.shadbala ?? null,
              ashtakvarga: level1Data.ashtakvarga ?? null,
              dashas: level1Data.dashas ?? null,
              transits: liveTransits,
              avasthas: level1Data.avasthas ?? null,
              options: { referenceDateIso },
            });
            findings = evaluateRules(ws, rules, {
              strengthConfig,
              contentVersion: rulesVersion,
              persistToDb: true,
            });
            if (wsCacheKey) {
              setCachedWorkspace(wsCacheKey, { ws, findings });
              wsFromCache = true;
            }
          }

          const journalEntries = persistProfileId ? appDb.getJournalEntries(persistProfileId) : [];
          // Only feed confirmed life events (confirmed=1) into K.N. Rao calibration
          const lifeEvents = persistProfileId ? appDb.getConfirmedLifeEvents(persistProfileId) : [];

          engineSession = new EngineSession({
            natal: level1Data.natal,
            shadbala: level1Data.shadbala ?? null,
            ashtakvarga: level1Data.ashtakvarga ?? null,
            dashas: level1Data.dashas ?? null,
            transits: liveTransits,
            avasthas: level1Data.avasthas ?? null,
            ephemeris: liveEphemeris,
            dailyLocation: dailyLocation ? { lat: dailyLocation.lat, lon: dailyLocation.lon, tzId: dailyLocation.tzId } : undefined,
            journalEntries,
            lifeEvents,
          });
        }

        if (wantsSse) {
          beginSseStream(c.res);
          heartbeatTimer = setInterval(() => {
            if (!c.res.writableEnded) {
              c.res.write(': ping\n\n');
            }
          }, 10_000);
        }

        const result: AskResult = await runAgentQuery({
          careerReasoning: process.env.ASTRO_CAREER_REASONING !== 'legacy',
            question,
            referenceDateIso,
            history,
            threadMemory,
            precomputedRoute: preRoute,
            sessionSummary,
            threadScratchpad,
            recalledEpisodicMemories,
            analyticalConclusions,
            userMemoryFacts,
            memoryRecallFn,
            ws,
            kb,
            findings,
            llm: primaryLlm,
            strongLlm: getStrongLlmClient?.(),
            engineSession,
            deep: Boolean(body.deep ?? body.deepMode),
            depth: requestedDepth,
            enablePrefetch: true,
            enablePlanner: false,
            enableCritic: true,
            enableSpecialists: true,
            signal: abortController.signal,
            requestId,
            onTrace: (ev) => {
              if (wantsSse && !c.res.writableEnded) {
                c.res.write(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
              }
            },
          });

          if (routerUsageTokens && result.metrics) {
            result.metrics.inputTokens += routerUsageTokens.inputTokens || 0;
            result.metrics.outputTokens += routerUsageTokens.outputTokens || 0;
          }

          if (abortController.signal.aborted) {
            return;
          }

          let assistantMsgId: string | null = null;
          if (persistProfileId) {
            const userMsgId = `msg_u_${crypto.randomUUID()}`;
            assistantMsgId = `msg_a_${crypto.randomUUID()}`;
            const citedIds = Array.from(new Set([
              ...result.response.because.flatMap((claim) => claim.evidenceIds),
              ...result.response.timing.map((window) => window.windowId),
            ]));
            appDb.appendQaMessage({
              id: userMsgId,
              profileId: persistProfileId,
              threadId: activeThreadId,
              role: 'user',
              content: question,
              evidenceIds: [],
            });
            appDb.appendQaMessage({
              id: assistantMsgId,
              profileId: persistProfileId,
              threadId: activeThreadId,
              role: 'assistant',
              content: result.response.answer,
              responseType: result.response.responseType,
              evidenceIds: citedIds,
              structured: { ...result, bundleVersion: profileBundleVersion },
            });

            // Persist compact Episodic Working/Thread Memory in SQLite (ignore conceptual & conversational turns)
            const wasNonChart =
              preRoute.lane === 'conceptual' ||
              preRoute.lane === 'conversational' ||
              result.mode === 'conceptual' ||
              result.mode === 'conversational';
            const prevSummary = activeSummary ?? {};
            const discussedSet = new Set<string>(Array.isArray(prevSummary.discussedTopics) ? prevSummary.discussedTopics : []);
            const activeTopic = result.activeSkills?.[0] ?? preRoute.topicId;
            if (!wasNonChart && activeTopic && activeTopic !== 'conceptual') {
              discussedSet.add(activeTopic);
            }
            const userGoals: string[] = Array.isArray(prevSummary.userGoals) ? [...prevSummary.userGoals] : [];
            const detectedGoal = extractUserGoalSnippet(question);
            if (detectedGoal && !userGoals.includes(detectedGoal)) {
              userGoals.push(detectedGoal);
            }

            const nextSessionSummary = {
              lastTopicId: wasNonChart ? prevSummary.lastTopicId : preRoute.topicId,
              lastActiveSkills:
                wasNonChart
                  ? prevSummary.lastActiveSkills
                  : result.activeSkills ?? [preRoute.primarySkill.id],
              lastTimeframe: wasNonChart ? prevSummary.lastTimeframe : preRoute.timeframe,
              lastTargetYear:
                preRoute.entities.years[0] ??
                (wasNonChart ? prevSummary.lastTargetYear : threadMemory?.lastTargetYear),
              discussedTopics: Array.from(discussedSet).slice(-10),
              userGoals: userGoals.slice(-6),
              turnCount: Number(prevSummary.turnCount ?? 0) + 1,
            };
            if (activeThreadId) {
              appDb.saveThreadSummary(activeThreadId, nextSessionSummary, activeThread?.version);
            }
            if (!activeThread || activeThread.isDefault) {
              appDb.saveSessionMemory(persistProfileId, nextSessionSummary, sessionMem?.version);
            }

            // Persist STRICTLY STRUCTURED analytical verdicts (never raw LLM prose!) with bundle_version + TTL
            if (result.mode === 'level3_verified' && citedIds.length > 0) {
              const isTimingScope =
                preRoute.intent === 'timing_prediction' ||
                preRoute.intent === 'decision' ||
                result.response.timing.length > 0;
              const latestWindowEnd = result.response.timing
                .map((t) => t.endUtc.slice(0, 10))
                .sort()
                .pop();
              const defaultTimingExpiry = new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10);
              const validUntil = isTimingScope ? latestWindowEnd || defaultTimingExpiry : null;
              const verdictLabel = result.response.verdict?.label || preRoute.primarySkill.title;
              const confidenceLabel = result.response.verdict?.confidence ?? 'Conditional';
              const structuredConclusion = {
                skillId: activeTopic,
                intent: preRoute.intent,
                verdictLabel,
                tone: result.response.verdict?.tone ?? 'neutral',
                confidence: confidenceLabel,
                timingWindowIds: result.response.timing.map((t) => t.windowId).slice(0, 4),
                evidenceIds: citedIds.slice(0, 8),
              };
              const structuredVerdictLine = `${preRoute.primarySkill.title}: ${verdictLabel} (${confidenceLabel})${
                structuredConclusion.timingWindowIds.length
                  ? ` | Windows: ${structuredConclusion.timingWindowIds.join(', ')}`
                  : ''
              }`;
              appDb.appendAnalyticalConclusion({
                id: `conc_${crypto.randomUUID()}`,
                profileId: persistProfileId,
                topic: activeTopic,
                verdict: structuredVerdictLine,
                confidence: confidenceLabel,
                evidenceIds: citedIds.slice(0, 8),
                bundleVersion: profileBundleVersion,
                scope: isTimingScope ? 'timing' : 'natal',
                validUntil,
                structured: structuredConclusion,
              });
            }

            // Persist strictly whitelisted user preferences (depth/school/dasha)
            for (const pref of extractExplicitUserPreferences(question)) {
              appDb.upsertUserMemoryFact({
                id: `pref_${crypto.randomUUID()}`,
                profileId: persistProfileId,
                category: pref.category,
                key: pref.key,
                value: pref.value,
                sourceMessageId: userMsgId,
                confirmed: true,
              });
            }
          }

          // Cache verified conceptual definitions (never cache poisoned raw JSON or thread follow-ups like "Explain more")
          if (
            result.mode === 'conceptual' &&
            result.response?.answer &&
            !isPoisonedConceptualAnswer(result.response.answer) &&
            !preRoute.isFollowUp
          ) {
            appDb.setConceptualCache(earlyConceptualHash, question, result, 7);
            if (conceptualHash && conceptualHash !== earlyConceptualHash) {
              appDb.setConceptualCache(conceptualHash, conceptualLookupText, result, 7);
            } else if (!conceptualHash && preRoute.rewrittenQuery) {
              const rewHash = hashConceptualForDepth(preRoute.rewrittenQuery);
              if (rewHash !== earlyConceptualHash) {
                appDb.setConceptualCache(rewHash, preRoute.rewrittenQuery, result, 7);
              }
            }
          }

          appDb.recordAgentRun({
            id: requestId,
            profileId: persistProfileId,
            userId: c.authUser?.sub ?? null,
            question,
            mode: result.mode,
            promptVersion: result.metrics?.promptVersion,
            lane: result.metrics?.routerMiss ? 'router_miss->conceptual' : (result.metrics?.lane ?? preRoute.lane),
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
              c.res.write(`event: result\ndata: ${JSON.stringify({ ...result, threadId: activeThreadId })}\n\n`);
              c.res.end();
            }
          } else {
            c.json({ ...result, threadId: activeThreadId });
          }

          // Detached post-turn Flash memory extraction, vector indexing & scratchpad compaction (0ms user latency)
          if (persistProfileId && assistantMsgId) {
            schedulePostTurnMemoryExtraction({
              appDb,
              llm: primaryLlm,
              profileId: persistProfileId,
              threadId: activeThreadId,
              userId: c.authUser?.sub ?? null,
              messageId: assistantMsgId,
              question,
              answer: result.response.answer,
              headline: result.response.headline,
              topic: result.activeSkills?.[0] ?? preRoute.topicId,
              verdictLabel: result.response.verdict?.label,
              bundleVersion: profileBundleVersion,
              mode: result.mode,
            });
          }
        } finally {
          if (heartbeatTimer) clearInterval(heartbeatTimer);
          c.res.off('close', onSocketClose);
          if (ws && !wsFromCache) ws.close();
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
