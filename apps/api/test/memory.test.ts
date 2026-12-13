import { describe, it, expect } from 'vitest';
import type { LlmClient } from '@astro/agent';
import { createAppDatabase } from '../src/db.js';
import { runPostTurnMemoryExtraction } from '../src/memoryWorker.js';

describe('SQLite 4-Tier Analytical Memory & Governance (Zero Idle RAM Bloat)', () => {
  it('returns latest N qa_messages in chronological order when history exceeds limit', () => {
    const appDb = createAppDatabase(':memory:');
    appDb.upsertProfile({
      id: 'prof_1',
      name: 'Test Native',
      birthDate: '1998-09-07',
      birthTime: '23:20:34',
      tzId: 'Asia/Kolkata',
      cityName: 'Jamshedpur',
      lat: 22.8,
      lon: 86.166667,
      timeCertainty: 'exact',
      ayanamsa: 'lahiri',
      isActive: true,
    });

    for (let i = 1; i <= 20; i++) {
      appDb.appendQaMessage({
        id: `m_${i}`,
        profileId: 'prof_1',
        role: i % 2 === 1 ? 'user' : 'assistant',
        content: `Message #${i}`,
        evidenceIds: [],
        createdAt: `2026-11-18T10:${String(i).padStart(2, '0')}:00.000Z`,
      });
    }

    const latest12 = appDb.getQaMessages('prof_1', 12);
    expect(latest12).toHaveLength(12);
    expect(latest12[0]!.content).toBe('Message #9');
    expect(latest12[11]!.content).toBe('Message #20');
  });

  it('persists optimistic-versioned session memory, capped analytical conclusions, user facts, and conceptual cache', () => {
    const appDb = createAppDatabase(':memory:');
    appDb.upsertProfile({
      id: 'prof_mem',
      name: 'Memory Native',
      birthDate: '1998-09-07',
      birthTime: '23:20:34',
      tzId: 'Asia/Kolkata',
      cityName: 'Jamshedpur',
      lat: 22.8,
      lon: 86.166667,
      timeCertainty: 'exact',
      ayanamsa: 'lahiri',
      isActive: true,
    });

    // 1. Episodic session memory with optimistic versioning
    appDb.saveSessionMemory('prof_mem', { lastTopicId: 'career', lastTargetYear: 2027, turnCount: 1 });
    const s1 = appDb.getSessionMemory('prof_mem');
    expect(s1?.version).toBe(1);
    expect(s1?.summary.lastTopicId).toBe('career');

    appDb.saveSessionMemory('prof_mem', { lastTopicId: 'marriage', lastTargetYear: 2028, turnCount: 2 }, s1?.version);
    const s2 = appDb.getSessionMemory('prof_mem');
    expect(s2?.version).toBe(2);
    expect(s2?.summary.lastTopicId).toBe('marriage');

    // 2. Analytical conclusions capped at 15 rows per profile
    for (let i = 1; i <= 18; i++) {
      appDb.appendAnalyticalConclusion({
        id: `c_${i}`,
        profileId: 'prof_mem',
        topic: 'career_vocation',
        verdict: `Verified conclusion #${i}`,
        confidence: 'High',
        evidenceIds: ['lagna.sign'],
      });
    }
    const conclusions = appDb.getAnalyticalConclusions('prof_mem', 20);
    expect(conclusions).toHaveLength(15);

    // 3. Semantic user memory facts upsert (conflict replaces) & delete
    appDb.upsertUserMemoryFact({
      id: 'f1',
      profileId: 'prof_mem',
      category: 'preference',
      key: 'tone_depth',
      value: 'beginner',
    });
    appDb.upsertUserMemoryFact({
      id: 'f2',
      profileId: 'prof_mem',
      category: 'preference',
      key: 'tone_depth',
      value: 'classical',
    });
    const facts = appDb.getUserMemoryFacts('prof_mem');
    expect(facts).toHaveLength(1);
    expect(facts[0]!.value).toBe('classical');

    expect(appDb.deleteUserMemoryFact('prof_mem', 'tone_depth')).toBe(true);
    expect(appDb.getUserMemoryFacts('prof_mem')).toHaveLength(0);

    // 4. Conceptual SQLite cache
    appDb.setConceptualCache('hash_av', 'What is Ashtakavarga?', { mode: 'conceptual', response: { answer: 'Bindus.' } }, 7);
    const hit = appDb.getConceptualCache('hash_av');
    expect(hit?.response?.answer).toBe('Bindus.');

    // Expired conceptual cache entry evicts cleanly
    appDb.setConceptualCache('hash_exp', 'Expired', { mode: 'conceptual' }, -1);
    expect(appDb.getConceptualCache('hash_exp')).toBeNull();

    // 5. Cascade profile deletion cleans up all memory tables cleanly
    appDb.upsertUserMemoryFact({
      id: 'f3',
      profileId: 'prof_mem',
      category: 'context',
      key: 'industry',
      value: 'software',
    });
    appDb.deleteProfile('prof_mem');
    expect(appDb.getSessionMemory('prof_mem')).toBeNull();
    expect(appDb.getAnalyticalConclusions('prof_mem', 10)).toHaveLength(0);
    expect(appDb.getUserMemoryFacts('prof_mem')).toHaveLength(0);
  });

  it('cascades deleteUserAccount across users, profiles, journals, messages, agent_runs, and ai_reports', () => {
    const appDb = createAppDatabase(':memory:');
    const user = appDb.upsertUser({
      googleSub: 'sub_1234567890abcdef',
      email: 'evertraillabs@gmail.com',
      name: 'Krishna Kumar Singh',
    });

    appDb.upsertProfile({
      id: `${user.id}_natal`,
      userId: user.id,
      name: 'Krishna',
      birthDate: '1998-09-07',
      birthTime: '23:20:34',
      tzId: 'Asia/Kolkata',
      cityName: 'Hyderabad',
      lat: 17.385,
      lon: 78.4867,
      timeCertainty: 'exact',
      ayanamsa: 'lahiri',
      isActive: true,
    });
    appDb.saveJournalEntry({
      id: 'j_1',
      profileId: `${user.id}_natal`,
      entryDate: '2026-12-01',
      note: 'Calm morning',
      energy: 4,
      focus: 4,
      mood: 4,
    });
    appDb.appendQaMessage({
      id: 'qa_1',
      profileId: `${user.id}_natal`,
      role: 'user',
      content: 'How is my career?',
      evidenceIds: [],
    });
    appDb.recordAgentRun({
      id: 'run_1',
      profileId: `${user.id}_natal`,
      userId: user.id,
      question: 'How is my career?',
      mode: 'level3_verified',
    });
    appDb.recordAiReport({
      id: 'rep_1',
      profileId: `${user.id}_natal`,
      userId: user.id,
      messageId: 'qa_1',
      reason: 'Inaccurate or unhelpful',
      details: 'Test report',
      answerExcerpt: 'Sample answer',
    });

    const deleted = appDb.deleteUserAccount(user.id);
    expect(deleted.deletedUser).toBe(true);
    expect(deleted.deletedProfiles).toBe(1);
    expect(appDb.getUserById(user.id)).toBeNull();
    expect(appDb.listProfilesForUser(user.id)).toHaveLength(0);
    expect(appDb.getJournalEntries(`${user.id}_natal`)).toHaveLength(0);
    expect(appDb.getQaMessages(`${user.id}_natal`)).toHaveLength(0);
    const runsLeft = appDb.db.prepare('SELECT COUNT(*) as c FROM agent_runs WHERE user_id = ?').get(user.id) as { c: number };
    const reportsLeft = appDb.db.prepare('SELECT COUNT(*) as c FROM ai_reports WHERE user_id = ?').get(user.id) as { c: number };
    expect(runsLeft.c).toBe(0);
    expect(reportsLeft.c).toBe(0);
  });

  it('supports backward-compatible threads, bundle_version invalidation, valid_until TTL, FTS5 retrieval, and unconfirmed life-event gating', async () => {
    const appDb = createAppDatabase(':memory:');
    appDb.upsertProfile({
      id: 'prof_v5',
      name: 'V5 Native',
      birthDate: '1998-09-07',
      birthTime: '23:20:34',
      tzId: 'Asia/Kolkata',
      cityName: 'Jamshedpur',
      lat: 22.8,
      lon: 86.166667,
      timeCertainty: 'exact',
      ayanamsa: 'lahiri',
      isActive: true,
    });

    // 1. Legacy null-thread messages appear in default thread; new thread stays isolated
    appDb.appendQaMessage({
      id: 'legacy_1',
      profileId: 'prof_v5',
      role: 'user',
      content: 'Legacy question',
      evidenceIds: [],
    });
    const defThread = appDb.getOrCreateDefaultThread('prof_v5');
    const careerThread = appDb.createThread('prof_v5', 'Career 2027');
    appDb.appendQaMessage({
      id: 'thr_1',
      profileId: 'prof_v5',
      threadId: careerThread.id,
      role: 'user',
      content: 'Career question in separate thread',
      evidenceIds: [],
    });
    expect(appDb.getQaMessages('prof_v5', 20, defThread.id).map((m) => m.id)).toEqual(['legacy_1']);
    expect(appDb.getQaMessages('prof_v5', 20, careerThread.id).map((m) => m.id)).toEqual(['thr_1']);

    // 2. bundle_version invalidation + valid_until TTL on structured analytical conclusions
    appDb.appendAnalyticalConclusion({
      id: 'c_v1_natal',
      profileId: 'prof_v5',
      topic: 'career_vocation',
      verdict: 'Career Vocation: Strong Momentum (High)',
      confidence: 'High',
      evidenceIds: ['lagna.sign'],
      bundleVersion: 1,
      scope: 'natal',
      validUntil: null,
      structured: { skillId: 'career_vocation', verdictLabel: 'Strong Momentum' },
    });
    appDb.appendAnalyticalConclusion({
      id: 'c_v1_expired',
      profileId: 'prof_v5',
      topic: 'year_ahead_timing',
      verdict: 'Year Ahead: Peak Window (Moderate)',
      confidence: 'Moderate',
      evidenceIds: ['dasha.current.maha'],
      bundleVersion: 1,
      scope: 'timing',
      validUntil: '2026-01-01',
    });
    const v1Active = appDb.getAnalyticalConclusions('prof_v5', 10, {
      bundleVersion: 1,
      nowIso: '2026-12-09',
    });
    expect(v1Active.map((c) => c.id)).toEqual(['c_v1_natal']);
    expect(v1Active[0]!.structured?.verdictLabel).toBe('Strong Momentum');

    // Editing profile increments bundle_version -> 2, invalidating v1 analytical conclusions!
    appDb.upsertProfile({
      id: 'prof_v5',
      name: 'V5 Native',
      birthDate: '1998-09-07',
      birthTime: '23:25:00',
      tzId: 'Asia/Kolkata',
      cityName: 'Jamshedpur',
      lat: 22.8,
      lon: 86.166667,
      timeCertainty: 'exact',
      ayanamsa: 'lahiri',
      isActive: true,
    });
    const updatedProf = appDb.getProfile('prof_v5')!;
    expect(updatedProf.bundleVersion).toBe(2);
    expect(appDb.getAnalyticalConclusions('prof_v5', 10, { bundleVersion: updatedProf.bundleVersion })).toHaveLength(0);

    // 3. FTS5 hybrid memory retrieval respects bundleVersion, preserves preferences, and caps tokens
    appDb.appendAnalyticalConclusion({
      id: 'c_v2_career',
      profileId: 'prof_v5',
      topic: 'career_vocation',
      verdict: 'Career D10 promotion momentum aligned with Saturn Yogakaraka',
      confidence: 'High',
      evidenceIds: ['varga.d10.saturn'],
      bundleVersion: 2,
      scope: 'natal',
    });
    appDb.appendAnalyticalConclusion({
      id: 'c_v2_marriage',
      profileId: 'prof_v5',
      topic: 'marriage_relationships',
      verdict: 'Marriage D9 partnership balance',
      confidence: 'Moderate',
      evidenceIds: ['varga.d9.venus'],
      bundleVersion: 2,
      scope: 'natal',
    });
    appDb.upsertUserMemoryFact({
      id: 'pref_tone',
      profileId: 'prof_v5',
      category: 'preference',
      key: 'tone_depth',
      value: 'plain English',
    });
    const mem = appDb.retrieveRelevantMemory('prof_v5', 'D10 promotion Saturn career', {
      topic: 'career_vocation',
      bundleVersion: 2,
      maxTokens: 200,
    });
    expect(mem.userFacts.some((f) => f.key === 'tone_depth')).toBe(true);
    expect(mem.conclusions[0]!.id).toBe('c_v2_career');
    expect(mem.usedTokens).toBeLessThanOrEqual(200);

    // 4. Async memory worker extracts unconfirmed life-event candidates without tainting confirmed calibration
    const mockWorkerLlm: LlmClient = {
      async runAgentTurn() {
        return {
          text: JSON.stringify({
            preferences: [{ key: 'tajaka_school', value: 'pvr' }],
            contextFacts: [{ key: 'career_role', value: 'Senior Software Engineer' }],
            lifeEventCandidates: [{ title: 'Promoted to lead engineer', eventDate: '2023-06', category: 'career' }],
          }),
        };
      },
    };
    const extracted = await runPostTurnMemoryExtraction({
      appDb,
      llm: mockWorkerLlm,
      profileId: 'prof_v5',
      messageId: 'msg_a_1',
      question: 'I was promoted to lead engineer in June 2023 and prefer PVR school. What is next for my career?',
      mode: 'level3_verified',
    });
    expect(extracted.preferencesSaved).toBe(1);
    expect(extracted.contextFactsSaved).toBe(1);
    expect(extracted.lifeEventCandidatesSaved).toBe(1);

    // Unconfirmed candidate MUST NOT enter confirmed calibration or delta-sync events until 1-tap confirmation
    expect(appDb.getConfirmedLifeEvents('prof_v5')).toHaveLength(0);
    expect(appDb.getLifeEventsSince('prof_v5')).toHaveLength(0);
    const pending = appDb.getPendingLifeEventCandidates('prof_v5');
    expect(pending).toHaveLength(1);
    expect(pending[0]!.eventDate).toBe('2023-06-01');

    expect(appDb.confirmLifeEvent('prof_v5', pending[0]!.id)).toBe(true);
    expect(appDb.getPendingLifeEventCandidates('prof_v5')).toHaveLength(0);
    expect(appDb.getConfirmedLifeEvents('prof_v5')).toHaveLength(1);
    expect(appDb.getLifeEventsSince('prof_v5')).toHaveLength(1);

    // Clearing default thread removes legacy null-thread messages while preserving other threads
    expect(appDb.clearQaMessages('prof_v5', defThread.id)).toBe(1);
    expect(appDb.getQaMessages('prof_v5', 20, defThread.id)).toHaveLength(0);
    expect(appDb.getQaMessages('prof_v5', 20, careerThread.id)).toHaveLength(1);
  });

  it('indexes episodic turns into SQLite Vector Store, retrieves semantic synonyms via Hybrid RRF, excludes hot turns, and maintains rolling Thread Scratchpad', async () => {
    const appDb = createAppDatabase(':memory:');
    appDb.upsertProfile({
      id: 'prof_vec',
      name: 'Vector Native',
      birthDate: '1998-09-07',
      birthTime: '23:20:34',
      tzId: 'Asia/Kolkata',
      cityName: 'Jamshedpur',
      lat: 22.8,
      lon: 86.166667,
      timeCertainty: 'exact',
      ayanamsa: 'lahiri',
      isActive: true,
    });

    const thread = appDb.getOrCreateDefaultThread('prof_vec');

    // Index two older turns from completely different life domains
    await appDb.indexMemoryChunk({
      id: 'turn_old_job',
      profileId: 'prof_vec',
      sourceType: 'turn',
      topic: 'career_vocation',
      content: 'Q: Should I switch companies for a higher salary? | A: Your D10 Dashamsha and 10th house favor switching roles in spring 2027.',
      metadata: { messageId: 'old_job' },
      bundleVersion: 1,
    });
    await appDb.indexMemoryChunk({
      id: 'turn_old_love',
      profileId: 'prof_vec',
      sourceType: 'turn',
      topic: 'marriage_relationships',
      content: 'Q: When will I meet my spouse? | A: Your Navamsha D9 and Venus antardasha open partnership doors in late 2027.',
      metadata: { messageId: 'old_love' },
      bundleVersion: 1,
    });
    await appDb.indexMemoryChunk({
      id: 'turn_hot_recent',
      profileId: 'prof_vec',
      sourceType: 'turn',
      topic: 'career_vocation',
      content: 'Q: What about promotion appraisal at office? | A: Steady buildup before recognition.',
      metadata: { messageId: 'hot_recent' },
      bundleVersion: 1,
    });

    expect(appDb.vectorStore.countByProfile('prof_vec')).toBe(3);

    // Semantic synonym recall with ZERO exact keyword overlap ("naukri vocation appraisal" -> recalls "switch companies / D10 / 10th house")
    // while excluding the turn already in the hot window!
    const hybrid = await appDb.retrieveHybridMemory('prof_vec', 'How is my naukri vocation and professional growth?', {
      topic: 'career_vocation',
      bundleVersion: 1,
      maxTokens: 500,
      excludeTurnIds: new Set(['hot_recent', 'turn_hot_recent']),
    });
    expect(hybrid.episodicTurns.length).toBeGreaterThanOrEqual(1);
    expect(hybrid.episodicTurns[0]!.id).toBe('turn_old_job');
    expect(hybrid.episodicTurns.some((t) => t.id === 'turn_hot_recent')).toBe(false);

    // Hinglish semantic recall ("shaadi rishta") retrieves marriage turn over career turn
    const loveHybrid = await appDb.retrieveHybridMemory('prof_vec', 'Tell me about shaadi and rishta timing', {
      topic: 'marriage_relationships',
      bundleVersion: 1,
      maxTokens: 500,
    });
    expect(loveHybrid.episodicTurns[0]!.id).toBe('turn_old_love');

    // Background worker indexes new turn AND updates rolling Thread Scratchpad
    const workerLlm: LlmClient = {
      async runAgentTurn() {
        return {
          text: JSON.stringify({
            preferences: [],
            contextFacts: [{ key: 'relocation_goal', value: 'Considering move to Bengaluru in 2027' }],
            lifeEventCandidates: [],
            scratchpad: {
              runningSummary: [
                'Evaluated 2027 career switch and Bengaluru relocation options.',
                'Wealth house is strong while public title recognition lags slightly.',
              ],
              userSituation: ['Employed software engineer eyeing Bengaluru move in 2027'],
              openQuestions: ['Compare Q2 vs Q4 2027 relocation timing'],
            },
          }),
        };
      },
    };

    const res = await runPostTurnMemoryExtraction({
      appDb,
      llm: workerLlm,
      profileId: 'prof_vec',
      threadId: thread.id,
      messageId: 'msg_reloc_1',
      question: 'I am thinking about moving to Bengaluru for a new software role in 2027.',
      answer: 'Your 4th and 12th house indicators show relocation gains momentum after mid-2027.',
      headline: 'Relocation opens stronger career leverage mid-2027',
      topic: 'travel_relocation',
      verdictLabel: 'Shift Ahead',
      bundleVersion: 1,
      mode: 'level3_verified',
    });

    expect(res.turnIndexed).toBe(true);
    expect(res.scratchpadUpdated).toBe(true);
    expect(res.contextFactsSaved).toBe(1);

    const sp = appDb.getThreadScratchpad(thread.id);
    expect(sp.runningSummary[0]).toContain('Bengaluru');
    expect(sp.userSituation[0]).toContain('software engineer');
    expect(sp.keyChartFindings.some((f) => f.includes('Relocation opens stronger career leverage'))).toBe(true);
    expect(sp.openQuestions[0]).toContain('Compare Q2 vs Q4 2027');

    // Profile deletion wipes vector embeddings cleanly
    appDb.deleteProfile('prof_vec');
    expect(appDb.vectorStore.countByProfile('prof_vec')).toBe(0);
  });
});
