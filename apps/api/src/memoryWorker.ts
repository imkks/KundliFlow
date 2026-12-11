import crypto from 'node:crypto';
import { extractJsonObject, type LlmClient } from '@astro/agent';
import type { AppDatabase } from './db.js';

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

const MEMORY_EXTRACTOR_PROMPT = `You are a strict Autobiographical & Preference Memory Extractor for an astrology assistant.
Extract ONLY durable, explicitly user-stated facts from the user's message. NEVER invent dates, facts, or preferences not stated by the user.
Allowed preference keys: tone_depth, tajaka_school, dasha_preference.
Allowed context keys: career_role, marital_status, relocation_goal, primary_concern, family_context.
Allowed lifeEvent categories: career, marriage, education, property, relocation, health, general.

Respond ONLY with JSON:
{
  "preferences": [{"key": "tone_depth", "value": "concise value"}],
  "contextFacts": [{"key": "career_role", "value": "concise value"}],
  "lifeEventCandidates": [{"title": "short milestone", "eventDate": "YYYY-MM-DD or YYYY-MM", "category": "career"}]
}
If nothing durable was explicitly stated, return empty arrays.`;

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
  userId?: string | null;
  messageId: string;
  question: string;
  mode: string;
  timeoutMs?: number;
}

/**
 * Runs structured extraction of user-stated preferences, durable life context,
 * and unconfirmed candidate life milestones (stored with confirmed=false for 1-tap user confirmation).
 */
export async function runPostTurnMemoryExtraction(opts: MemoryExtractionOptions): Promise<{
  preferencesSaved: number;
  contextFactsSaved: number;
  lifeEventCandidatesSaved: number;
}> {
  const { appDb, llm, profileId, userId, messageId, question, mode } = opts;
  if (
    mode === 'conversational' ||
    mode === 'conceptual' ||
    mode === 'declined' ||
    question.trim().length < 14
  ) {
    return { preferencesSaved: 0, contextFactsSaved: 0, lifeEventCandidatesSaved: 0 };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Memory worker timeout')), opts.timeoutMs ?? 3000);

  try {
    const turn = await llm.runAgentTurn({
      systemPrompt: MEMORY_EXTRACTOR_PROMPT,
      messages: [{ role: 'user', content: `<user_message>\n${question.slice(0, 1200)}\n</user_message>` }],
      tools: [],
      signal: controller.signal,
      maxTokens: 220,
    });
    if (!turn.text) {
      return { preferencesSaved: 0, contextFactsSaved: 0, lifeEventCandidatesSaved: 0 };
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

        // Deduplicate against already stored/pending milestones on same date & similar title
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

    return { preferencesSaved, contextFactsSaved, lifeEventCandidatesSaved };
  } catch {
    return { preferencesSaved: 0, contextFactsSaved: 0, lifeEventCandidatesSaved: 0 };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fires memory extraction completely detached after the HTTP/SSE turn finishes (0ms user latency).
 */
export function schedulePostTurnMemoryExtraction(opts: MemoryExtractionOptions): void {
  if (
    opts.mode === 'conversational' ||
    opts.mode === 'conceptual' ||
    opts.mode === 'declined' ||
    opts.question.trim().length < 14
  ) {
    return;
  }
  setImmediate(() => {
    void runPostTurnMemoryExtraction(opts).catch(() => {
      // Never allow background worker errors to crash process
    });
  });
}
