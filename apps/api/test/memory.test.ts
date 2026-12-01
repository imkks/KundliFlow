import { describe, it, expect } from 'vitest';
import { createAppDatabase } from '../src/db.js';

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
});
