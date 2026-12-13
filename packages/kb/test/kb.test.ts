import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { createKnowledgeBase } from '../src/store.js';

const ROOT_DIR = path.resolve(__dirname, '../../..');
const TOPICS_PATH = path.join(ROOT_DIR, 'packages/content/topics/topics.yaml');
const KB_DIR = path.join(ROOT_DIR, 'packages/content/kb');
const CONCEPTS_PATH = path.join(KB_DIR, 'concepts.yaml');
const NAKSHATRAS_PATH = path.join(KB_DIR, 'nakshatras.yaml');
const PRINCIPLES_PATH = path.join(KB_DIR, 'yogas_and_principles.yaml');
const MEDICAL_PATH = path.join(KB_DIR, 'medical_astrology.yaml');
const MUHURTA_PATH = path.join(KB_DIR, 'muhurta_principles.yaml');

describe('L3-M1: packages/kb Knowledge Base & Topic Maps', () => {
  it('ingests topics and concepts, matches questions to topics, and enforces reviewed=1 gate', () => {
    const kb = createKnowledgeBase(':memory:');
    try {
      const topicCount = kb.ingestTopicsFile(TOPICS_PATH);
      const conceptCount = kb.ingestConceptsFile(CONCEPTS_PATH);
      const nakCount = kb.ingestConceptsFile(NAKSHATRAS_PATH);
      const prinCount = kb.ingestConceptsFile(PRINCIPLES_PATH);
      const medCount = kb.ingestConceptsFile(MEDICAL_PATH);
      const muhCount = kb.ingestConceptsFile(MUHURTA_PATH);

      expect(topicCount).toBeGreaterThanOrEqual(10);
      expect(conceptCount).toBeGreaterThanOrEqual(5);
      expect(nakCount).toBe(27);
      expect(prinCount).toBeGreaterThanOrEqual(20);
      expect(medCount).toBeGreaterThanOrEqual(10);
      expect(muhCount).toBeGreaterThanOrEqual(5);

      // Ingest an unreviewed item and ensure it is NOT retrieved
      kb.ingestItems([
        {
          id: 'unreviewed.home',
          type: 'concept_note',
          text: 'Unreviewed 4th house draft note.',
          lang: 'en',
          houses: '4',
          reviewed: 0,
          version: '1.0.0',
        },
      ]);

      const homeTopic = kb.matchTopic('How is my home life likely to go this year?');
      expect(homeTopic.id).toBe('home_family');
      expect(homeTopic.houses).toContain(4);

      const careerTopic = kb.matchTopic('When will I get a promotion at work?');
      expect(careerTopic.id).toBe('career');

      const results = kb.searchKnowledge('4th house', { house: 4 }, 5);
      expect(results.some((r) => r.id === 'concept.house4')).toBe(true);
      expect(results.some((r) => r.id === 'unreviewed.home')).toBe(false);
    } finally {
      kb.close();
    }
  });

  it('syncs full distilled YAML directory with disk hash caching and porter-stemmed two-pass FTS5 retrieval', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astro-kb-'));
    const dbPath = path.join(tmpDir, 'kb.sqlite');
    try {
      const kb1 = createKnowledgeBase(dbPath);
      const first = kb1.syncContentDirectory(KB_DIR, TOPICS_PATH);
      expect(first.rebuilt).toBe(true);
      expect(first.itemCount).toBeGreaterThanOrEqual(440);
      expect(first.topicCount).toBeGreaterThanOrEqual(10);

      // Precision two-pass + porter stemming + synonym group checks across all 4 books
      const kujaHits = kb1.searchKnowledge('kuja dosha exception', { excludeType: 'exemplar_plan' }, 3);
      expect(kujaHits.length).toBeGreaterThan(0);
      expect(kujaHits.some((h) => h.id.includes('kuja') || h.text.toLowerCase().includes('kuja'))).toBe(true);

      const kemadrumaHits = kb1.searchKnowledge('kemadruma cancellation', { excludeType: 'exemplar_plan' }, 2);
      expect(kemadrumaHits[0]?.id).toBe('charak.yoga.chandra_kemadruma_bhanga');

      const ariesHits = kb1.searchKnowledge('jupiter saturn', { sign: 'aries', excludeType: 'exemplar_plan' }, 3);
      expect(ariesHits.some((h) => h.id === 'kn_rao.lagna.aries_gemini_jupiter_saturn_spoiling')).toBe(true);

      const exemplarHits = kb1.searchKnowledge('marriage timing navamsha', { type: 'exemplar_plan' }, 2);
      expect(exemplarHits.length).toBeGreaterThan(0);
      expect(exemplarHits.every((h) => h.type === 'exemplar_plan')).toBe(true);

      const tajakaHits = kb1.searchKnowledge('ithasala cancellation', { school: 'tajaka' }, 3);
      expect(tajakaHits.length).toBeGreaterThan(0);
      expect(tajakaHits.every((h) => h.school === 'tajaka')).toBe(true);
      kb1.close();

      // Re-opening same disk DB with unchanged content should reuse cached FTS5 index (rebuilt = false)
      const kb2 = createKnowledgeBase(dbPath);
      const second = kb2.syncContentDirectory(KB_DIR, TOPICS_PATH);
      expect(second.rebuilt).toBe(false);
      expect(second.itemCount).toBe(first.itemCount);
      expect(kb2.topics.length).toBe(first.topicCount);
      kb2.close();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
