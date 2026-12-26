import type { AskResult } from '@astro/agent';
import type { KnowledgeBase } from '@astro/kb';
import type { StoredQaMessage } from './db.js';

/** Resolve saved links in one query. Never return an old title, locator or paraphrase
 * from a stored snapshot, even when it happens to have the same reference ID. */
export function refreshSavedReferences(messages: StoredQaMessage[], kb: Pick<KnowledgeBase, 'referencesFor'>) {
  const responses = messages.map((m) => m.structured?.response as AskResult['response'] | undefined);
  const targets = new Set(responses.flatMap((r) => Array.isArray(r?.references)
    ? r.references.flatMap((ref) => typeof ref?.target === 'string' ? [ref.target] : []) : []));
  const current = new Map((targets.size ? kb.referencesFor([...targets]) : []).map((r) => [r.id, r]));
  return messages.map((message, i) => {
    const response = responses[i];
    if (!response?.references) return message;
    const stored = Array.isArray(response.references) ? response.references : [];
    const references = stored.flatMap((saved) => {
      const link = current.get(saved?.id);
      if (!link || link.target !== saved.target || link.revision !== saved.revision) return [];
      const linked = response.responseType === 'conceptual'
        ? response.referenceIds?.includes(link.id)
        : response.because?.some((b) => b.evidenceIds?.includes(link.target) && b.referenceIds?.includes(link.id));
      return linked ? [link] : [];
    });
    const live = new Set(references.map((r) => r.id));
    const updated = {
      ...response, references,
      referenceIds: response.referenceIds?.filter((id) => live.has(id)),
      because: response.because?.map((b) => b.referenceIds
        ? { ...b, referenceIds: b.referenceIds.filter((id) => live.has(id)) } : b),
      referencesWithdrawn: response.referencesWithdrawn || references.length !== stored.length,
    };
    return { ...message, structured: { ...message.structured, response: updated } };
  });
}
