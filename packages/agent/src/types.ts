import { z } from 'zod';

export type ResponseType = 'conversational' | 'conceptual' | 'chart_reading';

export const StructuredClaimFactSchema = z.object({
  planet: z.string().optional(),
  varga: z.string().optional(),
  sign: z.string().optional(),
  house: z.number().int().min(1).max(12).optional(),
  lordOfHouse: z.number().int().min(1).max(12).optional(),
});

export type StructuredClaimFact = z.infer<typeof StructuredClaimFactSchema>;

const referenceIds = z.array(z.string().min(1)).max(3).optional();

export const ComposedAnswerSchema = z.object({
  referenceIds,
  responseType: z.enum(['conversational', 'conceptual', 'chart_reading']).default('chart_reading'),
  synthesis_plan: z.string().optional(),
  headline: z.string().optional(),
  verdict: z
    .object({
      label: z.string(),
      tone: z.enum(['positive', 'mixed', 'caution', 'neutral']).default('neutral'),
      confidence: z.enum(['High', 'Moderate', 'Conditional']).optional(),
    })
    .optional(),
  highlights: z
    .object({
      engine: z.string().optional(),
      brake: z.string().optional(),
      nextMove: z.string().optional(),
    })
    .optional(),
  answer: z.string().min(2),
  because: z
    .array(
      z.object({
        claim: z.string().min(3),
        facts: z.array(StructuredClaimFactSchema).optional(),
        evidenceIds: z.array(z.string()),
        referenceIds,
      }),
    )
    .default([]),
  timing: z
    .array(
      z.object({
        windowId: z.string(),
        startUtc: z.string(),
        endUtc: z.string(),
        summary: z.string(),
      }),
    )
    .default([]),
  uncertainty: z.string().default(''),
  reflect: z.string().default(''),
  followUps: z.array(z.string()).max(5).default([]),
});

export type ComposedAnswer = z.infer<typeof ComposedAnswerSchema>;

function parseOptionalHouseNumber(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isInteger(val) && val >= 1 && val <= 12) return val;
  if (typeof val === 'string') {
    const m = val.trim().match(/^(?:h|house\s*)?(\d{1,2})(?:st|nd|rd|th)?$/i);
    if (m) {
      const n = Number(m[1]);
      if (Number.isInteger(n) && n >= 1 && n <= 12) return n;
    }
  }
  return undefined;
}

/**
 * Coerces common LLM JSON deviations (nulls for optional fields, lowercase enums,
 * snake_case aliases, stringified house numbers, >5 followUps) into the canonical
 * ComposedAnswer shape BEFORE strict Zod validation so valid JSON is never discarded.
 */
