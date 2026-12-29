import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { load as parseYaml } from 'js-yaml';
import {
  ConceptsFileSchema,
  TopicsFileSchema,
  type KbItem,
  type TopicMap,
} from './schema.js';

import { loadReferenceCatalog, type CatalogPaths, type PublishedReference } from './references.js';

const KB_SCHEMA_VERSION = 'kb_v3_references';

export const KB_SCHEMA = `
CREATE TABLE IF NOT EXISTS kb_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS kb_reference (
  id TEXT PRIMARY KEY,
  target TEXT NOT NULL,
  payload TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS kb_reference_target ON kb_reference(target);
CREATE TABLE IF NOT EXISTS kb_item (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  text TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',
  planets TEXT,
  houses TEXT,
  signs TEXT,
  themes TEXT,
  polarity TEXT,
  school TEXT,
  source TEXT,
  reviewed INTEGER NOT NULL DEFAULT 0,
  version TEXT NOT NULL
);
CREATE VIRTUAL TABLE IF NOT EXISTS kb_fts USING fts5(
  id UNINDEXED,
  text,
  themes,
  planets,
  houses,
  signs,
  source,
  content='kb_item',
  content_rowid='rowid',
  tokenize='porter unicode61'
);
CREATE TRIGGER IF NOT EXISTS kb_item_ai AFTER INSERT ON kb_item BEGIN
  INSERT INTO kb_fts(rowid, id, text, themes, planets, houses, signs, source)
  VALUES (
    new.rowid,
    new.id,
    new.text,
    coalesce(new.themes,''),
    coalesce(new.planets,''),
    coalesce(new.houses,''),
    coalesce(new.signs,''),
    coalesce(new.source,'')
  );
END;
CREATE TRIGGER IF NOT EXISTS kb_item_ad AFTER DELETE ON kb_item BEGIN
  INSERT INTO kb_fts(kb_fts, rowid, id, text, themes, planets, houses, signs, source)
  VALUES (
    'delete',
    old.rowid,
    old.id,
    old.text,
    coalesce(old.themes,''),
    coalesce(old.planets,''),
    coalesce(old.houses,''),
    coalesce(old.signs,''),
    coalesce(old.source,'')
  );
END;
CREATE TRIGGER IF NOT EXISTS kb_item_au AFTER UPDATE ON kb_item BEGIN
  INSERT INTO kb_fts(kb_fts, rowid, id, text, themes, planets, houses, signs, source)
  VALUES (
    'delete',
    old.rowid,
    old.id,
    old.text,
    coalesce(old.themes,''),
    coalesce(old.planets,''),
    coalesce(old.houses,''),
    coalesce(old.signs,''),
    coalesce(old.source,'')
  );
  INSERT INTO kb_fts(rowid, id, text, themes, planets, houses, signs, source)
  VALUES (
    new.rowid,
    new.id,
    new.text,
    coalesce(new.themes,''),
    coalesce(new.planets,''),
    coalesce(new.houses,''),
    coalesce(new.signs,''),
    coalesce(new.source,'')
  );
END;
CREATE TABLE IF NOT EXISTS kb_embedding (
  item_id TEXT PRIMARY KEY REFERENCES kb_item(id),
  model TEXT NOT NULL,
  vec BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS topic_map (
  id TEXT PRIMARY KEY,
  json TEXT NOT NULL,
  reviewed INTEGER NOT NULL DEFAULT 1,
  version TEXT NOT NULL
);
`;

export interface KbSearchFilters {
  type?: string;
  excludeType?: string;
  planet?: string;
  house?: number;
  sign?: string;
  theme?: string;
  school?: string;
}

export interface SyncContentResult {
  rebuilt: boolean;
  itemCount: number;
  topicCount: number;
}

