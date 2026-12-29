import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import {
  SqliteMemoryVectorStore,
  type MemoryVectorDoc,
  type MemoryVectorStore,
  type VectorSearchHit,
} from './memoryVectorStore.js';

export interface ThreadScratchpad {
  runningSummary: string[];
  activeTopics: string[];
  userSituation: string[];
  keyChartFindings: string[];
  openQuestions: string[];
  lastTurnCount: number;
  updatedAt: string;
}

export function emptyThreadScratchpad(): ThreadScratchpad {
  return {
    runningSummary: [],
    activeTopics: [],
    userSituation: [],
    keyChartFindings: [],
    openQuestions: [],
    lastTurnCount: 0,
    updatedAt: '',
  };
}

function parseScratchpad(raw: string | null | undefined): ThreadScratchpad {
  if (!raw) return emptyThreadScratchpad();
  try {
    const p = JSON.parse(raw);
    return {
      runningSummary: Array.isArray(p.runningSummary) ? p.runningSummary.map(String).slice(0, 6) : [],
      activeTopics: Array.isArray(p.activeTopics) ? p.activeTopics.map(String).slice(0, 6) : [],
      userSituation: Array.isArray(p.userSituation) ? p.userSituation.map(String).slice(0, 6) : [],
      keyChartFindings: Array.isArray(p.keyChartFindings) ? p.keyChartFindings.map(String).slice(0, 6) : [],
      openQuestions: Array.isArray(p.openQuestions) ? p.openQuestions.map(String).slice(0, 4) : [],
      lastTurnCount: Number(p.lastTurnCount ?? 0),
      updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : '',
    };
  } catch {
    return emptyThreadScratchpad();
  }
}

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
  confirmed?: boolean;
  sourceMessageId?: string | null;
}

export interface StoredQaThread {
  id: string;
  profileId: string;
  title: string;
  isDefault: boolean;
  version: number;
  summary: Record<string, any>;
  scratchpad: ThreadScratchpad;
  createdAt: string;
  updatedAt: string;
}

