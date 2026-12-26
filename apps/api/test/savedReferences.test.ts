import { expect, it } from 'vitest';
import type { PublishedReference } from '@astro/kb';
import type { StoredQaMessage } from '../src/db.js';
import { refreshSavedReferences } from '../src/savedReferences.js';

it('revalidates the exact approved revision without modifying the original message', () => {
  const link: PublishedReference = {
    id: 'ref.test', target: 'finding.test', kind: 'commentary', revision: 'a'.repeat(64),
    title: 'Test commentary', edition: 'Test', author: 'Fictional', locator: 'Example',
    school: 'Test', paraphrase: 'Current wording', conditions: 'If active', exceptions: [], relationship: 'qualifies',
  };
  const message: StoredQaMessage = {
    id: '1', role: 'assistant', content: 'Original answer', evidenceIds: [link.target], profileId: 'test', createdAt: '',
    structured: { response: { responseType: 'chart_reading',
      because: [{ evidenceIds: [link.target], referenceIds: [link.id] }],
      references: [{ ...link, title: 'Old title', access: 'private.pdf', reviewer: 'private' }] } },
  };
  const load = (...links: PublishedReference[]) => refreshSavedReferences([message], { referencesFor: () => links })[0]!;
  const active = load(link);
  expect(active.structured.response.references).toEqual([link]);
  expect(JSON.stringify(active)).not.toContain('private');
  for (const invalid of [load(), load({ ...link, revision: 'new' }), load({ ...link, target: 'finding.other' })]) {
    expect(invalid.content).toBe('Original answer');
    expect(invalid.structured.response.references).toEqual([]);
    expect(invalid.structured.response.because[0].referenceIds).toEqual([]);
    expect(invalid.structured.response.referencesWithdrawn).toBe(true);
  }
  expect(message.structured.response.references[0].title).toBe('Old title');
  const older = { ...message, structured: undefined };
  expect(refreshSavedReferences([older], { referencesFor: () => [] })).toEqual([older]);
});
