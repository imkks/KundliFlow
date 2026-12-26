import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createKnowledgeBase } from '../src/store.js';
import { compileReferences, type ReferenceCatalog } from '../src/references.js';

const targets = [{ id: 'finding.example', reviewed: true, when: 'H10' }];
function fixture(): ReferenceCatalog {
  return {
    version: 1,
    works: [{ id: 'work', title: 'Invented test work', author: 'Test', kind: 'classical', school: 'test' }],
    editions: [{ id: 'edition', workId: 'work', edition: '1', language: 'English', access: 'private', permission: 'paraphrase' }],
    passages: [{ id: 'passage', editionId: 'edition', section: 'Section A', locator: 'p.1' }],
    interpretations: [{ id: 'interpretation', paraphrase: 'Test claim', conditions: 'H10', exceptions: [] }],
    links: [{ id: 'ref.example', workId: 'work', target: targets[0].id, passageId: 'passage',
      interpretationId: 'interpretation', notes: 'private', relationship: 'qualifies', reviews: [] }],
  };
}
function approve(input: ReferenceCatalog) {
  const revision = compileReferences(input, targets).audit[0].revision;
  input.links[0].reviews.push({ state: 'approved', reviewer: 'fictional reviewer', date: '2026-01-01', revision, note: 'test' });
}
describe('Publication boundaries', () => {
  it('updates the KB and cache revision on a rule edit and withdrawal', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astro-ref-'));
    const paths = { catalogFile: path.join(dir, 'catalog.yaml'), rulesDir: path.join(dir, 'rules') };
    const rule = path.join(paths.rulesDir, 'rule.yaml');
    const kb = createKnowledgeBase();
    try {
      const input = fixture();
      approve(input);
      fs.mkdirSync(paths.rulesDir);
      const writeRule = (when: string) => fs.writeFileSync(rule, JSON.stringify({ rules: [{id:'example', reviewed:true, when}] }));
      const sync = () => {
        fs.writeFileSync(paths.catalogFile, JSON.stringify(input));
        return kb.syncContentDirectory(path.join(dir, 'items'), path.join(dir, 'topics.yaml'), paths);
      };
      fs.mkdirSync(path.join(dir, 'items'));
      writeRule('H10');
      expect(sync().rebuilt).toBe(true);
      expect(sync().rebuilt).toBe(false);
      const revision = kb.contentRevision;
      expect(kb.referencesFor(['finding.example'])).toHaveLength(1);
      expect(kb.referencesFor(['finding.other'])).toHaveLength(0);
      writeRule('H6');
      sync();
      expect(kb.contentRevision).not.toBe(revision);
      expect(kb.referencesFor(['finding.example'])).toHaveLength(0);
      writeRule('H10');
      input.links[0].reviews[0].state = 'withdrawn';
      sync();
      expect(kb.contentRevision).not.toBe(revision);
      expect(kb.referencesFor(['finding.example'])).toHaveLength(0);
    } finally {
      kb.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
  it('requires a current review and projects only public fields', () => {
    const input = fixture();
    expect(compileReferences(input, targets).published).toEqual([]);
    approve(input);
    const published = compileReferences(input, targets).published;
    expect(published).toHaveLength(1);
    expect(JSON.stringify(published)).not.toMatch(/private|fictional reviewer/);
    expect(compileReferences(input, [{ ...targets[0], when: 'H6' }]).published).toEqual([]);
    input.passages[0].locator = 'p.2';
    expect(compileReferences(input, targets).audit[0].state).toBe('stale');
    approve(input);
    input.links[0].reviews.push({ ...input.links[0].reviews[1], state: 'withdrawn' });
    expect(compileReferences(input, targets).published).toEqual([]);
  });
  it('rejects missing and duplicate identifiers, unknown links and incomplete approvals', () => {
    const input = fixture();
    expect(() => compileReferences(input, [])).toThrow(/Missing/);
    expect(() => compileReferences({ ...input, links: [...input.links, ...input.links] }, targets)).toThrow(/Duplicate/);
    input.links[0].passageId = null;
    approve(input);
    expect(() => compileReferences(input, targets)).toThrow(/Incomplete/);
    input.links[0].passageId = 'passage';
    input.editions[0].permission = 'internal_only';
    approve(input);
    expect(() => compileReferences(input, targets)).toThrow(/restricted/);
  });
});