export interface StoredQaMessage {
  id: string;
  profileId: string;
  threadId?: string | null;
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

CREATE TABLE IF NOT EXISTS qa_threads (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Main Thread',
  is_default INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  summary_json TEXT NOT NULL DEFAULT '{}',
  scratchpad_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_qa_threads_profile ON qa_threads(profile_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS qa_messages (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  thread_id TEXT,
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
    'ALTER TABLE qa_messages ADD COLUMN thread_id TEXT',
    'ALTER TABLE qa_analytical_memory ADD COLUMN bundle_version INTEGER NOT NULL DEFAULT 1',
    "ALTER TABLE qa_analytical_memory ADD COLUMN scope TEXT NOT NULL DEFAULT 'natal'",
    'ALTER TABLE qa_analytical_memory ADD COLUMN valid_until TEXT',
    'ALTER TABLE qa_analytical_memory ADD COLUMN structured_json TEXT',
    'ALTER TABLE user_memory_facts ADD COLUMN confidence REAL NOT NULL DEFAULT 1.0',
    'ALTER TABLE user_memory_facts ADD COLUMN source_message_id TEXT',
    'ALTER TABLE user_memory_facts ADD COLUMN confirmed INTEGER NOT NULL DEFAULT 1',
    'ALTER TABLE life_events ADD COLUMN confirmed INTEGER NOT NULL DEFAULT 1',
    'ALTER TABLE life_events ADD COLUMN source_message_id TEXT',
    "ALTER TABLE qa_threads ADD COLUMN scratchpad_json TEXT NOT NULL DEFAULT '{}'",
  ]) {
    try {
      db.exec(sql);
    } catch {
      // column already exists
    }
  }

  try {
    db.exec('CREATE INDEX IF NOT EXISTS idx_qa_profile_thread_time ON qa_messages(profile_id, thread_id, created_at ASC)');
  } catch {
    // ignore
  }

  let hasFts5 = true;
  try {
    db.exec(
      'CREATE VIRTUAL TABLE IF NOT EXISTS memory_fts USING fts5(id UNINDEXED, profile_id UNINDEXED, source_type UNINDEXED, topic, content);',
    );
  } catch {
    hasFts5 = false;
  }

  const vectorStore: MemoryVectorStore = new SqliteMemoryVectorStore(db);

  const syncMemoryFts = (
    id: string,
    profileId: string,
    sourceType: 'fact' | 'conclusion' | 'turn' | 'scratchpad',
    topic: string,
    content: string,
  ) => {
    if (!hasFts5) return;
    try {
      db.prepare('DELETE FROM memory_fts WHERE id = ?').run(id);
      db.prepare('INSERT INTO memory_fts (id, profile_id, source_type, topic, content) VALUES (?, ?, ?, ?, ?)').run(
        id,
        profileId,
        sourceType,
        topic,
        content,
      );
    } catch {
      // ignore FTS sync errors
    }
  };

  const deleteMemoryFtsById = (id: string) => {
    try {
      vectorStore.deleteById(id);
    } catch {
      // ignore
    }
    if (!hasFts5) return;
    try {
      db.prepare('DELETE FROM memory_fts WHERE id = ?').run(id);
    } catch {
      // ignore
    }
  };

  const deleteMemoryFtsByProfile = (profileId: string) => {
    try {
      vectorStore.deleteByProfile(profileId);
    } catch {
      // ignore
    }
    if (!hasFts5) return;
    try {
      db.prepare('DELETE FROM memory_fts WHERE profile_id = ?').run(profileId);
    } catch {
      // ignore
    }
  };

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
    db: db as Database.Database,
    vectorStore,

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
        db.prepare('DELETE FROM qa_threads WHERE profile_id = ?').run(profileId);
        db.prepare('DELETE FROM qa_session_memory WHERE profile_id = ?').run(profileId);
        db.prepare('DELETE FROM qa_analytical_memory WHERE profile_id = ?').run(profileId);
        db.prepare('DELETE FROM user_memory_facts WHERE profile_id = ?').run(profileId);
        deleteMemoryFtsByProfile(profileId);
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
          db.prepare('DELETE FROM qa_threads WHERE profile_id = ?').run(pid);
          db.prepare('DELETE FROM qa_session_memory WHERE profile_id = ?').run(pid);
          db.prepare('DELETE FROM qa_analytical_memory WHERE profile_id = ?').run(pid);
          db.prepare('DELETE FROM user_memory_facts WHERE profile_id = ?').run(pid);
          deleteMemoryFtsByProfile(pid);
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
          INSERT INTO profiles
            (id, user_id, bundle_version, name, birth_date, birth_time, tz_id, city_name, lat, lon, time_certainty, ayanamsa, is_active, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            user_id = COALESCE(excluded.user_id, profiles.user_id),
            bundle_version = excluded.bundle_version,
            name = excluded.name,
            birth_date = excluded.birth_date,
            birth_time = excluded.birth_time,
            tz_id = excluded.tz_id,
            city_name = excluded.city_name,
            lat = excluded.lat,
            lon = excluded.lon,
            time_certainty = excluded.time_certainty,
            ayanamsa = excluded.ayanamsa,
            is_active = excluded.is_active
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

    getOrCreateDefaultThread(profileId: string): StoredQaThread {
      const existing = db
        .prepare('SELECT * FROM qa_threads WHERE profile_id = ? AND is_default = 1 LIMIT 1')
        .get(profileId) as any;
      if (existing) {
        return {
          id: existing.id,
          profileId: existing.profile_id,
          title: existing.title,
          isDefault: existing.is_default === 1,
          version: Number(existing.version ?? 1),
          summary: JSON.parse(existing.summary_json || '{}'),
          scratchpad: parseScratchpad(existing.scratchpad_json),
          createdAt: existing.created_at,
          updatedAt: existing.updated_at,
        };
      }
      const id = `thread_${profileId}_default`;
      const now = new Date().toISOString();
      // Migrate any existing qa_session_memory summary into default thread lazily
      const legacyMem = db
        .prepare('SELECT version, summary_json FROM qa_session_memory WHERE profile_id = ?')
        .get(profileId) as any;
      const summaryJson = legacyMem?.summary_json ?? '{}';
      const version = Number(legacyMem?.version ?? 1);
      db.prepare(`
        INSERT OR IGNORE INTO qa_threads (id, profile_id, title, is_default, version, summary_json, scratchpad_json, created_at, updated_at)
        VALUES (?, ?, ?, 1, ?, ?, '{}', ?, ?)
      `).run(id, profileId, 'Main Thread', version, summaryJson, now, now);
      return {
        id,
        profileId,
        title: 'Main Thread',
        isDefault: true,
        version,
        summary: JSON.parse(summaryJson),
        scratchpad: emptyThreadScratchpad(),
        createdAt: now,
        updatedAt: now,
      };
    },

    listThreads(profileId: string): StoredQaThread[] {
      const rows = db
        .prepare('SELECT * FROM qa_threads WHERE profile_id = ? ORDER BY is_default DESC, updated_at DESC')
        .all(profileId) as any[];
      return rows.map((r) => ({
        id: r.id,
        profileId: r.profile_id,
        title: r.title,
        isDefault: r.is_default === 1,
        version: Number(r.version ?? 1),
        summary: JSON.parse(r.summary_json || '{}'),
        scratchpad: parseScratchpad(r.scratchpad_json),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));
    },

    createThread(profileId: string, title: string = 'New Topic'): StoredQaThread {
      const id = `thread_${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO qa_threads (id, profile_id, title, is_default, version, summary_json, scratchpad_json, created_at, updated_at)
        VALUES (?, ?, ?, 0, 1, '{}', '{}', ?, ?)
      `).run(id, profileId, title.slice(0, 120), now, now);
      return {
        id,
        profileId,
        title: title.slice(0, 120),
        isDefault: false,
        version: 1,
        summary: {},
        scratchpad: emptyThreadScratchpad(),
        createdAt: now,
        updatedAt: now,
      };
    },

    getThread(threadId: string): StoredQaThread | null {
      const r = db.prepare('SELECT * FROM qa_threads WHERE id = ?').get(threadId) as any;
      if (!r) return null;
      return {
        id: r.id,
        profileId: r.profile_id,
        title: r.title,
        isDefault: r.is_default === 1,
        version: Number(r.version ?? 1),
        summary: JSON.parse(r.summary_json || '{}'),
        scratchpad: parseScratchpad(r.scratchpad_json),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    },

    getThreadScratchpad(threadId: string): ThreadScratchpad {
      const r = db.prepare('SELECT scratchpad_json FROM qa_threads WHERE id = ?').get(threadId) as
        | { scratchpad_json?: string }
        | undefined;
      return parseScratchpad(r?.scratchpad_json);
    },

    saveThreadScratchpad(threadId: string, scratchpad: ThreadScratchpad): boolean {
      const now = new Date().toISOString();
      const bounded: ThreadScratchpad = {
        runningSummary: scratchpad.runningSummary.slice(-5).map((s) => s.slice(0, 220)),
        activeTopics: Array.from(new Set(scratchpad.activeTopics)).slice(-6),
        userSituation: Array.from(new Set(scratchpad.userSituation)).slice(-5).map((s) => s.slice(0, 180)),
        keyChartFindings: Array.from(new Set(scratchpad.keyChartFindings)).slice(-6).map((s) => s.slice(0, 220)),
        openQuestions: Array.from(new Set(scratchpad.openQuestions)).slice(-3).map((s) => s.slice(0, 160)),
        lastTurnCount: Number(scratchpad.lastTurnCount ?? 0),
        updatedAt: now,
      };
      const res = db
        .prepare('UPDATE qa_threads SET scratchpad_json = ?, updated_at = ? WHERE id = ?')
        .run(JSON.stringify(bounded), now, threadId);
      return res.changes > 0;
    },

    saveThreadSummary(threadId: string, summary: Record<string, any>, expectedVersion?: number): boolean {
      const now = new Date().toISOString();
      const serialized = JSON.stringify(summary);
      if (expectedVersion !== undefined) {
        const res = db
          .prepare('UPDATE qa_threads SET version = version + 1, summary_json = ?, updated_at = ? WHERE id = ? AND version = ?')
          .run(serialized, now, threadId, expectedVersion);
        if (res.changes > 0) return true;
      }
      const res = db
        .prepare('UPDATE qa_threads SET version = version + 1, summary_json = ?, updated_at = ? WHERE id = ?')
        .run(serialized, now, threadId);
      return res.changes > 0;
    },

    appendQaMessage(msg: Omit<StoredQaMessage, 'createdAt'> & { createdAt?: string }) {
      db.prepare(`
        INSERT INTO qa_messages (id, profile_id, thread_id, role, content, response_type, evidence_ids_json, structured_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        msg.id,
        msg.profileId,
        msg.threadId ?? null,
        msg.role,
        msg.content,
        msg.responseType ?? null,
        JSON.stringify(msg.evidenceIds ?? []),
        msg.structured ? JSON.stringify(msg.structured) : null,
        msg.createdAt ?? new Date().toISOString(),
      );
    },

    getQaMessages(profileId: string, limit: number = 40, threadId?: string | null): StoredQaMessage[] {
      // Select the latest `limit` messages first, then restore chronological ASC order
      const isDefaultThread = !threadId || threadId === `thread_${profileId}_default`;
      const rows = threadId
        ? isDefaultThread
          ? (db
              .prepare(
                `SELECT * FROM (
                   SELECT rowid AS _rid, * FROM qa_messages
                   WHERE profile_id = ? AND (thread_id = ? OR thread_id IS NULL)
                   ORDER BY created_at DESC, rowid DESC
                   LIMIT ?
                 ) ORDER BY created_at ASC, _rid ASC`,
              )
              .all(profileId, threadId, limit) as any[])
          : (db
              .prepare(
                `SELECT * FROM (
                   SELECT rowid AS _rid, * FROM qa_messages
                   WHERE profile_id = ? AND thread_id = ?
                   ORDER BY created_at DESC, rowid DESC
                   LIMIT ?
                 ) ORDER BY created_at ASC, _rid ASC`,
              )
              .all(profileId, threadId, limit) as any[])
        : (db
            .prepare(
              `SELECT * FROM (
                 SELECT rowid AS _rid, * FROM qa_messages
                 WHERE profile_id = ?
                 ORDER BY created_at DESC, rowid DESC
                 LIMIT ?
               ) ORDER BY created_at ASC, _rid ASC`,
            )
            .all(profileId, limit) as any[]);
      return rows.map((r) => ({
        id: r.id,
        profileId: r.profile_id,
        threadId: r.thread_id ?? null,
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
      bundleVersion?: number;
      scope?: 'natal' | 'timing';
      validUntil?: string | null;
      structured?: Record<string, any> | null;
    }) {
      const verdictText = item.verdict.slice(0, 320);
      const bundleVersion = item.bundleVersion ?? 1;
      const scope = item.scope ?? 'natal';
      const validUntil = item.validUntil ?? null;
      const structuredJson = item.structured ? JSON.stringify(item.structured) : null;
      db.prepare(`
        INSERT OR REPLACE INTO qa_analytical_memory
          (id, profile_id, topic, verdict, confidence, evidence_ids_json, bundle_version, scope, valid_until, structured_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        item.id,
        item.profileId,
        item.topic,
        verdictText,
        item.confidence ?? 'Moderate',
        JSON.stringify((item.evidenceIds ?? []).slice(0, 8)),
        bundleVersion,
        scope,
        validUntil,
        structuredJson,
        new Date().toISOString(),
      );
      syncMemoryFts(
        item.id,
        item.profileId,
        'conclusion',
        item.topic,
        `${item.topic} ${verdictText} ${(item.evidenceIds ?? []).join(' ')}`,
      );
      void vectorStore
        .upsert({
          id: item.id,
          profileId: item.profileId,
          sourceType: 'conclusion',
          topic: item.topic,
          content: verdictText,
          metadata: { confidence: item.confidence ?? 'Moderate', evidenceIds: (item.evidenceIds ?? []).slice(0, 8) },
          bundleVersion,
          validUntil,
        })
        .catch(() => {});
      // Prune to keep latest 15 conclusions per profile (lightweight SQLite footprint)
      const dropped = db
        .prepare(
          `SELECT id FROM qa_analytical_memory WHERE profile_id = ? AND id NOT IN (
             SELECT id FROM qa_analytical_memory WHERE profile_id = ? ORDER BY created_at DESC LIMIT 15
           )`,
        )
        .all(item.profileId, item.profileId) as Array<{ id: string }>;
      db.prepare(`
        DELETE FROM qa_analytical_memory
        WHERE profile_id = ? AND id NOT IN (
          SELECT id FROM qa_analytical_memory WHERE profile_id = ? ORDER BY created_at DESC LIMIT 15
        )
      `).run(item.profileId, item.profileId);
      for (const d of dropped) deleteMemoryFtsById(d.id);
    },

    getAnalyticalConclusions(
      profileId: string,
      limit: number = 6,
      opts?: { bundleVersion?: number; nowIso?: string },
    ): Array<{
      id: string;
      topic: string;
      verdict: string;
      confidence: string;
      evidenceIds: string[];
      bundleVersion: number;
      scope: string;
      validUntil: string | null;
      structured?: Record<string, any> | null;
      createdAt: string;
    }> {
      const nowIso = opts?.nowIso ?? new Date().toISOString().slice(0, 10);
      const rows =
        opts?.bundleVersion !== undefined
          ? (db
              .prepare(
                `SELECT * FROM qa_analytical_memory
                 WHERE profile_id = ?
                   AND bundle_version = ?
                   AND (valid_until IS NULL OR valid_until >= ?)
                 ORDER BY created_at DESC LIMIT ?`,
              )
              .all(profileId, opts.bundleVersion, nowIso, limit) as any[])
          : (db
              .prepare(
                `SELECT * FROM qa_analytical_memory
                 WHERE profile_id = ?
                   AND (valid_until IS NULL OR valid_until >= ?)
                 ORDER BY created_at DESC LIMIT ?`,
              )
              .all(profileId, nowIso, limit) as any[]);
      return rows.map((r) => ({
        id: r.id,
        topic: r.topic,
        verdict: r.verdict,
        confidence: r.confidence,
        evidenceIds: JSON.parse(r.evidence_ids_json || '[]'),
        bundleVersion: Number(r.bundle_version ?? 1),
        scope: r.scope ?? 'natal',
        validUntil: r.valid_until ?? null,
        structured: r.structured_json ? JSON.parse(r.structured_json) : null,
        createdAt: r.created_at,
      }));
    },

    upsertUserMemoryFact(fact: {
      id: string;
      profileId: string;
      category: 'preference' | 'context' | 'calibration';
      key: string;
      value: string;
      confidence?: number;
      sourceMessageId?: string | null;
      confirmed?: boolean;
    }) {
      const cleanKey = fact.key.slice(0, 64);
      const cleanVal = fact.value.slice(0, 240);
      const existing = db
        .prepare('SELECT id FROM user_memory_facts WHERE profile_id = ? AND fact_key = ?')
        .get(fact.profileId, cleanKey) as { id: string } | undefined;
      const effectiveId = existing?.id ?? fact.id;
      db.prepare(`
        INSERT INTO user_memory_facts
          (id, profile_id, category, fact_key, fact_value, confidence, source_message_id, confirmed, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(profile_id, fact_key) DO UPDATE SET
          category = excluded.category,
          fact_value = excluded.fact_value,
          confidence = excluded.confidence,
          source_message_id = COALESCE(excluded.source_message_id, user_memory_facts.source_message_id),
          confirmed = excluded.confirmed,
          updated_at = excluded.updated_at
      `).run(
        effectiveId,
        fact.profileId,
        fact.category,
        cleanKey,
        cleanVal,
        fact.confidence ?? 1.0,
        fact.sourceMessageId ?? null,
        fact.confirmed === false ? 0 : 1,
        new Date().toISOString(),
      );
      syncMemoryFts(effectiveId, fact.profileId, 'fact', cleanKey, `${fact.category} ${cleanKey} ${cleanVal}`);
      void vectorStore
        .upsert({
          id: effectiveId,
          profileId: fact.profileId,
          sourceType: 'fact',
          topic: cleanKey,
          content: `[${fact.category}] ${cleanKey}: ${cleanVal}`,
          metadata: { category: fact.category, key: cleanKey, value: cleanVal },
        })
        .catch(() => {});
    },

    getUserMemoryFacts(profileId: string): Array<{
      id: string;
      category: string;
      key: string;
      value: string;
      confidence: number;
      confirmed: boolean;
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
        confidence: Number(r.confidence ?? 1.0),
        confirmed: r.confirmed !== 0,
        updatedAt: r.updated_at,
      }));
    },

    deleteUserMemoryFact(profileId: string, factId: string): boolean {
      const existing = db
        .prepare('SELECT id FROM user_memory_facts WHERE profile_id = ? AND (id = ? OR fact_key = ?)')
        .all(profileId, factId, factId) as Array<{ id: string }>;
      const info = db
        .prepare('DELETE FROM user_memory_facts WHERE profile_id = ? AND (id = ? OR fact_key = ?)')
        .run(profileId, factId, factId);
      for (const row of existing) deleteMemoryFtsById(row.id);
      return info.changes > 0;
    },

    /**
     * Hybrid FTS5 + Domain + Recency memory retrieval capped strictly to `maxTokens` (default 450).
     * Filters analytical conclusions strictly by current `bundleVersion` and non-expired `validUntil`.
     */
    retrieveRelevantMemory(
      profileId: string,
      queryText: string,
      opts: {
        topic?: string;
        bundleVersion?: number;
        nowIso?: string;
        maxTokens?: number;
      } = {},
    ): {
      conclusions: Array<{ id: string; topic: string; verdict: string; confidence: string; evidenceIds: string[] }>;
      userFacts: Array<{ id: string; category: string; key: string; value: string }>;
      usedTokens: number;
    } {
      const nowIso = opts.nowIso ?? new Date().toISOString().slice(0, 10);
      const maxChars = (opts.maxTokens ?? 450) * 4;
      const nowMs = Date.now();

      const allConclusions = this.getAnalyticalConclusions(profileId, 15, {
        bundleVersion: opts.bundleVersion,
        nowIso,
      });
      const allFacts = this.getUserMemoryFacts(profileId);

      // Compute FTS5 BM25 normalized score map when query has searchable tokens
      const ftsScores = new Map<string, number>();
      const tokens = Array.from(
        new Set(
          queryText
            .toLowerCase()
            .replace(/[^\p{L}\p{N}\s]/gu, ' ')
            .split(/\s+/)
            .filter((t) => t.length >= 3)
            .slice(0, 8),
        ),
      );
      if (hasFts5 && tokens.length > 0) {
        try {
          const safeTokens = tokens.map((t) => t.replace(/"/g, '')).filter(Boolean);
          const matchExpr = safeTokens.map((t) => `"${t}"`).join(' OR ');
          if (!matchExpr) throw new Error('empty fts');
          const hits = db
            .prepare(
              `SELECT id, bm25(memory_fts) AS rank
               FROM memory_fts
               WHERE profile_id = ? AND memory_fts MATCH ?
               ORDER BY rank ASC LIMIT 24`,
            )
            .all(profileId, matchExpr) as Array<{ id: string; rank: number }>;
          for (let i = 0; i < hits.length; i++) {
            // bm25 is negative in SQLite FTS5 (more negative = stronger match)
            const norm = 1 / (1 + i * 0.35);
            ftsScores.set(hits[i]!.id, norm);
          }
        } catch {
          // ignore FTS syntax edge cases
        }
      }

      const recencyDecay = (iso: string): number => {
        const ageDays = Math.max(0, (nowMs - Date.parse(iso || new Date().toISOString())) / 86400000);
        return 1 / (1 + ageDays / 14);
      };

      const scoredConclusions = allConclusions
        .map((c) => {
          const fts = ftsScores.get(c.id) ?? 0;
          const dom = opts.topic && (c.topic === opts.topic || c.topic.includes(opts.topic)) ? 1 : 0;
          const rec = recencyDecay(c.createdAt);
          return { item: c, score: 0.5 * fts + 0.3 * dom + 0.2 * rec };
        })
        .sort((a, b) => b.score - a.score);

      const scoredFacts = allFacts
        .map((f) => {
          const isExplicitPref = f.category === 'preference';
          const fts = ftsScores.get(f.id) ?? 0;
          const dom =
            opts.topic && `${f.key} ${f.value}`.toLowerCase().includes(opts.topic.toLowerCase()) ? 0.8 : 0;
          const rec = recencyDecay(f.updatedAt);
          const score = (isExplicitPref ? 1.0 : 0) + 0.5 * fts + 0.3 * dom + 0.2 * rec;
          return { item: f, score };
        })
        .sort((a, b) => b.score - a.score);

      let usedChars = 0;
      const userFacts: Array<{ id: string; category: string; key: string; value: string }> = [];
      for (const s of scoredFacts) {
        const line = `[${s.item.category}] ${s.item.key}: ${s.item.value}`;
        if (usedChars + line.length > maxChars * 0.45 && s.item.category !== 'preference') continue;
        userFacts.push({ id: s.item.id, category: s.item.category, key: s.item.key, value: s.item.value });
        usedChars += line.length;
        if (userFacts.length >= 6) break;
      }

      const conclusions: Array<{
        id: string;
        topic: string;
        verdict: string;
        confidence: string;
        evidenceIds: string[];
      }> = [];
      for (const s of scoredConclusions) {
        const line = `[${s.item.topic} | ${s.item.confidence}] ${s.item.verdict} (IDs: ${s.item.evidenceIds.join(', ')})`;
        if (usedChars + line.length > maxChars && conclusions.length > 0) break;
        conclusions.push({
          id: s.item.id,
          topic: s.item.topic,
          verdict: s.item.verdict,
          confidence: s.item.confidence,
          evidenceIds: s.item.evidenceIds,
        });
        usedChars += line.length;
        if (conclusions.length >= 5) break;
      }

      return { conclusions, userFacts, usedTokens: Math.ceil(usedChars / 4) };
    },

    /**
     * Indexes a memory chunk (e.g. a completed Q&A turn or scratchpad snapshot) into BOTH
     * SQLite FTS5 and the swappable MemoryVectorStore for Hybrid RRF retrieval.
     */
    async indexMemoryChunk(doc: MemoryVectorDoc): Promise<void> {
      const ftsType: 'fact' | 'conclusion' | 'turn' | 'scratchpad' =
        doc.sourceType === 'life_event' ? 'fact' : doc.sourceType;
      syncMemoryFts(doc.id, doc.profileId, ftsType, doc.topic ?? '', doc.content);
      await vectorStore.upsert(doc);
    },

    /**
     * Enterprise Hybrid Vector + FTS5 Reciprocal Rank Fusion (RRF) memory retrieval.
     * Retrieves relevant facts, analytical conclusions, and semantically matched older Q&A turns
     * (excluding recent turns already in the hot verbatim window) within a strict token budget.
     */
    async retrieveHybridMemory(
      profileId: string,
      queryText: string,
      opts: {
        topic?: string;
        bundleVersion?: number;
        nowIso?: string;
        maxTokens?: number;
        excludeTurnIds?: Set<string>;
      } = {},
    ): Promise<{
      conclusions: Array<{ id: string; topic: string; verdict: string; confidence: string; evidenceIds: string[] }>;
      userFacts: Array<{ id: string; category: string; key: string; value: string }>;
      episodicTurns: Array<{ id: string; topic: string; content: string; score: number; createdAt: string }>;
      usedTokens: number;
    }> {
      const nowIso = opts.nowIso ?? new Date().toISOString().slice(0, 10);
      const maxChars = (opts.maxTokens ?? 650) * 4;
      const nowMs = Date.now();
      const RRF_K = 60;

      // 1. Vector cosine search (swappable MemoryVectorStore)
      let vecHits: VectorSearchHit[] = [];
      try {
        vecHits = await vectorStore.search(profileId, queryText, {
          bundleVersion: opts.bundleVersion,
          nowIso,
          limit: 24,
          minScore: 0.1,
        });
      } catch {
        vecHits = [];
      }
      const vecRankMap = new Map<string, number>();
      const vecScoreMap = new Map<string, number>();
      const vecHitById = new Map<string, VectorSearchHit>();
      vecHits.forEach((hit, idx) => {
        vecRankMap.set(hit.id, idx + 1);
        vecScoreMap.set(hit.id, hit.score);
        vecHitById.set(hit.id, hit);
      });

      // 2. SQLite FTS5 BM25 search across facts, conclusions, and indexed episodic turns
      const ftsRankMap = new Map<string, number>();
      const tokens = Array.from(
        new Set(
          queryText
            .toLowerCase()
            .replace(/[^\p{L}\p{N}\s]/gu, ' ')
            .split(/\s+/)
            .filter((t) => t.length >= 3)
            .slice(0, 10),
        ),
      );
      if (hasFts5 && tokens.length > 0) {
        try {
          const safeTokens = tokens.map((t) => t.replace(/"/g, '')).filter(Boolean);
          const matchExpr = safeTokens.map((t) => `"${t}"`).join(' OR ');
          if (matchExpr) {
            const hits = db
              .prepare(
                `SELECT id, bm25(memory_fts) AS rank
                 FROM memory_fts
                 WHERE profile_id = ? AND memory_fts MATCH ?
                 ORDER BY rank ASC LIMIT 30`,
              )
              .all(profileId, matchExpr) as Array<{ id: string; rank: number }>;
            hits.forEach((h, idx) => {
              ftsRankMap.set(h.id, idx + 1);
            });
          }
        } catch {
          // ignore FTS syntax edge cases
        }
      }

      const rrfScore = (id: string, domainBonus: number, iso: string): number => {
        const vRank = vecRankMap.get(id);
        const fRank = ftsRankMap.get(id);
        const vPart = vRank !== undefined ? 0.55 * (1 / (RRF_K + vRank)) * RRF_K : 0;
        const fPart = fRank !== undefined ? 0.3 * (1 / (RRF_K + fRank)) * RRF_K : 0;
        const ageDays = Math.max(0, (nowMs - Date.parse(iso || new Date().toISOString())) / 86400000);
        const recency = 1 / (1 + ageDays / 14);
        return vPart + fPart + 0.1 * domainBonus + 0.05 * recency;
      };

      const allConclusions = this.getAnalyticalConclusions(profileId, 15, {
        bundleVersion: opts.bundleVersion,
        nowIso,
      });
      const allFacts = this.getUserMemoryFacts(profileId);

      const scoredFacts = allFacts
        .map((f) => {
          const isPref = f.category === 'preference';
          const dom =
            opts.topic && `${f.key} ${f.value}`.toLowerCase().includes(opts.topic.toLowerCase()) ? 1 : 0;
          return { item: f, score: (isPref ? 1.2 : 0) + rrfScore(f.id, dom, f.updatedAt) };
        })
        .sort((a, b) => b.score - a.score);

      const scoredConclusions = allConclusions
        .map((c) => {
          const dom = opts.topic && (c.topic === opts.topic || c.topic.includes(opts.topic)) ? 1 : 0;
          return { item: c, score: rrfScore(c.id, dom, c.createdAt) };
        })
        .sort((a, b) => b.score - a.score);

      // 3. Semantically recalled older episodic turns (excluding recent hot-window turns)
      const exclude = opts.excludeTurnIds ?? new Set<string>();
      const episodicCandidates = vecHits
        .filter((h) => h.sourceType === 'turn' && !exclude.has(h.id) && !exclude.has(String(h.metadata?.messageId ?? '')))
        .map((h) => {
          const dom = opts.topic && h.topic === opts.topic ? 1 : 0;
          return {
            id: h.id,
            topic: h.topic,
            content: h.content,
            score: Number((rrfScore(h.id, dom, h.createdAt) + (vecScoreMap.get(h.id) ?? 0) * 0.25).toFixed(4)),
            createdAt: h.createdAt,
          };
        })
        .sort((a, b) => b.score - a.score);

      // Token-budgeted assembly across the 3 buckets
      let usedChars = 0;
      const userFacts: Array<{ id: string; category: string; key: string; value: string }> = [];
      for (const s of scoredFacts) {
        const line = `[${s.item.category}] ${s.item.key}: ${s.item.value}`;
        if (usedChars + line.length > maxChars * 0.35 && s.item.category !== 'preference') continue;
        userFacts.push({ id: s.item.id, category: s.item.category, key: s.item.key, value: s.item.value });
        usedChars += line.length;
        if (userFacts.length >= 6) break;
      }

      const conclusions: Array<{
        id: string;
        topic: string;
        verdict: string;
        confidence: string;
        evidenceIds: string[];
      }> = [];
      for (const s of scoredConclusions) {
        const line = `[${s.item.topic} | ${s.item.confidence}] ${s.item.verdict}`;
        if (usedChars + line.length > maxChars * 0.7 && conclusions.length > 0) break;
        conclusions.push({
          id: s.item.id,
          topic: s.item.topic,
          verdict: s.item.verdict,
          confidence: s.item.confidence,
          evidenceIds: s.item.evidenceIds,
        });
        usedChars += line.length;
        if (conclusions.length >= 5) break;
      }

      const episodicTurns: Array<{ id: string; topic: string; content: string; score: number; createdAt: string }> = [];
      for (const ep of episodicCandidates) {
        if (usedChars + ep.content.length > maxChars && episodicTurns.length > 0) break;
        episodicTurns.push(ep);
        usedChars += ep.content.length;
        if (episodicTurns.length >= 4) break;
      }

      return { conclusions, userFacts, episodicTurns, usedTokens: Math.ceil(usedChars / 4) };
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

    clearQaMessages(profileId: string, threadId?: string): number {
      const isDefaultThread = threadId === `thread_${profileId}_default`;
      const info = threadId
        ? isDefaultThread
          ? db.prepare('DELETE FROM qa_messages WHERE profile_id = ? AND (thread_id = ? OR thread_id IS NULL)').run(profileId, threadId)
          : db.prepare('DELETE FROM qa_messages WHERE profile_id = ? AND thread_id = ?').run(profileId, threadId)
        : db.prepare('DELETE FROM qa_messages WHERE profile_id = ?').run(profileId);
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
        INSERT INTO life_events (id, profile_id, user_id, title, event_date, category, updated_at, deleted, confirmed, source_message_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          title = excluded.title, event_date = excluded.event_date, category = excluded.category,
          updated_at = excluded.updated_at, deleted = excluded.deleted
        WHERE life_events.profile_id = excluded.profile_id
          AND life_events.confirmed = excluded.confirmed
          AND life_events.updated_at <= excluded.updated_at
      `).run(
        ev.id,
        ev.profileId,
        ev.userId ?? null,
        ev.title,
        ev.eventDate,
        ev.category,
        ev.updatedAt ?? new Date().toISOString(),
        ev.deleted ? 1 : 0,
        ev.confirmed === false ? 0 : 1,
        ev.sourceMessageId ?? null,
      );
    },

    getLifeEventsSince(profileId: string, sinceIso?: string): StoredLifeEvent[] {
      const rows = sinceIso
        ? (db
            .prepare('SELECT * FROM life_events WHERE profile_id = ? AND COALESCE(confirmed, 1) = 1 AND updated_at > ? ORDER BY event_date DESC')
            .all(profileId, sinceIso) as any[])
        : (db
            .prepare('SELECT * FROM life_events WHERE profile_id = ? AND deleted = 0 AND COALESCE(confirmed, 1) = 1 ORDER BY event_date DESC')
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
        confirmed: r.confirmed !== 0,
        sourceMessageId: r.source_message_id ?? null,
      }));
    },

    getConfirmedLifeEvents(profileId: string): StoredLifeEvent[] {
      const rows = db
        .prepare('SELECT * FROM life_events WHERE profile_id = ? AND deleted = 0 AND COALESCE(confirmed, 1) = 1 ORDER BY event_date DESC')
        .all(profileId) as any[];
      return rows.map((r) => ({
        id: r.id,
        profileId: r.profile_id,
        userId: r.user_id ?? null,
        title: r.title,
        eventDate: r.event_date,
        category: r.category,
        updatedAt: r.updated_at,
        deleted: false,
        confirmed: true,
        sourceMessageId: r.source_message_id ?? null,
      }));
    },

    getPendingLifeEventCandidates(profileId: string): StoredLifeEvent[] {
      const rows = db
        .prepare('SELECT * FROM life_events WHERE profile_id = ? AND deleted = 0 AND confirmed = 0 ORDER BY updated_at DESC')
        .all(profileId) as any[];
      return rows.map((r) => ({
        id: r.id,
        profileId: r.profile_id,
        userId: r.user_id ?? null,
        title: r.title,
        eventDate: r.event_date,
        category: r.category,
        updatedAt: r.updated_at,
        deleted: false,
        confirmed: false,
        sourceMessageId: r.source_message_id ?? null,
      }));
    },

    confirmLifeEvent(profileId: string, eventId: string): boolean {
      const info = db
        .prepare('UPDATE life_events SET confirmed = 1, updated_at = ? WHERE id = ? AND profile_id = ? AND deleted = 0')
        .run(new Date().toISOString(), eventId, profileId);
      return info.changes > 0;
    },
  };
}

export type AppDatabase = ReturnType<typeof createAppDatabase>;
