import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AiReadingCard, type AiChatMessage } from '../src/components/AiReadingCard.tsx';
import { buildAssistantMessageFromResult, messageFromHistory, serializeConversation } from '../src/services/askStream.ts';

function render(msg: AiChatMessage, expanded = false) {
  return renderToStaticMarkup(createElement(AiReadingCard, { msg, isQuant: expanded, onSendFollowUp() {} }));
}

describe('Reading details', () => {
  it('keeps old answers readable without new metadata', () => {
    const old = messageFromHistory({ role: 'assistant', content: 'An older answer.' }, 1);
    expect(render(old)).toContain('An older answer.');
    expect(render(old)).not.toContain('agreement');
  });

  it('distinguishes commentary from a classical passage and hides withdrawn or offline badges', () => {
    const link = {
      id: 'test', title: 'Fictional source', kind: 'commentary', author: 'Test', edition: 'Test edition',
      school: 'Test', locator: 'Page A', relationship: 'qualifies', target: 'finding.test',
      paraphrase: 'Example qualification', conditions: 'A placement holds.', exceptions: ['An exception.'],
    };
    const saved = (response: unknown) => messageFromHistory({
      role: 'assistant', content: 'A saved answer', structured: { response },
    }, 2);
    const active = saved({ references: [link] });
    expect(render(active)).toContain('Modern commentary');
    expect(render(active)).toContain('An exception.');
    expect(render(active)).not.toContain('Verified passage');
    expect(render(saved({ references: [{ ...link, kind: 'classical' }] }))).toContain('Verified passage');
    const cached = serializeConversation([active]);
    expect(cached).not.toContain('Fictional source');
    expect(render(JSON.parse(cached)[0])).toContain('Reconnect');
    const withdrawn = render(saved({ referencesWithdrawn: true, references: [] }));
    expect(withdrawn).toContain('withdrawn');
    expect(withdrawn).not.toContain('Modern commentary');
    const embedded = messageFromHistory({ role: 'assistant',
      content: JSON.stringify({ answer: 'Untrusted model output', references: [link] }) }, 3);
    expect(render(embedded)).not.toContain('Modern commentary');
  });

  it('keeps limitations visible and restores the window-specific explanation', () => {
    const response = {
      answer: 'A new assignment is possible.',
      timing: [{ windowId: 'test', startUtc: '2027-04-01', endUtc: '2027-06-30', summary: 'Career activity' }],
      reasoning: [{
        scope: 'window', windowId: 'test', asOf: '2027-05-16', observation: 'The tenth lord is in house six.',
        limitation: 'The divisional chart is sensitive to birth time.', alternative: 'Responsibilities could change internally.',
        periods: { aligned: 1, evaluated: 2, missing: 1 }, grade: 'Conditional', activity: 'active', balance: 'mixed',
      }],
    };
    const live = buildAssistantMessageFromResult({ response }, []);
    const saved = messageFromHistory({ role: 'assistant', content: response.answer, structured: { response } }, 1);
    expect(render(live)).toContain('sensitive to birth time');
    expect(render(saved, true)).toBe(render(live, true));
    expect(render(saved, true)).toContain('Sampled 2027-05-16');
    expect(render(saved, true)).toContain('1 of 2 period methods align, 1 unavailable');
    expect(render(saved, true)).toContain('could change internally');
  });
});