export interface KnowledgeBase {
  db: Database.Database;
  topics: TopicMap[];
  ingestConceptsFile(filePath: string): number;
  ingestConceptsDir(dirPath: string): number;
  ingestTopicsFile(filePath: string): number;
  syncContentDirectory(kbDir: string, topicsPath: string, paths?: CatalogPaths): SyncContentResult;
  readonly contentRevision: string;
  referencesFor(targets: string[]): PublishedReference[];
  ingestItems(items: KbItem[]): number;
  searchKnowledge(query: string, filters?: KbSearchFilters, k?: number): KbItem[];
  getTopic(id: string): TopicMap | null;
  matchTopic(topicOrQuestion: string): TopicMap;
  close(): void;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her',
  'was', 'one', 'our', 'out', 'has', 'his', 'how', 'its', 'may', 'who', 'why',
  'what', 'when', 'where', 'which', 'will', 'with', 'does', 'from', 'have',
  'into', 'that', 'this', 'they', 'your', 'about', 'mean', 'means', 'explain',
  'tell', 'please', 'give', 'show', 'much', 'very', 'more', 'some', 'such',
  'than', 'then', 'them', 'there', 'their', 'would', 'should', 'could', 'being',
  'been', 'also', 'just', 'like', 'know', 'chart', 'horoscope', 'astrology',
  'vedic', 'jyotish', 'look', 'looking', 'happens', 'happen',
]);

const SPELLING_ALIASES: Record<string, string[]> = {
  kuja: ['manglik', 'mangala'],
  manglik: ['kuja'],
  navamsha: ['navamsa', 'd9'],
  navamsa: ['navamsha', 'd9'],
  dashamsha: ['dasamsa', 'd10'],
  dasamsa: ['dashamsha', 'd10'],
  vimsottari: ['vimshottari'],
  vimshottari: ['vimsottari'],
  dasha: ['dasa'],
  dasa: ['dasha'],
  bhanga: ['cancellation', 'cancel'],
  cancellation: ['bhanga', 'cancel'],
  cancel: ['bhanga', 'cancellation'],
  exception: ['bhanga', 'cancellation', 'exempt'],
  varshaphala: ['varshaphal'],
  varshaphal: ['varshaphala'],
  prashna: ['horary'],
  horary: ['prashna'],
  nadi: ['naadi'],
  naadi: ['nadi'],
  vipareeta: ['viparita'],
  viparita: ['vipareeta'],
  neechabhanga: ['neecha'],
  sadesati: ['sade_sati'],
  remedy: ['remedies'],
  remedies: ['remedy'],
};

const SYNONYM_MAP: Record<string, string[]> = {
  sukha: ['4th', 'house4', 'home', 'mother', 'peace', 'property'],
  home: ['4th', 'sukha', 'mother', 'property', 'domestic'],
  karma: ['10th', 'house10', 'career', 'profession', 'status'],
  career: ['10th', 'karma', 'd10', 'dashamsha', 'dasamsa', 'profession', 'work'],
  kalatra: ['7th', 'house7', 'marriage', 'spouse', 'partnership'],
  marriage: ['7th', 'kalatra', 'venus', 'd9', 'navamsha', 'navamsa', 'spouse', 'vivaha'],
  dhana: ['2nd', 'house2', '11th', 'wealth', 'money', 'finance'],
  wealth: ['2nd', '11th', 'dhana', 'labha', 'money', 'finance'],
  surya: ['sun', 'atma'],
  chandra: ['moon', 'manas'],
  mangala: ['mars', 'kuja', 'manglik'],
  kuja: ['mars', 'manglik', 'mangala'],
  manglik: ['kuja', 'mars', 'dosha'],
  budha: ['mercury'],
  guru: ['jupiter', 'brihaspati'],
  shukra: ['venus'],
  shani: ['saturn', 'sade_sati'],
  sadesati: ['sade_sati', 'saturn', 'transit'],
  lagna: ['1st', 'ascendant', 'tanu'],
  ascendant: ['lagna', '1st'],
  moksha: ['12th', 'vyaya', 'ketu', 'spirituality'],
  navamsha: ['navamsa', 'd9'],
  navamsa: ['navamsha', 'd9'],
  dashamsha: ['dasamsa', 'd10'],
  dasamsa: ['dashamsha', 'd10'],
  vimsottari: ['vimshottari', 'dasha', 'dasa'],
  vimshottari: ['vimsottari', 'dasha', 'dasa'],
  dasha: ['dasa', 'mahadasha', 'antardasha', 'period'],
  dasa: ['dasha', 'mahadasha', 'antardasha', 'period'],
  bhanga: ['cancellation', 'cancel', 'exception', 'exempt'],
  cancellation: ['bhanga', 'exception', 'exempt', 'cancel'],
  cancel: ['bhanga', 'cancellation', 'exception'],
  exception: ['bhanga', 'cancellation', 'exempt', 'modifier'],
  varshaphala: ['varshaphal', 'tajaka', 'annual', 'muntha'],
  varshaphal: ['varshaphala', 'tajaka', 'annual', 'muntha'],
  tajaka: ['varshaphala', 'annual', 'ithasala', 'muntha', 'saham'],
  prashna: ['horary', 'query'],
  horary: ['prashna'],
  arudha: ['al', 'perception', 'maya', 'upapada'],
  upapada: ['ul', 'marriage', 'arudha'],
  rectification: ['birthtime', 'cusp', 'uncertainty'],
  birthtime: ['rectification', 'cusp'],
  remedy: ['remedies', 'gemstone', 'mantra', 'daan', 'propitiation'],
  remedies: ['remedy', 'gemstone', 'mantra', 'daan', 'propitiation'],
  gemstone: ['remedies', 'ratna', 'gem'],
  health: ['medical', 'disease', 'illness', 'tridosha', 'balarishta'],
  medical: ['health', 'disease', 'drekkana', 'tridosha'],
  balarishta: ['arishta', 'longevity'],
  matching: ['compatibility', 'ashtakoota', 'koota', 'nadi', 'bhakoot', 'kuja'],
  compatibility: ['matching', 'ashtakoota', 'marriage', 'kuja'],
  nadi: ['naadi', 'ashtakoota', 'matching'],
  naadi: ['nadi', 'ashtakoota', 'matching'],
  neechabhanga: ['neecha', 'debilitation'],
  rajayoga: ['raja', 'yoga', 'kendra', 'trikona'],
  vipareeta: ['viparita', 'dusthana', 'raja'],
  viparita: ['vipareeta', 'dusthana', 'raja'],
  politics: ['political', 'leadership', 'authority', 'public'],
  education: ['academic', 'study', 'd24', 'siddhamsa', 'mercury'],
  divorce: ['separation', 'marriage', '7th', '6th', '8th'],
};

