import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export interface StoredUser {
  id: string;
  googleSub: string;
  email: string;
  name: string;
  picture?: string;
  createdAt: string;
}

export interface StoredProfile {
  id: string;
  userId?: string | null;
  bundleVersion?: number;
  name: string;
  birthDate: string;
  birthTime: string;
  tzId: string;
  cityName: string;
  lat: number;
  lon: number;
  timeCertainty: string;
  ayanamsa: string;
  isActive: boolean;
  createdAt: string;
}

export interface StoredLifeEvent {
  id: string;
  profileId: string;
  userId?: string | null;
  title: string;
  eventDate: string;
  category: string;
  updatedAt: string;
  deleted?: boolean;
}

export interface StoredQaMessage {
  id: string;
  profileId: string;
  role: 'user' | 'assistant';
  content: string;
  responseType?: string;
  evidenceIds: string[];
  structured?: any;
  createdAt: string;
}

export interface StoredJournalEntry {
  id: string;
  profileId: string;
  entryDate: string;
  note: string;
  energy: number;
  focus: number;
  mood: number;
  kind?: string;
  tags?: string[];
  skySnapshot?: any;
  createdAt: string;
}

const DB_SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  google_sub TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  picture TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  bundle_version INTEGER NOT NULL DEFAULT 1,
  name TEXT NOT NULL,
  birth_date TEXT NOT NULL,
  birth_time TEXT NOT NULL,
  tz_id TEXT NOT NULL,
  city_name TEXT NOT NULL,
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  time_certainty TEXT NOT NULL DEFAULT 'exact',
  ayanamsa TEXT NOT NULL DEFAULT 'lahiri',
  is_active INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chart_snapshots (
  profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  level1_json TEXT NOT NULL,
  level2_json TEXT NOT NULL,
  computed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS qa_messages (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  response_type TEXT,
  evidence_ids_json TEXT NOT NULL DEFAULT '[]',
  structured_json TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_qa_profile_time ON qa_messages(profile_id, created_at ASC);

CREATE TABLE IF NOT EXISTS journal_entries (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  entry_date TEXT NOT NULL,
  note TEXT NOT NULL,
  energy INTEGER NOT NULL,
  focus INTEGER NOT NULL,
  mood INTEGER NOT NULL,
  kind TEXT NOT NULL DEFAULT 'checkin',
  tags_json TEXT NOT NULL DEFAULT '[]',
  sky_snapshot_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_journal_profile_date ON journal_entries(profile_id, created_at DESC);

CREATE TABLE IF NOT EXISTS life_events (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  user_id TEXT,
  title TEXT NOT NULL,
  event_date TEXT NOT NULL,
  category TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_events_profile_time ON life_events(profile_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS daily_sky_cache (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  tz_id TEXT NOT NULL,
  lat_bucket REAL NOT NULL,
  lon_bucket REAL NOT NULL,
  payload_json TEXT NOT NULL,
  computed_at TEXT NOT NULL,
  PRIMARY KEY (profile_id, date, tz_id, lat_bucket, lon_bucket)
);
CREATE INDEX IF NOT EXISTS idx_daily_sky_lookup ON daily_sky_cache(profile_id, date);

CREATE TABLE IF NOT EXISTS agent_runs (
  id TEXT PRIMARY KEY,
  profile_id TEXT,
  user_id TEXT,
  question TEXT NOT NULL,
  mode TEXT NOT NULL,
  prompt_version TEXT,
  lane TEXT,
  route_confidence REAL,
  planner_used INTEGER NOT NULL DEFAULT 0,
  critic_triggered INTEGER NOT NULL DEFAULT 0,
  critic_revised INTEGER NOT NULL DEFAULT 0,
  prefetched_tools_json TEXT NOT NULL DEFAULT '[]',
  active_skills_json TEXT NOT NULL DEFAULT '[]',
  turns INTEGER NOT NULL DEFAULT 0,
  tool_calls INTEGER NOT NULL DEFAULT 0,
  deduped_calls INTEGER NOT NULL DEFAULT 0,
  verifier_retries INTEGER NOT NULL DEFAULT 0,
  forced_synthesis INTEGER NOT NULL DEFAULT 0,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cache_read_tokens INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_agent_runs_time ON agent_runs(created_at DESC);

CREATE TABLE IF NOT EXISTS qa_session_memory (
  profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  summary_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS qa_analytical_memory (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  verdict TEXT NOT NULL,
  confidence TEXT NOT NULL DEFAULT 'Moderate',
  evidence_ids_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_analytical_profile_time ON qa_analytical_memory(profile_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_memory_facts (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  fact_key TEXT NOT NULL,
  fact_value TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(profile_id, fact_key)
);
CREATE INDEX IF NOT EXISTS idx_user_mem_profile ON user_memory_facts(profile_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS conceptual_cache (
  query_hash TEXT PRIMARY KEY,
  question TEXT NOT NULL,
  response_json TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_reports (
  id TEXT PRIMARY KEY,
  profile_id TEXT,
  user_id TEXT,
  message_id TEXT,
  reason TEXT NOT NULL,
  details TEXT,
  answer_excerpt TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_reports_time ON ai_reports(created_at DESC);
`;

export function createAppDatabase(dbFilePath: string) {
  const dir = path.dirname(dbFilePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbFilePath);
  db.pragma('journal_mode = WAL');
  db.exec(DB_SCHEMA);

  // Backwards-compatible column migrations for existing databases
  for (const sql of [
    'ALTER TABLE profiles ADD COLUMN user_id TEXT',
    'ALTER TABLE profiles ADD COLUMN bundle_version INTEGER NOT NULL DEFAULT 1',
    'ALTER TABLE journal_entries ADD COLUMN updated_at TEXT',
    'ALTER TABLE journal_entries ADD COLUMN deleted INTEGER NOT NULL DEFAULT 0',
    "ALTER TABLE journal_entries ADD COLUMN kind TEXT NOT NULL DEFAULT 'checkin'",
    "ALTER TABLE journal_entries ADD COLUMN tags_json TEXT NOT NULL DEFAULT '[]'",
    'ALTER TABLE agent_runs ADD COLUMN prompt_version TEXT',
    'ALTER TABLE agent_runs ADD COLUMN lane TEXT',
    'ALTER TABLE agent_runs ADD COLUMN route_confidence REAL',
    'ALTER TABLE agent_runs ADD COLUMN planner_used INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE agent_runs ADD COLUMN critic_triggered INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE agent_runs ADD COLUMN critic_revised INTEGER NOT NULL DEFAULT 0',
    "ALTER TABLE agent_runs ADD COLUMN prefetched_tools_json TEXT NOT NULL DEFAULT '[]'",
  ]) {
    try {
      db.exec(sql);
    } catch {
      // column already exists
    }
  }

  const mapProfile = (r: any): StoredProfile => ({
    id: r.id,
    userId: r.user_id ?? null,
    bundleVersion: Number(r.bundle_version ?? 1),
    name: r.name,
    birthDate: r.birth_date,
    birthTime: r.birth_time,
    tzId: r.tz_id,
    cityName: r.city_name,
    lat: r.lat,
    lon: r.lon,
    timeCertainty: r.time_certainty,
    ayanamsa: r.ayanamsa,
    isActive: r.is_active === 1,
    createdAt: r.created_at,
  });

  return {
    db,

    upsertUser(u: { googleSub: string; email: string; name: string; picture?: string }): StoredUser {
      const existing = db.prepare('SELECT * FROM users WHERE google_sub = ?').get(u.googleSub) as any;
      if (existing) {
        db.prepare('UPDATE users SET email = ?, name = ?, picture = ? WHERE id = ?').run(
          u.email,
          u.name,
          u.picture ?? null,
          existing.id,
        );
        return {
          id: existing.id,
          googleSub: existing.google_sub,
          email: u.email,
          name: u.name,
          picture: u.picture,
          createdAt: existing.created_at,
        };
      }
      const id = `usr_${u.googleSub.slice(0, 16)}`;
      const now = new Date().toISOString();
      db.prepare('INSERT INTO users (id, google_sub, email, name, picture, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        id,
        u.googleSub,
        u.email,
        u.name,
        u.picture ?? null,
        now,
      );
      return { id, googleSub: u.googleSub, email: u.email, name: u.name, picture: u.picture, createdAt: now };
    },

    getUserById(id: string): StoredUser | null {
      const r = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
      if (!r) return null;
      return {
        id: r.id,
        googleSub: r.google_sub,
        email: r.email,
        name: r.name,
        picture: r.picture ?? undefined,
        createdAt: r.created_at,
      };
    },

    listProfiles(): StoredProfile[] {
      const rows = db.prepare('SELECT * FROM profiles ORDER BY is_active DESC, created_at DESC').all() as any[];
      return rows.map(mapProfile);
    },

    listUnownedProfiles(): StoredProfile[] {
      const rows = db
        .prepare('SELECT * FROM profiles WHERE user_id IS NULL ORDER BY is_active DESC, created_at DESC')
        .all() as any[];
      return rows.map(mapProfile);
    },

    listProfilesForUser(userId: string): StoredProfile[] {
      const rows = db
        .prepare('SELECT * FROM profiles WHERE user_id = ? ORDER BY is_active DESC, created_at DESC')
        .all(userId) as any[];
      return rows.map(mapProfile);
    },

    setActiveProfile(profileId: string, userId?: string | null): StoredProfile | null {
      const target = db.prepare('SELECT * FROM profiles WHERE id = ?').get(profileId) as any;
      if (!target) return null;
      const tx = db.transaction(() => {
        if (userId) {
          db.prepare('UPDATE profiles SET is_active = 0 WHERE user_id = ?').run(userId);
        } else {
          db.prepare('UPDATE profiles SET is_active = 0 WHERE user_id IS NULL').run();
        }
        db.prepare('UPDATE profiles SET is_active = 1 WHERE id = ?').run(profileId);
      });
      tx();
      const updated = db.prepare('SELECT * FROM profiles WHERE id = ?').get(profileId) as any;
      return updated ? mapProfile(updated) : null;
    },

    deleteProfile(profileId: string): boolean {
      const tx = db.transaction(() => {
        db.prepare('DELETE FROM daily_sky_cache WHERE profile_id = ?').run(profileId);
        db.prepare('DELETE FROM chart_snapshots WHERE profile_id = ?').run(profileId);
        db.prepare('DELETE FROM journal_entries WHERE profile_id = ?').run(profileId);
        db.prepare('DELETE FROM qa_messages WHERE profile_id = ?').run(profileId);
        db.prepare('DELETE FROM qa_session_memory WHERE profile_id = ?').run(profileId);
        db.prepare('DELETE FROM qa_analytical_memory WHERE profile_id = ?').run(profileId);
        db.prepare('DELETE FROM user_memory_facts WHERE profile_id = ?').run(profileId);
        db.prepare('DELETE FROM life_events WHERE profile_id = ?').run(profileId);
        db.prepare('DELETE FROM agent_runs WHERE profile_id = ?').run(profileId);
        db.prepare('DELETE FROM ai_reports WHERE profile_id = ?').run(profileId);
        const info = db.prepare('DELETE FROM profiles WHERE id = ?').run(profileId);
        return info.changes > 0;
      });
      return tx();
    },

    deleteUserAccount(userId: string): { deletedUser: boolean; deletedProfiles: number } {
      const tx = db.transaction(() => {
        const owned = db.prepare('SELECT id FROM profiles WHERE user_id = ?').all(userId) as Array<{ id: string }>;
        for (const row of owned) {
          const pid = row.id;
          db.prepare('DELETE FROM daily_sky_cache WHERE profile_id = ?').run(pid);
          db.prepare('DELETE FROM chart_snapshots WHERE profile_id = ?').run(pid);
          db.prepare('DELETE FROM journal_entries WHERE profile_id = ?').run(pid);
          db.prepare('DELETE FROM qa_messages WHERE profile_id = ?').run(pid);
          db.prepare('DELETE FROM qa_session_memory WHERE profile_id = ?').run(pid);
          db.prepare('DELETE FROM qa_analytical_memory WHERE profile_id = ?').run(pid);
          db.prepare('DELETE FROM user_memory_facts WHERE profile_id = ?').run(pid);
          db.prepare('DELETE FROM life_events WHERE profile_id = ?').run(pid);
          db.prepare('DELETE FROM agent_runs WHERE profile_id = ?').run(pid);
          db.prepare('DELETE FROM ai_reports WHERE profile_id = ?').run(pid);
          db.prepare('DELETE FROM profiles WHERE id = ?').run(pid);
        }
        db.prepare('DELETE FROM life_events WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM agent_runs WHERE user_id = ?').run(userId);
        db.prepare('DELETE FROM ai_reports WHERE user_id = ?').run(userId);
        const userInfo = db.prepare('DELETE FROM users WHERE id = ?').run(userId);
        return {
          deletedUser: userInfo.changes > 0,
          deletedProfiles: owned.length,
        };
      });
      return tx();
    },

    recordAiReport(report: {
      id: string;
      profileId?: string | null;
      userId?: string | null;
      messageId?: string | null;
      reason: string;
      details?: string | null;
      answerExcerpt?: string | null;
    }) {
      db.prepare(`
        INSERT INTO ai_reports (id, profile_id, user_id, message_id, reason, details, answer_excerpt, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        report.id,
        report.profileId ?? null,
        report.userId ?? null,
        report.messageId ?? null,
        report.reason.slice(0, 100),
        report.details ? report.details.slice(0, 1000) : null,
        report.answerExcerpt ? report.answerExcerpt.slice(0, 500) : null,
        new Date().toISOString(),
      );
    },

    getProfile(id: string): StoredProfile | null {
      const r = db.prepare('SELECT * FROM profiles WHERE id = ?').get(id) as any;
      return r ? mapProfile(r) : null;
    },

    upsertProfile(p: Omit<StoredProfile, 'createdAt'> & { createdAt?: string }) {
      const now = p.createdAt ?? new Date().toISOString();
      const existing = db.prepare('SELECT bundle_version, user_id FROM profiles WHERE id = ?').get(p.id) as any;
      const nextVer = existing ? Number(existing.bundle_version ?? 1) + 1 : 1;
      const ownerId = p.userId ?? existing?.user_id ?? null;
      const tx = db.transaction(() => {
        if (p.isActive) {
          if (ownerId) {
            db.prepare('UPDATE profiles SET is_active = 0 WHERE user_id = ?').run(ownerId);
          } else {
            db.prepare('UPDATE profiles SET is_active = 0 WHERE user_id IS NULL').run();
          }
        }
        db.prepare(`
          INSERT OR REPLACE INTO profiles
            (id, user_id, bundle_version, name, birth_date, birth_time, tz_id, city_name, lat, lon, time_certainty, ayanamsa, is_active, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          p.id,
          ownerId,
          nextVer,
          p.name,
          p.birthDate,
          p.birthTime,
          p.tzId,
          p.cityName,
          p.lat,
          p.lon,
          p.timeCertainty,
          p.ayanamsa,
          p.isActive ? 1 : 0,
          now,
        );
      });
      tx();
    },

    saveSnapshot(profileId: string, level1: unknown, level2: unknown) {
      db.prepare(`
        INSERT OR REPLACE INTO chart_snapshots (profile_id, level1_json, level2_json, computed_at)
        VALUES (?, ?, ?, ?)
      `).run(profileId, JSON.stringify(level1), JSON.stringify(level2), new Date().toISOString());
      db.prepare('DELETE FROM daily_sky_cache WHERE profile_id = ?').run(profileId);
    },

    getSnapshot(profileId: string): { level1: any; level2: any; computedAt: string } | null {
      const row = db
        .prepare('SELECT level1_json, level2_json, computed_at FROM chart_snapshots WHERE profile_id = ?')
        .get(profileId) as any;
      if (!row) return null;
      return {
        level1: JSON.parse(row.level1_json),
        level2: JSON.parse(row.level2_json),
        computedAt: row.computed_at,
      };
    },

    getDailySky(profileId: string, date: string, tzId: string, latBucket: number, lonBucket: number): any | null {
      const row = db
        .prepare(
          'SELECT payload_json FROM daily_sky_cache WHERE profile_id = ? AND date = ? AND tz_id = ? AND lat_bucket = ? AND lon_bucket = ?',
        )
        .get(profileId, date, tzId, latBucket, lonBucket) as { payload_json: string } | undefined;
      if (!row) return null;
      try {
        return JSON.parse(row.payload_json);
      } catch {
        return null;
      }
    },

    setDailySky(
      profileId: string,
      date: string,
      tzId: string,
      latBucket: number,
      lonBucket: number,
      payload: any,
    ): void {
      db.prepare(`
        INSERT INTO daily_sky_cache (profile_id, date, tz_id, lat_bucket, lon_bucket, payload_json, computed_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(profile_id, date, tz_id, lat_bucket, lon_bucket) DO UPDATE SET
          payload_json = excluded.payload_json,
          computed_at = excluded.computed_at
      `).run(
        profileId,
        date,
        tzId,
        latBucket,
        lonBucket,
        JSON.stringify(payload),
        new Date().toISOString(),
      );
    },

    clearDailySky(profileId: string): void {
      db.prepare('DELETE FROM daily_sky_cache WHERE profile_id = ?').run(profileId);
    },

    appendQaMessage(msg: Omit<StoredQaMessage, 'createdAt'> & { createdAt?: string }) {
      db.prepare(`
        INSERT INTO qa_messages (id, profile_id, role, content, response_type, evidence_ids_json, structured_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        msg.id,
        msg.profileId,
        msg.role,
        msg.content,
        msg.responseType ?? null,
        JSON.stringify(msg.evidenceIds ?? []),
        msg.structured ? JSON.stringify(msg.structured) : null,
        msg.createdAt ?? new Date().toISOString(),
      );
    },

    getQaMessages(profileId: string, limit: number = 40): StoredQaMessage[] {
      // Select the latest `limit` messages first, then restore chronological ASC order
      const rows = db
        .prepare(
          `SELECT * FROM (
             SELECT rowid AS _rid, * FROM qa_messages
             WHERE profile_id = ?
             ORDER BY created_at DESC, rowid DESC
             LIMIT ?
           ) ORDER BY created_at ASC, _rid ASC`,
        )
        .all(profileId, limit) as any[];
      return rows.map((r) => ({
        id: r.id,
        profileId: r.profile_id,
        role: r.role,
        content: r.content,
        responseType: r.response_type ?? undefined,
        evidenceIds: JSON.parse(r.evidence_ids_json || '[]'),
        structured: r.structured_json ? JSON.parse(r.structured_json) : undefined,
        createdAt: r.created_at,
      }));
    },

    recordAgentRun(run: {
      id: string;
      profileId?: string | null;
      userId?: string | null;
      question: string;
      mode: string;
      promptVersion?: string;
      lane?: string;
      routeConfidence?: number;
      plannerUsed?: boolean;
      criticTriggered?: boolean;
      criticRevised?: boolean;
      prefetchedTools?: string[];
      activeSkills?: string[];
      turns?: number;
      toolCalls?: number;
      dedupedCalls?: number;
      verifierRetries?: number;
      forcedSynthesisUsed?: boolean;
      inputTokens?: number;
      outputTokens?: number;
      cacheReadTokens?: number;
      durationMs?: number;
      error?: string | null;
    }) {
      db.prepare(`
        INSERT INTO agent_runs (
          id, profile_id, user_id, question, mode, prompt_version, lane, route_confidence,
          planner_used, critic_triggered, critic_revised, prefetched_tools_json, active_skills_json,
          turns, tool_calls, deduped_calls, verifier_retries, forced_synthesis,
          input_tokens, output_tokens, cache_read_tokens, duration_ms, error, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        run.id,
        run.profileId ?? null,
        run.userId ?? null,
        run.question.slice(0, 500),
        run.mode,
        run.promptVersion ?? null,
        run.lane ?? null,
        run.routeConfidence ?? null,
        run.plannerUsed ? 1 : 0,
        run.criticTriggered ? 1 : 0,
        run.criticRevised ? 1 : 0,
        JSON.stringify(run.prefetchedTools ?? []),
        JSON.stringify(run.activeSkills ?? []),
        run.turns ?? 0,
        run.toolCalls ?? 0,
        run.dedupedCalls ?? 0,
        run.verifierRetries ?? 0,
        run.forcedSynthesisUsed ? 1 : 0,
        run.inputTokens ?? 0,
        run.outputTokens ?? 0,
        run.cacheReadTokens ?? 0,
        run.durationMs ?? 0,
        run.error ?? null,
        new Date().toISOString(),
      );
    },

    getSessionMemory(profileId: string): { version: number; summary: any; updatedAt: string } | null {
      const row = db
        .prepare('SELECT version, summary_json, updated_at FROM qa_session_memory WHERE profile_id = ?')
        .get(profileId) as any;
      if (!row) return null;
      return {
        version: Number(row.version ?? 1),
        summary: JSON.parse(row.summary_json || '{}'),
        updatedAt: row.updated_at,
      };
    },

    saveSessionMemory(profileId: string, summary: Record<string, any>, expectedVersion?: number): boolean {
      const now = new Date().toISOString();
      const serialized = JSON.stringify(summary);
      if (expectedVersion !== undefined) {
        const res = db
          .prepare(
            'UPDATE qa_session_memory SET version = version + 1, summary_json = ?, updated_at = ? WHERE profile_id = ? AND version = ?',
          )
          .run(serialized, now, profileId, expectedVersion);
        if (res.changes > 0) return true;
      }
      db.prepare(`
        INSERT INTO qa_session_memory (profile_id, version, summary_json, updated_at)
        VALUES (?, 1, ?, ?)
        ON CONFLICT(profile_id) DO UPDATE SET
          version = version + 1,
          summary_json = excluded.summary_json,
          updated_at = excluded.updated_at
      `).run(profileId, serialized, now);
      return true;
    },

    appendAnalyticalConclusion(item: {
      id: string;
      profileId: string;
      topic: string;
      verdict: string;
      confidence?: string;
      evidenceIds?: string[];
    }) {
      db.prepare(`
        INSERT OR REPLACE INTO qa_analytical_memory (id, profile_id, topic, verdict, confidence, evidence_ids_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        item.id,
        item.profileId,
        item.topic,
        item.verdict.slice(0, 320),
        item.confidence ?? 'Moderate',
        JSON.stringify((item.evidenceIds ?? []).slice(0, 8)),
        new Date().toISOString(),
      );
      // Prune to keep latest 15 conclusions per profile (lightweight SQLite footprint)
      db.prepare(`
        DELETE FROM qa_analytical_memory
        WHERE profile_id = ? AND id NOT IN (
          SELECT id FROM qa_analytical_memory WHERE profile_id = ? ORDER BY created_at DESC LIMIT 15
        )
      `).run(item.profileId, item.profileId);
    },

    getAnalyticalConclusions(profileId: string, limit: number = 6): Array<{
      id: string;
      topic: string;
      verdict: string;
      confidence: string;
      evidenceIds: string[];
      createdAt: string;
    }> {
      const rows = db
        .prepare('SELECT * FROM qa_analytical_memory WHERE profile_id = ? ORDER BY created_at DESC LIMIT ?')
        .all(profileId, limit) as any[];
      return rows.map((r) => ({
        id: r.id,
        topic: r.topic,
        verdict: r.verdict,
        confidence: r.confidence,
        evidenceIds: JSON.parse(r.evidence_ids_json || '[]'),
        createdAt: r.created_at,
      }));
    },

    upsertUserMemoryFact(fact: {
      id: string;
      profileId: string;
      category: 'preference' | 'context' | 'calibration';
      key: string;
      value: string;
    }) {
      db.prepare(`
        INSERT INTO user_memory_facts (id, profile_id, category, fact_key, fact_value, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(profile_id, fact_key) DO UPDATE SET
          category = excluded.category,
          fact_value = excluded.fact_value,
          updated_at = excluded.updated_at
      `).run(
        fact.id,
        fact.profileId,
        fact.category,
        fact.key.slice(0, 64),
        fact.value.slice(0, 240),
        new Date().toISOString(),
      );
    },

    getUserMemoryFacts(profileId: string): Array<{
      id: string;
      category: string;
      key: string;
      value: string;
      updatedAt: string;
    }> {
      const rows = db
        .prepare('SELECT * FROM user_memory_facts WHERE profile_id = ? ORDER BY updated_at DESC LIMIT 20')
        .all(profileId) as any[];
      return rows.map((r) => ({
        id: r.id,
        category: r.category,
        key: r.fact_key,
        value: r.fact_value,
        updatedAt: r.updated_at,
      }));
    },

    deleteUserMemoryFact(profileId: string, factId: string): boolean {
      const info = db
        .prepare('DELETE FROM user_memory_facts WHERE profile_id = ? AND (id = ? OR fact_key = ?)')
        .run(profileId, factId, factId);
      return info.changes > 0;
    },

    getConceptualCache(queryHash: string): any | null {
      const row = db
        .prepare('SELECT response_json, expires_at FROM conceptual_cache WHERE query_hash = ?')
        .get(queryHash) as any;
      if (!row) return null;
      if (row.expires_at < new Date().toISOString()) {
        db.prepare('DELETE FROM conceptual_cache WHERE query_hash = ?').run(queryHash);
        return null;
      }
      return JSON.parse(row.response_json);
    },

    setConceptualCache(queryHash: string, question: string, response: any, ttlDays: number = 7) {
      const expiresAt = new Date(Date.now() + ttlDays * 86400 * 1000).toISOString();
      db.prepare(`
        INSERT OR REPLACE INTO conceptual_cache (query_hash, question, response_json, expires_at)
        VALUES (?, ?, ?, ?)
      `).run(queryHash, question.slice(0, 300), JSON.stringify(response), expiresAt);
    },

    clearQaMessages(profileId: string): number {
      const info = db.prepare('DELETE FROM qa_messages WHERE profile_id = ?').run(profileId);
      return info.changes;
    },

    saveJournalEntry(entry: Omit<StoredJournalEntry, 'createdAt'> & { createdAt?: string; updatedAt?: string; deleted?: boolean }) {
      const now = new Date().toISOString();
      db.prepare(`
        INSERT OR REPLACE INTO journal_entries (id, profile_id, entry_date, note, energy, focus, mood, kind, tags_json, sky_snapshot_json, created_at, updated_at, deleted)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        entry.id,
        entry.profileId,
        entry.entryDate,
        entry.note,
        entry.energy,
        entry.focus,
        entry.mood,
        entry.kind ?? 'checkin',
        JSON.stringify(Array.isArray(entry.tags) ? entry.tags : []),
        entry.skySnapshot ? JSON.stringify(entry.skySnapshot) : null,
        entry.createdAt ?? now,
        entry.updatedAt ?? now,
        entry.deleted ? 1 : 0,
      );
    },

    getJournalEntries(profileId: string): StoredJournalEntry[] {
      const rows = db
        .prepare('SELECT * FROM journal_entries WHERE profile_id = ? AND COALESCE(deleted, 0) = 0 ORDER BY created_at DESC')
        .all(profileId) as any[];
      return rows.map((r) => ({
        id: r.id,
        profileId: r.profile_id,
        entryDate: r.entry_date,
        note: r.note,
        energy: r.energy,
        focus: r.focus,
        mood: r.mood,
        kind: r.kind ?? 'checkin',
        tags: JSON.parse(r.tags_json || '[]'),
        skySnapshot: r.sky_snapshot_json ? JSON.parse(r.sky_snapshot_json) : undefined,
        createdAt: r.created_at,
      }));
    },

    getJournalEntriesSince(profileId: string, sinceIso?: string): any[] {
      const rows = sinceIso
        ? (db
            .prepare('SELECT * FROM journal_entries WHERE profile_id = ? AND COALESCE(updated_at, created_at) > ? ORDER BY created_at DESC')
            .all(profileId, sinceIso) as any[])
        : (db
            .prepare('SELECT * FROM journal_entries WHERE profile_id = ? ORDER BY created_at DESC')
            .all(profileId) as any[]);
      return rows.map((r) => ({
        id: r.id,
        profileId: r.profile_id,
        entryDate: r.entry_date,
        note: r.note,
        energy: r.energy,
        focus: r.focus,
        mood: r.mood,
        kind: r.kind ?? 'checkin',
        tags: JSON.parse(r.tags_json || '[]'),
        skySnapshot: r.sky_snapshot_json ? JSON.parse(r.sky_snapshot_json) : undefined,
        createdAt: r.created_at,
        updatedAt: r.updated_at ?? r.created_at,
        deleted: r.deleted === 1,
      }));
    },

    upsertLifeEvent(ev: StoredLifeEvent) {
      db.prepare(`
        INSERT OR REPLACE INTO life_events (id, profile_id, user_id, title, event_date, category, updated_at, deleted)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        ev.id,
        ev.profileId,
        ev.userId ?? null,
        ev.title,
        ev.eventDate,
        ev.category,
        ev.updatedAt ?? new Date().toISOString(),
        ev.deleted ? 1 : 0,
      );
    },

    getLifeEventsSince(profileId: string, sinceIso?: string): StoredLifeEvent[] {
      const rows = sinceIso
        ? (db
            .prepare('SELECT * FROM life_events WHERE profile_id = ? AND updated_at > ? ORDER BY event_date DESC')
            .all(profileId, sinceIso) as any[])
        : (db
            .prepare('SELECT * FROM life_events WHERE profile_id = ? AND deleted = 0 ORDER BY event_date DESC')
            .all(profileId) as any[]);
      return rows.map((r) => ({
        id: r.id,
        profileId: r.profile_id,
        userId: r.user_id ?? null,
        title: r.title,
        eventDate: r.event_date,
        category: r.category,
        updatedAt: r.updated_at,
        deleted: r.deleted === 1,
      }));
    },
  };
}

export type AppDatabase = ReturnType<typeof createAppDatabase>;
