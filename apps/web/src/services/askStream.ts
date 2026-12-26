import type { AiChatMessage } from '../components/AiReadingCard.tsx';
import { authHeaders } from './apiClient.ts';

export interface StreamingPreviewPayload {
  headline?: string;
  verdict?: { label: string; tone?: string; confidence?: string };
  highlights?: { engine?: string; brake?: string; nextMove?: string };
  answer?: string;
}

function stripOuterFence(raw: string): string {
  const trimmed = raw.replace(/^\uFEFF/, '').trim();
  if (!trimmed.startsWith('```')) return trimmed;
  const firstNl = trimmed.indexOf('\n');
  let body = firstNl >= 0 ? trimmed.slice(firstNl + 1) : trimmed.replace(/^```(?:json)?/i, '');
  if (body.trimEnd().endsWith('```')) {
    body = body.trimEnd().slice(0, -3);
  }
  return body.trim();
}

function repairClientJson(raw: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  const stack: Array<'{' | '['> = [];

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!;
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === '\\') {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += '"';
        inString = false;
      } else if (ch === '\n') {
        out += '\\n';
      } else if (ch === '\r') {
        out += '\\r';
      } else if (ch === '\t') {
        out += '\\t';
      } else {
        out += ch;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += '"';
      continue;
    }
    if (ch === ',') {
      let k = i + 1;
      while (k < raw.length && /\s/.test(raw[k]!)) k++;
      if (k >= raw.length || raw[k] === '}' || raw[k] === ']') continue;
      out += ',';
      continue;
    }
    if (ch === '{' || ch === '[') {
      stack.push(ch);
    } else if (ch === '}' || ch === ']') {
      const expected = ch === '}' ? '{' : '[';
      if (stack.length > 0 && stack[stack.length - 1] === expected) stack.pop();
    }
    out += ch;
  }

  if (inString) out += '"';
  out = out.trimEnd();
  if (stack.length > 0) {
    out = out.replace(/,\s*$/, '');
    if (/"\s*:\s*$/.test(out)) out += 'null';
    else if (stack[stack.length - 1] === '{') out = out.replace(/,\s*"(?:\\.|[^"\\])*"\s*$/, '');
    out = out.replace(/,\s*$/, '');
    while (stack.length > 0) {
      out += stack.pop() === '{' ? '}' : ']';
    }
  }
  return out;
}

/**
 * Defensive recovery if an assistant message's text contains a raw JSON payload
 * (e.g., from legacy cached localStorage/SQLite messages or an upstream proxy quirk).
 */
export function tryParseEmbeddedJsonResponse(raw: string): Record<string, any> | null {
  const candidate = stripOuterFence(raw);
  if (!candidate.startsWith('{')) return null;
  if (!/"(?:answer|headline|responseType|verdict|highlights)"\s*:/i.test(candidate)) return null;

  for (const attempt of [() => JSON.parse(candidate), () => JSON.parse(repairClientJson(candidate))]) {
    try {
      const parsed = attempt();
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && typeof parsed.answer === 'string' && parsed.answer.trim()) {
        return parsed as Record<string, any>;
      }
    } catch {
      // try next attempt
    }
  }
  return null;
}

export function normalizeAssistantMessage(msg: AiChatMessage): AiChatMessage {
  if (msg.role !== 'assistant' || msg.error || typeof msg.text !== 'string') return msg;
  const embedded = tryParseEmbeddedJsonResponse(msg.text);
  if (!embedded) return msg;
  return {
    ...msg,
    text: String(embedded.answer).trim(),
    headline: msg.headline ?? (typeof embedded.headline === 'string' && embedded.headline.trim() ? embedded.headline.trim() : undefined),
    verdict: msg.verdict ?? (embedded.verdict && typeof embedded.verdict === 'object' ? embedded.verdict : undefined),
    highlights: msg.highlights ?? (embedded.highlights && typeof embedded.highlights === 'object' ? embedded.highlights : undefined),
    because: msg.because?.length ? msg.because : Array.isArray(embedded.because) ? embedded.because : undefined,
    timing: msg.timing?.length ? msg.timing : Array.isArray(embedded.timing) ? embedded.timing : undefined,
    uncertainty:
      msg.uncertainty ??
      (typeof embedded.uncertainty === 'string' && embedded.uncertainty.trim() ? embedded.uncertainty.trim() : undefined),
    reflect:
      msg.reflect ??
      (typeof embedded.reflect === 'string' && embedded.reflect.trim() ? embedded.reflect.trim() : undefined),
    followUps: msg.followUps?.length ? msg.followUps : Array.isArray(embedded.followUps) ? embedded.followUps : undefined,
  };
}

export interface StreamAskOptions {
  apiBaseUrl: string;
  body: Record<string, unknown>;
  signal?: AbortSignal;
  onStep?: (step: { kind: string; message: string }) => void;
  onPartial?: (preview: StreamingPreviewPayload) => void;
}