function tokenizeQuery(rawQuery: string): string[] {
  const tokens = rawQuery
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, ' ')
    .replace(/-/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
  return Array.from(new Set(tokens));
}

function expandTokenGroup(tok: string, strictOnly: boolean = false): string[] {
  const group = new Set<string>([tok]);
  const map = strictOnly ? SPELLING_ALIASES : SYNONYM_MAP;
  const syns = map[tok];
  if (syns) {
    for (const s of syns) group.add(s);
  }
  return Array.from(group);
}

function buildPrecisionAndFts(tokens: string[], strictOnly: boolean = false): string | null {
  if (tokens.length === 0) return null;
  // Prioritize up to 4 most informative tokens (rarer/longer terms first so specific yogas like "kemadruma" stay mandatory)
  const ranked = [...tokens]
    .sort((a, b) => b.length - a.length)
    .slice(0, 4);

  return ranked
    .map((tok) => {
      const alts = expandTokenGroup(tok, strictOnly)
        .map((w) => `"${w}"`)
        .join(' OR ');
      return `(${alts})`;
    })
    .join(' AND ');
}

function buildRecallOrFts(tokens: string[]): string | null {
  if (tokens.length === 0) return null;
  const expanded = new Set<string>();
  for (const tok of tokens) {
    for (const w of expandTokenGroup(tok)) expanded.add(w);
  }
  return Array.from(expanded)
    .map((w) => `"${w}"`)
    .join(' OR ');
}