export function normalizeComposedAnswerCandidate(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
  const src = raw as Record<string, unknown>;
  const out: Record<string, unknown> = { ...src };

  // responseType
  if (out.responseType === null || out.responseType === '') {
    delete out.responseType;
  } else if (typeof out.responseType === 'string') {
    const rt = out.responseType.trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (rt === 'chart_reading' || rt === 'chart' || rt === 'reading' || rt === 'analysis' || rt === 'chartreading') {
      out.responseType = 'chart_reading';
    } else if (rt === 'conceptual' || rt === 'concept' || rt === 'educational' || rt === 'education') {
      out.responseType = 'conceptual';
    } else if (rt === 'conversational' || rt === 'chat' || rt === 'greeting' || rt === 'smalltalk') {
      out.responseType = 'conversational';
    }
  }

  // Optional nullable strings
  if (out.synthesis_plan === null) delete out.synthesis_plan;
  if (out.headline === null) delete out.headline;
  else if (typeof out.headline === 'string') out.headline = out.headline.trim() || undefined;

  if (out.uncertainty === null || out.uncertainty === undefined) out.uncertainty = '';
  else if (typeof out.uncertainty !== 'string') out.uncertainty = String(out.uncertainty);

  if (out.reflect === null || out.reflect === undefined) out.reflect = '';
  else if (typeof out.reflect !== 'string') out.reflect = String(out.reflect);

  // answer: join array of paragraphs if LLM returned string[]
  if (Array.isArray(out.answer)) {
    out.answer = out.answer
      .map((p) => (typeof p === 'string' ? p.trim() : ''))
      .filter(Boolean)
      .join('\n\n');
  }

  // verdict
  if (out.verdict === null || out.verdict === '') {
    delete out.verdict;
  } else if (typeof out.verdict === 'string') {
    const label = out.verdict.trim();
    out.verdict = label ? { label, tone: 'neutral' } : undefined;
  } else if (out.verdict && typeof out.verdict === 'object' && !Array.isArray(out.verdict)) {
    const v = out.verdict as Record<string, unknown>;
    const label = typeof v.label === 'string' ? v.label.trim() : '';
    if (!label) {
      delete out.verdict;
    } else {
      const rawTone = typeof v.tone === 'string' ? v.tone.trim().toLowerCase() : 'neutral';
      let tone: 'positive' | 'mixed' | 'caution' | 'neutral' = 'neutral';
      if (['positive', 'favorable', 'strong', 'supportive', 'bullish', 'good'].includes(rawTone)) tone = 'positive';
      else if (['mixed', 'balanced', 'moderate', 'nuanced'].includes(rawTone)) tone = 'mixed';
      else if (['caution', 'cautious', 'warning', 'negative', 'careful', 'challenging', 'alert'].includes(rawTone)) {
        tone = 'caution';
      }

      let confidence: 'High' | 'Moderate' | 'Conditional' | undefined;
      if (typeof v.confidence === 'string' && v.confidence.trim()) {
        const c = v.confidence.trim().toLowerCase();
        if (c.startsWith('high') || c === 'strong') confidence = 'High';
        else if (c.startsWith('mod') || c.startsWith('med')) confidence = 'Moderate';
        else if (c.startsWith('cond') || c.startsWith('low') || c.startsWith('tent')) confidence = 'Conditional';
      }

      out.verdict = {
        label,
        tone,
        ...(confidence ? { confidence } : {}),
      };
    }
  }

  // highlights
  if (out.highlights === null) {
    delete out.highlights;
  } else if (out.highlights && typeof out.highlights === 'object' && !Array.isArray(out.highlights)) {
    const h = out.highlights as Record<string, unknown>;
    const engine = typeof h.engine === 'string' && h.engine.trim() ? h.engine.trim() : undefined;
    const brake = typeof h.brake === 'string' && h.brake.trim() ? h.brake.trim() : undefined;
    const rawNextMove = h.nextMove ?? h.next_move;
    const nextMove = typeof rawNextMove === 'string' && rawNextMove.trim() ? rawNextMove.trim() : undefined;
    if (engine || brake || nextMove) {
      out.highlights = {
        ...(engine ? { engine } : {}),
        ...(brake ? { brake } : {}),
        ...(nextMove ? { nextMove } : {}),
      };
    } else {
      delete out.highlights;
    }
  }

  // because
  if (out.because === null) {
    out.because = [];
  } else if (Array.isArray(out.because)) {
    out.because = out.because
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && !Array.isArray(item))
      .map((item) => {
        const claim = typeof item.claim === 'string' ? item.claim.trim() : '';
        const rawIds = item.evidenceIds ?? item.evidence_ids ?? item.evidenceId ?? item.evidence_id;
        let evidenceIds: string[] = [];
        if (Array.isArray(rawIds)) {
          evidenceIds = rawIds.map((id) => String(id ?? '').trim()).filter(Boolean);
        } else if (typeof rawIds === 'string' && rawIds.trim()) {
          evidenceIds = [rawIds.trim()];
        }

        let facts: StructuredClaimFact[] | undefined;
        if (Array.isArray(item.facts)) {
          const normFacts: StructuredClaimFact[] = [];
          for (const f of item.facts) {
            if (!f || typeof f !== 'object' || Array.isArray(f)) continue;
            const fo = f as Record<string, unknown>;
            const nf: StructuredClaimFact = {};
            if (typeof fo.planet === 'string' && fo.planet.trim()) nf.planet = fo.planet.trim();
            if (typeof fo.varga === 'string' && fo.varga.trim()) nf.varga = fo.varga.trim();
            if (typeof fo.sign === 'string' && fo.sign.trim()) nf.sign = fo.sign.trim();
            const hNum = parseOptionalHouseNumber(fo.house);
            if (hNum !== undefined) nf.house = hNum;
            const lNum = parseOptionalHouseNumber(fo.lordOfHouse ?? fo.lord_of_house);
            if (lNum !== undefined) nf.lordOfHouse = lNum;
            if (Object.keys(nf).length > 0) normFacts.push(nf);
          }
          if (normFacts.length > 0) facts = normFacts;
        }

        return {
          claim,
          ...(facts ? { facts } : {}),
          evidenceIds,
          ...(item.referenceIds !== undefined ? { referenceIds: item.referenceIds } : {}),
        };
      })
      .filter((item) => item.claim.length >= 3);
  }

  // timing
  if (out.timing === null) {
    out.timing = [];
  } else if (Array.isArray(out.timing)) {
    out.timing = out.timing
      .filter((t): t is Record<string, unknown> => Boolean(t) && typeof t === 'object' && !Array.isArray(t))
      .map((t) => ({
        windowId: String(t.windowId ?? t.window_id ?? t.id ?? '').trim(),
        startUtc: String(t.startUtc ?? t.start_utc ?? t.start ?? '').trim(),
        endUtc: String(t.endUtc ?? t.end_utc ?? t.end ?? '').trim(),
        summary: String(t.summary ?? t.label ?? '').trim(),
      }))
      .filter((t) => t.windowId.length > 0 || t.summary.length > 0);
  }

  // followUps
  const rawFollowUps = out.followUps ?? out.follow_ups;
  if (rawFollowUps === null) {
    out.followUps = [];
  } else if (Array.isArray(rawFollowUps)) {
    out.followUps = rawFollowUps
      .map((f) => (typeof f === 'string' ? f.trim() : ''))
      .filter(Boolean)
      .slice(0, 5);
  }
  if ('follow_ups' in out) delete out.follow_ups;

  return out;
}