export async function streamAskCopilot(opts: StreamAskOptions): Promise<{
  data: any;
  toolSteps: string[];
}> {
  const { apiBaseUrl, body, signal, onStep, onPartial } = opts;

  const res = await fetch(`${apiBaseUrl}/api/ask`, {
    method: 'POST',
    headers: authHeaders({
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    }),
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    let errDetail = `API HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      if (errJson?.error) errDetail = String(errJson.error);
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(errDetail);
  }

  const toolSteps: string[] = [];
  let finalData: any = null;
  const contentType = res.headers.get('content-type') || '';

  if (contentType.includes('text/event-stream') && res.body) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let currentEvent = 'message';
    let dataLines: string[] = [];

    const dispatchEvent = () => {
      if (dataLines.length === 0) {
        currentEvent = 'message';
        return;
      }
      const jsonStr = dataLines.join('\n').trim();
      const evName = currentEvent;
      dataLines = [];
      currentEvent = 'message';
      if (!jsonStr) return;

      let payload: any;
      try {
        payload = JSON.parse(jsonStr);
      } catch (parseErr: any) {
        if (evName === 'result' || evName === 'error') {
          throw new Error(`Failed to parse AI response JSON (${parseErr?.message ?? 'malformed stream frame'})`);
        }
        return;
      }

      if (evName === 'result') {
        finalData = payload;
      } else if (evName === 'partial' && payload?.data) {
        onPartial?.(payload.data as StreamingPreviewPayload);
      } else if (evName === 'error') {
        throw new Error(payload?.error || 'AI stream error');
      } else if (payload?.message) {
        if (evName === 'tool_call') {
          toolSteps.push(String(payload.message));
        }
        onStep?.({ kind: evName, message: String(payload.message) });
      }
    };

    const processLine = (rawLine: string) => {
      const line = rawLine.replace(/\r$/, '');
      if (line === '') {
        dispatchEvent();
        return;
      }
      if (line.startsWith(':')) {
        // SSE heartbeat / comment
        return;
      }
      if (line.startsWith('event:')) {
        currentEvent = line.slice(6).trim() || 'message';
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    };

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const l of lines) processLine(l);
      }
      // Flush remaining UTF-8 bytes & trailing event block
      buffer += decoder.decode();
      if (buffer.length > 0) {
        for (const l of buffer.split('\n')) processLine(l);
      }
      dispatchEvent();
    } finally {
      reader.releaseLock();
    }

    if (!finalData) {
      throw new Error('Response stream ended before a complete answer arrived. Please retry.');
    }
  } else {
    finalData = await res.json();
  }

  return { data: finalData, toolSteps };
}

export function buildAssistantMessageFromResult(
  data: any, toolSteps: string[], saved?: Pick<AiChatMessage, 'id' | 'timestamp'>,
): AiChatMessage {
  const resp = data?.response ?? {};
  const msg: AiChatMessage = {
    id: saved?.id ?? `a-${Date.now()}`,
    role: 'assistant',
    text: typeof resp.answer === 'string' && resp.answer.trim() ? resp.answer : 'No response received.',
    timestamp: saved?.timestamp ?? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    mode: data?.mode,
    headline: typeof resp.headline === 'string' && resp.headline.trim() ? resp.headline : undefined,
    verdict: resp.verdict,
    highlights: resp.highlights,
    because: Array.isArray(resp.because) ? resp.because : undefined,
    timing: Array.isArray(resp.timing) ? resp.timing : undefined,
    reasoning: Array.isArray(resp.reasoning) ? resp.reasoning : undefined,
    references: Array.isArray(resp.references) ? resp.references : undefined,
    referencesWithdrawn: resp.referencesWithdrawn === true,
    uncertainty: typeof resp.uncertainty === 'string' && resp.uncertainty.trim() ? resp.uncertainty : undefined,
    reflect: typeof resp.reflect === 'string' && resp.reflect.trim() ? resp.reflect : undefined,
    followUps: Array.isArray(resp.followUps) ? resp.followUps : undefined,
    steps: toolSteps.length > 0 ? toolSteps : undefined,
  };
  return normalizeAssistantMessage(msg);
}

/** Recheck publication on reconnect. Keep the answer available offline without a stale badge. */
export function cacheableMessage(message: AiChatMessage): AiChatMessage {
  if (!message.references?.length) return message;
  const { references: _links, ...rest } = message;
  return { ...rest, referencesPending: true };
}

export function serializeConversation(messages: AiChatMessage[]) {
  return JSON.stringify(messages.slice(-30).map(cacheableMessage));
}

export function restoreConversation(
  storageKey: string, apiBaseUrl: string, profileId: string | null | undefined,
  setMessages: (update: AiChatMessage[] | ((old: AiChatMessage[]) => AiChatMessage[])) => void,
) {
  let cancelled = false;
  let local: AiChatMessage[] = [];
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (Array.isArray(parsed)) local = parsed.map(cacheableMessage).map(normalizeAssistantMessage);
  } catch {
    // The server can restore a missing or malformed cache.
  }
  setMessages(local);
  if (profileId && (!local.length || local.some((m) => m.referencesPending))) {
    void fetch(`${apiBaseUrl}/api/conversations/${encodeURIComponent(profileId)}`, {
      headers: authHeaders(), cache: 'no-store',
    })
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (cancelled || !Array.isArray(data?.messages) || !data.messages.length) return;
        const saved = data.messages.map(messageFromHistory);
        // Do not overwrite a new question or a clear action that happened during the request.
        setMessages((old) => old === local ? saved : old);
      })
      .catch(() => {});
  }
  return () => { cancelled = true; };
}

/** Use the same structured response for live and saved readings. */
export function messageFromHistory(m: any, idx: number): AiChatMessage {
  const base = {
    id: m.id ?? `srv-${idx}`,
    text: m.content ?? '',
    timestamp: m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
  };
  if (m.role === 'user') return { ...base, role: 'user' };
  return buildAssistantMessageFromResult({
    ...m.structured, response: { ...m.structured?.response, answer: base.text },
  }, [], base);
}

export function clearServerConversation(apiBaseUrl: string, profileId: string | null): void {
  if (!profileId) return;
  void fetch(`${apiBaseUrl}/api/conversations/${encodeURIComponent(profileId)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  }).catch(() => {
    // ignore offline delete error
  });
}