const TOPIC_KEYWORDS: Record<string, string[]> = {
  home_family: ['home', 'house', 'family', 'mother', 'property', 'real estate', 'peace', 'living', 'domestic'],
  career: ['career', 'job', 'work', 'profession', 'promotion', 'boss', 'business', 'office', 'promoted', 'layoff', 'laid off', 'fired', 'interview', 'naukri', 'employer', 'hired', 'resign', 'unemployed'],
  money: ['money', 'wealth', 'income', 'salary', 'finance', 'saving', 'rich', 'debt', 'cash', 'budget', 'spending', 'expense'],
  relationships: ['marriage', 'partner', 'spouse', 'love', 'relationship', 'wife', 'husband', 'dating', 'married', 'marry', 'wedding', 'shaadi', 'shadi', 'vivah', 'engagement', 'engaged', 'commitment'],
  education: ['study', 'education', 'exam', 'college', 'degree', 'learn', 'school'],
  children_progeny: ['child', 'children', 'progeny', 'kids', 'son', 'daughter', 'baby', 'conception', 'pregnancy'],
  travel_relocation: ['travel', 'relocate', 'relocating', 'relocation', 'foreign', 'abroad', 'visa', 'settle abroad', 'moving country', 'journey', 'immigration'],
  disputes_litigation: ['dispute', 'litigation', 'court', 'lawsuit', 'legal', 'enemy', 'enemies', 'conflict', 'adversary'],
  health_routine: ['health', 'sick', 'ill', 'disease', 'routine', 'stress', 'fitness', 'sleep', 'body'],
  self_personality: ['self', 'personality', 'who am i', 'nature', 'temperament', 'strength', 'weakness'],
  year_ahead: ['year', 'ahead', 'upcoming', 'forecast', 'next 12'],
  decision_timing: ['when', 'kab', 'timing', 'today', 'tomorrow', 'aaj', 'muhurta', 'hora', 'should i', 'best time', 'decide', 'switch', 'move'],
  spirituality: ['spirit', 'meditation', 'dharma', 'purpose', 'karma', 'moksha', 'soul'],
};

function computeContentFingerprint(kbDir: string, topicsPath: string, paths?: CatalogPaths): string {
  const hash = crypto.createHash('sha256');
  hash.update(KB_SCHEMA_VERSION);
  if (paths) {
    hash.update(fs.readFileSync(paths.catalogFile));
    for (const file of fs.readdirSync(paths.rulesDir).sort()) {
      if (!/\.ya?ml$/.test(file) || file.startsWith('sample_')) continue;
      hash.update(file);
      hash.update(fs.readFileSync(path.join(paths.rulesDir, file)));
    }
  }
  hash.update('\0');
  if (fs.existsSync(topicsPath)) {
    hash.update(path.basename(topicsPath));
    hash.update(fs.readFileSync(topicsPath));
  }
  if (fs.existsSync(kbDir)) {
    const files = fs
      .readdirSync(kbDir)
      .filter((f) => f.endsWith('.yaml') || f.endsWith('.yml'))
      .sort();
    for (const f of files) {
      hash.update('\0');
      hash.update(f);
      hash.update(fs.readFileSync(path.join(kbDir, f)));
    }
  }
  return hash.digest('hex');
}

