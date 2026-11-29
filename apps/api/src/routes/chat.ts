import crypto from 'node:crypto';
import { buildChartWorkspace } from '@astro/facts';
import { evaluateRules } from '@astro/rules';
import { EngineSession } from '@astro/tools';
import { routeQuestion, runAgentQuery, type AskResult } from '@astro/agent';
import type { AppRouter } from '../router/router.js';
import type { ServerContext } from '../types.js';

const MAX_QUESTION_CHARS = 2000;
const RATE_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 20;
const MAX_CONCURRENT_PER_CLIENT = 3;

export function registerChatRoutes(router: AppRouter, ctx: ServerContext) {
  const { appDb, rules, rulesVersion, strengthConfig, kb, getLlmClient, canAccessProfile } = ctx;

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
    c.json({ ok: true, deletedCount });
  });

  // --- Level 3 DeepAgent Ask Endpoint ---
  router.post('/api/ask', async (c) => {
    const wantsSse = (c.req.headers.accept ?? '').includes('text/event-stream');
    const clientKey = getClientKey(c);
    const requestId = `req_${crypto.randomUUID()}`;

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

        // Fast-path pre-check BEFORE building SQLite ChartWorkspace or evaluating 537 YAML rules
        const preRoute = routeQuestion(question, kb);
        if (preRoute.riskClass === 'greeting' || preRoute.declineMessage) {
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
            durationMs: fastResult.metrics?.durationMs ?? 0,
          });
          if (wantsSse) {
            c.res.write(`event: result\ndata: ${JSON.stringify(fastResult)}\n\n`);
            c.res.end();
          } else {
            c.json(fastResult);
          }
          return;
        }

        const history = profileId
          ? appDb.getQaMessages(profileId, 12).map((m: { role: 'user' | 'assistant'; content: string; evidenceIds?: string[] }) => ({
              role: m.role,
              content: m.content,
              evidenceIds: m.evidenceIds,
            }))
          : [];

        const ws = buildChartWorkspace({
          natal: level1Data.natal,
          shadbala: level1Data.shadbala ?? null,
          ashtakvarga: level1Data.ashtakvarga ?? null,
          dashas: level1Data.dashas ?? null,
          transits: level1Data.transits ?? null,
          avasthas: level1Data.avasthas ?? null,
        });

        const journalEntries = profileId ? appDb.getJournalEntries(profileId) : [];

        const engineSession = new EngineSession({
          natal: level1Data.natal,
          shadbala: level1Data.shadbala ?? null,
          ashtakvarga: level1Data.ashtakvarga ?? null,
          dashas: level1Data.dashas ?? null,
          transits: level1Data.transits ?? null,
          avasthas: level1Data.avasthas ?? null,
          journalEntries,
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
            ws,
            kb,
            findings,
            llm: getLlmClient(),
            engineSession,
            deep: Boolean(body.deep ?? body.deepMode),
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
          }

          appDb.recordAgentRun({
            id: requestId,
            profileId,
            userId: c.authUser?.sub ?? null,
            question,
            mode: result.mode,
            activeSkills: result.activeSkills,
            turns: result.metrics?.turns,
            toolCalls: result.metrics?.toolCalls,
            dedupedCalls: result.metrics?.dedupedCalls,
            verifierRetries: result.metrics?.verifierRetries,
            forcedSynthesisUsed: result.metrics?.forcedSynthesisUsed,
            inputTokens: result.metrics?.inputTokens,
            outputTokens: result.metrics?.outputTokens,
            cacheReadTokens: result.metrics?.cacheReadTokens,
            durationMs: result.metrics?.durationMs,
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
