import crypto from 'node:crypto';
import { extractJsonObject, type LlmClient } from '@astro/agent';
import type { AppDatabase, ThreadScratchpad } from './db.js';

const ALLOWED_PREF_KEYS = new Set(['tone_depth', 'tajaka_school', 'dasha_preference']);
const ALLOWED_CONTEXT_KEYS = new Set([
  'career_role',
  'marital_status',
  'relocation_goal',
  'primary_concern',
  'family_context',
]);
const ALLOWED_EVENT_CATEGORIES = new Set([
  'career',
  'marriage',
  'education',
  'property',
  'relocation',
  'health',
  'general',
]);

const MEMORY_AND_SCRATCHPAD_PROMPT = `You are a strict Autobiographical Memory & Rolling Thread Scratchpad Maintainer for an astrology assistant.
Given the current scratchpad, the user's latest message, and the assistant's verified takeaway:
1. Extract ONLY durable, explicitly user-stated preferences, life context facts, or historical life-event candidates (NEVER invent facts or dates).
2. Produce a tight updated rolling thread scratchpad (<=4 crisp summary bullets, <=4 userSituation bullets, <=3 openQuestions) so future turns understand the conversation WITHOUT needing full raw chat history.

Allowed preference keys: tone_depth, tajaka_school, dasha_preference.
Allowed context keys: career_role, marital_status, relocation_goal, primary_concern, family_context.
Allowed lifeEvent categories: career, marriage, education, property, relocation, health, general.

Respond ONLY with JSON:
{
  "preferences": [{"key": "tone_depth", "value": "concise value"}],
  "contextFacts": [{"key": "career_role", "value": "concise value"}],
  "lifeEventCandidates": [{"title": "short milestone", "eventDate": "YYYY-MM-DD or YYYY-MM", "category": "career"}],
  "scratchpad": {
    "runningSummary": ["<=22 word bullet of established thread context"],
    "userSituation": ["<=18 word real-life fact stated by user"],
    "openQuestions": ["<=16 word unresolved question or natural next thread"]
  }
}
If nothing new was stated for an array, keep existing durable items or return empty arrays.`;

function normalizeEventDate(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^(19\d{2}|20[0-3]\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(trimmed)) {
    return trimmed;
  }
  if (/^(19\d{2}|20[0-3]\d)-(0[1-9]|1[0-2])$/.test(trimmed)) {
    return `${trimmed}-01`;
  }
  if (/^(19\d{2}|20[0-3]\d)$/.test(trimmed)) {
    return `${trimmed}-01-01`;
  }
  return null;
}

export interface MemoryExtractionOptions {
  appDb: AppDatabase;
  llm: LlmClient;
  profileId: string;
  threadId?: string | null;
  userId?: string | null;
  messageId: string;
  question: string;
  answer?: string;
  headline?: string;
  topic?: string;
  verdictLabel?: string;
  bundleVersion?: number;
  mode: string;
  timeoutMs?: number;
}

/**
 * Detached post-turn enterprise memory worker (0ms user latency):
 * 1. Indexes the completed Q&A turn into Hybrid Vector + FTS5 storage (skipping fallback/greeting noise).
 * 2. Updates the Thread Scratchpad deterministically + compacts via a single background Flash LLM call.
 * 3. Extracts durable user preferences, autobiographical context facts, and unconfirmed life-event candidates.
 */
