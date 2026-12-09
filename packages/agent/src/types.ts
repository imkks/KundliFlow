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

export const ComposedAnswerSchema = z.object({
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

export interface AskResult {
  mode: 'level3_verified' | 'level2_fallback' | 'conversational' | 'conceptual' | 'declined';
  response: ComposedAnswer;
  trace: string[];
  observedEvidenceIds: string[];
  activeSkills?: string[];
  verifierErrors?: string[];
  metrics?: AgentRunMetrics;
}