export function createKnowledgeBase(dbPath: string = ':memory:'): KnowledgeBase {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new Database(dbPath);

  // Migrate older disk KB schema cleanly if kb_fts lacks the v2 columns/tokenizer
  const hasMeta = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='kb_meta'")
    .get();
  let storedSchemaVersion: string | null = null;
  if (hasMeta) {
    const row = db
      .prepare("SELECT value FROM kb_meta WHERE key = 'schema_version'")
      .get() as { value: string } | undefined;
    storedSchemaVersion = row?.value ?? null;
  }
  if (storedSchemaVersion !== KB_SCHEMA_VERSION) {
    db.exec(`
      DROP TRIGGER IF EXISTS kb_item_ai;
      DROP TRIGGER IF EXISTS kb_item_ad;
      DROP TRIGGER IF EXISTS kb_item_au;
      DROP TABLE IF EXISTS kb_fts;
    `);
  }

  db.exec(KB_SCHEMA);
  db.prepare("INSERT OR REPLACE INTO kb_meta (key, value) VALUES ('schema_version', ?)").run(
    KB_SCHEMA_VERSION,
  );

  const topicsCache: TopicMap[] = [];

  const hydrateTopicsCache = () => {
    topicsCache.length = 0;
    const rows = db
      .prepare('SELECT json FROM topic_map WHERE reviewed = 1')
      .all() as Array<{ json: string }>;
    for (const row of rows) {
      topicsCache.push(JSON.parse(row.json) as TopicMap);
    }
  };
  hydrateTopicsCache();

  const insertItem = db.prepare(`
    INSERT OR REPLACE INTO kb_item
      (id, type, text, lang, planets, houses, signs, themes, polarity, school, source, reviewed, version)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertTopic = db.prepare(`
    INSERT OR REPLACE INTO topic_map (id, json, reviewed, version)
    VALUES (?, ?, 1, ?)
  `);

  const ingestItems = (items: KbItem[]): number => {
    const tx = db.transaction(() => {
      for (const item of items) {
        insertItem.run(
          item.id,
          item.type,
          item.text,
          item.lang,
          item.planets ?? null,
          item.houses ?? null,
          item.signs ?? null,
          item.themes ?? null,
          item.polarity ?? null,
          item.school ?? null,
          item.source ?? null,
          item.reviewed,
          item.version,
        );
      }
    });
    tx();
    return items.length;
  };

  const ingestConceptsFile = (filePath: string): number => {
    const raw = parseYaml(fs.readFileSync(filePath, 'utf8'));
    const parsed = ConceptsFileSchema.parse(raw);
    return ingestItems(
      parsed.items.map((it) => ({ ...it, version: it.version || parsed.version })),
    );
  };

  const ingestConceptsDir = (dirPath: string): number => {
    if (!fs.existsSync(dirPath)) return 0;
    const files = fs
      .readdirSync(dirPath)
      .filter((f) => f.endsWith('.yaml') || f.endsWith('.yml'))
      .sort();
    let total = 0;
    for (const file of files) {
      total += ingestConceptsFile(path.join(dirPath, file));
    }
    return total;
  };

  const ingestTopicsFile = (filePath: string): number => {
    const raw = parseYaml(fs.readFileSync(filePath, 'utf8'));
    const parsed = TopicsFileSchema.parse(raw);
    const tx = db.transaction(() => {
      for (const t of parsed.topics) {
        insertTopic.run(t.id, JSON.stringify(t), parsed.version);
        const idx = topicsCache.findIndex((x) => x.id === t.id);
        if (idx >= 0) topicsCache[idx] = t;
        else topicsCache.push(t);
      }
    });
    tx();
    return parsed.topics.length;
  };

  const syncContentDirectory = (kbDir: string, topicsPath: string, paths?: CatalogPaths): SyncContentResult => {
    const fingerprint = computeContentFingerprint(kbDir, topicsPath, paths);
    const prev = db
      .prepare("SELECT value FROM kb_meta WHERE key = 'content_hash'")
      .get() as { value: string } | undefined;

    if (prev?.value === fingerprint) {
      hydrateTopicsCache();
      const cnt = db.prepare('SELECT COUNT(*) AS n FROM kb_item').get() as { n: number };
      return { rebuilt: false, itemCount: cnt.n, topicCount: topicsCache.length };
    }

    const references = paths ? loadReferenceCatalog(paths, kbDir).published : [];
    let topicCount = 0;
    let itemCount = 0;
    const tx = db.transaction(() => {
      db.exec('DELETE FROM kb_item; DELETE FROM topic_map; DELETE FROM kb_reference;');
      const save = db.prepare('INSERT INTO kb_reference (id, target, payload) VALUES (?, ?, ?)');
      for (const ref of references) save.run(ref.id, ref.target, JSON.stringify(ref));
      topicsCache.length = 0;
      if (fs.existsSync(topicsPath)) {
        topicCount = ingestTopicsFile(topicsPath);
      }
      itemCount = ingestConceptsDir(kbDir);
      db.prepare("INSERT OR REPLACE INTO kb_meta (key, value) VALUES ('content_hash', ?)").run(
        fingerprint,
      );
    });
    tx();
    return { rebuilt: true, itemCount, topicCount };
  };

  const searchKnowledge = (query: string, filters: KbSearchFilters = {}, k: number = 5): KbItem[] => {
    const clauses: string[] = ['k.reviewed = 1'];
    const params: any[] = [];

    if (filters.type) {
      clauses.push('k.type = ?');
      params.push(filters.type);
    }
    if (filters.excludeType) {
      clauses.push('k.type != ?');
      params.push(filters.excludeType);
    }
    if (filters.planet) {
      clauses.push('LOWER(k.planets) LIKE ?');
      params.push(`%${filters.planet.toLowerCase()}%`);
    }
    if (filters.house !== undefined) {
      clauses.push('(k.houses = ? OR k.houses LIKE ? OR k.houses LIKE ? OR k.houses LIKE ?)');
      const h = String(filters.house);
      params.push(h, `${h},%`, `%,${h}`, `%,${h},%`);
    }
    if (filters.sign) {
      clauses.push('LOWER(k.signs) LIKE ?');
      params.push(`%${filters.sign.toLowerCase()}%`);
    }
    if (filters.theme) {
      clauses.push('LOWER(k.themes) LIKE ?');
      params.push(`%${filters.theme.toLowerCase()}%`);
    }
    if (filters.school) {
      clauses.push('LOWER(k.school) = ?');
      params.push(filters.school.toLowerCase());
    }

    const whereSql = clauses.join(' AND ');
    const tokens = tokenizeQuery(query);
    const collected: KbItem[] = [];
    const seen = new Set<string>();

    const runFts = (ftsExpr: string | null, limit: number) => {
      if (!ftsExpr || limit <= 0) return;
      const sql = `
        SELECT k.*, bm25(kb_fts, 0.0, 1.0, 1.4, 1.2, 1.2, 1.2, 0.4) AS rank_score
        FROM kb_fts f
        JOIN kb_item k ON k.rowid = f.rowid
        WHERE kb_fts MATCH ? AND ${whereSql}
        ORDER BY rank_score ASC
        LIMIT ?
      `;
      try {
        const rows = db.prepare(sql).all(ftsExpr, ...params, limit) as KbItem[];
        for (const r of rows) {
          if (!seen.has(r.id)) {
            seen.add(r.id);
            collected.push(r);
          }
        }
      } catch {
        // ignore FTS syntax edge cases
      }
    };

    if (tokens.length > 0) {
      // Pass 1: Strict exact/spelling-alias AND (preserves rare terms like "kemadruma" without hypernym dilution)
      runFts(buildPrecisionAndFts(tokens, true), k);
      // Pass 2: Expanded synonym-group AND if Pass 1 returned fewer than k
      if (collected.length < k) {
        runFts(buildPrecisionAndFts(tokens, false), k);
      }
      // Pass 3: Broad synonym recall via OR if still fewer than k
      if (collected.length < k) {
        runFts(buildRecallOrFts(tokens), k + 4);
      }
      if (collected.length > 0) {
        return collected.slice(0, k);
      }
    }

    // Empty queries can browse by filter. A failed search must not return unrelated sources.
    if (query.trim()) return [];
    const sql = `SELECT k.* FROM kb_item k WHERE ${whereSql} LIMIT ?`;
    return db.prepare(sql).all(...params, k) as KbItem[];
  };

  const getTopic = (id: string): TopicMap | null => {
    const cached = topicsCache.find((t) => t.id === id);
    if (cached) return cached;
    const row = db.prepare('SELECT json FROM topic_map WHERE id = ? AND reviewed = 1').get(id) as
      | { json: string }
      | undefined;
    return row ? (JSON.parse(row.json) as TopicMap) : null;
  };

  const matchTopic = (topicOrQuestion: string): TopicMap => {
    const exact = getTopic(topicOrQuestion.trim().toLowerCase());
    if (exact) return exact;

    // Ignore chart coordinates. A mention of the tenth house is not a home question.
    const q = topicOrQuestion.toLowerCase().replace(/\b(?:\d{1,2}(?:st|nd|rd|th)\s+houses?|houses?\s*\d{1,2})\b/g, ' ');
    let bestId = 'year_ahead';
    let bestScore = 0;
    let hasSubject = false;

    for (const [tid, kws] of Object.entries(TOPIC_KEYWORDS)) {
      let score = 0;
      for (const kw of kws) {
        if (new RegExp('\\b' + kw + 's?\\b').test(q)) score += 1;
      }
      // Timing words qualify the subject, even when there are several of them.
      const subject = tid !== 'decision_timing' && tid !== 'year_ahead';
      if (score && (subject === hasSubject ? score > bestScore : subject)) {
        hasSubject = subject;
        bestScore = score;
        bestId = tid;
      }
    }

    return getTopic(bestId) ?? topicsCache[0]!;
  };

  return {
    db,
    topics: topicsCache,
    ingestConceptsFile,
    ingestConceptsDir,
    ingestTopicsFile,
    syncContentDirectory,
    get contentRevision() {
      return (db.prepare("SELECT value FROM kb_meta WHERE key='content_hash'").get() as { value: string } | undefined)?.value ?? 'unsynced';
    },
    referencesFor(targets) {
      if (!targets.length) return [];
      const rows = db.prepare('SELECT payload FROM kb_reference WHERE target IN (SELECT value FROM json_each(?)) ORDER BY id')
        .all(JSON.stringify(targets)) as { payload: string }[];
      return rows.map((row) => JSON.parse(row.payload) as PublishedReference);
    },
    ingestItems,
    searchKnowledge,
    getTopic,
    matchTopic,
    close: () => db.close(),
  };
}