export async function runPostTurnMemoryExtraction(opts: MemoryExtractionOptions): Promise<{
  preferencesSaved: number;
  contextFactsSaved: number;
  lifeEventCandidatesSaved: number;
  turnIndexed: boolean;
  scratchpadUpdated: boolean;
}> {
  const {
    appDb,
    llm,
    profileId,
    threadId,
    userId,
    messageId,
    question,
    answer,
    headline,
    topic,
    verdictLabel,
    bundleVersion,
    mode,
  } = opts;

  let turnIndexed = false;
  let scratchpadUpdated = false;

  // 1. Index clean completed Q&A turn into SQLite Hybrid Vector + FTS5 store
  if (
    mode !== 'level2_fallback' &&
    mode !== 'declined' &&
    question.trim().length >= 4 &&
    typeof answer === 'string' &&
    answer.trim().length >= 12
  ) {
    const compactAnswer = answer.replace(/\s+/g, ' ').trim().slice(0, 620);
    const turnDocText = [
      `Q: ${question.trim().slice(0, 260)}`,
      headline ? `Headline: ${headline.trim().slice(0, 120)}` : '',
      `A: ${compactAnswer}`,
    ]
      .filter(Boolean)
      .join(' | ');
    try {
      await appDb.indexMemoryChunk({
        id: `turn_${messageId}`,
        profileId,
        sourceType: 'turn',
        topic: topic ?? 'general',
        content: turnDocText,
        metadata: {
          messageId,
          threadId: threadId ?? null,
          mode,
          headline: headline ?? null,
        },
        bundleVersion: bundleVersion ?? 1,
      });
      turnIndexed = true;
    } catch {
      // ignore indexing errors
    }
  }

  // 2. Deterministic immediate Thread Scratchpad update (zero LLM latency/risk)
  let currentScratchpad: ThreadScratchpad | null = null;
  if (threadId && mode !== 'level2_fallback' && mode !== 'declined') {
    currentScratchpad = appDb.getThreadScratchpad(threadId);
    const nextTopics = topic && topic !== 'conceptual'
      ? Array.from(new Set([...currentScratchpad.activeTopics, topic])).slice(-6)
      : currentScratchpad.activeTopics;
    const findingSnippet =
      mode === 'level3_verified' && (headline || verdictLabel)
        ? `[${topic ?? 'chart'}] ${headline ?? verdictLabel}${verdictLabel && headline ? ` (${verdictLabel})` : ''}`
        : null;
    const nextFindings = findingSnippet
      ? Array.from(new Set([...currentScratchpad.keyChartFindings, findingSnippet])).slice(-6)
      : currentScratchpad.keyChartFindings;
    const fallbackBullet = `Discussed ${topic ?? 'chart'}: "${question.trim().slice(0, 90)}" → ${(headline || answer || '').replace(/\s+/g, ' ').trim().slice(0, 110)}`;
    const nextSummary =
      currentScratchpad.runningSummary.length === 0
        ? [fallbackBullet]
        : [...currentScratchpad.runningSummary, fallbackBullet].slice(-5);

    currentScratchpad = {
      ...currentScratchpad,
      activeTopics: nextTopics,
      keyChartFindings: nextFindings,
      runningSummary: nextSummary,
      lastTurnCount: currentScratchpad.lastTurnCount + 1,
      updatedAt: new Date().toISOString(),
    };
    appDb.saveThreadScratchpad(threadId, currentScratchpad);
    scratchpadUpdated = true;
  }

  if (
    mode === 'conversational' ||
    mode === 'conceptual' ||
    mode === 'declined' ||
    question.trim().length < 14
  ) {
    return {
      preferencesSaved: 0,
      contextFactsSaved: 0,
      lifeEventCandidatesSaved: 0,
      turnIndexed,
      scratchpadUpdated,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Memory worker timeout')), opts.timeoutMs ?? 6000);

  try {
    const scratchpadContext = currentScratchpad
      ? `Current Thread Scratchpad:\n${JSON.stringify({
          runningSummary: currentScratchpad.runningSummary,
          userSituation: currentScratchpad.userSituation,
          openQuestions: currentScratchpad.openQuestions,
        })}`
      : '';
    const userPayload = [
      scratchpadContext,
      `<user_message>\n${question.slice(0, 1200)}\n</user_message>`,
      answer ? `<assistant_takeaway>\n${(headline ? `${headline} — ` : '') + answer.slice(0, 420)}\n</assistant_takeaway>` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const turn = await llm.runAgentTurn({
      systemPrompt: MEMORY_AND_SCRATCHPAD_PROMPT,
      messages: [{ role: 'user', content: userPayload }],
      tools: [],
      signal: controller.signal,
      maxTokens: 2048,
    });
    if (!turn.text) {
      return {
        preferencesSaved: 0,
        contextFactsSaved: 0,
        lifeEventCandidatesSaved: 0,
        turnIndexed,
        scratchpadUpdated,
      };
    }

    const parsed = extractJsonObject(turn.text);
    let preferencesSaved = 0;
    let contextFactsSaved = 0;
    let lifeEventCandidatesSaved = 0;

    if (Array.isArray(parsed.preferences)) {
      for (const p of parsed.preferences.slice(0, 2)) {
        const key = typeof p?.key === 'string' ? p.key.trim() : '';
        const val = typeof p?.value === 'string' ? p.value.trim() : '';
        if (ALLOWED_PREF_KEYS.has(key) && val.length >= 2) {
          appDb.upsertUserMemoryFact({
            id: `pref_${crypto.randomUUID()}`,
            profileId,
            category: 'preference',
            key,
            value: val.slice(0, 180),
            confidence: 0.9,
            sourceMessageId: messageId,
            confirmed: true,
          });
          preferencesSaved++;
        }
      }
    }

    if (Array.isArray(parsed.contextFacts)) {
      for (const f of parsed.contextFacts.slice(0, 2)) {
        const key = typeof f?.key === 'string' ? f.key.trim() : '';
        const val = typeof f?.value === 'string' ? f.value.trim() : '';
        if (ALLOWED_CONTEXT_KEYS.has(key) && val.length >= 2) {
          appDb.upsertUserMemoryFact({
            id: `ctx_${crypto.randomUUID()}`,
            profileId,
            category: 'context',
            key,
            value: val.slice(0, 180),
            confidence: 0.85,
            sourceMessageId: messageId,
            confirmed: true,
          });
          contextFactsSaved++;
        }
      }
    }

    if (Array.isArray(parsed.lifeEventCandidates)) {
      const existing = appDb.getLifeEventsSince(profileId);
      for (const ev of parsed.lifeEventCandidates.slice(0, 2)) {
        const title = typeof ev?.title === 'string' ? ev.title.trim() : '';
        const eventDate = normalizeEventDate(ev?.eventDate);
        const rawCat = typeof ev?.category === 'string' ? ev.category.trim().toLowerCase() : 'general';
        const category = ALLOWED_EVENT_CATEGORIES.has(rawCat) ? rawCat : 'general';
        if (!title || !eventDate) continue;

        const dup = existing.some(
          (e) =>
            !e.deleted &&
            e.eventDate === eventDate &&
            e.title.toLowerCase().slice(0, 18) === title.toLowerCase().slice(0, 18),
        );
        if (dup) continue;

        appDb.upsertLifeEvent({
          id: `ev_cand_${crypto.randomUUID()}`,
          profileId,
          userId: userId ?? null,
          title: title.slice(0, 120),
          eventDate,
          category,
          updatedAt: new Date().toISOString(),
          deleted: false,
          confirmed: false,
          sourceMessageId: messageId,
        });
        lifeEventCandidatesSaved++;
      }
    }

    // 3. Apply LLM-compressed Thread Scratchpad compaction if present
    if (threadId && currentScratchpad && parsed.scratchpad && typeof parsed.scratchpad === 'object') {
      const sp = parsed.scratchpad as Record<string, unknown>;
      const runningSummary = Array.isArray(sp.runningSummary)
        ? sp.runningSummary.map((s) => String(s ?? '').trim()).filter(Boolean).slice(0, 5)
        : currentScratchpad.runningSummary;
      const userSituation = Array.isArray(sp.userSituation)
        ? sp.userSituation.map((s) => String(s ?? '').trim()).filter(Boolean).slice(0, 5)
        : currentScratchpad.userSituation;
      const openQuestions = Array.isArray(sp.openQuestions)
        ? sp.openQuestions.map((s) => String(s ?? '').trim()).filter(Boolean).slice(0, 3)
        : currentScratchpad.openQuestions;

      appDb.saveThreadScratchpad(threadId, {
        ...currentScratchpad,
        runningSummary: runningSummary.length > 0 ? runningSummary : currentScratchpad.runningSummary,
        userSituation: userSituation.length > 0 ? userSituation : currentScratchpad.userSituation,
        openQuestions,
      });
      scratchpadUpdated = true;
    }

    return {
      preferencesSaved,
      contextFactsSaved,
      lifeEventCandidatesSaved,
      turnIndexed,
      scratchpadUpdated,
    };
  } catch {
    return {
      preferencesSaved: 0,
      contextFactsSaved: 0,
      lifeEventCandidatesSaved: 0,
      turnIndexed,
      scratchpadUpdated,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fires memory extraction, vector indexing & scratchpad compaction completely detached
 * after the HTTP/SSE turn finishes (0ms user latency).
 */
export function schedulePostTurnMemoryExtraction(opts: MemoryExtractionOptions): void {
  if (opts.mode === 'declined' || opts.question.trim().length < 4) {
    return;
  }
  setImmediate(() => {
    void runPostTurnMemoryExtraction(opts).catch(() => {
      // Never allow background worker errors to crash process
    });
  });
}