export interface NativeToolCall {
  id: string;
  name: string;
  args: Record<string, any>;
}

export interface AgentMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  toolCalls?: NativeToolCall[];
  toolCallId?: string;
  toolName?: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, any>;
}

export interface AgentTokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens?: number;
  cacheCreationTokens?: number;
}

export interface AgentTurnResult {
  text?: string;
  toolCalls?: NativeToolCall[];
  usage?: AgentTokenUsage;
}

export interface LlmClient {
  runAgentTurn(context: {
    systemPrompt: string;
    staticSystemPrompt?: string;
    profileSystemContext?: string;
    dynamicSystemContext?: string;
    messages: AgentMessage[];
    tools: ToolDefinition[];
    toolChoice?: 'auto' | 'none';
    onTextDelta?: (accumulatedText: string, delta: string) => void;
    signal?: AbortSignal;
    maxTokens?: number;
    temperature?: number;
  }): Promise<AgentTurnResult>;
}

export interface AgentRunMetrics {
  requestId?: string;
  promptVersion?: string;
  lane?: string;
  intent?: string;
  routeConfidence?: number;
  plannerUsed?: boolean;
  criticTriggered?: boolean;
  criticRevised?: boolean;
  routerMiss?: boolean;
  autoRepaired?: boolean;
  prefetchedTools?: string[];
  chartSignaturesMatched?: string[];
  specialistDelegations?: number;
  turns: number;
  toolCalls: number;
  dedupedCalls: number;
  verifierRetries: number;
  forcedSynthesisUsed: boolean;
  toolsExposedCount: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  durationMs: number;
}

export interface AgentTraceEvent {
  type: 'trace' | 'tool_call' | 'partial' | 'answer' | 'fallback';
  message: string;
  step?: number;
  data?: unknown;
}

export interface RouterResult {
  topicId: string;
  timeframe: { from: string; to: string };
  riskClass:
    | 'greeting'
    | 'distress'
    | 'declined'
    | 'other_person'
    | 'health_non_diagnostic'
    | 'decision'
    | 'timing'
    | 'reflective';
  declineMessage?: string;
}

/** Derived after verification. These fields are never accepted from the model. */
export type ReadingExplanation = Pick<import('@astro/tools').CareerAssessment,
  'scope' | 'asOf' | 'windowId' | 'policyVersion' | 'periods' | 'activity' | 'balance' | 'grade' | 'limitation'> & {
  observation: string;
  support?: string;
  cancellation?: string;
  alternative: string;
};

export interface AskResult {
  mode: 'level3_verified' | 'level2_fallback' | 'conversational' | 'conceptual' | 'declined';
  response: ComposedAnswer & {
    reasoning?: ReadingExplanation[];
    references?: import('@astro/kb').PublishedReference[];
    referencesWithdrawn?: boolean;
  };
  trace: string[];
  observedEvidenceIds: string[];
  activeSkills?: string[];
  verifierErrors?: string[];
  metrics?: AgentRunMetrics;
}
